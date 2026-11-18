import { jest } from '@jest/globals';
import { PrismaPg } from '@prisma/adapter-pg';
import { Kafka, type Admin, type KafkaConfig, logLevel } from 'kafkajs';
import { randomInt, randomUUID } from 'node:crypto';
import { connect, Socket } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { CreateFilmeDto } from '../src/filmes/dto/create-filme.dto';
import { FilmesService } from '../src/filmes/filmes.service';
import {
  GeneroFilme,
  Prisma,
  PrismaClient,
} from '../src/generated/prisma/client';
import {
  buildFilmeCadastrado,
  FILMES_TOPIC as filmesTopic,
} from '../src/notificacoes/filme-cadastrado.event';
import { FilmesConsumerService } from '../src/notificacoes/filmes-consumer.service';
import { FilmesOutboxRelayService } from '../src/notificacoes/filmes-outbox-relay.service';
import type { PrismaService } from '../src/prisma/prisma.service';

function readKafkaE2eBrokers(): string[] {
  const brokers = (process.env.KAFKA_E2E_BROKERS ?? '')
    .split(',')
    .map((broker) => broker.trim());

  if (brokers.some((broker) => broker.length === 0)) {
    throw new Error(
      'Defina KAFKA_E2E_BROKERS com os endereços do broker isolado (host:porta, separados por vírgula).',
    );
  }

  return brokers;
}

describe('Kafka de notificações', () => {
  it('T29 verifica a topologia do tópico de filmes no broker', async () => {
    const admin = new Kafka({
      clientId: 'cinefilos-kafka-e2e',
      brokers: readKafkaE2eBrokers(),
      connectionTimeout: 1500,
      requestTimeout: 3000,
      retry: { retries: 0 },
    }).admin();

    try {
      await admin.connect();
      const { topics } = await admin.fetchTopicMetadata({
        topics: [filmesTopic],
      });

      expect(topics).toHaveLength(1);
      const [topic] = topics;
      expect(topic.name).toBe(filmesTopic);
      expect(topic.partitions).toHaveLength(1);

      const [partition] = topic.partitions;
      expect(partition.partitionId).toBe(0);
      expect(partition.partitionErrorCode).toBe(0);
      expect(partition.leader).toBeGreaterThanOrEqual(0);
      expect(partition.replicas).toEqual([partition.leader]);
      expect(partition.isr).toEqual([partition.leader]);
    } finally {
      await admin.disconnect();
    }
  }, 15_000);
});

const databaseName = 'cinefilos_kafka_e2e';
const integrationTimeout = 45_000;
const kafkaTestBroker = '127.0.0.1:19093';
const developmentKafkaClusterId = 'e8LlVxu_SHSDAR_RMVxxlw';

function readKafkaE2eDatabaseUrl(): string {
  const databaseUrl = process.env.KAFKA_E2E_DATABASE_URL;
  if (!databaseUrl || process.env.KAFKA_E2E_ALLOW_DATABASE_WRITE !== 'true') {
    throw new Error(
      'Defina KAFKA_E2E_DATABASE_URL e KAFKA_E2E_ALLOW_DATABASE_WRITE=true para o banco isolado.',
    );
  }

  const address = URL.parse(databaseUrl);
  if (
    !address ||
    !['postgres:', 'postgresql:'].includes(address.protocol) ||
    address.hostname !== '127.0.0.1' ||
    address.port !== '55436' ||
    address.pathname !== '/' + databaseName ||
    (address.search !== '' && address.search !== '?schema=public') ||
    address.hash !== ''
  ) {
    throw new Error(
      'O teste Kafka requer o PostgreSQL isolado 127.0.0.1:55436/cinefilos_kafka_e2e.',
    );
  }

  return databaseUrl;
}

function createIntegrationKafka(
  socketIsAvailable: () => boolean = () => true,
): Kafka {
  const socketFactory: KafkaConfig['socketFactory'] = ({
    host,
    port,
    onConnect,
  }) => {
    if (host + ':' + port === kafkaTestBroker && socketIsAvailable()) {
      return connect({ host, port }, onConnect);
    }

    const unavailable = new Socket();
    queueMicrotask(() =>
      unavailable.destroy(new Error('Broker de teste indisponível')),
    );
    return unavailable;
  };

  return new Kafka({
    clientId: 'cinefilos-kafka-e2e',
    brokers: [kafkaTestBroker],
    socketFactory,
    logLevel: logLevel.NOTHING,
    connectionTimeout: 1500,
    requestTimeout: 3000,
    retry: { retries: 0 },
  });
}

