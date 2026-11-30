import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { jest } from '@jest/globals';
import { ProdutosService } from './produtos.service';

describe('ProdutosService', () => {
  let service: ProdutosService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProdutosService, { provide: PrismaService, useValue: {} }],
    }).compile();

    service = module.get<ProdutosService>(ProdutosService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('filtra ativos somente quando solicitado', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new ProdutosService({
      produto: { findMany },
    } as unknown as PrismaService);
    await service.findAll(true);
    await service.findAll();
    expect(findMany).toHaveBeenNthCalledWith(1, {
      where: { ativo: true },
      orderBy: { nome: 'asc' },
    });
    expect(findMany).toHaveBeenNthCalledWith(2, {
      where: undefined,
      orderBy: { nome: 'asc' },
    });
  });
});
