import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Poltrona } from '../api/cinefilos';
import { theme } from '../theme/theme';

export function SeatMap({ seats, selectedIds, onToggle }: {
  seats: Poltrona[]; selectedIds: number[]; onToggle: (id: number) => void;
}) {
  const rows = new Map<string, Poltrona[]>();
  for (const seat of seats) {
    const row = seat.codigo.match(/^[^0-9]+/)?.[0] ?? 'Fileira';
    rows.set(row, [...(rows.get(row) ?? []), seat]);
  }
  return <ScrollView horizontal contentContainerStyle={styles.map} accessibilityLabel="Mapa de poltronas">
    <View>
      <Text style={styles.screen}>TELA</Text>
      {[...rows.entries()].map(([row, items]) => <View key={row} style={styles.row}>
        {items.map((seat) => {
          const selected = selectedIds.includes(seat.id);
          return <Pressable key={seat.id} accessibilityRole="button"
            accessibilityLabel={`Poltrona ${seat.codigo}, ${seat.disponivel ? selected ? 'selecionada' : 'disponível' : 'ocupada'}`}
            accessibilityState={{ disabled: !seat.disponivel, selected }} disabled={!seat.disponivel}
            onPress={() => onToggle(seat.id)} style={[styles.seat, selected && styles.selected, !seat.disponivel && styles.occupied]}>
            <Text style={[styles.seatText, selected && styles.selectedText]}>{seat.codigo}</Text>
          </Pressable>;
        })}
      </View>)}
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  map: { padding: theme.spacing.md, minWidth: '100%' },
  screen: { textAlign: 'center', backgroundColor: theme.colors.header, color: theme.colors.background, padding: theme.spacing.sm, marginBottom: theme.spacing.lg, letterSpacing: 2 },
  row: { flexDirection: 'row', gap: theme.spacing.xs, marginBottom: theme.spacing.xs },
  seat: { minWidth: 44, minHeight: 44, paddingHorizontal: 4, borderWidth: 1, borderColor: theme.colors.brand, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background },
  selected: { backgroundColor: theme.colors.brand },
  occupied: { backgroundColor: theme.colors.border, borderColor: theme.colors.border },
  seatText: { color: theme.colors.text, fontWeight: '700' },
  selectedText: { color: theme.colors.background },
});
