import React from 'react';
import { Pressable, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { catalogoApi } from '../api/cinefilos';
import { FilmeDetalheScreen } from './FilmeDetalheScreen';

jest.mock('../api/cinefilos', () => ({
  catalogoApi: { filme: jest.fn(), sessoes: jest.fn() },
}));

const Stack = createNativeStackNavigator();
const film = {
  id: 1, titulo: 'Filme', sinopse: 'Sinopse', genero: 'Drama',
  classificacao: 'Livre', duracao: 90, elenco: '', cartazUrl: null,
};
const session = {
  id: 10, filmeId: 1, horarioExibicao: '2026-11-20T21:00:00.000Z',
  diaExibicao: '2026-11-20', valorInteira: '20', valorMeia: '10',
  sala: { id: 1, numero: 1 },
};

beforeEach(() => jest.resetAllMocks());

it('reconsulta as sessões ao voltar ao detalhe já montado', async () => {
  jest.mocked(catalogoApi.filme).mockResolvedValue(film);
  jest.mocked(catalogoApi.sessoes)
    .mockResolvedValueOnce([session])
    .mockResolvedValueOnce([]);

  const screen = render(<NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Filme">
        {({ navigation }) => <FilmeDetalheScreen filmeId={1} onSelectSession={() => navigation.navigate('Ingressos')} />}
      </Stack.Screen>
      <Stack.Screen name="Ingressos">
        {({ navigation }) => <Pressable onPress={() => navigation.goBack()}><Text>Voltar ao filme</Text></Pressable>}
      </Stack.Screen>
    </Stack.Navigator>
  </NavigationContainer>);

  await waitFor(() => expect(screen.getByText('Escolher')).toBeTruthy());
  fireEvent.press(screen.getByText('Escolher'));
  fireEvent.press(await screen.findByText('Voltar ao filme'));

  await waitFor(() => expect(catalogoApi.sessoes).toHaveBeenCalledTimes(2));
  expect(await screen.findByText('Não há sessões disponíveis')).toBeTruthy();
  expect(catalogoApi.sessoes).toHaveBeenLastCalledWith(1);
  screen.unmount();
});

it('mantém a ação de tentar novamente após falha na consulta', async () => {
  jest.mocked(catalogoApi.filme).mockResolvedValue(film);
  jest.mocked(catalogoApi.sessoes)
    .mockRejectedValueOnce(new Error('Sem conexão'))
    .mockResolvedValueOnce([]);

  const screen = render(<NavigationContainer><Stack.Navigator>
    <Stack.Screen name="Filme">
      {() => <FilmeDetalheScreen filmeId={1} onSelectSession={() => undefined} />}
    </Stack.Screen>
  </Stack.Navigator></NavigationContainer>);

  fireEvent.press(await screen.findByText('Tentar novamente'));
  expect(await screen.findByText('Não há sessões disponíveis')).toBeTruthy();
  expect(catalogoApi.sessoes).toHaveBeenCalledTimes(2);
  screen.unmount();
});
