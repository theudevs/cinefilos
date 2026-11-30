import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { GeneroFilme, TipoProduto } from '../src/generated/prisma/enums';
import { PrismaExceptionFilter } from '../src/prisma/prisma-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

type SessaoListItem = { id: number; diaExibicao?: string };
type ProdutoListItem = { id: number };

describe('Catálogo mobile (e2e isolado)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const url = process.env.DATABASE_URL;
    const expected = process.env.E2E_DATABASE_NAME;
    if (!url || !expected || process.env.E2E_ALLOW_DATABASE_WRITE !== 'true') {
      throw new Error(
        'E2E bloqueado: configure banco isolado e autorização de escrita.',
      );
    }
    const target = new URL(url);
    if (
      !['127.0.0.1', 'localhost'].includes(target.hostname) ||
      target.pathname.slice(1) !== expected
    ) {
      throw new Error('E2E bloqueado: banco de teste inesperado.');
    }

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();
    prisma = app.get(PrismaService);
    const identity = await prisma.$queryRaw<Array<{ database: string }>>`
      SELECT current_database() AS database
    `;
    if (identity[0]?.database !== expected) {
      throw new Error('E2E bloqueado: identidade do banco divergente.');
    }
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('T9 preserva lista legada e devolve só sessões futuras no dia do cinema', async () => {
    const suffix = randomUUID().slice(0, 8);
    const filme = await prisma.filme.create({
      data: {
        titulo: `Catálogo mobile ${suffix}`,
        sinopse: 'Fixture isolada',
        classificacao: 'L',
        duracao: 90,
        elenco: 'Teste',
        genero: GeneroFilme.DRAMA,
        dataInicioExibicao: new Date(Date.now() - 86_400_000),
        dataFinalExibicao: new Date(Date.now() + 86_400_000 * 14),
      },
    });
    const sala = await prisma.sala.create({
      data: {
        numero: 1_400_000_000 + Math.floor(Math.random() * 500_000_000),
        linhas: 1,
        colunas: 1,
        capacidade: 1,
        poltronas: { create: { codigo: 'A1' } },
      },
    });
    const now = new Date();
    const futura = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 7,
        1,
        30,
      ),
    );
    const passada = new Date(Date.now() - 86_400_000);
    const [sessaoPassada, sessaoFutura] = await Promise.all([
      prisma.sessao.create({
        data: {
          horarioExibicao: passada,
          valorInteira: 20,
          valorMeia: 10,
          filmeId: filme.id,
          salaId: sala.id,
        },
      }),
      prisma.sessao.create({
        data: {
          horarioExibicao: futura,
          valorInteira: 20,
          valorMeia: 10,
          filmeId: filme.id,
          salaId: sala.id,
        },
      }),
    ]);

    const legacy = await request(app.getHttpServer())
      .get('/sessoes')
      .query({ filmeId: filme.id })
      .expect(200);
    const legacyItems = legacy.body as SessaoListItem[];
    expect(legacyItems.map((item) => item.id)).toEqual([
      sessaoPassada.id,
      sessaoFutura.id,
    ]);
    expect(legacyItems[0]).not.toHaveProperty('diaExibicao');
    expect(legacyItems[1]).not.toHaveProperty('diaExibicao');

    const filtered = await request(app.getHttpServer())
      .get('/sessoes')
      .query({ filmeId: filme.id, disponiveis: 'true' })
      .expect(200);
    const filteredItems = filtered.body as SessaoListItem[];
    expect(filteredItems).toHaveLength(1);
    expect(filteredItems[0]).toMatchObject({
      id: sessaoFutura.id,
      diaExibicao: new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(futura),
    });
    expect(filteredItems[0].diaExibicao).not.toBe(
      futura.toISOString().slice(0, 10),
    );
  });

  it('T10 filtra produtos ativos e preserva a lista legada', async () => {
    const suffix = randomUUID().slice(0, 8);
    const [ativo, inativo] = await Promise.all([
      prisma.produto.create({
        data: {
          nome: `Combo ativo ${suffix}`,
          descricao: 'Fixture isolada',
          tipo: TipoProduto.COMBO,
          valorUnitario: 8.5,
          ativo: true,
        },
      }),
      prisma.produto.create({
        data: {
          nome: `Combo inativo ${suffix}`,
          descricao: 'Fixture isolada',
          tipo: TipoProduto.COMBO,
          valorUnitario: 8.5,
          ativo: false,
        },
      }),
    ]);
    const legacy = await request(app.getHttpServer())
      .get('/produtos')
      .expect(200);
    const legacyItems = legacy.body as ProdutoListItem[];
    expect(legacyItems.map((item) => item.id)).toContain(ativo.id);
    expect(legacyItems.map((item) => item.id)).toContain(inativo.id);

    const filtered = await request(app.getHttpServer())
      .get('/produtos?ativo=true')
      .expect(200);
    const filteredItems = filtered.body as ProdutoListItem[];
    expect(filteredItems.map((item) => item.id)).toContain(ativo.id);
    expect(filteredItems.map((item) => item.id)).not.toContain(inativo.id);
    await request(app.getHttpServer()).get('/produtos?ativo=false').expect(400);
  });
});
