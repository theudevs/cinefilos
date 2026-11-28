import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { useAuth } from '../auth/AuthProvider';
import { listMovieNotifications, type MovieNotification } from '../api/notificacoes';

type FeedValue = {
  items: MovieNotification[]; loading: boolean; error: string;
  notice: MovieNotification | null; refresh: () => Promise<void>;
  loadOlder: () => Promise<void>; hasOlder: boolean; dismissNotice: () => void;
};
const FeedContext = createContext<FeedValue | null>(null);

function mergeUnique(previous: MovieNotification[], incoming: MovieNotification[], prepend: boolean) {
  const all = prepend ? [...incoming, ...previous] : [...previous, ...incoming];
  const ids = new Set<string>();
  return all.filter((item) => { if (ids.has(item.eventId)) return false; ids.add(item.eventId); return true; });
}

function connectionStatus(state: Network.NetworkState): boolean | null {
  if (typeof state.isConnected === 'boolean') return state.isConnected;
  if (typeof state.isInternetReachable === 'boolean') return state.isInternetReachable;
  return null;
}

export function MovieNotificationsProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [items, setItems] = useState<MovieNotification[]>([]);
  const [notice, setNotice] = useState<MovieNotification | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasOlder, setHasOlder] = useState(false);
  const newest = useRef<string | null>(null);
  const oldest = useRef<string | null>(null);
  const loaded = useRef(false);
  const seen = useRef(new Set<string>());
  const busy = useRef(false);
  const generation = useRef(0);
  const active = useRef(AppState.currentState !== 'background');
  const retryDelay = useRef(5000);

  const refresh = useCallback(async () => {
    if (!session || busy.current || !active.current) return;
    busy.current = true;
    const current = generation.current;
    setLoading(true); setError('');
    try {
      if (!loaded.current) {
        const page = await listMovieNotifications(session.token);
        if (current !== generation.current) return;
        setItems(page.itens);
        seen.current = new Set(page.itens.map((item) => item.eventId));
        newest.current = page.ultimoCursor;
        oldest.current = page.itens.at(-1)?.cursor ?? null;
        setHasOlder(page.maisAntigos);
        loaded.current = true;
      } else {
        let cursor = newest.current ?? '';
        const incoming: MovieNotification[] = [];
        let more = true;
        let pages = 0;
        while (more && pages++ < 100) {
          const page = await listMovieNotifications(session.token, { depoisDe: cursor });
          if (current !== generation.current) return;
          incoming.push(...page.itens);
          if (page.ultimoCursor) cursor = page.ultimoCursor;
          more = page.temMais && page.itens.length > 0;
        }
        // Confirma apenas as páginas lidas com sucesso. O próximo tick retoma
        // do cursor deste lote quando ainda há eventos a recuperar.
        if (incoming.length) {
          setItems((previous) => mergeUnique(previous, [...incoming].reverse(), true));
          newest.current = cursor;
          const unseen = incoming.filter((item) => !seen.current.has(item.eventId));
          for (const item of unseen) seen.current.add(item.eventId);
          if (unseen.length) setNotice(unseen.at(-1) ?? null);
        }
      }
      retryDelay.current = 5000;
    } catch (cause) {
      if (current === generation.current) {
        setError(cause instanceof Error ? cause.message : 'Não foi possível carregar novidades.');
        retryDelay.current = Math.min(retryDelay.current * 2, 30000);
      }
    } finally {
      busy.current = false;
      if (current === generation.current) setLoading(false);
    }
  }, [session?.token]);

  const loadOlder = useCallback(async () => {
    if (!session || !hasOlder || !oldest.current || busy.current) return;
    busy.current = true;
    const current = generation.current;
    try {
      const page = await listMovieNotifications(session.token, { antesDe: oldest.current });
      if (current !== generation.current) return;
      setItems((previous) => mergeUnique(previous, page.itens, false));
      oldest.current = page.itens.at(-1)?.cursor ?? null;
      setHasOlder(page.maisAntigos);
      setError('');
    } catch (cause) {
      if (current === generation.current) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o histórico.');
    } finally { busy.current = false; }
  }, [session?.token, hasOlder]);

  useEffect(() => {
    generation.current += 1;
    loaded.current = false;
    seen.current = new Set();
    newest.current = null;
    oldest.current = null;
    setHasOlder(false);
    retryDelay.current = 5000;
    setItems([]); setNotice(null); setError(''); setLoading(false);
    if (!session) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let ticking = false;
    let pending = false;
    let connected: boolean | null = null;
    const tick = async () => {
      if (stopped) return;
      if (ticking) { pending = true; return; }
      ticking = true;
      if (timer) { clearTimeout(timer); timer = undefined; }
      await refresh();
      ticking = false;
      if (stopped) return;
      if (pending) { pending = false; void tick(); }
      else timer = setTimeout(tick, retryDelay.current);
    };
    const resume = () => {
      retryDelay.current = 5000;
      if (timer) { clearTimeout(timer); timer = undefined; }
      void tick();
    };
    void tick();
    const subscription = AppState.addEventListener('change', (state) => {
      const wasActive = active.current;
      active.current = state === 'active';
      if (active.current && !wasActive) resume();
    });
    void Network.getNetworkStateAsync().then((state) => {
      if (!stopped && connected === null) connected = connectionStatus(state);
    }).catch(() => undefined);
    const networkSubscription = Network.addNetworkStateListener((state) => {
      const next = connectionStatus(state);
      if (next === null) return;
      const wasConnected = connected;
      connected = next;
      if (next && wasConnected === false && active.current) resume();
    });
    return () => {
      stopped = true; generation.current += 1;
      if (timer) clearTimeout(timer);
      subscription.remove(); networkSubscription.remove();
    };
  // A rotina de polling é recriada quando o token muda.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, refresh]);

  return <FeedContext.Provider value={{ items, loading, error, notice, refresh, loadOlder, hasOlder, dismissNotice: () => setNotice(null) }}>
    {children}
  </FeedContext.Provider>;
}

export function useMovieNotifications(): FeedValue {
  const value = useContext(FeedContext);
  if (!value) throw new Error('useMovieNotifications requer MovieNotificationsProvider.');
  return value;
}
