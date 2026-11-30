import React from 'react';
import { Alert } from 'react-native';
import { render } from '@testing-library/react-native';
import { catalogoApi } from '../api/cinefilos';
import { useCheckout } from '../checkout/CheckoutProvider';
import { IngressosScreen } from './IngressosScreen';

jest.mock('../api/cinefilos', () => ({ catalogoApi: { poltronas: jest.fn() } }));
jest.mock('../checkout/CheckoutProvider', () => ({ useCheckout: jest.fn() }));

describe('troca de sessão com seleção anterior', () => {
  it('não reconcilia a sala nova antes da confirmação e retorna à sessão antiga ao manter', () => {
    const dispatch = jest.fn();
    const keep = jest.fn();
    jest.mocked(useCheckout).mockReturnValue({
      draft: { sessaoId: 10, ingressos: [{ poltronaId: 3, tipo: 'INTEIRA' }], produtos: [{ produtoId: 5, quantidade: 1 }], metodoPagamento: 'PIX' },
      dispatch,
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const screen = render(<IngressosScreen sessaoId={20} onNext={jest.fn()} onKeepSelection={keep} />);
    expect(screen.getByText('Confirmando a sessão')).toBeTruthy();
    expect(catalogoApi.poltronas).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'reconcile' }));
    const buttons = alert.mock.calls[0]?.[2];
    buttons?.[0]?.onPress?.();
    expect(keep).toHaveBeenCalledWith(10);
    screen.unmount();
    alert.mockRestore();
  });
});
