import { randomUUID } from 'node:crypto';

export const FILMES_TOPIC = 'cinefilos.filmes.v1';
export const FILME_CADASTRADO = 'filme.cadastrado';
const VERSAO = 1;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DATA_UTC = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/;

export type FilmeCadastradoEvent = {
  eventId: string;
  type: typeof FILME_CADASTRADO;
  version: typeof VERSAO;
  occurredAt: string;
  data: { filmeId: number; titulo: string };
};

export function buildFilmeCadastrado(filme: {
  id: number;
  titulo: string;
  createdAt: Date;
}): FilmeCadastradoEvent {
  return {
    eventId: randomUUID(),
    type: FILME_CADASTRADO,
    version: VERSAO,
    occurredAt: filme.createdAt.toISOString(),
    data: { filmeId: filme.id, titulo: filme.titulo },
  };
}

export function parseFilmeCadastrado(
  input: unknown,
): FilmeCadastradoEvent | null {
  if (!input || typeof input !== 'object') return null;

  const { eventId, type, version, occurredAt, data } = input as Record<
    string,
    unknown
  >;
  if (
    typeof eventId !== 'string' ||
    !UUID.test(eventId) ||
    type !== FILME_CADASTRADO ||
    version !== VERSAO ||
    typeof occurredAt !== 'string' ||
    !isDataUtc(occurredAt) ||
    !data ||
    typeof data !== 'object' ||
    !('filmeId' in data) ||
    !('titulo' in data)
  ) {
    return null;
  }

  const { filmeId, titulo } = data;
  if (
    typeof filmeId !== 'number' ||
    !Number.isInteger(filmeId) ||
    filmeId < 1 ||
    filmeId > 2_147_483_647 ||
    typeof titulo !== 'string' ||
    titulo.length === 0 ||
    titulo.includes('\u0000')
  ) {
    return null;
  }

  return { eventId, type, version, occurredAt, data: { filmeId, titulo } };
}

function isDataUtc(value: string): boolean {
  const match = DATA_UTC.exec(value);
  if (!match) return false;

  const [, segundos, fracao = ''] = match;
  const normalized = segundos + '.' + fracao.padEnd(3, '0') + 'Z';
  const data = new Date(normalized);
  return Number.isFinite(data.getTime()) && data.toISOString() === normalized;
}
