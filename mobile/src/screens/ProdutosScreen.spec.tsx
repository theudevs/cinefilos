import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { catalogoApi, type Produto } from '../api/cinefilos';
import { useCheckout } from '../checkout/CheckoutProvider';
import { ProdutosScreen } from './ProdutosScreen';

jest.mock('../api/cinefilos', () => ({ catalogoApi: { produtos: jest.fn() } }));
jest.mock('../checkout/CheckoutProvider', () => ({ useCheckout: jest.fn() }));

const products: Produto[] = [
  { id: 1, nome: 'Combo Pipoca', tipo: 'COMBO', ativo: true, imagemUrl: 'https://example.com/combo.jpg', valorUnitario: '30.00' },
  { id: 2, nome: 'Refrigerante', tipo: 'BEBIDA', ativo: true, imagemUrl: null, valorUnitario: '10.00' },
];

describe('produtos', () => {
  const dispatch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(catalogoApi.produtos).mockResolvedValue(products);
    jest.mocked(useCheckout).mockReturnValue({
      draft: { sessaoId: 1, ingressos: [], produtos: [], metodoPagamento: null },
      dispatch,
    });
  });

  it('exibe a imagem cadastrada e um substituto para produto sem imagem', async () => {
    const screen = render(<ProdutosScreen onNext={jest.fn()} />);

    const image = await screen.findByLabelText('Imagem de Combo Pipoca');
    expect(image.props.source.uri).toBe('https://example.com/combo.jpg');
    expect(screen.getByLabelText('Imagem indisponível para Refrigerante')).toBeTruthy();
    expect(screen.getByText(/Combo · R\$\s?30,00/)).toBeTruthy();

    const remove = screen.getByLabelText('Remover Combo Pipoca');
    expect(remove.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(remove);
    expect(dispatch).not.toHaveBeenCalled();
    expect(screen.getByLabelText('0 unidades de Combo Pipoca')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Adicionar Combo Pipoca'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'product', produtoId: 1, quantity: 1 });
  }, 20000);

  it('troca a imagem pelo substituto quando a URL falha', async () => {
    const screen = render(<ProdutosScreen onNext={jest.fn()} />);
    const image = await screen.findByLabelText('Imagem de Combo Pipoca');

    fireEvent(image, 'error');

    await waitFor(() => expect(screen.getByLabelText('Imagem indisponível para Combo Pipoca')).toBeTruthy());
  });

  it('reduz a quantidade selecionada com o controle compacto', async () => {
    jest.mocked(useCheckout).mockReturnValue({
      draft: { sessaoId: 1, ingressos: [], produtos: [{ produtoId: 1, quantidade: 2 }], metodoPagamento: null },
      dispatch,
    });
    const screen = render(<ProdutosScreen onNext={jest.fn()} />);

    await screen.findByLabelText('2 unidades de Combo Pipoca');
    const remove = screen.getByLabelText('Remover Combo Pipoca');
    expect(remove.props.accessibilityState.disabled).toBe(false);
    fireEvent.press(remove);

    expect(dispatch).toHaveBeenCalledWith({ type: 'product', produtoId: 1, quantity: 1 });
  });
});
