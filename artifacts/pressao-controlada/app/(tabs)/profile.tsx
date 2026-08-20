import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useClerk } from '@clerk/expo';
import { useAppState } from '@/context/AppContext';
import { Card, Header, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';

const options = [
  { label: 'Lembretes', icon: 'bell' as const, route: '/reminders' },
  { label: 'Informações do aplicativo', icon: 'info' as const },
  { label: 'Política de Privacidade', icon: 'shield' as const },
  { label: 'Termos de Uso', icon: 'file-text' as const },
  { label: 'Disclaimer médico', icon: 'heart' as const },
  { label: 'Suporte', icon: 'help-circle' as const },
];

export default function ProfileScreen() {
  const colors = useColors();
  const { profile, syncNotice } = useAppState();
  const { signOut } = useClerk();
  const initials = profile?.name?.split(' ').slice(0, 2).map((name) => name[0]).join('').toUpperCase() ?? 'PC';
  const showInfo = (label: string) => Alert.alert(label, label === 'Disclaimer médico' ? 'Este aplicativo organiza registros informados manualmente. Ele não mede pressão, não diagnostica e não recomenda medicamentos ou tratamentos. Procure um profissional de saúde para orientação.' : 'Esta seção estará disponível em uma próxima atualização.');

  return (
    <Screen>
      <Header title="Perfil" subtitle="Sua conta e preferências." />
      {syncNotice ? <View style={[styles.syncNotice, { backgroundColor: colors.lavenderSoft }]}><Feather name="cloud-off" size={16} color={colors.accentForeground} /><Text style={[styles.syncNoticeText, { color: colors.accentForeground }]}>{syncNotice}</Text></View> : null}
      <Card style={[styles.profileCard, { backgroundColor: colors.navySoft, borderColor: 'transparent' }]}><View style={[styles.avatar, { backgroundColor: colors.primary }]}><Text style={[styles.avatarText, { color: colors.primaryForeground }]}>{initials}</Text></View><View style={styles.profileCopy}><Text style={[styles.name, { color: colors.foreground }]}>{profile?.name ?? 'Minha conta'}</Text><Text style={[styles.email, { color: colors.mutedForeground }]}>{profile?.email ?? 'Conta autenticada'}</Text></View><Feather name="edit-3" size={17} color={colors.primary} /></Card>
      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>PREFERÊNCIAS E INFORMAÇÕES</Text>
      <Card style={styles.optionsCard}>{options.map((option, index) => <Pressable key={option.label} onPress={() => option.route ? router.push(option.route as never) : showInfo(option.label)} style={[styles.option, index < options.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}><View style={[styles.optionIcon, { backgroundColor: colors.muted }]}><Feather name={option.icon} size={16} color={colors.primary} /></View><Text style={[styles.optionLabel, { color: colors.foreground }]}>{option.label}</Text><Feather name="chevron-right" size={16} color={colors.mutedForeground} /></Pressable>)}</Card>
      <Pressable onPress={() => Alert.alert('Sair da conta', 'Tem certeza que deseja sair?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => void signOut() }])} style={[styles.signOut, { borderColor: colors.dangerSoft }]}><Feather name="log-out" size={17} color={colors.destructive} /><Text style={[styles.signOutText, { color: colors.destructive }]}>Sair da conta</Text></Pressable>
      <Text style={[styles.version, { color: colors.mutedForeground }]}>Pressão Controlada · Versão 1.0.0</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  syncNotice: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 15, marginBottom: 12 },
  syncNoticeText: { flex: 1, fontSize: 12, lineHeight: 18, fontFamily: 'Inter_500Medium' },
  avatar: { width: 54, height: 54, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  avatarText: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  profileCopy: { flex: 1 },
  name: { fontSize: 16, fontFamily: 'Inter_700Bold' },
  email: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 4 },
  sectionLabel: { fontSize: 10, letterSpacing: 1.1, fontFamily: 'Inter_700Bold', marginBottom: 10, marginTop: 8 },
  optionsCard: { paddingVertical: 2, paddingHorizontal: 0 },
  option: { minHeight: 57, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, gap: 12 },
  optionIcon: { width: 31, height: 31, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { flex: 1, fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  signOut: { minHeight: 52, borderRadius: 15, borderWidth: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 },
  signOutText: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  version: { textAlign: 'center', fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 22 },
});