import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service';
import { NotificacoesController } from './notificacoes.controller';

const item = (offset: number) => ({
  eventId: `00000000-0000-4000-8000-${String(offset).padStart(12, '0')}`,
  filmeId: offset,
  titulo: `Filme ${offset}`,
  ocorridoEm: new Date('2026-11-17T12:00:00Z'),
  offset: BigInt(offset),
});
const cursor = (offset: number) =>
  Buffer.from(String(offset)).toString('base64url');

describe('NotificacoesController', () => {
  const findMany = jest.fn<() => Promise<ReturnType<typeof item>[]>>();
  const controller = new NotificacoesController({
    filmeNotificacao: { findMany },
  } as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('lista os 20 mais recentes, sem serializar BigInt bruto', async () => {
    findMany.mockResolvedValue(
      Array.from({ length: 21 }, (_, index) => item(25 - index)),
    );
    const response = await controller.filmes();
    expect(response.itens).toHaveLength(20);
    expect(response.itens[0]).toMatchObject({
      filmeId: 25,
      cursor: cursor(25),
    });
    expect(response.itens.at(-1)).toMatchObject({ filmeId: 6 });
    expect(response.ultimoCursor).toBe(cursor(25));
    expect(response.maisAntigos).toBe(true);
    expect(JSON.stringify(response)).not.toContain('offset');
    expect(findMany).toHaveBeenCalledWith({
      where: undefined,
      orderBy: { offset: 'desc' },
      take: 21,
    });
  });

  it('drena incrementos em ordem crescente a partir do marcador vazio', async () => {
    findMany.mockResolvedValue(
      Array.from({ length: 21 }, (_, index) => item(index)),
    );
    const initial = await controller.filmes(undefined, '');
    expect(initial.itens[0].filmeId).toBe(0);
    expect(initial.itens.at(-1)?.filmeId).toBe(19);
    expect(initial.ultimoCursor).toBe(cursor(19));
    expect(initial.temMais).toBe(true);
    expect(findMany).toHaveBeenCalledWith({
      where: undefined,
      orderBy: { offset: 'asc' },
      take: 21,
    });
    findMany.mockResolvedValue([item(20)]);
    const next = await controller.filmes(undefined, initial.ultimoCursor);
    expect(next.itens).toHaveLength(1);
    expect(next.ultimoCursor).toBe(cursor(20));
    expect(findMany).toHaveBeenLastCalledWith({
      where: { offset: { gt: 19n } },
      orderBy: { offset: 'asc' },
      take: 21,
    });
  });

  it('busca histórico anterior sem incluir a âncora', async () => {
    findMany.mockResolvedValue([item(4), item(3)]);
    const response = await controller.filmes(cursor(5));
    expect(response.itens.map((entry) => entry.filmeId)).toEqual([4, 3]);
    expect(findMany).toHaveBeenCalledWith({
      where: { offset: { lt: 5n } },
      orderBy: { offset: 'desc' },
      take: 21,
    });
  });

  it('rejeita cursores inválidos e combinação dos dois sentidos', async () => {
    await expect(
      controller.filmes(cursor(1), cursor(2)),
    ).rejects.toBeInstanceOf(BadRequestException);
    for (const value of [
      '',
      '!!!',
      Buffer.from('01').toString('base64url'),
      cursor(-1),
      cursor(Number.MAX_SAFE_INTEGER) + '=',
    ]) {
      await expect(controller.filmes(value)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
    expect(findMany).not.toHaveBeenCalled();
  });
});
