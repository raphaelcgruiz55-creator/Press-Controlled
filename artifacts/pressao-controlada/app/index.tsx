import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Redirect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { useAuth } from '@clerk/expo';
import { useColors } from '@/hooks/useColors';
import { LoadingState, PrimaryButton, TextButton } from '@/components/AppUI';

export default function LandingScreen() {
  const colors = useColors();
  const { hydrated, onboardingComplete, markOnboardingComplete } = useAppState();
  const { isSignedIn } = useAuth();
  if (!hydrated) return <LoadingState />;
  if (isSignedIn) return <Redirect href="/(tabs)" />;
  if (onboardingComplete) return <Redirect href={"/(auth)/login" as never} />;
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient colors={[colors.navySoft, colors.background]} style={StyleSheet.absoluteFill} />
      <View style={styles.top}><View style={[styles.logo, { backgroundColor: colors.primary }]}><Ionicons name="pulse" size={33} color={colors.primaryForeground} /></View><Text style={[styles.brand, { color: colors.foreground }]}>Pressão <Text style={{ color: colors.primary }}>Controlada</Text></Text></View>
      <View style={styles.hero}><View style={[styles.orbit, { borderColor: colors.primary }]}><View style={[styles.orbitInner, { backgroundColor: colors.card }]}><Feather name="activity" size={50} color={colors.primary} /></View></View><Text style={[styles.title, { color: colors.foreground }]}>Cuide do seu histórico, com mais clareza.</Text><Text style={[styles.description, { color: colors.mutedForeground }]}>Registre suas medições de pressão arterial de forma simples, segura e organizada.</Text></View>
      <View style={styles.bottom}><View style={[styles.notice, { backgroundColor: colors.card, borderColor: colors.border }]}><Feather name="info" size={18} color={colors.primary} /><Text style={[styles.noticeText, { color: colors.mutedForeground }]}>Este app não mede pressão. Os valores devem ser inseridos manualmente e o app não substitui acompanhamento médico.</Text></View><PrimaryButton label="Começar agora" onPress={async () => { await markOnboardingComplete(); router.push('/(auth)/login' as never); }} icon="arrow-right" /><TextButton label="Já tenho uma conta" onPress={async () => { await markOnboardingComplete(); router.push('/(auth)/login' as never); }} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 68, paddingBottom: 30, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 53, height: 53, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 21, fontFamily: 'Inter_700Bold', letterSpacing: -0.4 },
  hero: { alignItems: 'center', marginTop: 20 },
  orbit: { width: 156, height: 156, borderRadius: 80, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 35 },
  orbitInner: { width: 116, height: 116, borderRadius: 40, alignItems: 'center', justifyContent: 'center', shadowColor: '#10233F', shadowOpacity: 0.1, shadowRadius: 18, elevation: 5 },
  title: { fontSize: 31, lineHeight: 36, textAlign: 'center', fontFamily: 'Inter_700Bold', letterSpacing: -1 },
  description: { textAlign: 'center', fontSize: 15, lineHeight: 23, fontFamily: 'Inter_400Regular', maxWidth: 320, marginTop: 13 },
  bottom: { gap: 9 },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderRadius: 16, borderWidth: 1, padding: 13, marginBottom: 8 },
  noticeText: { flex: 1, fontSize: 11, lineHeight: 17, fontFamily: 'Inter_500Medium' },
});