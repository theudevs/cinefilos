import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaExceptionFilter } from '../src/prisma/prisma-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Cadastro público para mobile (e2e isolado)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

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
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('C01 cadastro válido retorna 201 com USER sem senha; duplicata retorna 409', async () => {
    const email = `mobile-auth-${Date.now()}-${process.pid}@example.invalid`;
    const payload = {
      name: 'Cliente de teste',
      email,
      password: 'senha-e2e-123',
      profile: 'ADMIN',
    };
    const first = await request(app.getHttpServer())
      .post('/users')
      .send(payload)
      .expect(201);
    expect(first.body).toMatchObject({
      email,
      name: payload.name,
      profile: 'USER',
    });
    expect(first.body).not.toHaveProperty('password');
    await request(app.getHttpServer()).post('/users').send(payload).expect(409);
  });
});
