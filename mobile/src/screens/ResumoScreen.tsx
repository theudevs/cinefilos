import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { pedidosApi, type Cotacao, type MetodoPagamento, type Pedido } from '../api/cinefilos';
import { useAuth } from '../auth/AuthProvider';
import { payloadFromDraft, useCheckout } from '../checkout/CheckoutProvider';
import { useCheckoutSubmit } from '../checkout/useCheckoutSubmit';
import { Action, ErrorState, Loading, commonStyles, money } from '../components/ScreenUi';
import { theme } from '../theme/theme';

const methods: Array<[MetodoPagamento, string]> = [
  ['PIX', 'PIX'], ['CARTAO_CREDITO', 'Cartão de crédito'],
  ['CARTAO_DEBITO', 'Cartão de débito'], ['DINHEIRO', 'Dinheiro'],
];

export function ResumoScreen({ onSuccess, onOrders, onReviewSeats, onChooseSession }: {
  onSuccess: (order: Pedido) => void; onOrders: () => void;
  onReviewSeats: (sessaoId: number) => void; onChooseSession: (sessaoId: number) => void;
}) {
  const { session } = useAuth();
  const { draft, dispatch } = useCheckout();
  const { busy, problem, submit } = useCheckoutSubmit();
  const [quote, setQuote] = useState<Cotacao | null>(null);
  const [quotedKey, setQuotedKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const payload = payloadFromDraft(draft);
  const quoteKey = JSON.stringify({ ingressos: payload?.ingressos, produtos: payload?.produtos });
  const load = useCallback(async () => {
    const current = ++sequence.current;
    const data = payloadFromDraft(draft);
    if (!session || !data) { setError('Selecione ao menos um ingresso.'); setLoading(false); return; }
    setLoading(true); setError(''); setQuote(null); setQuotedKey('');
    try {
      const next = await pedidosApi.cotacao(session.token, data);
      if (sequence.current === current) { setQuote(next); setQuotedKey(quoteKey); }
    } catch (cause) {
      if (sequence.current === current) setError(cause instanceof Error ? cause.message : 'Cotação indisponível.');
    } finally { if (sequence.current === current) setLoading(false); }
  // Os itens, não o método, alteram a cotação.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, quoteKey]);
  useEffect(() => { void load(); return () => { sequence.current += 1; }; }, [load]);

  async function send(finalize: boolean) {
    const order = await submit(finalize);
    if (order) onSuccess(order);
  }

  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Resumo do pedido</Text>
    <Text style={commonStyles.muted}>Pagamento simulado. O total definitivo será confirmado pelo servidor.</Text>
    {loading ? <Loading label="Calculando estimativa" /> : error ? <ErrorState message={error} retry={() => void load()} /> : quote && <View style={commonStyles.card}>
      <Text style={commonStyles.heading}>Estimativa</Text>
      {quote.ingressos.map((item) => <Text key={item.poltronaId} style={commonStyles.body}>Ingresso {item.tipo === 'MEIA' ? 'meia' : 'inteira'} · {money(item.valor)}</Text>)}
      {quote.produtos.map((item) => <Text key={item.produtoId} style={commonStyles.body}>Produto #{item.produtoId} · {item.quantidade} × {money(item.valorUnitario)} = {money(item.subtotal)}</Text>)}
      <Text style={commonStyles.heading}>Total estimado {money(quote.valorTotal)}</Text>
    </View>}
    <Text style={commonStyles.heading}>Forma de pagamento</Text>
    {methods.map(([method, label]) => <Action key={method} label={`${draft.metodoPagamento === method ? '✓ ' : ''}${label}`}
      secondary={draft.metodoPagamento !== method} onPress={() => dispatch({ type: 'payment', method })} />)}
    {problem && <View style={styles.problem}>
      <Text accessibilityRole="alert" style={commonStyles.body}>{problem.message}</Text>
      {problem.kind === 'ambiguous' && <Action label="Ver meus pedidos" secondary onPress={onOrders} />}
      {problem.kind === 'conflict' && draft.sessaoId && (problem.code === 'SESSAO_INICIADA'
        ? <Action label="Escolher outro horário" secondary onPress={() => onChooseSession(draft.sessaoId!)} />
        : <Action label="Rever poltronas" secondary onPress={() => onReviewSeats(draft.sessaoId!)} />)}
    </View>}
    <Action label="Salvar em aberto" disabled={busy || loading || !quote || quotedKey !== quoteKey || !draft.metodoPagamento || !!problem && (problem.kind === 'ambiguous' || problem.code === 'SESSAO_INICIADA')} onPress={() => void send(false)} />
    <Action label="Finalizar compra" disabled={busy || loading || !quote || quotedKey !== quoteKey || !draft.metodoPagamento || !!problem && (problem.kind === 'ambiguous' || problem.code === 'SESSAO_INICIADA')} onPress={() => void send(true)} />
  </ScrollView>;
}

const styles = StyleSheet.create({ problem: { backgroundColor: theme.colors.dangerSurface, padding: theme.spacing.md, gap: theme.spacing.sm, borderRadius: theme.radius.md } });
