import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { request, setUnauthorizedHandler } from '../api/http';
import { clearSession, loadSession, saveSession, type Session, type SessionUser } from './sessionStore';
import { isUnexpiredJwt } from './tokenExpiry';

export type ProtectedDestination =
  | { screen: 'Pedidos' | 'Novidades' | 'Conta' }
  | { screen: 'Ingressos'; sessaoId: number };

type AuthValue = {
  ready: boolean;
  session: Session | null;
  pendingDestination: ProtectedDestination | null;
  requestDestination: (destination: ProtectedDestination) => boolean;
  consumeDestination: () => ProtectedDestination | null;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [pendingDestination, setPendingDestination] = useState<ProtectedDestination | null>(null);
  const generation = useRef(0);
  const activeToken = useRef<string | null>(null);
  const storageQueue = useRef<Promise<void>>(Promise.resolve());

  function queueStorage(operation: () => Promise<void>): Promise<void> {
    const pending = storageQueue.current.then(operation);
    storageQueue.current = pending.catch(() => undefined);
    return pending;
  }

  const signOut = useCallback(async () => {
    generation.current += 1;
    activeToken.current = null;
    setSession(null);
    setPendingDestination(null);
    setReady(true);
    try {
      await queueStorage(clearSession);
    } catch {
      // A falha nativa não restaura o acesso nesta execução.
    }
  }, []);

  useEffect(() => {
    const current = ++generation.current;
    void loadSession()
      .then(async (stored) => {
        if (generation.current !== current) return;
        if (stored && isUnexpiredJwt(stored.token)) {
          activeToken.current = stored.token;
          setSession(stored);
        } else if (stored) {
          await queueStorage(clearSession);
        }
      })
      .catch(() => { /* Sem credencial legível, a navegação permanece pública. */ })
      .finally(() => { if (generation.current === current) setReady(true); });
    return () => { generation.current += 1; };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((token) => {
      if (token && activeToken.current === token) void signOut();
    });
    return () => setUnauthorizedHandler(undefined);
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const current = ++generation.current;
    const result = await request<{ access_token: string; user: SessionUser }>('/auth/login', {
      method: 'POST', body: { email, password },
    });
    if (generation.current !== current) throw new Error('Esta tentativa de entrada não está mais ativa.');
    const next: Session = { token: result.access_token, user: result.user };
    if (!isUnexpiredJwt(next.token)) throw new Error('A API retornou uma sessão inválida ou expirada.');
    await queueStorage(() => saveSession(next));
    if (generation.current !== current) {
      throw new Error('Esta tentativa de entrada não está mais ativa.');
    }
    activeToken.current = next.token;
    setSession(next);
    return next.user;
  }, []);

  const requestDestination = useCallback((destination: ProtectedDestination) => {
    if (activeToken.current) return true;
    setPendingDestination(destination);
    return false;
  }, []);

  const consumeDestination = useCallback(() => {
    const destination = pendingDestination;
    setPendingDestination(null);
    return destination;
  }, [pendingDestination]);

  const value = useMemo<AuthValue>(() => ({
    ready, session, pendingDestination, requestDestination, consumeDestination, signIn, signOut,
  }), [ready, session, pendingDestination, requestDestination, consumeDestination, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth requer AuthProvider.');
  return context;
}
