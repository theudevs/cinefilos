import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { Poster } from './ScreenUi';

it('mostra o substituto se o cartaz falhar e tenta a nova URL ao trocar de filme', () => {
  const screen = render(<Poster uri="https://example.com/indisponivel.jpg" title="Filme A" />);

  fireEvent(screen.getByLabelText('Cartaz de Filme A'), 'error');
  expect(screen.getByLabelText('Sem cartaz: Filme A')).toBeTruthy();

  screen.rerender(<Poster uri="https://example.com/outro.jpg" title="Filme B" />);
  expect(screen.getByLabelText('Cartaz de Filme B')).toBeTruthy();
});
