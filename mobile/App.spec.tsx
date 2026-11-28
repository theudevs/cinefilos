import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import App from './App';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

describe('navegação pública e protegida', () => {
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://10.0.2.2:3000';
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    jest.mocked(SecureStore.setItemAsync).mockResolvedValue(undefined);
    jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue(undefined);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
    jest.clearAllMocks();
  });

  it('retoma o destino Pedidos após login e remove as rotas privadas no logout', async () => {
    const token = `header.${btoa(JSON.stringify({ exp: 1_900_000_000 }))}.signature`;
    global.fetch = jest.fn().mockImplementation(async (url: string) => ({
      ok: true, headers: { get: () => 'application/json' },
      json: async () => url.endsWith('/auth/login')
        ? { access_token: token, user: { id: 1, name: 'Ana', email: 'ana@example.com', profile: 'USER' } }
        : [],
    }));
    const screen = render(<App />);
    await waitFor(() => expect(screen.getByText('Filmes em cartaz')).toBeTruthy());
    fireEvent.press(screen.getByText('Meus pedidos'));
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeTruthy());
    fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@example.com');
    fireEvent.changeText(screen.getByLabelText('Senha'), 'senha');
    fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByText('Você ainda não tem pedidos.')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Aba Conta'));
    fireEvent.press(screen.getByText('Sair'));
    await waitFor(() => expect(screen.getByText('Filmes em cartaz')).toBeTruthy());
    expect(screen.queryByText('Minha conta')).toBeNull();
  });
});
