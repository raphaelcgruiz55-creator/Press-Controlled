import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { Card, Header, PrimaryButton, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';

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
  const { reminder, updateReminder } = useAppState();
  const [time, setTime] = useState(reminder.time);
  const [enabled, setEnabled] = useState(reminder.enabled);
  const [days, setDays] = useState<number[]>(reminder.days);

  useEffect(() => {
    setTime(reminder.time);
    setEnabled(reminder.enabled);
    setDays(reminder.days);
  }, [reminder]);

  const toggleDay = (day: number) => setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort());
  const save = async () => {
    try {
      await updateReminder({ enabled, time, days });
      Alert.alert('Lembrete atualizado', enabled ? 'Você receberá um lembrete no horário escolhido.' : 'O lembrete diário foi desativado.');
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
      <View style={[styles.info, { backgroundColor: colors.navySoft }]}><Feather name="info" size={16} color={colors.primary} /><Text style={[styles.infoText, { color: colors.mutedForeground }]}>Você receberá uma notificação no horário selecionado para lembrar de registrar sua pressão arterial.</Text></View>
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
});