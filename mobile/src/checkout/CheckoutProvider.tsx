import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { useAuth } from '../auth/AuthProvider';
import type { MetodoPagamento, PedidoPayload, TipoIngresso } from '../api/cinefilos';

export type Draft = {
  sessaoId: number | null;
  ingressos: Array<{ poltronaId: number; tipo: TipoIngresso }>;
  produtos: Array<{ produtoId: number; quantidade: number }>;
  metodoPagamento: MetodoPagamento | null;
};

export const emptyDraft: Draft = { sessaoId: null, ingressos: [], produtos: [], metodoPagamento: null };

type Action =
  | { type: 'session'; sessaoId: number }
  | { type: 'seat'; poltronaId: number }
  | { type: 'ticketType'; poltronaId: number; ticketType: TipoIngresso }
  | { type: 'product'; produtoId: number; quantity: number }
  | { type: 'payment'; method: MetodoPagamento }
  | { type: 'reconcile'; availableIds: number[] }
  | { type: 'clear' };

export function checkoutReducer(state: Draft, action: Action): Draft {
  switch (action.type) {
    case 'session':
      return state.sessaoId === action.sessaoId ? state : { ...emptyDraft, sessaoId: action.sessaoId };
    case 'seat':
      if (state.ingressos.some((item) => item.poltronaId === action.poltronaId))
        return { ...state, ingressos: state.ingressos.filter((item) => item.poltronaId !== action.poltronaId) };
      return { ...state, ingressos: [...state.ingressos, { poltronaId: action.poltronaId, tipo: 'INTEIRA' }] };
    case 'ticketType':
      return { ...state, ingressos: state.ingressos.map((item) => item.poltronaId === action.poltronaId ? { ...item, tipo: action.ticketType } : item) };
    case 'product':
      return { ...state, produtos: [
        ...state.produtos.filter((item) => item.produtoId !== action.produtoId),
        ...(action.quantity > 0 ? [{ produtoId: action.produtoId, quantidade: action.quantity }] : []),
      ] };
    case 'payment': return { ...state, metodoPagamento: action.method };
    case 'reconcile': return { ...state, ingressos: state.ingressos.filter((item) => action.availableIds.includes(item.poltronaId)) };
    case 'clear': return emptyDraft;
  }
}

export function payloadFromDraft(draft: Draft): PedidoPayload | null {
  if (!draft.sessaoId || draft.ingressos.length === 0) return null;
  return {
    ingressos: draft.ingressos.map((item) => ({ sessaoId: draft.sessaoId!, ...item })),
    produtos: draft.produtos,
    ...(draft.metodoPagamento ? { metodoPagamento: draft.metodoPagamento } : {}),
  };
}

type CheckoutValue = {
  draft: Draft;
  dispatch: React.Dispatch<Action>;
};
const CheckoutContext = createContext<CheckoutValue | null>(null);

export function CheckoutProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [draft, dispatch] = useReducer(checkoutReducer, emptyDraft);
  useEffect(() => { if (!session) dispatch({ type: 'clear' }); }, [session]);
  const value = useMemo(() => ({ draft, dispatch }), [draft]);
  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}

export function useCheckout(): CheckoutValue {
  const value = useContext(CheckoutContext);
  if (!value) throw new Error('useCheckout requer CheckoutProvider.');
  return value;
}
