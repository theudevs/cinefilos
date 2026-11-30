import React, { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useMovieNotifications } from '../notifications/MovieNotificationsProvider';
import { Action, ErrorState, Loading, commonStyles } from '../components/ScreenUi';

export function NovidadesScreen({ onSelectFilm }: { onSelectFilm: (filmeId: number) => void }) {
  const { items, loading, error, refresh, loadOlder, hasOlder } = useMovieNotifications();
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  return <FlatList
    style={commonStyles.page}
    contentContainerStyle={commonStyles.content}
    data={items}
    keyExtractor={(item) => item.eventId}
    ListHeaderComponent={<View>
      <Text style={commonStyles.title}>Novidades</Text>
      <Text style={commonStyles.muted}>Filmes recém-cadastrados no Cinéfilos.</Text>
      {loading && items.length === 0 && <Loading label="Carregando novidades" />}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
    </View>}
    ListEmptyComponent={!loading && !error ? <Text style={commonStyles.muted}>Ainda não há novidades. Explore os filmes em cartaz.</Text> : undefined}
    renderItem={({ item }) => <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir filme ${item.titulo}`}
      onPress={() => onSelectFilm(item.filmeId)}
      style={commonStyles.card}>
      <Text style={commonStyles.heading}>{item.titulo}</Text>
      <Text style={commonStyles.muted}>Novo filme cadastrado</Text>
    </Pressable>}
    ListFooterComponent={hasOlder ? <Action label="Ver novidades anteriores" secondary onPress={() => void loadOlder()} /> : undefined}
  />;
}
