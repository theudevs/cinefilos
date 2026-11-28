import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { pedidosApi, type Pedido } from '../api/cinefilos';
import { HttpError } from '../api/http';
import { useAuth } from '../auth/AuthProvider';
import { Action, ErrorState, Loading, commonStyles, money } from '../components/ScreenUi';

export function PedidosScreen() {
  const { session } = useAuth();
  const [orders, setOrders] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true); setError('');
    try { setOrders(await pedidosApi.listar(session.token)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar pedidos.'); }
    finally { setLoading(false); }
  }, [session?.token]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { if (!session) setOrders([]); }, [session]);

  async function transition(order: Pedido, action: 'pay' | 'cancel') {
    if (!session || busyId !== null) return;
    setBusyId(order.id); setError('');
    try {
      const updated = action === 'pay' ? await pedidosApi.pagar(session.token, order.id) : await pedidosApi.cancelar(session.token, order.id);
      setOrders((previous) => previous.map((item) => item.id === updated.id ? updated : item));
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        await load();
        setError('O estado deste pedido mudou. A lista foi atualizada.');
      } else setError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o pedido.');
    } finally { setBusyId(null); }
  }

  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Meus pedidos</Text>
    {loading ? <Loading label="Carregando pedidos" /> : error ? <ErrorState message={error} retry={() => void load()} /> : null}
    {!loading && orders.length === 0 && !error && <Text style={commonStyles.muted}>Você ainda não tem pedidos.</Text>}
    {orders.map((order) => <View key={order.id} style={commonStyles.card}>
      <Text style={commonStyles.heading}>Pedido #{order.id}</Text>
      <Text style={commonStyles.body}>Status: {order.status} · {money(order.valorTotal)}</Text>
      <Text style={commonStyles.muted}>{order.ingressos.length} ingresso(s) · {order.produtos.length} produto(s)</Text>
      {order.status === 'ABERTO' && <>
        <Action label={`Pagar pedido ${order.id}`} disabled={busyId !== null} onPress={() => void transition(order, 'pay')} />
        <Action label={`Cancelar pedido ${order.id}`} secondary disabled={busyId !== null} onPress={() => Alert.alert('Cancelar pedido?', 'As poltronas reservadas serão liberadas.', [
          { text: 'Manter', style: 'cancel' }, { text: 'Cancelar pedido', style: 'destructive', onPress: () => void transition(order, 'cancel') },
        ])} />
      </>}
    </View>)}
  </ScrollView>;
}
