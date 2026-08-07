import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSignUp } from '@clerk/expo';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { BrandMark, Field, PrimaryButton, TextButton } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function getErrorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'errors' in error) {
    const errors = (error as { errors?: Array<{ longMessage?: string; message?: string }> }).errors;
    return errors?.[0]?.longMessage ?? errors?.[0]?.message;
  }
  return undefined;
}

export default function RegisterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signUp, fetchStatus } = useSignUp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async () => {
    setError('');
    if (!name.trim() || !email.trim() || password.length < 8 || password !== confirmation) {
      setError('Preencha todos os campos. A senha deve ter 8 caracteres e as duas senhas devem coincidir.');
      return;
    }
    try {
      const result = await signUp.password({ emailAddress: email.trim(), password });
      if (result.error) {
        setError(getErrorMessage(result.error) ?? 'Não foi possível criar sua conta.');
        return;
      }
      await signUp.update({ firstName: name.trim() });
      await signUp.verifications.sendEmailCode();
    } catch (caught) {
      setError(getErrorMessage(caught) ?? 'Não foi possível criar sua conta agora.');
    }
  };

  const handleVerify = async () => {
    setError('');
    try {
      const result = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (result.error) {
        setError(getErrorMessage(result.error) ?? 'Código inválido ou expirado.');
        return;
      }
      if (signUp.status === 'complete') {
        await signUp.finalize({ navigate: () => router.replace('/(tabs)') });
      }
    } catch (caught) {
      setError(getErrorMessage(caught) ?? 'Não foi possível confirmar o código.');
    }
  };

  const verification = signUp.status === 'missing_requirements' && signUp.unverifiedFields?.includes('email_address');
  return (
    <KeyboardAwareScrollViewCompat
      bottomOffset={70}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 30, backgroundColor: colors.background }]}
    >
      <BrandMark />
      <Text style={[styles.title, { color: colors.foreground }]}>{verification ? 'Confirme seu e-mail' : 'Criar sua conta'}</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{verification ? `Enviamos um código de confirmação para ${email}.` : 'Tenha um lugar simples para acompanhar sua rotina de saúde.'}</Text>
      {verification ? <><Field label="Código de verificação" value={code} onChangeText={setCode} placeholder="000000" keyboardType="numeric" autoCapitalize="none" /><PrimaryButton label="Confirmar e-mail" onPress={handleVerify} disabled={fetchStatus === 'fetching'} icon="check" /><TextButton label="Enviar outro código" onPress={() => void signUp.verifications.sendEmailCode()} /></> : <><Field label="Nome" value={name} onChangeText={setName} placeholder="Como podemos chamar você?" /><Field label="E-mail" value={email} onChangeText={setEmail} placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" /><Field label="Senha" value={password} onChangeText={setPassword} placeholder="Mínimo de 8 caracteres" secureTextEntry autoCapitalize="none" /><Field label="Confirmar senha" value={confirmation} onChangeText={setConfirmation} placeholder="Repita sua senha" secureTextEntry autoCapitalize="none" /><PrimaryButton label="Criar conta" onPress={handleCreate} disabled={fetchStatus === 'fetching'} icon="arrow-right" /></>}
      {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
      <View style={styles.footer}><Text style={[styles.footerText, { color: colors.mutedForeground }]}>Já tem uma conta?</Text><TextButton label="Entrar" onPress={() => router.back()} /></View>
      <Text style={[styles.terms, { color: colors.mutedForeground }]}>Ao continuar, você concorda com os termos de uso e o aviso de privacidade.</Text>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  title: { fontSize: 31, fontFamily: 'Inter_700Bold', letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginTop: 8, marginBottom: 26, maxWidth: 320 },
  error: { fontSize: 12, lineHeight: 18, fontFamily: 'Inter_500Medium', marginTop: 12 },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 'auto', paddingTop: 28 },
  footerText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  terms: { fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 18, fontFamily: 'Inter_400Regular' },
});