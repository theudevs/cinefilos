import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { catalogoApi, type Filme } from '../api/cinefilos';
import { Action, ErrorState, Loading, Poster, commonStyles } from '../components/ScreenUi';
import { theme } from '../theme/theme';

export function CatalogoScreen({ onSelect, onLogin, onOrders }: {
  onSelect: (id: number) => void; onLogin?: () => void; onOrders?: () => void;
}) {
  const [films, setFilms] = useState<Filme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setFilms(await catalogoApi.filmes()); }
    catch { setError('Não foi possível carregar os filmes.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <View style={commonStyles.page}>
    <View style={styles.header}>
      <Text style={styles.brand}>CINÉFILOS</Text>
      <Text style={styles.title}>Filmes em cartaz</Text>
      {onLogin && <Action label="Entrar" onPress={onLogin} />}
      {onOrders && <Action label="Meus pedidos" secondary onPress={onOrders} />}
    </View>
    {loading ? <Loading label="Carregando filmes" /> : error ? <ErrorState message={error} retry={() => void load()} /> :
      <FlatList data={films} keyExtractor={(film) => String(film.id)} contentContainerStyle={commonStyles.content}
        ListEmptyComponent={<Text style={commonStyles.muted}>Nenhum filme em cartaz no momento.</Text>}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`Ver filme ${item.titulo}`} onPress={() => onSelect(item.id)} style={styles.card}>
          <Poster uri={item.cartazUrl} title={item.titulo} />
          <View style={styles.info}>
            <Text style={commonStyles.heading}>{item.titulo}</Text>
            <Text style={commonStyles.muted}>{item.classificacao} · {item.duracao} min</Text>
            <Text style={styles.link}>Ver sessões</Text>
          </View>
        </Pressable>} />}
  </View>;
}

const styles = StyleSheet.create({
  header: { backgroundColor: theme.colors.header, padding: theme.spacing.lg, gap: theme.spacing.sm },
  brand: { color: theme.colors.brand, letterSpacing: 2, fontWeight: '800' },
  title: { ...theme.typography.title, color: theme.colors.background },
  card: { flexDirection: 'row', gap: theme.spacing.md, padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, backgroundColor: theme.colors.background },
  info: { flex: 1, gap: theme.spacing.sm },
  link: { ...theme.typography.caption, color: theme.colors.brand, fontWeight: '700' },
});
