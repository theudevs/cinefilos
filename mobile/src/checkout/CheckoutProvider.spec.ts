import { checkoutReducer, emptyDraft, payloadFromDraft } from './CheckoutProvider';

describe('rascunho de compra', () => {
  it('mantém tipos de cada poltrona, produtos e método até limpar', () => {
    let draft = checkoutReducer(emptyDraft, { type: 'session', sessaoId: 12 });
    draft = checkoutReducer(draft, { type: 'seat', poltronaId: 3 });
    draft = checkoutReducer(draft, { type: 'ticketType', poltronaId: 3, ticketType: 'MEIA' });
    draft = checkoutReducer(draft, { type: 'product', produtoId: 5, quantity: 2 });
    draft = checkoutReducer(draft, { type: 'payment', method: 'PIX' });
    expect(payloadFromDraft(draft)).toEqual({
      ingressos: [{ sessaoId: 12, poltronaId: 3, tipo: 'MEIA' }],
      produtos: [{ produtoId: 5, quantidade: 2 }], metodoPagamento: 'PIX',
    });
    expect(checkoutReducer(draft, { type: 'clear' })).toEqual(emptyDraft);
  });

  it('troca de sessão descarta seleção e conflito remove apenas assentos ocupados', () => {
    let draft = checkoutReducer(emptyDraft, { type: 'session', sessaoId: 1 });
    draft = checkoutReducer(draft, { type: 'seat', poltronaId: 2 });
    draft = checkoutReducer(draft, { type: 'seat', poltronaId: 3 });
    draft = checkoutReducer(draft, { type: 'reconcile', availableIds: [3] });
    expect(draft.ingressos.map((item) => item.poltronaId)).toEqual([3]);
    expect(checkoutReducer(draft, { type: 'session', sessaoId: 2 }).ingressos).toEqual([]);
  });
});
