import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import type { Pedido } from '../api/cinefilos';
import { CatalogoScreen } from '../screens/CatalogoScreen';
import { FilmeDetalheScreen } from '../screens/FilmeDetalheScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { CadastroScreen } from '../screens/CadastroScreen';
import { IngressosScreen } from '../screens/IngressosScreen';
import { ProdutosScreen } from '../screens/ProdutosScreen';
import { ResumoScreen } from '../screens/ResumoScreen';
import { ConfirmacaoScreen } from '../screens/ConfirmacaoScreen';
import { TabRoutes, type TabParamList } from './TabRoutes';
import { theme } from '../theme/theme';
import { catalogoApi } from '../api/cinefilos';

export type RootParamList = {
  Catalogo: undefined; Filme: { filmeId: number }; Login: { email?: string } | undefined;
  Cadastro: undefined; Principal: NavigatorScreenParams<TabParamList> | undefined; Ingressos: { sessaoId: number };
  Produtos: undefined; Resumo: undefined; Confirmacao: { order: Pedido };
};
const Stack = createNativeStackNavigator<RootParamList>();
const screenOptions = { headerStyle: { backgroundColor: theme.colors.header }, headerTintColor: theme.colors.background };

function PublicRoutes() {
  const { requestDestination } = useAuth();
  return <Stack.Navigator screenOptions={screenOptions}>
    <Stack.Screen name="Catalogo" options={{ title: 'Cinéfilos' }}>
      {({ navigation }) => <CatalogoScreen onSelect={(filmeId) => navigation.navigate('Filme', { filmeId })}
        onLogin={() => navigation.navigate('Login')}
        onOrders={() => { requestDestination({ screen: 'Pedidos' }); navigation.navigate('Login'); }} />}
    </Stack.Screen>
    <Stack.Screen name="Filme" options={{ title: 'Filme' }}>
      {({ route, navigation }) => <FilmeDetalheScreen filmeId={route.params.filmeId}
        onSelectSession={(sessaoId) => { requestDestination({ screen: 'Ingressos', sessaoId }); navigation.navigate('Login'); }} />}
    </Stack.Screen>
    <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Entrar' }} />
    <Stack.Screen name="Cadastro" component={CadastroScreen} options={{ title: 'Cadastro' }} />
  </Stack.Navigator>;
}

function AuthenticatedRoutes() {
  const { pendingDestination, consumeDestination, session } = useAuth();
  const initialTab = pendingDestination?.screen === 'Pedidos' || pendingDestination?.screen === 'Novidades' || pendingDestination?.screen === 'Conta'
    ? pendingDestination.screen : 'Filmes';
  useEffect(() => { consumeDestination(); }, [consumeDestination]);
  return <Stack.Navigator key={session?.token} initialRouteName={pendingDestination?.screen === 'Ingressos' ? 'Ingressos' : 'Principal'} screenOptions={screenOptions}>
    <Stack.Screen name="Principal" options={{ headerShown: false }}>
      {({ navigation }) => <TabRoutes initialTab={initialTab} onSelectFilm={(filmeId) => navigation.navigate('Filme', { filmeId })} />}
    </Stack.Screen>
    <Stack.Screen name="Filme" options={{ title: 'Filme' }}>
      {({ route, navigation }) => <FilmeDetalheScreen filmeId={route.params.filmeId} onSelectSession={(sessaoId) => navigation.navigate('Ingressos', { sessaoId })} />}
    </Stack.Screen>
    <Stack.Screen name="Ingressos" initialParams={pendingDestination?.screen === 'Ingressos' ? { sessaoId: pendingDestination.sessaoId } : undefined} options={{ title: 'Ingressos' }}>
      {({ route, navigation }) => <IngressosScreen sessaoId={route.params.sessaoId}
        onNext={() => navigation.navigate('Produtos')}
        onKeepSelection={(sessaoId) => navigation.replace('Ingressos', { sessaoId })} />}
    </Stack.Screen>
    <Stack.Screen name="Produtos" options={{ title: 'Lanches' }}>
      {({ navigation }) => <ProdutosScreen onNext={() => navigation.navigate('Resumo')} />}
    </Stack.Screen>
    <Stack.Screen name="Resumo" options={{ title: 'Resumo' }}>
      {({ navigation }) => <ResumoScreen onSuccess={(order) => navigation.replace('Confirmacao', { order })}
        onOrders={() => navigation.navigate('Principal', { screen: 'Pedidos' })}
        onReviewSeats={(sessaoId) => navigation.navigate('Ingressos', { sessaoId })}
        onChooseSession={(sessaoId) => { void catalogoApi.sessao(sessaoId)
          .then((sessao) => navigation.navigate('Filme', { filmeId: sessao.filmeId }))
          .catch(() => navigation.navigate('Principal', { screen: 'Filmes' })); }} />}
    </Stack.Screen>
    <Stack.Screen name="Confirmacao" options={{ title: 'Pedido' }}>
      {({ navigation, route }) => <ConfirmacaoScreen order={route.params.order} onOrders={() => navigation.navigate('Principal', { screen: 'Pedidos' })} />}
    </Stack.Screen>
  </Stack.Navigator>;
}

export function AppRoutes() {
  const { ready, session } = useAuth();
  if (!ready) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: theme.colors.background }}>
    <ActivityIndicator color={theme.colors.brand} accessibilityLabel="Restaurando sessão" />
  </View>;
  return session ? <AuthenticatedRoutes /> : <PublicRoutes />;
}
