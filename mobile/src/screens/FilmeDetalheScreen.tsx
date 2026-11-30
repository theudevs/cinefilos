import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { catalogoApi, type Filme, type Sessao } from '../api/cinefilos';
import { Action, ErrorState, Loading, Poster, commonStyles, money } from '../components/ScreenUi';
import { theme } from '../theme/theme';

export function groupSessions(sessions: Sessao[]): Array<[string, Sessao[]]> {
  const groups = new Map<string, Sessao[]>();
  for (const session of sessions) groups.set(session.diaExibicao, [...(groups.get(session.diaExibicao) ?? []), session]);
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function FilmeDetalheScreen({ filmeId, onSelectSession }: { filmeId: number; onSelectSession: (id: number) => void }) {
  const [film, setFilm] = useState<Filme | null>(null);
  const [sessions, setSessions] = useState<Sessao[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);
  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true); setError('');
    try {
      const [nextFilm, nextSessions] = await Promise.all([catalogoApi.filme(filmeId), catalogoApi.sessoes(filmeId)]);
      if (current === request.current) { setFilm(nextFilm); setSessions(nextSessions); }
    } catch (cause) { if (current === request.current) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o filme.'); }
    finally { if (current === request.current) setLoading(false); }
  }, [filmeId]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]));
  const groups = useMemo(() => groupSessions(sessions), [sessions]);

  if (loading) return <Loading label="Carregando sessões" />;
  if (error || !film) return <ErrorState message={error || 'Filme indisponível.'} retry={() => void load()} />;
  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <View style={styles.hero}>
      <Poster uri={film.cartazUrl} title={film.titulo} />
      <View style={styles.heroCopy}>
        <Text style={commonStyles.title}>{film.titulo}</Text>
        <Text style={commonStyles.muted}>{film.genero} · {film.classificacao} · {film.duracao} min</Text>
      </View>
    </View>
    <Text style={commonStyles.body}>{film.sinopse}</Text>
    <Text style={commonStyles.heading}>Sessões disponíveis</Text>
    {groups.length === 0 ? <Text style={commonStyles.muted}>Não há sessões disponíveis</Text> : groups.map(([day, list]) =>
      <View key={day} style={commonStyles.card}>
        <Text style={commonStyles.heading}>{day.split('-').reverse().join('/')}</Text>
        {list.map((session) => <View key={session.id} style={styles.session}>
          <View style={styles.heroCopy}>
            <Text style={commonStyles.body}>{new Date(session.horarioExibicao).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })} · Sala {session.sala.numero}</Text>
            <Text style={commonStyles.muted}>Inteira {money(session.valorInteira)} · Meia {money(session.valorMeia)}</Text>
          </View>
          <Action label="Escolher" onPress={() => onSelectSession(session.id)} />
        </View>)}
      </View>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: theme.spacing.md },
  heroCopy: { flex: 1, gap: theme.spacing.xs },
  session: { gap: theme.spacing.sm, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: theme.spacing.md },
});
