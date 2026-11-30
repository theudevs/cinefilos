import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { useMovieNotifications } from '../notifications/MovieNotificationsProvider';
import { MovieNotice } from './MovieNotice';

jest.mock('../notifications/MovieNotificationsProvider', () => ({ useMovieNotifications: jest.fn() }));

describe('aviso interno de novo filme', () => {
  it('abre o detalhe do filme e dispensa o aviso acessível', () => {
    const dismissNotice = jest.fn();
    const onSelectFilm = jest.fn();
    jest.mocked(useMovieNotifications).mockReturnValue({
      items: [], loading: false, error: '', hasOlder: false,
      notice: { eventId: 'e1', filmeId: 42, titulo: 'Estreia', ocorridoEm: '2026-11-18T12:00:00.000Z', cursor: 'MA' },
      dismissNotice, refresh: jest.fn(), loadOlder: jest.fn(),
    });
    const screen = render(<MovieNotice onSelectFilm={onSelectFilm} />);
    fireEvent.press(screen.getByLabelText('Novo filme: Estreia. Abrir detalhes.'));
    expect(onSelectFilm).toHaveBeenCalledWith(42);
    expect(dismissNotice).toHaveBeenCalledTimes(1);
  });
});
