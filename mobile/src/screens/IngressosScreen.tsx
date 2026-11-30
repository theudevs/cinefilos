import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { catalogoApi, type Poltrona, type TipoIngresso } from '../api/cinefilos';
import { useCheckout } from '../checkout/CheckoutProvider';
import { SeatMap } from '../components/SeatMap';
import { Action, ErrorState, Loading, commonStyles } from '../components/ScreenUi';
import { theme } from '../theme/theme';

export function IngressosScreen({ sessaoId, onNext, onKeepSelection }: {
  sessaoId: number; onNext: () => void; onKeepSelection: (sessaoId: number) => void;
}) {
  const { draft, dispatch } = useCheckout();
  const [seats, setSeats] = useState<Poltrona[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const next = await catalogoApi.poltronas(sessaoId);
      setSeats(next);
      dispatch({ type: 'reconcile', availableIds: next.filter((seat) => seat.disponivel).map((seat) => seat.id) });
    } catch { setError('Não foi possível carregar as poltronas.'); }
    finally { setLoading(false); }
  }, [sessaoId, dispatch]);
  useEffect(() => { if (draft.sessaoId === sessaoId) void load(); }, [load, draft.sessaoId, sessaoId]);
  useEffect(() => {
    if (draft.sessaoId === sessaoId) return;
    if (draft.sessaoId && draft.ingressos.length > 0) {
      Alert.alert('Trocar de sessão?', 'A seleção atual de ingressos e produtos será descartada.', [
        { text: 'Manter seleção', style: 'cancel', onPress: () => onKeepSelection(draft.sessaoId!) },
        { text: 'Trocar', onPress: () => dispatch({ type: 'session', sessaoId }) },
      ]);
    } else dispatch({ type: 'session', sessaoId });
  }, [sessaoId, draft.sessaoId, draft.ingressos.length, dispatch]);
  const selected = draft.sessaoId === sessaoId ? draft.ingressos : [];
  if (draft.sessaoId !== sessaoId) return <View style={commonStyles.page}><Loading label="Confirmando a sessão" /></View>;
  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Escolha suas poltronas</Text>
    <Text style={commonStyles.muted}>Selecione uma ou mais poltronas e o tipo de cada ingresso.</Text>
    {loading ? <Loading /> : error ? <ErrorState message={error} retry={() => void load()} /> : seats.length === 0 || seats.every((seat) => !seat.disponivel)
      ? <Text style={commonStyles.muted}>Sessão lotada. Volte para escolher outro horário.</Text>
      : <>
        <SeatMap seats={seats} selectedIds={selected.map((item) => item.poltronaId)} onToggle={(poltronaId) => dispatch({ type: 'seat', poltronaId })} />
        {selected.map((item) => <View key={item.poltronaId} style={styles.ticket}>
          <Text style={commonStyles.body}>Poltrona {seats.find((seat) => seat.id === item.poltronaId)?.codigo}</Text>
          {(['INTEIRA', 'MEIA'] as TipoIngresso[]).map((type) => <Action key={type} label={type === 'INTEIRA' ? 'Inteira' : 'Meia'} secondary={item.tipo !== type}
            onPress={() => dispatch({ type: 'ticketType', poltronaId: item.poltronaId, ticketType: type })} />)}
        </View>)}
      </>}
    <Action label="Continuar para produtos" disabled={!selected.length || !!error || loading} onPress={onNext} />
  </ScrollView>;
}

const styles = StyleSheet.create({ ticket: { gap: theme.spacing.sm, borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: theme.spacing.md } });
