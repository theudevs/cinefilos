import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import {
  GeneroFilme,
  MetodoPagamento,
  Profile,
  StatusPedido,
  TipoIngresso,
  TipoProduto,
} from '../src/generated/prisma/enums';
import { PrismaExceptionFilter } from '../src/prisma/prisma-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Contratos de compra mobile (e2e isolado)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;
  let otherToken: string;
  let sequence = 0;
  const base = 1_700_000_000 + (Date.now() % 100_000_000);

  beforeAll(async () => {
    const url = process.env.DATABASE_URL;
    const expected = process.env.E2E_DATABASE_NAME;
    if (!url || !expected || process.env.E2E_ALLOW_DATABASE_WRITE !== 'true') {
      throw new Error(
        'E2E bloqueado: configure banco de teste isolado e E2E_ALLOW_DATABASE_WRITE=true.',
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
    const identity = await prisma.$queryRaw<
      Array<{ database: string }>
    >`SELECT current_database() AS database`;
    if (identity[0]?.database !== expected)
      throw new Error('E2E bloqueado: identidade do banco divergente.');
    const hash = await bcrypt.hash('mobile-e2e-only', 4);
    const users = await Promise.all(
      [0, 1].map((index) =>
        prisma.user.create({
          data: {
            email: `mobile-pedido-${base}-${process.pid}-${index}@example.invalid`,
            password: hash,
            profile: Profile.USER,
          },
        }),
      ),
    );
    const login = async (email: string) => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password: 'mobile-e2e-only' })
        .expect(200);
      return (response.body as { access_token: string }).access_token;
    };
    [token, otherToken] = await Promise.all(
      users.map((user) => login(user.email)),
    );
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  async function fixture() {
    const number = base + ++sequence;
    const sala = await prisma.sala.create({
      data: {
        numero: number,
        linhas: 1,
        colunas: 1,
        capacidade: 1,
        poltronas: { create: { codigo: 'A1' } },
      },
      include: { poltronas: true },
    });
    const filme = await prisma.filme.create({
      data: {
        titulo: `Mobile e2e ${number}`,
        sinopse: 'Teste isolado',
        classificacao: 'L',
        duracao: 90,
        elenco: 'Teste',
        genero: GeneroFilme.DRAMA,
        dataInicioExibicao: new Date(Date.now() - 86_400_000),
        dataFinalExibicao: new Date(Date.now() + 86_400_000 * 7),
      },
    });
    const sessao = await prisma.sessao.create({
      data: {
        horarioExibicao: new Date(Date.now() + 86_400_000),
        valorInteira: 20,
        valorMeia: 10,
        filmeId: filme.id,
        salaId: sala.id,
      },
    });
    const combo = await prisma.produto.create({
      data: {
        nome: `Combo e2e ${number}`,
        descricao: 'Teste isolado',
        tipo: TipoProduto.COMBO,
        valorUnitario: 8.5,
        ativo: true,
      },
    });
    return { sessao, poltrona: sala.poltronas[0], combo };
  }

  function body(sessaoId: number, poltronaId: number, comboId: number) {
    return {
      ingressos: [{ sessaoId, poltronaId, tipo: TipoIngresso.INTEIRA }],
      produtos: [{ produtoId: comboId, quantidade: 2 }],
      metodoPagamento: MetodoPagamento.PIX,
    };
  }

  it('C21 C23 cotação não reserva e pedido PAGO persiste combo e valores do servidor', async () => {
    const { sessao, poltrona, combo } = await fixture();
    const payload = body(sessao.id, poltrona.id, combo.id);
    const quote = await request(app.getHttpServer())
      .post('/pedidos/cotacao')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);
    expect(quote.body).toMatchObject({
      valorTotal: '37.00',
      produtos: [{ quantidade: 2, valorUnitario: '8.50', subtotal: '17.00' }],
    });
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { sessaoId: sessao.id } }),
    ).toBe(0);
    const paid = await request(app.getHttpServer())
      .post('/pedidos/finalizar')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);
    expect(paid.body).toMatchObject({
      status: StatusPedido.PAGO,
      valorTotal: '37',
      produtos: [{ quantidade: 2, valorUnitario: '8.5', subtotal: '17' }],
    });
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { sessaoId: sessao.id } }),
    ).toBe(1);
  });

  it('C16 bloqueia ambas as rotas no início sem gravar pedido ou ocupação', async () => {
    const { sessao, poltrona, combo } = await fixture();
    await prisma.sessao.update({
      where: { id: sessao.id },
      data: { horarioExibicao: new Date(Date.now() - 1000) },
    });
    const payload = body(sessao.id, poltrona.id, combo.id);
    for (const path of ['/pedidos', '/pedidos/finalizar']) {
      const response = await request(app.getHttpServer())
        .post(path)
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(409);
      expect(response.body).toMatchObject({ code: 'SESSAO_INICIADA' });
    }
    expect(
      await prisma.ingresso.count({ where: { sessaoId: sessao.id } }),
    ).toBe(0);
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { sessaoId: sessao.id } }),
    ).toBe(0);
  });

  it('C24 C25 C26 C27 reserva pertence ao titular; pagamento e cancelamento preservam regras', async () => {
    const first = await fixture();
    const opened = await request(app.getHttpServer())
      .post('/pedidos')
      .set('Authorization', `Bearer ${token}`)
      .send(body(first.sessao.id, first.poltrona.id, first.combo.id))
      .expect(201);
    const orderId = (opened.body as { id: number }).id;
    expect(opened.body).toMatchObject({ status: StatusPedido.ABERTO });
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { pedidoId: orderId } }),
    ).toBe(1);
    const other = await request(app.getHttpServer())
      .get('/pedidos')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);
    expect(
      (other.body as Array<{ id: number }>).some(
        (order) => order.id === orderId,
      ),
    ).toBe(false);
    await request(app.getHttpServer())
      .patch(`/pedidos/${orderId}/pagar`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/pedidos/${orderId}/pagar`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { pedidoId: orderId } }),
    ).toBe(1);

    const second = await fixture();
    const canceled = await request(app.getHttpServer())
      .post('/pedidos')
      .set('Authorization', `Bearer ${token}`)
      .send(body(second.sessao.id, second.poltrona.id, second.combo.id))
      .expect(201);
    const canceledId = (canceled.body as { id: number }).id;
    await request(app.getHttpServer())
      .delete(`/pedidos/${canceledId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(
      await prisma.ocupacaoPoltrona.count({ where: { pedidoId: canceledId } }),
    ).toBe(0);
    expect(
      await prisma.ingresso.count({ where: { pedidoId: canceledId } }),
    ).toBe(1);
  });
});
