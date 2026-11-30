import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Network from 'expo-network';
import { useAuth } from '../auth/AuthProvider';
import { listMovieNotifications } from '../api/notificacoes';
import { MovieNotificationsProvider, useMovieNotifications } from './MovieNotificationsProvider';

jest.mock('../auth/AuthProvider', () => ({ useAuth: jest.fn() }));
jest.mock('../api/notificacoes', () => ({ listMovieNotifications: jest.fn() }));
jest.mock('expo-network', () => ({ getNetworkStateAsync: jest.fn(), addNetworkStateListener: jest.fn() }));

function Probe() {
  const feed = useMovieNotifications();
  return <>
    <Text>{feed.items.map((item) => item.titulo).join(', ')}</Text>
    <Text>{feed.notice?.titulo ?? 'Sem aviso'}</Text>
    <Text>{feed.hasOlder ? 'Histórico disponível' : 'Fim do histórico'}</Text>
    <Pressable accessibilityLabel="Atualizar novidades" onPress={() => void feed.refresh()} />
    <Pressable accessibilityLabel="Carregar histórico" onPress={() => void feed.loadOlder()} />
    <Pressable accessibilityLabel="Dispensar aviso" onPress={feed.dismissNotice} />
  </>;
}

const event = (id: string, title: string, cursor: string) => ({
  eventId: id, filmeId: Number(id), titulo: title,
  ocorridoEm: '2026-11-18T12:00:00.000Z', cursor,
});

