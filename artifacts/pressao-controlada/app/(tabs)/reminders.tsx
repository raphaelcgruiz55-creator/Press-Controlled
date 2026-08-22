import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { Card, Header, PrimaryButton, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';
import {
  getReminderNotificationPermission,
  requestReminderNotificationPermission,
  type ReminderNotificationPermission,
} from '@/services/reminder-notifications';

const week = [
  { value: 0, label: 'D' },
  { value: 1, label: 'S' },
  { value: 2, label: 'T' },
  { value: 3, label: 'Q' },
  { value: 4, label: 'Q' },
  { value: 5, label: 'S' },
  { value: 6, label: 'S' },
];

export default function RemindersScreen() {
  const colors = useColors();
  const { reminder, updateReminder, resyncReminderNotifications } = useAppState();
  const [time, setTime] = useState(reminder.time);
  const [enabled, setEnabled] = useState(reminder.enabled);
  const [days, setDays] = useState<number[]>(reminder.days);
  const [notificationPermission, setNotificationPermission] = useState<ReminderNotificationPermission | null>(null);

  useEffect(() => {
    setTime(reminder.time);
    setEnabled(reminder.enabled);
    setDays(reminder.days);
  }, [reminder]);

  const refreshPermission = useCallback(async () => {
    const permission = await getReminderNotificationPermission();
    setNotificationPermission(permission);
    return permission;
  }, []);

  useEffect(() => {
    void refreshPermission();
  }, [refreshPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refreshPermission().then((permission) => {
        if (permission.granted) void resyncReminderNotifications();
      });
    });
    return () => subscription.remove();
  }, [refreshPermission, resyncReminderNotifications]);

  const toggleDay = (day: number) => setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort());
  const requestPermission = async () => {
    const current = await refreshPermission();
    if (current.granted || !current.available) return current.granted;

    if (!current.canAskAgain) {
      Alert.alert(
        'Notificações desativadas',
        'Para receber lembretes, permita notificações nas configurações do aparelho.',
        [
          { text: 'Agora não', style: 'cancel' },
          {
            text: 'Abrir configurações',
            onPress: () => {
              if (Platform.OS !== 'web') void Linking.openSettings();
            },
          },
        ],
      );
      return false;
    }

    const updated = await requestReminderNotificationPermission();
    setNotificationPermission(updated);
    if (updated.granted && reminder.enabled) {
      const schedule = await resyncReminderNotifications();
      if (schedule.status === 'failed') {
        Alert.alert('Permissão concedida', 'Não foi possível agendar o lembrete neste aparelho. Tente salvar o lembrete novamente.');
      }
    }
    return updated.granted;
  };

  const save = async () => {
    if (enabled && days.length === 0) {
      Alert.alert('Escolha pelo menos um dia', 'Selecione os dias em que você quer receber o lembrete.');
      return;
    }

    if (enabled && Platform.OS !== 'web' && !(await refreshPermission()).granted) {
      const permissionGranted = await new Promise<boolean>((resolve) => {
        Alert.alert(
          'Ativar notificações?',
          'Precisamos da sua permissão para enviar o lembrete no horário e nos dias escolhidos.',
          [
            { text: 'Agora não', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Continuar', onPress: () => void requestPermission().then(resolve) },
          ],
        );
      });
      if (!permissionGranted) return;
    }

    try {
      const result = await updateReminder({ enabled, time, days });
      if (!enabled) {
        Alert.alert('Lembrete atualizado', 'O lembrete diário foi desativado.');
      } else if (result.schedule.status === 'scheduled') {
        Alert.alert(
          'Lembrete atualizado',
          result.synced
            ? 'Você receberá um lembrete no horário escolhido.'
            : 'O lembrete foi agendado neste aparelho. A preferência será sincronizada quando houver conexão.',
        );
      } else if (result.schedule.status === 'unavailable') {
        Alert.alert('Preferência salva', 'Lembretes locais funcionam no aplicativo para celular. Nesta prévia web, nenhuma notificação será enviada.');
      } else if (result.schedule.status === 'permission-denied') {
        Alert.alert('Permissão necessária', 'O lembrete foi salvo, mas as notificações precisam ser permitidas para que ele seja enviado.');
      } else {
        Alert.alert('Preferência salva', 'Não foi possível agendar o lembrete neste aparelho. Tente novamente em instantes.');
      }
    } catch {
      Alert.alert(
        'Lembrete salvo neste dispositivo',
        'Não foi possível sincronizar agora. O app tentará novamente quando houver conexão.',
      );
    }
  };

  return (
    <Screen>
      <Header title="Lembretes" subtitle="Crie um ritmo que funcione para você." />
      <Card style={styles.toggleCard}>
        <View style={[styles.reminderIcon, { backgroundColor: colors.lavenderSoft }]}><Feather name="bell" size={20} color={colors.accentForeground} /></View>
        <View style={styles.toggleCopy}><Text style={[styles.toggleTitle, { color: colors.foreground }]}>Lembrete diário</Text><Text style={[styles.toggleDescription, { color: colors.mutedForeground }]}>{enabled ? 'Ativo para os dias selecionados' : 'Desativado por enquanto'}</Text></View>
        <Switch testID="reminder-switch" value={enabled} onValueChange={setEnabled} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={colors.card} />
      </Card>
      <Text style={[styles.label, { color: colors.foreground }]}>Horário do lembrete</Text>
      <Card style={styles.timeCard}><Feather name="clock" size={20} color={colors.primary} /><Text style={[styles.time, { color: colors.foreground }]}>{time}</Text><View style={styles.timeButtons}><Pressable onPress={() => setTime('08:00')} style={[styles.quickTime, { backgroundColor: time === '08:00' ? colors.navySoft : colors.muted }]}><Text style={[styles.quickTimeText, { color: time === '08:00' ? colors.primary : colors.mutedForeground }]}>08:00</Text></Pressable><Pressable onPress={() => setTime('20:00')} style={[styles.quickTime, { backgroundColor: time === '20:00' ? colors.navySoft : colors.muted }]}><Text style={[styles.quickTimeText, { color: time === '20:00' ? colors.primary : colors.mutedForeground }]}>20:00</Text></Pressable></View></Card>
      <Text style={[styles.label, { color: colors.foreground }]}>Repetir nos dias</Text>
      <View style={styles.daysRow}>{week.map((day) => <Pressable key={day.value} onPress={() => toggleDay(day.value)} style={[styles.day, { backgroundColor: days.includes(day.value) ? colors.primary : colors.card, borderColor: days.includes(day.value) ? colors.primary : colors.border }]}><Text style={[styles.dayText, { color: days.includes(day.value) ? colors.primaryForeground : colors.mutedForeground }]}>{day.label}</Text></Pressable>)}</View>
      <View style={[styles.info, { backgroundColor: colors.navySoft }]}><Feather name="info" size={16} color={colors.primary} /><Text style={[styles.infoText, { color: colors.mutedForeground }]}>{Platform.OS === 'web' ? 'Lembretes locais são enviados pelo aplicativo no celular. Nesta prévia web, sua preferência pode ser salva, mas notificações não serão disparadas.' : 'Você receberá uma notificação no horário selecionado para lembrar de registrar sua pressão arterial.'}</Text></View>
      {Platform.OS !== 'web' && notificationPermission && !notificationPermission.granted ? <Pressable testID="notification-permission-button" onPress={() => void requestPermission()} style={[styles.permissionButton, { borderColor: colors.primary }]}><Feather name="bell" size={16} color={colors.primary} /><Text style={[styles.permissionText, { color: colors.primary }]}>{notificationPermission.canAskAgain ? 'Permitir notificações' : 'Abrir configurações de notificações'}</Text></Pressable> : null}
      <PrimaryButton label="Salvar lembrete" onPress={() => void save()} icon="check" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggleCard: { flexDirection: 'row', alignItems: 'center', padding: 15 },
  reminderIcon: { width: 43, height: 43, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  toggleCopy: { flex: 1 },
  toggleTitle: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  toggleDescription: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 4 },
  label: { fontSize: 13, fontFamily: 'Inter_700Bold', marginBottom: 10, marginTop: 8 },
  timeCard: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  time: { fontSize: 28, fontFamily: 'Inter_700Bold', marginLeft: 12, letterSpacing: -0.8 },
  timeButtons: { flexDirection: 'row', gap: 7, marginLeft: 'auto' },
  quickTime: { paddingHorizontal: 9, paddingVertical: 8, borderRadius: 10 },
  quickTimeText: { fontSize: 11, fontFamily: 'Inter_700Bold' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  day: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  dayText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 14, borderRadius: 15, marginBottom: 10 },
  infoText: { flex: 1, fontSize: 12, lineHeight: 18, fontFamily: 'Inter_400Regular' },
  permissionButton: { minHeight: 46, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 },
  permissionText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
});