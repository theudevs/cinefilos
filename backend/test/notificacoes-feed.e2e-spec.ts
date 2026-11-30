import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { jest } from '@jest/globals';
import * as bcrypt from 'bcrypt';
import { randomInt, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { Kafka, logLevel } from 'kafkajs';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Profile } from '../src/generated/prisma/enums';
import {
  FILMES_TOPIC,
  FILME_CADASTRADO,
} from '../src/notificacoes/filme-cadastrado.event';
import { PrismaExceptionFilter } from '../src/prisma/prisma-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const broker = '127.0.0.1:19093';
const database = 'cinefilos_kafka_e2e';
const kafka = new Kafka({
  clientId: 'cinefilos-feed-e2e',
  brokers: [broker],
  logLevel: logLevel.NOTHING,
  connectionTimeout: 1500,
  requestTimeout: 3000,
  retry: { retries: 0 },
});

type Feed = {
  itens: Array<{
    eventId: string;
    filmeId: number;
    titulo: string;
    cursor: string;
  }>;
  ultimoCursor: string;
  maisAntigos: boolean;
  temMais: boolean;
};

describe('Feed Kafka de filmes (e2e isolado)', () => {
  jest.setTimeout(60_000);
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;

  beforeAll(async () => {
    const url = process.env.KAFKA_E2E_DATABASE_URL;
    const clusterId = process.env.KAFKA_E2E_CLUSTER_ID;
    if (
      process.env.KAFKA_E2E_ALLOW_DATABASE_WRITE !== 'true' ||
      process.env.KAFKA_E2E_ALLOW_BROKER_WRITE !== 'true' ||
      process.env.KAFKA_E2E_BROKERS !== broker ||
      process.env.KAFKA_BROKERS !== broker ||
      !clusterId ||
      clusterId === 'e8LlVxu_SHSDAR_RMVxxlw' ||
      !url
    ) {
      throw new Error(
        'E2E do feed exige permissões e cluster Kafka isolado explícitos.',
      );
    }
    const target = new URL(url);
    if (
      target.hostname !== '127.0.0.1' ||
      target.port !== '55436' ||
      target.pathname !== `/${database}` ||
      process.env.DATABASE_URL !== url
    ) {
      throw new Error(
        'E2E do feed exige PostgreSQL isolado 127.0.0.1:55436/cinefilos_kafka_e2e.',
      );
    }
    const admin = kafka.admin();
    try {
      await admin.connect();
      if ((await admin.describeCluster()).clusterId !== clusterId)
        throw new Error('Cluster Kafka inesperado.');
    } finally {
      await admin.disconnect();
    }
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();
    prisma = app.get(PrismaService);
    const identity = await prisma.$queryRaw<
      Array<{ database: string }>
    >`SELECT current_database() AS database`;
    if (identity[0]?.database !== database)
      throw new Error('Identidade PostgreSQL inesperada.');
    const email = `feed-e2e-${randomUUID()}@example.invalid`;
    await prisma.user.create({
      data: {
        email,
        password: await bcrypt.hash('feed-e2e-only', 4),
        profile: Profile.USER,
      },
    });
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'feed-e2e-only' })
      .expect(200);
    token = (login.body as { access_token: string }).access_token;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  async function feed(query = '') {
    const response = await request(app.getHttpServer())
      .get(`/notificacoes/filmes${query}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    return response.body as Feed;
  }

  it('C33 exige JWT, pagina mais de 20 novidades e não duplica eventId reentregue', async () => {
    await request(app.getHttpServer()).get('/notificacoes/filmes').expect(401);
    await request(app.getHttpServer())
      .get('/notificacoes/filmes?antesDe=!!!')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/notificacoes/filmes?antesDe=MA&depoisDe=MA')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    const runId = randomUUID();
    const events = Array.from({ length: 23 }, (_, index) => ({
      eventId: randomUUID(),
      type: FILME_CADASTRADO,
      version: 1,
      occurredAt: new Date().toISOString(),
      data: {
        filmeId: randomInt(1_000_000_000, 2_000_000_000),
        titulo: `Feed e2e ${runId} ${index}`,
      },
    }));
    const producer = kafka.producer({ allowAutoTopicCreation: false });
    let duplicateOffset: bigint;
    try {
      await producer.connect();
      await producer.send({
        topic: FILMES_TOPIC,
        acks: -1,
        messages: events.map((event) => ({
          key: String(event.data.filmeId),
          value: JSON.stringify(event),
        })),
      });
      const metadata = await producer.send({
        topic: FILMES_TOPIC,
        acks: -1,
        messages: [
          {
            key: String(events[0].data.filmeId),
            value: JSON.stringify(events[0]),
          },
        ],
      });
      const ack = metadata[0]?.baseOffset;
      if (ack === undefined) throw new Error('ACK Kafka sem offset.');
      duplicateOffset = BigInt(ack);
    } finally {
      await producer.disconnect();
    }

    const observer = kafka.admin();
    await observer.connect();
    await observer.fetchTopicMetadata({ topics: [FILMES_TOPIC] });
    const deadline = Date.now() + 30_000;
    let replayCommitted = false;
    try {
      while (Date.now() < deadline) {
        const offsets = await observer.fetchOffsets({
          groupId:
            process.env.KAFKA_CONSUMER_GROUP_ID || 'cinefilos-notificacoes-v1',
          topics: [FILMES_TOPIC],
        });
        const committed = offsets.find((topic) => topic.topic === FILMES_TOPIC)
          ?.partitions[0]?.offset;
        if (committed && BigInt(committed) > duplicateOffset) {
          replayCommitted = true;
          break;
        }
        await delay(200);
      }
    } finally {
      await observer.disconnect();
    }
    expect(replayCommitted).toBe(true);
    while (Date.now() < deadline) {
      if (
        (await prisma.filmeNotificacao.count({
          where: { eventId: { in: events.map((event) => event.eventId) } },
        })) === 23
      )
        break;
      await delay(200);
    }
    expect(
      await prisma.filmeNotificacao.count({
        where: { eventId: { in: events.map((event) => event.eventId) } },
      }),
    ).toBe(23);
    const latest = await feed();
    expect(latest.itens).toHaveLength(20);
    expect(latest.maisAntigos).toBe(true);
    expect(
      latest.itens.every((entry) =>
        entry.titulo.startsWith(`Feed e2e ${runId}`),
      ),
    ).toBe(true);
    const older = await feed(`?antesDe=${latest.itens.at(-1)?.cursor}`);
    expect(
      older.itens.some((entry) => entry.eventId === events[0].eventId),
    ).toBe(true);
    const ids = new Set<string>(events.map((event) => event.eventId));
    const seen = new Set(
      [...latest.itens, ...older.itens]
        .filter((entry) => ids.has(entry.eventId))
        .map((entry) => entry.eventId),
    );
    expect(seen.size).toBe(23);

    const newestBeforeRun = await prisma.filmeNotificacao.findFirst({
      where: { eventId: { notIn: events.map((event) => event.eventId) } },
      orderBy: { offset: 'desc' },
    });
    const anchor = newestBeforeRun
      ? Buffer.from(newestBeforeRun.offset.toString()).toString('base64url')
      : '';
    const first = await feed(`?depoisDe=${anchor}`);
    expect(first.itens).toHaveLength(20);
    expect(first.temMais).toBe(true);
    const second = await feed(`?depoisDe=${first.ultimoCursor}`);
    expect(second.itens).toHaveLength(3);
    expect(second.temMais).toBe(false);
    expect(
      new Set([...first.itens, ...second.itens].map((entry) => entry.eventId))
        .size,
    ).toBe(23);
    expect(
      first.itens.filter((entry) => entry.eventId === events[0].eventId),
    ).toHaveLength(1);
  });
});