async function verifyKafkaWriteCluster(): Promise<void> {
  const expectedClusterId = process.env.KAFKA_E2E_CLUSTER_ID?.trim();
  if (
    process.env.KAFKA_E2E_ALLOW_BROKER_WRITE !== 'true' ||
    process.env.KAFKA_E2E_BROKERS?.trim() !== kafkaTestBroker ||
    !expectedClusterId ||
    expectedClusterId === developmentKafkaClusterId
  ) {
    throw new Error(
      'A escrita no Kafka exige KAFKA_E2E_ALLOW_BROKER_WRITE=true, KAFKA_E2E_BROKERS=127.0.0.1:19093 e KAFKA_E2E_CLUSTER_ID distinto do cluster de desenvolvimento.',
    );
  }

  const admin = createIntegrationKafka().admin();
  try {
    await admin.connect();
    const { clusterId } = await admin.describeCluster();
    if (clusterId !== expectedClusterId) {
      throw new Error(
        'O broker Kafka não pertence ao cluster de teste esperado.',
      );
    }
  } finally {
    await admin.disconnect();
  }
}

async function connectTestDatabase(): Promise<PrismaService> {
  const connectionString = readKafkaE2eDatabaseUrl();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 3000 }),
  });
  try {
    const [identity] = await prisma.$queryRaw<Array<{ database: string }>>`
      SELECT current_database() AS database
    `;
    if (identity?.database !== databaseName) {
      throw new Error('A sessão PostgreSQL não selecionou o banco de teste.');
    }
    return prisma;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

function filmFixture(): CreateFilmeDto {
  return {
    titulo: 'Filme Kafka E2E ' + randomUUID(),
    sinopse: 'Filme exclusivo dos testes de integração Kafka.',
    classificacao: 'Livre',
    duracao: 95,
    elenco: 'Elenco de teste',
    genero: GeneroFilme.DRAMA,
    dataInicioExibicao: new Date('2026-11-17T00:00:00.000Z'),
    dataFinalExibicao: new Date('2026-12-17T00:00:00.000Z'),
  };
}

function eventFixture() {
  return buildFilmeCadastrado({
    id: randomInt(1_000_000_000, 2_000_000_000),
    titulo: filmFixture().titulo,
    createdAt: new Date(),
  });
}

async function waitFor<T>(
  getResult: () => Promise<T | null>,
  description: string,
  timeout = 15_000,
): Promise<T> {
  const deadline = Date.now() + timeout;
  do {
    const result = await getResult();
    if (result !== null) return result;
    await delay(100);
  } while (Date.now() < deadline);

  throw new Error('Tempo limite aguardando ' + description + '.');
}

function partitionOffset(
  metadata: { partition: number; baseOffset?: string }[],
) {
  const offset = metadata.find((item) => item.partition === 0)?.baseOffset;
  if (offset === undefined || !/^\d+$/.test(offset)) {
    throw new Error('ACK da partição 0 sem offset.');
  }
  return BigInt(offset);
}

async function sendRawEvent(kafka: Kafka, key: string, value: string) {
  const producer = kafka.producer({ allowAutoTopicCreation: false });
  try {
    await producer.connect();
    return partitionOffset(
      await producer.send({
        topic: filmesTopic,
        acks: -1,
        messages: [{ key, value }],
      }),
    );
  } finally {
    await producer.disconnect();
  }
}

async function connectOffsetObserver(admin: Admin): Promise<void> {
  await admin.connect();
  // KafkaJS needs broker metadata before it can find the group coordinator.
  await admin.fetchTopicMetadata({ topics: [filmesTopic] });
}

async function committedOffset(admin: Admin, groupId: string): Promise<bigint> {
  const [topic] = await admin.fetchOffsets({ groupId, topics: [filmesTopic] });
  return BigInt(
    topic?.partitions.find(({ partition }) => partition === 0)?.offset ?? '-1',
  );
}

async function waitForCommit(admin: Admin, groupId: string, offset: bigint) {
  await waitFor(async () => {
    const committed = await committedOffset(admin, groupId);
    return committed > offset ? committed : null;
  }, 'confirmação do offset pelo grupo');
}

function captureAcks(kafka: Kafka) {
  const acksByKey = new Map<
    string,
    { offset: bigint; acks: number | undefined }
  >();
  const producer = kafka.producer({ allowAutoTopicCreation: false });
  jest.spyOn(kafka, 'producer').mockReturnValue({
    ...producer,
    async send(record) {
      const result = await producer.send(record);
      const key = record.messages[0]?.key;
      if (record.topic === filmesTopic && typeof key === 'string') {
        acksByKey.set(key, {
          offset: partitionOffset(result),
          acks: record.acks,
        });
      }
      return result;
    },
  });

  return acksByKey;
}

describe('Persistência de notificações em banco isolado', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = await connectTestDatabase();
  }, 10_000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function withoutPersisting(
    operation: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    const rollback = new Error('Rollback da fixture de schema.');
    await expect(
      prisma.$transaction(async (tx) => {
        await operation(tx);
        throw rollback;
      }),
    ).rejects.toBe(rollback);
  }

  it('T30 persiste a outbox com chave e estado inicial de pendência', async () => {
    const event = eventFixture();
    await withoutPersisting(async (tx) => {
      const data = {
        eventId: event.eventId,
        filmeId: event.data.filmeId,
        tipo: event.type,
        versao: event.version,
        payload: event,
      };
      const created = await tx.filmeOutbox.create({ data });
      expect(created).toMatchObject({
        ...data,
        publicadoEm: null,
        tentativas: 0,
        leaseId: null,
        leaseAte: null,
      });
      expect(created.proximaTentativaEm).toBeInstanceOf(Date);
      await expect(tx.filmeOutbox.create({ data })).rejects.toMatchObject({
        code: 'P2002',
      });
    });
  });

  it('T31 preserva a unicidade da projeção por offset', async () => {
    const event = eventFixture();
    await withoutPersisting(async (tx) => {
      const data = {
        eventId: event.eventId,
        filmeId: event.data.filmeId,
        titulo: event.data.titulo,
        ocorridoEm: new Date(event.occurredAt),
        offset: -1n,
      };
      await tx.filmeNotificacao.create({ data });
      await expect(
        tx.filmeNotificacao.findUnique({ where: { offset: data.offset } }),
      ).resolves.toMatchObject(data);
      await expect(
        tx.filmeNotificacao.create({
          data: { ...data, eventId: randomUUID() },
        }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });
  });

  it('T32 preserva a chave composta da rejeição durável', async () => {
    await withoutPersisting(async (tx) => {
      const key = { topico: filmesTopic, particao: 0, offset: -1n };
      const data = { ...key, motivo: 'contrato_invalido' };
      await tx.filmeEventoRejeitado.create({ data });
      await expect(
        tx.filmeEventoRejeitado.findUnique({
          where: { topico_particao_offset: key },
        }),
      ).resolves.toMatchObject(data);
      await expect(
        tx.filmeEventoRejeitado.create({ data }),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    });
  });

  it('C30 Criação grava filme e evento na mesma transação', async () => {
    const db = prisma;
    const service = new FilmesService(db);
    const filme = await service.create(filmFixture());
    const outbox = await db.filmeOutbox.findFirstOrThrow({
      where: { filmeId: filme.id },
    });
    expect(outbox.payload).toMatchObject({
      eventId: outbox.eventId,
      type: 'filme.cadastrado',
      version: 1,
      occurredAt: filme.createdAt.toISOString(),
      data: { filmeId: filme.id, titulo: filme.titulo },
    });
    // Este registro só confere a transação e não entra no lote do teste de entrega.
    await db.filmeOutbox.update({
      where: { eventId: outbox.eventId },
      data: { proximaTentativaEm: new Date('2100-01-01T00:00:00.000Z') },
    });
    await service.update(filme.id, { titulo: filme.titulo + ' editado' });
    await expect(
      db.filmeOutbox.count({ where: { filmeId: filme.id } }),
    ).resolves.toBe(1);

    const outboxFailure = new Error(
      'Falha de escrita da outbox injetada no teste.',
    );
    const prismaWithFailure = db.$extends({
      query: {
        filmeOutbox: {
          create() {
            throw outboxFailure;
          },
        },
      },
    });
    const fixture = filmFixture();
    await expect(
      new FilmesService(prismaWithFailure as unknown as PrismaService).create(
        fixture,
      ),
    ).rejects.toThrow(outboxFailure.message);
    await expect(
      db.filme.findFirst({ where: { titulo: fixture.titulo } }),
    ).resolves.toBeNull();
  });
});

describe('Transporte de notificações em ambiente isolado', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    await verifyKafkaWriteCluster();
    prisma = await connectTestDatabase();
  }, 15_000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it(
    'C31 Broker indisponível preserva pendência e recuperação publica',
    async () => {
      const db = prisma;
      let socketAvailable = false;
      const kafka = createIntegrationKafka(() => socketAvailable);
      const acks = captureAcks(kafka);
      const relay = new FilmesOutboxRelayService(db, kafka);

      try {
        const filme = await new FilmesService(db).create(filmFixture());
        const outbox = await db.filmeOutbox.findFirstOrThrow({
          where: { filmeId: filme.id },
        });
        // Um lease de execução interrompida é elegível novamente após vencer.
        await db.filmeOutbox.update({
          where: { eventId: outbox.eventId },
          data: {
            leaseId: randomUUID(),
            leaseAte: new Date(Date.now() - 1000),
          },
        });

        const pending = await waitFor(async () => {
          await relay.publishPending();
          const row = await db.filmeOutbox.findUniqueOrThrow({
            where: { eventId: outbox.eventId },
          });
          return row.tentativas > 0 ? row : null;
        }, 'registro da falha de publicação');
        expect(pending.publicadoEm).toBeNull();
        expect(pending.proximaTentativaEm.getTime()).toBeGreaterThan(
          outbox.proximaTentativaEm.getTime(),
        );
        expect(acks.has(String(filme.id))).toBe(false);

        socketAvailable = true;
        const published = await waitFor(async () => {
          await relay.publishPending();
          const row = await db.filmeOutbox.findUniqueOrThrow({
            where: { eventId: outbox.eventId },
          });
          return row.publicadoEm ? row : null;
        }, 'reconexão e publicação');
        expect(published.eventId).toBe(outbox.eventId);
        expect(acks.get(String(filme.id))?.acks).toBe(-1);
      } finally {
        await relay.onModuleDestroy();
      }
    },
    integrationTimeout,
  );

  it(
    'C32 Consumidor confirma offset após persistir a projeção',
    async () => {
      const db = prisma;
      const kafka = createIntegrationKafka();
      const admin = kafka.admin();
      const group = 'cinefilos-notificacoes-e2e-' + randomUUID();
      const event = eventFixture();
      let failWrite = true;
      let attemptedWrite = false;

      const prismaWithFailure = db.$extends({
        query: {
          filmeNotificacao: {
            upsert({ args, query }) {
              if (args.where.eventId === event.eventId && failWrite) {
                attemptedWrite = true;
                throw new Error('Falha de projeção injetada no teste.');
              }
              return query(args);
            },
          },
        },
      });
      const consumer = new FilmesConsumerService(
        prismaWithFailure as unknown as PrismaService,
        kafka,
        group,
      );

      try {
        await connectOffsetObserver(admin);
        consumer.onModuleInit();
        const key = String(event.data.filmeId);
        const value = JSON.stringify(event);
        const offset = await sendRawEvent(kafka, key, value);
        await waitFor(
          () => Promise.resolve(attemptedWrite ? true : null),
          'tentativa de persistência',
        );
        expect(await committedOffset(admin, group)).toBeLessThanOrEqual(offset);
        await expect(
          db.filmeNotificacao.findUnique({ where: { eventId: event.eventId } }),
        ).resolves.toBeNull();

        failWrite = false;
        await waitForCommit(admin, group, offset);
        await expect(
          db.filmeNotificacao.findUniqueOrThrow({
            where: { eventId: event.eventId },
          }),
        ).resolves.toMatchObject({ offset });

        const duplicatedOffset = await sendRawEvent(kafka, key, value);
        await waitForCommit(admin, group, duplicatedOffset);
        await expect(
          db.filmeNotificacao.count({ where: { eventId: event.eventId } }),
        ).resolves.toBe(1);
        await expect(
          db.filmeNotificacao.findUniqueOrThrow({
            where: { eventId: event.eventId },
          }),
        ).resolves.toMatchObject({ offset });
      } finally {
        await consumer.onModuleDestroy();
        await admin.disconnect();
      }
    },
    integrationTimeout,
  );

  it(
    'C37 Evento inválido é registrado e a partição prossegue',
    async () => {
      const db = prisma;
      const kafka = createIntegrationKafka();
      const admin = kafka.admin();
      const group = 'cinefilos-notificacoes-e2e-' + randomUUID();
      const consumer = new FilmesConsumerService(db, kafka, group);

      try {
        await connectOffsetObserver(admin);
        consumer.onModuleInit();
        const malformedOffset = await sendRawEvent(kafka, '1', '{');
        const nullTitleEvent = eventFixture();
        nullTitleEvent.data.titulo += '\u0000';
        const nullTitleOffset = await sendRawEvent(
          kafka,
          String(nullTitleEvent.data.filmeId),
          JSON.stringify(nullTitleEvent),
        );
        const event = eventFixture();
        const offset = await sendRawEvent(
          kafka,
          String(event.data.filmeId),
          JSON.stringify(event),
        );
        await waitForCommit(admin, group, offset);
        for (const rejectedOffset of [malformedOffset, nullTitleOffset]) {
          const key = {
            topico: filmesTopic,
            particao: 0,
            offset: rejectedOffset,
          };
          await expect(
            db.filmeEventoRejeitado.findUniqueOrThrow({
              where: { topico_particao_offset: key },
            }),
          ).resolves.toMatchObject({ ...key, motivo: 'contrato_invalido' });
        }
        await expect(
          db.filmeNotificacao.findUnique({
            where: { eventId: nullTitleEvent.eventId },
          }),
        ).resolves.toBeNull();
        await expect(
          db.filmeNotificacao.findUniqueOrThrow({
            where: { eventId: event.eventId },
          }),
        ).resolves.toMatchObject({ offset });
      } finally {
        await consumer.onModuleDestroy();
        await admin.disconnect();
      }
    },
    integrationTimeout,
  );

  it(
    'transporte Kafka inicial',
    async () => {
      const db = prisma;
      const kafka = createIntegrationKafka();
      const acks = captureAcks(kafka);
      const relay = new FilmesOutboxRelayService(db, kafka);
      const consumer = new FilmesConsumerService(
        db,
        kafka,
        'cinefilos-notificacoes-e2e-' + randomUUID(),
      );

      try {
        consumer.onModuleInit();
        const filme = await new FilmesService(db).create(filmFixture());
        const outbox = await db.filmeOutbox.findFirstOrThrow({
          where: { filmeId: filme.id },
        });

        const published = await waitFor(async () => {
          await relay.publishPending();
          const row = await db.filmeOutbox.findUniqueOrThrow({
            where: { eventId: outbox.eventId },
          });
          return row.publicadoEm ? row : null;
        }, 'ACK real do relé');
        expect(published.publicadoEm).toBeInstanceOf(Date);
        const ack = acks.get(String(filme.id));
        if (!ack) throw new Error('ACK Kafka ausente para o filme cadastrado.');
        expect(ack.acks).toBe(-1);

        const projection = await waitFor(
          () =>
            db.filmeNotificacao.findUnique({
              where: { eventId: outbox.eventId },
            }),
          'projeção do evento publicado',
        );
        expect(projection).toMatchObject({
          eventId: outbox.eventId,
          filmeId: filme.id,
          titulo: filme.titulo,
          offset: ack.offset,
        });
      } finally {
        await consumer.onModuleDestroy();
        await relay.onModuleDestroy();
      }
    },
    integrationTimeout,
  );
});
