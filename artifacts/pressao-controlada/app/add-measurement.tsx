import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { Field, Header, PrimaryButton, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';
import type { MeasurementDraft } from '@/types/app';

const today = new Date();
const pad = (value: number) => String(value).padStart(2, '0');
const initialDraft: MeasurementDraft = {
  date: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
  time: `${pad(today.getHours())}:${pad(today.getMinutes())}`,
  systolic: '',
  diastolic: '',
  pulse: '',
  notes: '',
};

export default function AddMeasurementScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id?: string }>();
  const { measurements, saveMeasurement } = useAppState();
  const existing = useMemo(() => measurements.find((item) => item.id === params.id), [measurements, params.id]);
  const [draft, setDraft] = useState<MeasurementDraft>(existing ? {
    date: existing.measuredAt.slice(0, 10),
    time: existing.measuredAt.slice(11, 16),
    systolic: String(existing.systolic),
    diastolic: String(existing.diastolic),
    pulse: String(existing.pulse),
    notes: existing.notes ?? '',
  } : initialDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key: keyof MeasurementDraft, value: string) => setDraft((prev) => ({ ...prev, [key]: key === 'systolic' || key === 'diastolic' || key === 'pulse' ? value.replace(/[^0-9]/g, '') : value }));

  const handleSave = async () => {
    const systolic = Number(draft.systolic);
    const diastolic = Number(draft.diastolic);
    const pulse = Number(draft.pulse);
    if (!draft.date || !draft.time || !draft.systolic || !draft.diastolic || !draft.pulse) {
      setError('Preencha a data, horário, pressão e pulso.');
      return;
    }
    if (systolic < 60 || systolic > 260 || diastolic < 30 || diastolic > 180 || pulse < 25 || pulse > 240) {
      setError('Confira os valores informados. Eles parecem estar fora de uma faixa possível.');
      return;
    }
    if (systolic <= diastolic) {
      setError('A pressão sistólica deve ser maior que a diastólica.');
      return;
    }
    const measuredAt = new Date(`${draft.date}T${draft.time}:00`).toISOString();
    try {
      setSaving(true);
      await saveMeasurement({ id: existing?.id, userId: '', systolic, diastolic, pulse, measuredAt, notes: draft.notes.trim() });
      Alert.alert('Medição salva', 'Seu histórico foi atualizado.', [{ text: 'Continuar', onPress: () => router.replace('/(tabs)') }]);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Não foi possível sincronizar agora.';
      setError(message);
      Alert.alert(
        'Medição salva neste dispositivo',
        `${message} Ela continuará salva aqui e o app tentará novamente quando houver conexão.`,
        [{ text: 'Continuar', onPress: () => router.replace('/(tabs)') }],
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title={existing ? 'Editar medição' : 'Registrar medição'} subtitle="Insira os valores do seu aparelho." onBack={() => router.back()} />
      <View style={[styles.disclaimer, { backgroundColor: colors.lavenderSoft }]}><Feather name="info" size={16} color={colors.accentForeground} /><Text style={[styles.disclaimerText, { color: colors.accentForeground }]}>Os valores são inseridos manualmente. Este registro não é um diagnóstico médico.</Text></View>
      <View style={styles.row}><View style={styles.half}><Field label="Data" value={draft.date} onChangeText={(value) => set('date', value)} placeholder="AAAA-MM-DD" autoCapitalize="none" /></View><View style={styles.half}><Field label="Hora" value={draft.time} onChangeText={(value) => set('time', value)} placeholder="08:00" autoCapitalize="none" /></View></View>
      <Field label="Pressão sistólica (mmHg)" value={draft.systolic} onChangeText={(value) => set('systolic', value)} placeholder="Ex.: 120" keyboardType="numeric" autoCapitalize="none" />
      <Field label="Pressão diastólica (mmHg)" value={draft.diastolic} onChangeText={(value) => set('diastolic', value)} placeholder="Ex.: 80" keyboardType="numeric" autoCapitalize="none" />
      <Field label="Pulso (bpm)" value={draft.pulse} onChangeText={(value) => set('pulse', value)} placeholder="Ex.: 72" keyboardType="numeric" autoCapitalize="none" />
      <Field label="Observação (opcional)" value={draft.notes} onChangeText={(value) => set('notes', value)} placeholder="Ex.: após exercício, antes do café..." multiline />
      {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
      <PrimaryButton label={saving ? 'Salvando...' : existing ? 'Salvar alterações' : 'Salvar medição'} onPress={() => void handleSave()} disabled={saving} icon="check" />
      <Text style={[styles.helper, { color: colors.mutedForeground }]}>Você pode registrar várias medições no mesmo dia.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  disclaimer: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 15, marginBottom: 20 },
  disclaimerText: { flex: 1, fontSize: 12, lineHeight: 18, fontFamily: 'Inter_500Medium' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  error: { fontSize: 12, lineHeight: 18, fontFamily: 'Inter_600SemiBold', marginTop: -3, marginBottom: 7 },
  helper: { textAlign: 'center', fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 12 },
});