import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Kafka, Producer } from 'kafkajs';
import { randomUUID } from 'node:crypto';
import type { FilmeOutbox } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FILMES_TOPIC } from './filme-cadastrado.event';
import { FILMES_KAFKA } from './filmes-kafka.config';

const POLL_INTERVAL_MS = 1_000;
const LEASE_MS = 30_000;
const MAX_BACKOFF_MS = 30_000;

@Injectable()
export class FilmesOutboxRelayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FilmesOutboxRelayService.name);
  private readonly producer?: Producer;
  private connected = false;
  private stopping = false;
  private timer?: ReturnType<typeof setInterval>;
  private publishing?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILMES_KAFKA) kafka: Kafka | null,
  ) {
    this.producer = kafka?.producer({ allowAutoTopicCreation: false });
  }

  onModuleInit(): void {
    if (!this.producer) return;

    this.timer = setInterval(() => {
      void this.publishPending().catch(() => {
        this.logger.warn('Falha ao processar pendências da outbox de filmes.');
      });
    }, POLL_INTERVAL_MS);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    clearInterval(this.timer);
    try {
      await this.publishing;
    } finally {
      await this.disconnect();
    }
  }

  publishPending(): Promise<void> {
    if (!this.producer || this.stopping) return Promise.resolve();

    this.publishing ??= this.publishBatch(this.producer).finally(() => {
      this.publishing = undefined;
    });
    return this.publishing;
  }

  private pending(now: Date) {
    return {
      publicadoEm: null,
      proximaTentativaEm: { lte: now },
      OR: [{ leaseAte: null }, { leaseAte: { lte: now } }],
    };
  }

  private async publishBatch(producer: Producer): Promise<void> {
    const events = await this.prisma.filmeOutbox.findMany({
      where: this.pending(new Date()),
      orderBy: [{ proximaTentativaEm: 'asc' }, { eventId: 'asc' }],
      take: 25,
    });

    for (const event of events) {
      if (this.stopping) break;
      await this.publishEvent(producer, event);
    }
  }

  private async publishEvent(
    producer: Producer,
    event: FilmeOutbox,
  ): Promise<void> {
    const leaseId = randomUUID();
    const now = new Date();
    const attempt = event.tentativas + 1;
    const claimed = await this.prisma.filmeOutbox.updateMany({
      where: {
        ...this.pending(now),
        eventId: event.eventId,
        tentativas: event.tentativas,
      },
      data: {
        leaseId,
        leaseAte: new Date(now.getTime() + LEASE_MS),
        tentativas: { increment: 1 },
      },
    });
    if (claimed.count !== 1) return;

    const owned = { eventId: event.eventId, leaseId, publicadoEm: null };
    let offset: string | undefined;
    try {
      if (!this.connected) {
        await producer.connect();
        this.connected = true;
      }
      const [ack] = await producer.send({
        topic: FILMES_TOPIC,
        messages: [
          { key: String(event.filmeId), value: JSON.stringify(event.payload) },
        ],
        acks: -1,
      });
      if (!ack || ack.errorCode !== 0) {
        throw new Error('Publicação Kafka sem confirmação do broker.');
      }
      offset = ack.baseOffset ?? ack.offset;
    } catch {
      await this.disconnect();
      const delay = Math.min(
        MAX_BACKOFF_MS,
        1_000 * 2 ** Math.min(attempt - 1, 5) + Math.floor(Math.random() * 250),
      );
      await this.prisma.filmeOutbox.updateMany({
        where: owned,
        data: {
          leaseAte: null,
          leaseId: null,
          proximaTentativaEm: new Date(Date.now() + delay),
        },
      });
      this.logger.warn(
        'Publicação Kafka reagendada eventId=' +
          event.eventId +
          ' tentativa=' +
          attempt +
          ' atrasoMs=' +
          delay,
      );
      return;
    }

    const publishedAt = new Date();
    const marked = await this.prisma.filmeOutbox.updateMany({
      where: owned,
      data: { publicadoEm: publishedAt, leaseAte: null, leaseId: null },
    });
    if (marked.count === 1) {
      this.logger.log(
        'Publicação Kafka confirmada eventId=' +
          event.eventId +
          ' offset=' +
          (offset ?? 'indisponível') +
          ' tentativa=' +
          attempt +
          ' idadeMs=' +
          (publishedAt.getTime() - event.criadoEm.getTime()),
      );
    }
  }

  private async disconnect(): Promise<void> {
    this.connected = false;
    try {
      await this.producer?.disconnect();
    } catch {
      this.logger.warn('Falha ao fechar produtor Kafka de filmes.');
    }
  }
}
