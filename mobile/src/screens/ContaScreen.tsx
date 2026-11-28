import React from 'react';
import { ScrollView, Text } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { Action, commonStyles } from '../components/ScreenUi';

export function ContaScreen() {
  const { session, signOut } = useAuth();
  return <ScrollView style={commonStyles.page} contentContainerStyle={commonStyles.content}>
    <Text style={commonStyles.title}>Minha conta</Text>
    <Text style={commonStyles.body}>{session?.user.name ?? 'Cliente'}</Text>
    <Text style={commonStyles.muted}>{session?.user.email}</Text>
    <Action label="Sair" onPress={() => void signOut()} />
  </ScrollView>;
}
