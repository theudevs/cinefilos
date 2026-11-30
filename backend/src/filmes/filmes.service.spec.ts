import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { GeneroFilme } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFilmeDto } from './dto/create-filme.dto';
import { FilmesService } from './filmes.service';

const createFilmeDto: CreateFilmeDto = {
  titulo: 'Filme de demonstração',
  sinopse: 'Sinopse de um filme de demonstração.',
  classificacao: '12 anos',
  duracao: 120,
  elenco: 'Elenco de demonstração',
  genero: GeneroFilme.DRAMA,
  dataInicioExibicao: new Date('2026-11-18T00:00:00.000Z'),
  dataFinalExibicao: new Date('2026-12-18T00:00:00.000Z'),
};
const filme = {
  ...createFilmeDto,
  id: 42,
  createdAt: new Date('2026-11-17T20:00:00.000Z'),
  updatedAt: new Date('2026-11-17T20:00:00.000Z'),
  cartazUrl: null,
};

describe('FilmesService', () => {
  let service: FilmesService;
  const tx = {
    filme: {
      create:
        jest.fn<(args: { data: CreateFilmeDto }) => Promise<typeof filme>>(),
    },
    filmeOutbox: {
      create: jest.fn<(args: { data: { eventId: string } }) => Promise<void>>(),
    },
  };
  const prisma = {
    $transaction: jest.fn(
      (work: (client: typeof tx) => Promise<typeof filme>) => work(tx),
    ),
    filme: {
      update: jest.fn<() => Promise<typeof filme>>(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    tx.filme.create.mockResolvedValue(filme);
    tx.filmeOutbox.create.mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      providers: [FilmesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<FilmesService>(FilmesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('registra filme e evento pela transação e retorna o filme', async () => {
    await expect(service.create(createFilmeDto)).resolves.toEqual(filme);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.filme.create).toHaveBeenCalledWith({ data: createFilmeDto });
    expect(tx.filmeOutbox.create).toHaveBeenCalledTimes(1);
    const { eventId } = tx.filmeOutbox.create.mock.calls[0][0].data;
    expect(eventId).toMatch(/^[0-9a-f-]{36}$/);
    expect(tx.filmeOutbox.create).toHaveBeenCalledWith({
      data: {
        eventId,
        filmeId: filme.id,
        tipo: 'filme.cadastrado',
        versao: 1,
        payload: {
          eventId,
          type: 'filme.cadastrado',
          version: 1,
          occurredAt: '2026-11-17T20:00:00.000Z',
          data: { filmeId: filme.id, titulo: filme.titulo },
        },
      },
    });
  });

  it('rejeita o cadastro se a gravação da outbox falhar', async () => {
    const erro = new Error('Outbox indisponível');
    tx.filmeOutbox.create.mockRejectedValueOnce(erro);

    await expect(service.create(createFilmeDto)).rejects.toBe(erro);
  });

  it('não escreve um evento se o cadastro falhar', async () => {
    const erro = new Error('Filme inválido');
    tx.filme.create.mockRejectedValueOnce(erro);

    await expect(service.create(createFilmeDto)).rejects.toBe(erro);
    expect(tx.filmeOutbox.create).not.toHaveBeenCalled();
  });

  it('atualiza um filme sem gerar um evento de cadastro', async () => {
    const data = { titulo: 'Título atualizado' };
    prisma.filme.update.mockResolvedValueOnce({ ...filme, ...data });

    await expect(service.update(filme.id, data)).resolves.toEqual({
      ...filme,
      ...data,
    });
    expect(prisma.filme.update).toHaveBeenCalledWith({
      where: { id: filme.id },
      data,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.filmeOutbox.create).not.toHaveBeenCalled();
  });
});
