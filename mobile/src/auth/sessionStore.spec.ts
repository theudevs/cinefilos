import * as SecureStore from 'expo-secure-store';
import { clearSession, loadSession, saveSession, type Session } from './sessionStore';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));

const session: Session = {
  token: 'header.payload.signature',
  user: { id: 7, name: 'Cliente', email: 'cliente@example.com', profile: 'USER' },
};

describe('armazenamento da sessão', () => {
  beforeEach(() => jest.clearAllMocks());

  it('grava, lê e apaga no SecureStore', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(session));
    await saveSession(session);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('cinefilos.session.v1', JSON.stringify(session));
    await expect(loadSession()).resolves.toEqual(session);
    await clearSession();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('cinefilos.session.v1');
  });

  it('não restaura conteúdo inválido e propaga falha nativa da gravação', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('{não é JSON');
    await expect(loadSession()).resolves.toBeNull();
    jest.mocked(SecureStore.setItemAsync).mockRejectedValue(new Error('native'));
    await expect(saveSession(session)).rejects.toThrow('native');
  });
});
