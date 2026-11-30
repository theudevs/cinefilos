import { jest } from '@jest/globals';
import type { Consumer, EachMessagePayload, Kafka } from 'kafkajs';
import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { buildFilmeCadastrado, FILMES_TOPIC } from './filme-cadastrado.event';
import { FilmesConsumerService } from './filmes-consumer.service';

const event = buildFilmeCadastrado({
  id: 42,
  titulo: 'Filme',
  createdAt: new Date('2026-11-17T20:00:00.000Z'),
});

function payload(
  value = JSON.stringify(event),
  offset = '9007199254740993',
): EachMessagePayload {
  return {
    topic: FILMES_TOPIC,
    partition: 0,
    message: {
      key: Buffer.from('42'),
      value: Buffer.from(value),
      offset,
      timestamp: '0',
      attributes: 0,
      headers: {},
    },
    heartbeat: () => Promise.resolve(),
    pause: () => () => undefined,
  };
}

function fixture() {
  const run = jest.fn<Consumer['run']>().mockResolvedValue(undefined);
  const commitOffsets = jest
    .fn<Consumer['commitOffsets']>()
    .mockResolvedValue(undefined);
  const disconnect = jest
    .fn<Consumer['disconnect']>()
    .mockResolvedValue(undefined);
  const subscribe = jest
    .fn<Consumer['subscribe']>()
    .mockResolvedValue(undefined);
  const connect = jest.fn<Consumer['connect']>().mockResolvedValue(undefined);
  const consumer = {
    run,
    commitOffsets,
    connect,
    subscribe,
    disconnect,
    on: jest.fn(),
    events: { CRASH: 'consumer.crash' },
  };
  const projections = new Map<string, Prisma.FilmeNotificacaoCreateInput>();
  const tx = {
    filmeNotificacao: {
      upsert: jest.fn(({ create }: Prisma.FilmeNotificacaoUpsertArgs) => {
        if (!projections.has(create.eventId)) {
          projections.set(create.eventId, create);
        }
        return Promise.resolve();
      }),
    },
    filmeEventoRejeitado: {
      upsert: jest
        .fn<(args: Prisma.FilmeEventoRejeitadoUpsertArgs) => Promise<void>>()
        .mockResolvedValue(undefined),
    },
  };
  const transaction = jest.fn((work: (prisma: typeof tx) => Promise<void>) =>
    work(tx),
  );
  const kafka = { consumer: jest.fn(() => consumer) };
  const prisma = { $transaction: transaction };
  const service = new FilmesConsumerService(
    prisma as unknown as PrismaService,
    kafka as unknown as Kafka,
    'grupo-de-teste',
  );

  async function start() {
    service.onModuleInit();
    await new Promise<void>((resolve) => setImmediate(resolve));
    const handler = run.mock.calls[0]?.[0]?.eachMessage;
    if (!handler) throw new Error('Consumidor não iniciou');
    return handler;
  }

  return { service, start, consumer, tx, transaction, projections };
}

describe('FilmesConsumerService', () => {
  it('confirma o próximo offset só após finalizar a transação PostgreSQL', async () => {
    const { consumer, transaction, start, service, projections } = fixture();
    try {
      transaction.mockImplementationOnce(async (work) => {
        expect(consumer.commitOffsets).not.toHaveBeenCalled();
        const tx = {
          filmeNotificacao: {
            upsert: jest.fn(({ create }: Prisma.FilmeNotificacaoUpsertArgs) => {
              projections.set(create.eventId, create);
              return Promise.resolve();
            }),
          },
          filmeEventoRejeitado: {
            upsert: jest
              .fn<
                (args: Prisma.FilmeEventoRejeitadoUpsertArgs) => Promise<void>
              >()
              .mockResolvedValue(undefined),
          },
        };
        await work(tx);
        expect(consumer.commitOffsets).not.toHaveBeenCalled();
      });

      const handle = await start();
      await handle(payload());

      expect(consumer.run).toHaveBeenCalledWith({
        autoCommit: false,
        eachMessage: handle,
      });
      expect(projections.get(event.eventId)?.offset).toEqual(9007199254740993n);
      expect(consumer.commitOffsets).toHaveBeenCalledWith([
        { topic: FILMES_TOPIC, partition: 0, offset: '9007199254740994' },
      ]);
    } finally {
      await service.onModuleDestroy();
    }
  });

  it('mantém o primeiro offset da projeção ao reprocessar o mesmo eventId', async () => {
    const { consumer, start, service, projections } = fixture();
    try {
      const handle = await start();
      await handle(payload(JSON.stringify(event), '1'));
      await handle(payload(JSON.stringify(event), '2'));

      expect(projections.size).toBe(1);
      expect(projections.get(event.eventId)?.offset).toBe(1n);
      expect(consumer.commitOffsets).toHaveBeenLastCalledWith([
        { topic: FILMES_TOPIC, partition: 0, offset: '3' },
      ]);
    } finally {
      await service.onModuleDestroy();
    }
  });

  it('persiste a rejeição de mensagem inválida e confirma o próximo offset', async () => {
    const { consumer, tx, start, service } = fixture();
    try {
      const handle = await start();
      await handle(payload('{"version":2}', '12'));

      const key = { topico: FILMES_TOPIC, particao: 0, offset: 12n };
      expect(tx.filmeEventoRejeitado.upsert).toHaveBeenCalledWith({
        where: { topico_particao_offset: key },
        create: { ...key, motivo: 'contrato_invalido' },
        update: {},
      });
      expect(tx.filmeNotificacao.upsert).not.toHaveBeenCalled();
      expect(consumer.commitOffsets).toHaveBeenCalledWith([
        { topic: FILMES_TOPIC, partition: 0, offset: '13' },
      ]);
    } finally {
      await service.onModuleDestroy();
    }
  });

  it('não confirma offset se PostgreSQL está indisponível', async () => {
    const { consumer, transaction, start, service } = fixture();
    try {
      transaction.mockRejectedValueOnce(new Error('PostgreSQL indisponível'));

      const handle = await start();
      await expect(handle(payload())).rejects.toThrow(
        'PostgreSQL indisponível',
      );

      expect(consumer.commitOffsets).not.toHaveBeenCalled();
    } finally {
      await service.onModuleDestroy();
    }
  });
});