describe('notificações de filmes no aplicativo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAuth).mockReturnValue({ session: { token: 'teste' } } as ReturnType<typeof useAuth>);
    jest.mocked(Network.getNetworkStateAsync).mockResolvedValue({ isConnected: true, isInternetReachable: true });
    jest.mocked(Network.addNetworkStateListener).mockReturnValue({ remove: jest.fn() });
  });

  it('carrega histórico sem aviso e mostra apenas evento novo, sem repetir aviso no replay', async () => {
    jest.mocked(listMovieNotifications)
      .mockResolvedValueOnce({ itens: [event('1', 'Histórico', 'MQ')], ultimoCursor: 'MQ', maisAntigos: false, temMais: false })
      .mockResolvedValueOnce({ itens: [event('2', 'Estreia', 'Mg')], ultimoCursor: 'Mg', maisAntigos: false, temMais: false })
      .mockResolvedValueOnce({ itens: [event('2', 'Estreia', 'Mg')], ultimoCursor: 'Mg', maisAntigos: false, temMais: false });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(screen.getByText('Histórico')).toBeTruthy());
    expect(screen.getByText('Sem aviso')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(screen.getByText('Estreia')).toBeTruthy());
    expect(screen.getByText('Estreia, Histórico')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Dispensar aviso'));
    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(3));
    expect(screen.getByText('Sem aviso')).toBeTruthy();
    expect(screen.getByText('Estreia, Histórico')).toBeTruthy();
    expect(listMovieNotifications).toHaveBeenLastCalledWith('teste', { depoisDe: 'Mg' });
    screen.unmount();
  });

  it('consulta incrementos desde o início quando o histórico inicial está vazio', async () => {
    jest.mocked(listMovieNotifications)
      .mockResolvedValueOnce({ itens: [], ultimoCursor: '', maisAntigos: false, temMais: false })
      .mockResolvedValueOnce({ itens: [event('3', 'Novo', 'Mw')], ultimoCursor: 'Mw', maisAntigos: false, temMais: false });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(1));
    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(screen.getAllByText('Novo')).toHaveLength(2));
    expect(listMovieNotifications).toHaveBeenLastCalledWith('teste', { depoisDe: '' });
    screen.unmount();
  });

  it('usa o cursor do item mais antigo e drena todas as páginas incrementais', async () => {
    jest.mocked(listMovieNotifications)
      .mockResolvedValueOnce({ itens: [event('5', 'Atual', 'NQ'), event('4', 'Anterior', 'NA')], ultimoCursor: 'NQ', maisAntigos: true, temMais: false })
      .mockResolvedValueOnce({ itens: [event('3', 'Antigo', 'Mw')], ultimoCursor: 'Mw', maisAntigos: false, temMais: false })
      .mockResolvedValueOnce({ itens: [event('6', 'Novo A', 'Ng')], ultimoCursor: 'Ng', maisAntigos: false, temMais: true })
      .mockResolvedValueOnce({ itens: [event('7', 'Novo B', 'Nw')], ultimoCursor: 'Nw', maisAntigos: false, temMais: false });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(screen.getByText('Histórico disponível')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Carregar histórico'));
    await waitFor(() => expect(screen.getByText('Fim do histórico')).toBeTruthy());
    expect(listMovieNotifications).toHaveBeenNthCalledWith(2, 'teste', { antesDe: 'NA' });
    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(4));
    expect(listMovieNotifications).toHaveBeenNthCalledWith(3, 'teste', { depoisDe: 'NQ' });
    expect(listMovieNotifications).toHaveBeenNthCalledWith(4, 'teste', { depoisDe: 'Ng' });
    expect(screen.getByText('Novo B, Novo A, Atual, Anterior, Antigo')).toBeTruthy();
    screen.unmount();
  });

  it('confirma um lote cheio e continua do cursor salvo na próxima consulta', async () => {
    jest.mocked(listMovieNotifications).mockImplementation(async (_token, query) => {
      if (!query?.depoisDe) return {
        itens: [event('1', 'Histórico', '1')], ultimoCursor: '1', maisAntigos: false, temMais: false,
      };
      const next = Number(query.depoisDe) + 1;
      return {
        itens: [event(String(next), `Novo ${next}`, String(next))],
        ultimoCursor: String(next), maisAntigos: false, temMais: next < 102,
      };
    });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(screen.getByText('Histórico')).toBeTruthy());

    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(screen.getByText('Novo 101')).toBeTruthy());
    expect(listMovieNotifications).toHaveBeenCalledTimes(101);
    expect(screen.getByText(/^Novo 101, Novo 100,.*Novo 2, Histórico$/)).toBeTruthy();
    expect(screen.getByText('Novo 101')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Atualizar novidades'));
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(102));
    expect(listMovieNotifications).toHaveBeenLastCalledWith('teste', { depoisDe: '101' });
    expect(screen.getByText('Novo 102')).toBeTruthy();
    expect(screen.getByText(/^Novo 102, Novo 101,.*Histórico$/)).toBeTruthy();
    screen.unmount();
  });

  it('consulta imediatamente quando a conexão volta com o app em primeiro plano', async () => {
    jest.mocked(Network.getNetworkStateAsync).mockResolvedValue({ isConnected: false, isInternetReachable: false });
    jest.mocked(listMovieNotifications)
      .mockRejectedValueOnce(new Error('Sem conexão'))
      .mockResolvedValueOnce({ itens: [event('8', 'Recuperado', 'OA')], ultimoCursor: 'OA', maisAntigos: false, temMais: false });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(1));
    await act(async () => { await Promise.resolve(); });

    const onNetworkChange = jest.mocked(Network.addNetworkStateListener).mock.calls[0][0];
    act(() => onNetworkChange({ isConnected: true, isInternetReachable: true }));
    await waitFor(() => expect(screen.getByText('Recuperado')).toBeTruthy());
    expect(listMovieNotifications).toHaveBeenCalledTimes(2);

    act(() => onNetworkChange({ isConnected: true, isInternetReachable: true }));
    expect(listMovieNotifications).toHaveBeenCalledTimes(2);
    screen.unmount();
    expect(jest.mocked(Network.addNetworkStateListener).mock.results[0].value.remove).toHaveBeenCalled();
  });

  it('consulta a API local quando o Wi-Fi volta sem acesso à internet externa', async () => {
    jest.mocked(Network.getNetworkStateAsync).mockResolvedValue({ isConnected: false, isInternetReachable: false });
    jest.mocked(listMovieNotifications)
      .mockRejectedValueOnce(new Error('Sem conexão'))
      .mockResolvedValueOnce({ itens: [event('9', 'Rede local', 'OQ')], ultimoCursor: 'OQ', maisAntigos: false, temMais: false });
    const screen = render(<MovieNotificationsProvider><Probe /></MovieNotificationsProvider>);
    await waitFor(() => expect(listMovieNotifications).toHaveBeenCalledTimes(1));
    await act(async () => { await Promise.resolve(); });

    const onNetworkChange = jest.mocked(Network.addNetworkStateListener).mock.calls[0][0];
    act(() => onNetworkChange({ isConnected: true, isInternetReachable: false }));
    await waitFor(() => expect(screen.getByText('Rede local')).toBeTruthy());
    expect(listMovieNotifications).toHaveBeenCalledTimes(2);
    screen.unmount();
  });
});
