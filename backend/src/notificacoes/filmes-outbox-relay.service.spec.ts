import { jest } from '@jest/globals';
import type { Kafka, Producer } from 'kafkajs';
import type { FilmeOutbox, Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { FILMES_TOPIC } from './filme-cadastrado.event';
import { FilmesOutboxRelayService } from './filmes-outbox-relay.service';

const now = new Date('2026-11-17T20:00:00.000Z');
const eventId = '9fc0e83f-31b3-4c5a-95ad-c38800448abc';
const event: FilmeOutbox = {
  eventId,
  filmeId: 42,
  tipo: 'filme.cadastrado',
  versao: 1,
  payload: {
    eventId,
    type: 'filme.cadastrado',
    version: 1,
    occurredAt: now.toISOString(),
    data: { filmeId: 42, titulo: 'Filme' },
  },
  criadoEm: now,
  publicadoEm: null,
  tentativas: 0,
  proximaTentativaEm: now,
  leaseAte: new Date(now.getTime() - 1),
  leaseId: '665bde27-f8a6-4b19-8d6e-b715153080e5',
};

function fixture() {
  const send = jest
    .fn<Producer['send']>()
    .mockResolvedValue([
      { topicName: FILMES_TOPIC, partition: 0, errorCode: 0, baseOffset: '7' },
    ]);
  const connect = jest.fn<Producer['connect']>().mockResolvedValue(undefined);
  const disconnect = jest
    .fn<Producer['disconnect']>()
    .mockResolvedValue(undefined);
  const findMany = jest
    .fn<(args: Prisma.FilmeOutboxFindManyArgs) => Promise<FilmeOutbox[]>>()
    .mockResolvedValue([event]);
  const updateMany = jest
    .fn<
      (args: Prisma.FilmeOutboxUpdateManyArgs) => Promise<{ count: number }>
    >()
    .mockResolvedValue({ count: 1 });
  const prisma = { filmeOutbox: { findMany, updateMany } };
  const kafka = { producer: () => ({ send, connect, disconnect }) };
  const relay = new FilmesOutboxRelayService(
    prisma as unknown as PrismaService,
    kafka as unknown as Kafka,
  );

  return { relay, send, connect, findMany, updateMany };
}

describe('FilmesOutboxRelayService', () => {
  beforeEach(() => jest.useFakeTimers({ now }));
  afterEach(() => jest.useRealTimers());

  it('recolhe lease expirado e marca publicação somente após ACK', async () => {
    const { relay, send, updateMany } = fixture();
    send.mockImplementationOnce(() => {
      expect(updateMany).toHaveBeenCalledTimes(1);
      return Promise.resolve([
        {
          topicName: FILMES_TOPIC,
          partition: 0,
          errorCode: 0,
          baseOffset: '7',
        },
      ]);
    });

    await relay.publishPending();

    const [[claim], [published]] = updateMany.mock.calls;
    expect(claim.where).toMatchObject({
      eventId,
      publicadoEm: null,
      OR: [{ leaseAte: null }, { leaseAte: { lte: now } }],
    });
    expect(claim.data.leaseId).not.toBe(event.leaseId);
    expect(published.where).toEqual({
      eventId,
      leaseId: claim.data.leaseId,
      publicadoEm: null,
    });
    expect(published.data).toMatchObject({
      publicadoEm: now,
      leaseId: null,
      leaseAte: null,
    });
    expect(send).toHaveBeenCalledWith({
      topic: FILMES_TOPIC,
      messages: [{ key: '42', value: JSON.stringify(event.payload) }],
      acks: -1,
    });
  });

  it('não envia se outro relé obteve o lease', async () => {
    const { relay, send, updateMany } = fixture();
    updateMany.mockResolvedValueOnce({ count: 0 });

    await relay.publishPending();

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });

  it('reagenda sem confirmar se a conexão falha e depois envia o mesmo evento', async () => {
    const { relay, connect, send, updateMany } = fixture();
    connect.mockRejectedValueOnce(new Error('broker offline'));

    await relay.publishPending();
    expect(send).not.toHaveBeenCalled();
    const [, [retry]] = updateMany.mock.calls;
    expect(retry.data).not.toHaveProperty('publicadoEm');
    expect(retry.data).toMatchObject({ leaseId: null, leaseAte: null });
    expect(retry.data.proximaTentativaEm).toBeInstanceOf(Date);
    expect(
      Number(retry.data.proximaTentativaEm) - now.getTime(),
    ).toBeGreaterThanOrEqual(1_000);

    jest.setSystemTime(new Date(now.getTime() + 2_000));
    await relay.publishPending();

    expect(send).toHaveBeenCalledWith({
      topic: FILMES_TOPIC,
      messages: [{ key: '42', value: JSON.stringify(event.payload) }],
      acks: -1,
    });
    expect(updateMany.mock.calls[3][0].data).toHaveProperty('publicadoEm');
  });

  it('não confirma com resposta de publicação vazia', async () => {
    const { relay, send, updateMany } = fixture();
    send.mockResolvedValueOnce([]);

    await relay.publishPending();

    expect(updateMany.mock.calls[1][0].data).not.toHaveProperty('publicadoEm');
  });
});
