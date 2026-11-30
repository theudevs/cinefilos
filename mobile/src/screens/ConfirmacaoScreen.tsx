import React from 'react';
import { ScrollView, Text } from 'react-native';
import type { Pedido } from '../api/cinefilos';
import { Action, commonStyles, money } from '../components/ScreenUi';

export function ConfirmacaoScreen({ order, onOrders }: { order: Pedido; onOrders: () => void }) {
  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Pedido registrado</Text>
    <Text style={commonStyles.body}>Pedido #{order.id}</Text>
    <Text style={commonStyles.body}>Status: {order.status === 'PAGO' ? 'Pago' : 'Aberto'}</Text>
    <Text style={commonStyles.heading}>Total confirmado {money(order.valorTotal)}</Text>
    <Action label="Ver meus pedidos" onPress={onOrders} />
  </ScrollView>;
}
