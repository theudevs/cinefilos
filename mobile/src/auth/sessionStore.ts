import * as SecureStore from 'expo-secure-store';

const KEY = 'cinefilos.session.v1';

export type SessionUser = {
  id: number;
  name: string | null;
  email: string;
  profile: 'USER' | 'ADMIN';
};

export type Session = { token: string; user: SessionUser };

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<Session>;
  const user = session.user as Partial<SessionUser> | undefined;
  return typeof session.token === 'string' && session.token.length > 0 &&
    !!user && typeof user.id === 'number' && (typeof user.name === 'string' || user.name === null) &&
    typeof user.email === 'string' && (user.profile === 'USER' || user.profile === 'ADMIN');
}

export async function saveSession(session: Session): Promise<void> {
  if (!isSession(session)) throw new Error('Sessão inválida.');
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
}

export async function loadSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return isSession(value) ? value : null;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}
