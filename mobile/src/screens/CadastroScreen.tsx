import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { request, HttpError } from '../api/http';
import { useAuth } from '../auth/AuthProvider';
import { Action, commonStyles } from '../components/ScreenUi';
import type { RootParamList } from '../navigation/AppRoutes';
import { theme } from '../theme/theme';

export function CadastroScreen({ navigation }: NativeStackScreenProps<RootParamList, 'Cadastro'>) {
  const { signIn } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    if (!name.trim() || !email.trim() || !password) { setError('Preencha nome, e-mail e senha.'); return; }
    setBusy(true);
    setError('');
    try {
      await request('/users', { method: 'POST', body: { name: name.trim(), email: email.trim(), password } });
      try {
        await signIn(email.trim(), password);
      } catch {
        navigation.navigate('Login', { email: email.trim() });
      }
    } catch (cause) {
      setError(cause instanceof HttpError && cause.status === 409
        ? 'Este e-mail já está cadastrado.' : cause instanceof Error ? cause.message : 'Não foi possível criar a conta.');
    } finally { setBusy(false); }
  }

  return <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
    <Text style={commonStyles.title}>Criar conta</Text>
    <Text style={styles.label}>Nome completo</Text>
    <TextInput accessibilityLabel="Nome completo" autoComplete="name" value={name} onChangeText={setName} style={styles.input} />
    <Text style={styles.label}>E-mail</Text>
    <TextInput accessibilityLabel="E-mail" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail} style={styles.input} />
    <Text style={styles.label}>Senha</Text>
    <TextInput accessibilityLabel="Senha" secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} style={styles.input} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <Action label={busy ? 'Criando conta…' : 'Cadastrar'} disabled={busy} onPress={() => void submit()} />
    <Action label="Já tenho conta" secondary onPress={() => navigation.navigate('Login')} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  form: { flexGrow: 1, padding: theme.spacing.lg, justifyContent: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.background },
  label: { ...theme.typography.caption, color: theme.colors.text, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.sm, minHeight: 48, paddingHorizontal: theme.spacing.md, color: theme.colors.text },
  error: { ...theme.typography.caption, color: theme.colors.brandDark },
});
