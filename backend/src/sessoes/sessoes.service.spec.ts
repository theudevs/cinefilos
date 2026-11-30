import { jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service';
import { SessoesService } from './sessoes.service';

describe('SessoesService', () => {
  it('filtra horários futuros e devolve o dia civil do cinema', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([
        { id: 1, horarioExibicao: new Date('2026-11-18T01:30:00.000Z') },
      ]);
    const service = new SessoesService({
      sessao: { findMany },
    } as unknown as PrismaService);
    const result = await service.findAll({ filmeId: 2, disponiveis: 'true' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          filmeId: 2,
          horarioExibicao: { gt: expect.any(Date) as Date },
        },
      }),
    );
    expect(result).toEqual([
      {
        id: 1,
        horarioExibicao: new Date('2026-11-18T01:30:00.000Z'),
        diaExibicao: '2026-11-17',
      },
    ]);
  });

  it('mantém resposta legada sem filtro de disponíveis', async () => {
    const sessions = [{ id: 1, horarioExibicao: new Date('2020-01-01') }];
    const findMany = jest.fn().mockResolvedValue(sessions);
    const service = new SessoesService({
      sessao: { findMany },
    } as unknown as PrismaService);
    await expect(service.findAll()).resolves.toBe(sessions);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { filmeId: undefined, horarioExibicao: undefined },
      }),
    );
  });

  it('calcula disponibilidade exclusivamente pelas ocupações ativas', async () => {
    const sessaoFindUnique = jest.fn().mockResolvedValue({
      id: 1,
      sala: {
        poltronas: [
          { id: 10, codigo: 'A1' },
          { id: 11, codigo: 'A2' },
        ],
      },
    });
    const ocupacaoFindMany = jest.fn().mockResolvedValue([{ poltronaId: 11 }]);
    const ingressoFindMany = jest.fn();
    const prisma = {
      sessao: { findUnique: sessaoFindUnique },
      ingresso: { findMany: ingressoFindMany },
      ocupacaoPoltrona: { findMany: ocupacaoFindMany },
    } as unknown as PrismaService;
    const service = new SessoesService(prisma);

    await expect(service.findPoltronas(1)).resolves.toEqual([
      { id: 10, codigo: 'A1', disponivel: true },
      { id: 11, codigo: 'A2', disponivel: false },
    ]);
    expect(ocupacaoFindMany).toHaveBeenCalledWith({
      where: { sessaoId: 1 },
      select: { poltronaId: true },
    });
    expect(ingressoFindMany).not.toHaveBeenCalled();
  });
});
