import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

export function Action({ label, onPress, disabled = false, secondary = false }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={[styles.action, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={[styles.actionText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return <View style={styles.center}><ActivityIndicator color={theme.colors.brand} /><Text style={styles.muted}>{label}</Text></View>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <View style={styles.center}><Text accessibilityRole="alert" style={styles.error}>{message}</Text>{retry && <Action label="Tentar novamente" onPress={retry} />}</View>;
}

export function Poster({ uri, title }: { uri: string | null; title: string }) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  return uri && failedUri !== uri ? <Image source={{ uri }} onError={() => setFailedUri(uri)} resizeMode="cover" accessibilityLabel={`Cartaz de ${title}`} style={styles.poster} />
    : <View style={[styles.poster, styles.posterFallback]} accessibilityLabel={`Sem cartaz: ${title}`}><Text style={styles.posterText}>CINÉFILOS</Text></View>;
}

export function money(value: string | number): string {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const commonStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl, gap: theme.spacing.md },
  title: { ...theme.typography.title, color: theme.colors.text },
  heading: { ...theme.typography.heading, color: theme.colors.text },
  body: { ...theme.typography.body, color: theme.colors.text },
  muted: { ...theme.typography.body, color: theme.colors.secondaryText },
  card: { backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.sm },
});

const styles = StyleSheet.create({
  action: { minHeight: 48, paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.md, backgroundColor: theme.colors.brand, alignItems: 'center', justifyContent: 'center' },
  secondary: { backgroundColor: theme.colors.background, borderWidth: 1, borderColor: theme.colors.brand },
  disabled: { opacity: 0.5 },
  actionText: { color: theme.colors.background, ...theme.typography.body, fontWeight: '700' },
  secondaryText: { color: theme.colors.brand },
  center: { padding: theme.spacing.lg, gap: theme.spacing.md, alignItems: 'center', justifyContent: 'center' },
  muted: { ...theme.typography.body, color: theme.colors.secondaryText, textAlign: 'center' },
  error: { ...theme.typography.body, color: theme.colors.brandDark, textAlign: 'center' },
  poster: { width: 92, height: 132, borderRadius: theme.radius.sm },
  posterFallback: { backgroundColor: theme.colors.header, justifyContent: 'center', alignItems: 'center', padding: 6 },
  posterText: { color: theme.colors.background, fontWeight: '800', fontSize: 12 },
});
