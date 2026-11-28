import { act, renderHook } from '@testing-library/react-native';
import { pedidosApi } from '../api/cinefilos';
import { HttpError } from '../api/http';
import { useAuth } from '../auth/AuthProvider';
import { useCheckout } from './CheckoutProvider';
import { useCheckoutSubmit } from './useCheckoutSubmit';

jest.mock('../auth/AuthProvider', () => ({ useAuth: jest.fn() }));
jest.mock('./CheckoutProvider', () => ({ useCheckout: jest.fn(), payloadFromDraft: jest.requireActual('./CheckoutProvider').payloadFromDraft }));
jest.mock('../api/cinefilos', () => ({ pedidosApi: { criar: jest.fn() }, catalogoApi: { poltronas: jest.fn() } }));

describe('envio do checkout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAuth).mockReturnValue({ session: { token: 'teste' } } as ReturnType<typeof useAuth>);
    jest.mocked(useCheckout).mockReturnValue({
      draft: { sessaoId: 10, ingressos: [{ poltronaId: 3, tipo: 'INTEIRA' }], produtos: [], metodoPagamento: 'PIX' },
      dispatch: jest.fn(),
    });
  });

  it('trata 5xx após envio como resultado ambíguo e não repete automaticamente', async () => {
    jest.mocked(pedidosApi.criar).mockRejectedValue(new HttpError(503, undefined, 'API indisponível'));
    const { result } = renderHook(() => useCheckoutSubmit());
    await act(async () => { expect(await result.current.submit(true)).toBeNull(); });
    expect(result.current.problem?.kind).toBe('ambiguous');
    expect(result.current.problem?.message).toContain('Consulte Meus pedidos');
    expect(pedidosApi.criar).toHaveBeenCalledTimes(1);
  });
});
