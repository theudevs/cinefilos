import { request } from './http';

export type MovieNotification = {
  eventId: string; filmeId: number; titulo: string; ocorridoEm: string; cursor: string;
};
export type NotificationPage = {
  itens: MovieNotification[]; ultimoCursor: string;
  maisAntigos: boolean; temMais: boolean;
};

export function listMovieNotifications(token: string, query: { depoisDe?: string; antesDe?: string } = {}) {
  if (query.depoisDe !== undefined && query.antesDe !== undefined) throw new Error('Use apenas uma direção de paginação.');
  const cursor = query.depoisDe !== undefined ? `?depoisDe=${encodeURIComponent(query.depoisDe)}`
    : query.antesDe !== undefined ? `?antesDe=${encodeURIComponent(query.antesDe)}` : '';
  return request<NotificationPage>(`/notificacoes/filmes${cursor}`, { token, protected: true });
}
