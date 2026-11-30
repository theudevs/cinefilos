import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ScrollView } from 'react-native';
import { SeatMap } from './SeatMap';

it('anuncia estado e impede seleção de poltrona ocupada', () => {
  const toggle = jest.fn();
  const screen = render(<SeatMap seats={[
    { id: 1, codigo: 'A1', salaId: 2, disponivel: true },
    { id: 2, codigo: 'A2', salaId: 2, disponivel: false },
  ]} selectedIds={[1]} onToggle={toggle} />);
  expect(screen.getByLabelText('Poltrona A1, selecionada')).toBeTruthy();
  expect(screen.getByLabelText('Poltrona A2, ocupada')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Poltrona A2, ocupada'));
  expect(toggle).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Poltrona A1, selecionada'));
  expect(toggle).toHaveBeenCalledWith(1);
});

it('mantém todas as fileiras acessíveis no mapa horizontal grande', () => {
  const toggle = jest.fn();
  const seats = [
    ...Array.from({ length: 18 }, (_, index) => ({ id: index + 1, codigo: `A${index + 1}`, salaId: 2, disponivel: true })),
    { id: 19, codigo: 'B1', salaId: 2, disponivel: true },
    { id: 20, codigo: 'B2', salaId: 2, disponivel: true },
  ];
  const screen = render(<SeatMap seats={seats} selectedIds={[19]} onToggle={toggle} />);

  expect(screen.UNSAFE_getByType(ScrollView).props.horizontal).toBe(true);
  expect(screen.getByLabelText('Poltrona A18, disponível')).toBeTruthy();
  expect(screen.getByLabelText('Poltrona B1, selecionada')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Poltrona B2, disponível'));
  expect(toggle).toHaveBeenCalledWith(20);
});
