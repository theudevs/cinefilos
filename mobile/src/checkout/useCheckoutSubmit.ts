import { useRef, useState } from 'react';
import { catalogoApi, pedidosApi, type Pedido } from '../api/cinefilos';
import { HttpError, NetworkError } from '../api/http';
import { useAuth } from '../auth/AuthProvider';
import { payloadFromDraft, useCheckout } from './CheckoutProvider';

export type SubmitProblem = { kind: 'conflict' | 'ambiguous' | 'error'; message: string; code?: string };

export function useCheckoutSubmit() {
  const { session } = useAuth();
  const { draft, dispatch } = useCheckout();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SubmitProblem | null>(null);

  async function submit(finalize: boolean): Promise<Pedido | null> {
    if (busyRef.current || !session || !draft.metodoPagamento) return null;
    const payload = payloadFromDraft(draft);
    if (!payload) return null;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const order = await pedidosApi.criar(session.token, payload, finalize);
      dispatch({ type: 'clear' });
      return order;
    } catch (cause) {
      if (cause instanceof HttpError && cause.status === 409) {
        if (draft.sessaoId) {
          try {
            const seats = await catalogoApi.poltronas(draft.sessaoId);
            dispatch({ type: 'reconcile', availableIds: seats.filter((seat) => seat.disponivel).map((seat) => seat.id) });
          } catch { /* A seleção só será reconciliada após uma nova leitura válida. */ }
        }
        setProblem({ kind: 'conflict', code: cause.code, message: cause.code === 'SESSAO_INICIADA'
          ? 'Esta sessão já começou. Escolha outro horário.' : 'A reserva mudou. Revise as poltronas e tente novamente.' });
      } else if (cause instanceof NetworkError || cause instanceof HttpError && cause.status >= 500) {
        setProblem({ kind: 'ambiguous', message: 'Não foi possível confirmar se o pedido foi criado. Consulte Meus pedidos antes de tentar novamente.' });
      } else {
        setProblem({ kind: 'error', message: cause instanceof Error ? cause.message : 'Não foi possível enviar o pedido.' });
      }
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, problem, submit };
}
