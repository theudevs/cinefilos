import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Consumer, EachMessagePayload, Kafka } from 'kafkajs';
import { PrismaService } from '../prisma/prisma.service';
import {
  FILMES_TOPIC,
  parseFilmeCadastrado,
  type FilmeCadastradoEvent,
} from './filme-cadastrado.event';
import { FILMES_KAFKA, FILMES_KAFKA_GROUP_ID } from './filmes-kafka.config';

const RECONNECT_INTERVAL_MS = 1_000;

@Injectable()
export class FilmesConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FilmesConsumerService.name);
  private consumer?: Consumer;
  private starting?: Promise<void>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private stopping = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILMES_KAFKA) private readonly kafka: Kafka | null,
    @Inject(FILMES_KAFKA_GROUP_ID) private readonly groupId: string,
  ) {}

  onModuleInit(): void {
    this.start();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    clearTimeout(this.retryTimer);
    await this.starting;
    if (this.consumer) await this.disconnect(this.consumer);
  }

  private start(): void {
    if (!this.kafka || this.stopping || this.starting || this.consumer) return;

    this.starting = this.connect(this.kafka).finally(() => {
      this.starting = undefined;
    });
  }

  private async connect(kafka: Kafka): Promise<void> {
    const consumer = kafka.consumer({
      groupId: this.groupId,
      allowAutoTopicCreation: false,
      maxWaitTimeInMs: 1_000,
      retry: { retries: 0, restartOnFailure: () => Promise.resolve(false) },
    });

    this.consumer = consumer;
    // KafkaJS emits CRASH after disconnecting, so the next start starts cleanly.
    consumer.on(consumer.events.CRASH, () => this.reconnect(consumer));

    try {
      await consumer.connect();
      await consumer.subscribe({ topics: [FILMES_TOPIC], fromBeginning: true });
      if (this.stopping) return;

      await consumer.run({
        autoCommit: false,
        eachMessage: (payload) => this.process(consumer, payload),
      });
    } catch {
      await this.disconnect(consumer);
      this.reconnect(consumer);
    }
  }

  private reconnect(consumer: Consumer): void {
    if (this.consumer !== consumer) return;
    this.consumer = undefined;
    if (this.stopping) return;

    this.logger.warn('Consumo Kafka de filmes pausado. Reconexão agendada.');
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      this.start();
    }, RECONNECT_INTERVAL_MS);
    this.retryTimer.unref();
  }

  private async disconnect(consumer: Consumer): Promise<void> {
    try {
      await consumer.disconnect();
    } catch {
      this.logger.warn('Falha ao fechar consumidor Kafka de filmes.');
    }
  }

  private async process(
    consumer: Consumer,
    { topic, partition, message }: EachMessagePayload,
  ): Promise<void> {
    const offset = BigInt(message.offset);
    const event = this.decode(message.value);
    const rejection = this.rejectionReason(partition, message.key, event);

    await this.prisma.$transaction(async (tx) => {
      if (rejection || !event) {
        const key = { topico: topic, particao: partition, offset };
        await tx.filmeEventoRejeitado.upsert({
          where: { topico_particao_offset: key },
          create: { ...key, motivo: rejection ?? 'contrato_invalido' },
          update: {},
        });
        return;
      }

      await tx.filmeNotificacao.upsert({
        where: { eventId: event.eventId },
        create: {
          eventId: event.eventId,
          filmeId: event.data.filmeId,
          titulo: event.data.titulo,
          ocorridoEm: new Date(event.occurredAt),
          offset,
        },
        update: {},
      });
    });

    await consumer.commitOffsets([
      { topic, partition, offset: (offset + 1n).toString() },
    ]);

    if (rejection) {
      this.logger.warn(
        'Evento Kafka rejeitado particao=' +
          partition +
          ' offset=' +
          message.offset +
          ' motivo=' +
          rejection,
      );
    } else if (event) {
      this.logger.log(
        'Projeção Kafka confirmada eventId=' +
          event.eventId +
          ' offset=' +
          message.offset +
          ' idadeMs=' +
          (Date.now() - Date.parse(event.occurredAt)),
      );
    }
  }

  private decode(value: Buffer | null): FilmeCadastradoEvent | null {
    if (!value) return null;

    try {
      const decoded: unknown = JSON.parse(value.toString('utf8'));
      return parseFilmeCadastrado(decoded);
    } catch {
      return null;
    }
  }

  private rejectionReason(
    partition: number,
    key: Buffer | null,
    event: FilmeCadastradoEvent | null,
  ): string | null {
    if (partition !== 0) return 'particao_inesperada';
    if (!event) return 'contrato_invalido';
    if (key?.toString('utf8') !== String(event.data.filmeId)) {
      return 'chave_invalida';
    }
    return null;
  }
}
