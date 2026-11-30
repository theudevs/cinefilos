import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMovieNotifications } from '../notifications/MovieNotificationsProvider';
import { theme } from '../theme/theme';

export function MovieNotice({ onSelectFilm }: { onSelectFilm: (filmeId: number) => void }) {
  const { notice, dismissNotice } = useMovieNotifications();
  if (!notice) return null;
  return <View accessibilityLiveRegion="polite" style={styles.banner}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Novo filme: ${notice.titulo}. Abrir detalhes.`}
      onPress={() => { dismissNotice(); onSelectFilm(notice.filmeId); }} style={styles.details}>
      <Text style={styles.title}>Novo filme no Cinéfilos</Text>
      <Text style={styles.body}>{notice.titulo}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Dispensar aviso de novo filme"
      onPress={dismissNotice} style={styles.dismiss}>
      <Text style={styles.title}>Fechar</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', left: 12, right: 12, top: 8, zIndex: 10, flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.colors.header, borderRadius: theme.radius.md, padding: theme.spacing.md },
  details: { flex: 1, minHeight: 48, justifyContent: 'center' },
  dismiss: { minHeight: 48, paddingHorizontal: theme.spacing.sm, justifyContent: 'center' },
  title: { color: theme.colors.background, fontWeight: '700' },
  body: { color: theme.colors.background, ...theme.typography.body },
});
