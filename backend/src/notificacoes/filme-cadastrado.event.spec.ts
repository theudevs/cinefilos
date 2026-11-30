import {
  buildFilmeCadastrado,
  parseFilmeCadastrado,
} from './filme-cadastrado.event';

const eventoV1 = {
  eventId: '9fc0e83f-31b3-4c5a-95ad-c38800448abc',
  type: 'filme.cadastrado',
  version: 1,
  occurredAt: '2026-11-17T20:00:00.000Z',
  data: { filmeId: 42, titulo: 'Filme de demonstração' },
};

describe('Contrato filme.cadastrado', () => {
  it('monta a mensagem v1 publicável a partir do registro do filme', () => {
    const evento = buildFilmeCadastrado({
      id: 42,
      titulo: 'Filme de demonstração',
      createdAt: new Date('2026-11-17T17:00:00.000-03:00'),
    });
    expect(evento.eventId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(evento).toEqual({ ...eventoV1, eventId: evento.eventId });
    expect(parseFilmeCadastrado(evento)).toEqual(evento);
  });

  it('reconhece o contrato v1 com data UTC sem milissegundos', () => {
    const evento = { ...eventoV1, occurredAt: '2026-11-17T20:00:00Z' };

    expect(parseFilmeCadastrado(evento)).toEqual(evento);
  });

  it.each([
    ['versão desconhecida', { version: 2 }],
    ['tipo desconhecido', { type: 'filme.atualizado' }],
    ['UUID incorreto', { eventId: '42' }],
    ['data UTC inexistente', { occurredAt: '2026-02-30T20:00:00Z' }],
    ['data sem indicação de UTC', { occurredAt: '2026-11-17T20:00:00' }],
    ['identificador inválido', { data: { filmeId: -1, titulo: 'Filme' } }],
    [
      'identificador fora do intervalo do banco',
      { data: { filmeId: 2_147_483_648, titulo: 'Filme' } },
    ],
    ['título ausente', { data: { filmeId: 42 } }],
    [
      'título com caractere nulo',
      { data: { filmeId: 42, titulo: 'Filme\u0000Kafka' } },
    ],
  ])('rejeita %s', (_caso, campos) => {
    expect(parseFilmeCadastrado({ ...eventoV1, ...campos })).toBeNull();
  });
});
