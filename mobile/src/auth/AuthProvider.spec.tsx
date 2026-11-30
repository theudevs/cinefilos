import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthProvider, useAuth } from './AuthProvider';
import { request } from '../api/http';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));

const user = { id: 1, name: 'Ana', email: 'ana@example.com', profile: 'USER' };
const token = `header.${btoa(JSON.stringify({ exp: 1_900_000_000 }))}.signature`;

function Probe() {
  const auth = useAuth();
  return <>
    <Text>{auth.ready ? auth.session?.user.name ?? 'Visitante' : 'Carregando'}</Text>
    <Pressable accessibilityLabel="Entrar" onPress={() => void auth.signIn('ana@example.com', 'senha').catch(() => undefined)} />
    <Pressable accessibilityLabel="Sair" onPress={() => void auth.signOut()} />
    <Pressable accessibilityLabel="Ler pedido" onPress={() => void request('/pedidos', { token: auth.session?.token, protected: true }).catch(() => undefined)} />
  </>;
}

describe('AuthProvider', () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_API_URL = 'http://10.0.2.2:3000';
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    jest.mocked(SecureStore.setItemAsync).mockResolvedValue(undefined);
    jest.mocked(SecureStore.deleteItemAsync).mockResolvedValue(undefined);
  });
  afterEach(() => {
    global.fetch = originalFetch;
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
  });

  it('restaura sessão válida e remove a credencial ao sair', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify({ token, user }));
    const screen = render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Sair'));
    await waitFor(() => expect(screen.getByText('Visitante')).toBeTruthy());
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });

  it('ignora login que termina depois da saída', async () => {
    let resolveResponse!: (value: unknown) => void;
    global.fetch = jest.fn().mockImplementation(() => new Promise((resolve) => { resolveResponse = resolve; }));
    const screen = render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('Visitante')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Entrar'));
    expect(global.fetch).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText('Sair'));
    await act(async () => {
      resolveResponse({
        ok: true, headers: { get: () => 'application/json' },
        json: async () => ({ access_token: token, user }),
      });
    });
    await waitFor(() => expect(screen.getByText('Visitante')).toBeTruthy());
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('encerra a sessão em 401 de recurso protegido', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify({ token, user }));
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 401, headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Não autorizado' }),
    });
    const screen = render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('Ana')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Ler pedido'));
    await waitFor(() => expect(screen.getByText('Visitante')).toBeTruthy());
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });

  it('descarta credencial expirada ao restaurar', async () => {
    const expired = `header.${btoa(JSON.stringify({ exp: 1 }))}.signature`;
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify({ token: expired, user }));
    const screen = render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('Visitante')).toBeTruthy());
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });
});
