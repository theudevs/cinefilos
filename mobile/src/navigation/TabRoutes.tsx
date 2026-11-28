import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SymbolView } from 'expo-symbols';
import { CatalogoScreen } from '../screens/CatalogoScreen';
import { PedidosScreen } from '../screens/PedidosScreen';
import { ContaScreen } from '../screens/ContaScreen';
import { NovidadesScreen } from '../screens/NovidadesScreen';
import { theme } from '../theme/theme';

export type TabParamList = { Filmes: undefined; Pedidos: undefined; Novidades: undefined; Conta: undefined };
const Tabs = createBottomTabNavigator<TabParamList>();
const tabIcons = {
  Filmes: { ios: 'film', android: 'movie', web: 'movie' },
  Pedidos: { ios: 'ticket', android: 'confirmation_number', web: 'confirmation_number' },
  Novidades: { ios: 'bell', android: 'notifications', web: 'notifications' },
  Conta: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
} as const;

export function TabRoutes({ initialTab = 'Filmes', onSelectFilm }: {
  initialTab?: keyof TabParamList; onSelectFilm: (id: number) => void;
}) {
  return <Tabs.Navigator initialRouteName={initialTab} screenOptions={({ route }) => ({
    headerShown: false, tabBarActiveTintColor: theme.colors.brand,
    tabBarInactiveTintColor: theme.colors.secondaryText,
    tabBarStyle: { borderTopColor: theme.colors.border, minHeight: 58 },
    tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
    tabBarIcon: ({ color, size }) => <SymbolView name={tabIcons[route.name]} size={size} tintColor={color} />,
  })}>
    <Tabs.Screen name="Filmes" options={{ tabBarAccessibilityLabel: 'Aba Filmes' }}>
      {() => <CatalogoScreen onSelect={onSelectFilm} />}
    </Tabs.Screen>
    <Tabs.Screen name="Pedidos" component={PedidosScreen} options={{ tabBarAccessibilityLabel: 'Aba Pedidos' }} />
    <Tabs.Screen name="Novidades" options={{ tabBarAccessibilityLabel: 'Aba Novidades' }}>
      {() => <NovidadesScreen onSelectFilm={onSelectFilm} />}
    </Tabs.Screen>
    <Tabs.Screen name="Conta" component={ContaScreen} options={{ tabBarAccessibilityLabel: 'Aba Conta' }} />
  </Tabs.Navigator>;
}
