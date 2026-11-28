import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../auth/AuthProvider';
import { HttpError } from '../api/http';
import { Action, commonStyles } from '../components/ScreenUi';
import type { RootParamList } from '../navigation/AppRoutes';
import { theme } from '../theme/theme';

export function LoginScreen({ navigation, route }: NativeStackScreenProps<RootParamList, 'Login'>) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) { setError('Informe e-mail e senha.'); return; }
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
    } catch (cause) {
      setError(cause instanceof HttpError && cause.status === 401
        ? 'E-mail ou senha incorretos.' : cause instanceof Error ? cause.message : 'Não foi possível entrar.');
    } finally { setBusy(false); }
  }

  return <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
    <Text style={styles.brand}>CINÉFILOS</Text>
    <Text style={commonStyles.title}>Entrar</Text>
    <Text style={styles.label}>E-mail</Text>
    <TextInput accessibilityLabel="E-mail" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} style={styles.input} />
    <Text style={styles.label}>Senha</Text>
    <TextInput accessibilityLabel="Senha" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} style={styles.input} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Action label={busy ? 'Entrando…' : 'Entrar'} disabled={busy} onPress={() => void submit()} />
    <Action label="Criar conta" secondary onPress={() => navigation.navigate('Cadastro')} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  form: { flexGrow: 1, padding: theme.spacing.lg, justifyContent: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.background },
  brand: { color: theme.colors.brand, fontWeight: '800', letterSpacing: 2 },
  label: { ...theme.typography.caption, color: theme.colors.text, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.sm, minHeight: 48, paddingHorizontal: theme.spacing.md, color: theme.colors.text },
  error: { ...theme.typography.caption, color: theme.colors.brandDark },
});
