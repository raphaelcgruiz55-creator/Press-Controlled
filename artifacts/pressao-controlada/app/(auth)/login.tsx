import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSignIn } from '@clerk/expo';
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

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, fetchStatus } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Preencha seu e-mail e sua senha para continuar.');
      return;
    }
    try {
      const result = await signIn.password({ emailAddress: email.trim(), password });
      if (result.error) {
        setError(getErrorMessage(result.error) ?? 'Não foi possível entrar. Confira seus dados.');
        return;
      }
      if (signIn.status === 'complete') {
        await signIn.finalize({ navigate: () => router.replace('/(tabs)') });
      }
    } catch (caught) {
      setError(getErrorMessage(caught) ?? 'Não foi possível entrar agora. Tente novamente.');
    }
  };

  const handleResetStart = async () => {
    setError('');
    if (!email.trim()) {
      setError('Informe seu e-mail para receber o código de recuperação.');
      return;
    }
    try {
      await signIn.create({ identifier: email.trim() });
      await signIn.resetPasswordEmailCode.sendCode();
      setResetSent(true);
    } catch (caught) {
      setError(getErrorMessage(caught) ?? 'Não foi possível enviar o código. Verifique o e-mail.');
    }
  };

  const handleResetConfirm = async () => {
    setError('');
    if (!resetCode.trim() || newPassword.length < 8) {
      setError('Digite o código e uma nova senha com pelo menos 8 caracteres.');
      return;
    }
    try {
      const result = await signIn.resetPasswordEmailCode.verifyCode({ code: resetCode.trim() });
      if (result.error) {
        setError(getErrorMessage(result.error) ?? 'Código inválido ou expirado.');
        return;
      }
      const passwordResult = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
      if (passwordResult.error) {
        setError(getErrorMessage(passwordResult.error) ?? 'Não foi possível atualizar sua senha.');
        return;
      }
      Alert.alert('Senha atualizada', 'Agora você já pode entrar com sua nova senha.');
      setForgotMode(false);
      setResetSent(false);
      setResetCode('');
      setNewPassword('');
    } catch (caught) {
      setError(getErrorMessage(caught) ?? 'Não foi possível atualizar sua senha agora.');
    }
  };

  return (
    <KeyboardAwareScrollViewCompat
      bottomOffset={70}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 30, backgroundColor: colors.background }]}
    >
      <BrandMark />
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.foreground }]}>{forgotMode ? 'Recupere o acesso' : 'Entrar'}</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{forgotMode ? 'Enviaremos um código seguro para o seu e-mail.' : 'Acesse sua conta para acompanhar suas medições.'}</Text>
      </View>
      <Field label="E-mail" value={email} onChangeText={setEmail} placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" />
      {forgotMode && resetSent ? (
        <>
          <View style={[styles.codeNotice, { backgroundColor: colors.navySoft }]}><Text style={[styles.codeNoticeText, { color: colors.foreground }]}>Código enviado para {email}</Text></View>
          <Field label="Código de verificação" value={resetCode} onChangeText={setResetCode} placeholder="000000" keyboardType="numeric" autoCapitalize="none" />
          <Field label="Nova senha" value={newPassword} onChangeText={setNewPassword} placeholder="Mínimo de 8 caracteres" secureTextEntry autoCapitalize="none" />
          <PrimaryButton label="Atualizar senha" onPress={handleResetConfirm} disabled={fetchStatus === 'fetching'} icon="check" />
        </>
      ) : forgotMode ? (
        <PrimaryButton label="Enviar código" onPress={handleResetStart} disabled={fetchStatus === 'fetching'} icon="mail" />
      ) : (
        <>
          <Field label="Senha" value={password} onChangeText={setPassword} placeholder="Sua senha" secureTextEntry autoCapitalize="none" />
          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <Pressable onPress={() => setForgotMode(true)} style={styles.forgot}><Text style={[styles.forgotText, { color: colors.primary }]}>Esqueci minha senha</Text></Pressable>
          <PrimaryButton label="Entrar" onPress={handleLogin} disabled={fetchStatus === 'fetching'} icon="arrow-right" />
          <View style={styles.divider}><View style={[styles.line, { backgroundColor: colors.border }]} /><Text style={[styles.or, { color: colors.mutedForeground }]}>ou</Text><View style={[styles.line, { backgroundColor: colors.border }]} /></View>
          <PrimaryButton label="Continuar com Google" onPress={() => Alert.alert('Google', 'O login social será conectado na configuração de provedores do Clerk.')} variant="secondary" icon="globe" />
        </>
      )}
      {forgotMode && <TextButton label="Voltar para entrar" onPress={() => { setForgotMode(false); setResetSent(false); setError(''); }} />}
      {!forgotMode && <View style={styles.footer}><Text style={[styles.footerText, { color: colors.mutedForeground }]}>Ainda não tem uma conta?</Text><TextButton label="Cadastre-se" onPress={() => router.push('/(auth)/register' as never)} /></View>}
      {error && forgotMode ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24 },
  heading: { marginBottom: 26 },
  title: { fontSize: 32, fontFamily: 'Inter_700Bold', letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22, fontFamily: 'Inter_400Regular', marginTop: 8, maxWidth: 320 },
  error: { fontSize: 12, lineHeight: 18, fontFamily: 'Inter_500Medium', marginTop: -6, marginBottom: 8 },
  forgot: { alignSelf: 'flex-end', marginTop: -6, marginBottom: 8 },
  forgotText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 17 },
  line: { height: 1, flex: 1 },
  or: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: 'auto', paddingTop: 28 },
  footerText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  codeNotice: { padding: 13, borderRadius: 14, marginBottom: 16 },
  codeNoticeText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
});