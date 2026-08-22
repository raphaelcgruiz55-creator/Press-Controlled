import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { type NavigationAction, useNavigation, usePreventRemove } from '@react-navigation/native';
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
  const navigation = useNavigation();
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
  const [submitted, setSubmitted] = useState(false);
  const [showDiscardPrompt, setShowDiscardPrompt] = useState(false);
  const [allowRouteRemoval, setAllowRouteRemoval] = useState(false);
  const pendingNavigationAction = useRef<NavigationAction | null>(null);
  const pendingExit = useRef<(() => void) | null>(null);
  const saveInFlight = useRef(false);
  const set = (key: keyof MeasurementDraft, value: string) => setDraft((prev) => ({ ...prev, [key]: key === 'systolic' || key === 'diastolic' || key === 'pulse' ? value.replace(/[^0-9]/g, '') : value }));
  const hasUnsavedChanges = existing
    ? draft.date !== existing.measuredAt.slice(0, 10)
      || draft.time !== existing.measuredAt.slice(11, 16)
      || draft.systolic !== String(existing.systolic)
      || draft.diastolic !== String(existing.diastolic)
      || draft.pulse !== String(existing.pulse)
      || draft.notes !== (existing.notes ?? '')
    : Boolean(draft.systolic || draft.diastolic || draft.pulse || draft.notes || draft.date !== initialDraft.date || draft.time !== initialDraft.time);

  const leaveScreen = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as never);
    }
  };

  usePreventRemove(hasUnsavedChanges && !allowRouteRemoval, ({ data }) => {
    pendingNavigationAction.current = data.action;
    pendingExit.current = null;
    setShowDiscardPrompt(true);
  });

  useEffect(() => {
    if (!allowRouteRemoval) return;
    const action = pendingNavigationAction.current;
    const exit = pendingExit.current;
    pendingNavigationAction.current = null;
    pendingExit.current = null;
    if (action) {
      navigation.dispatch(action);
    } else if (exit) {
      exit();
    } else {
      leaveScreen();
    }
  }, [allowRouteRemoval, navigation]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!hasUnsavedChanges || allowRouteRemoval) return false;
      pendingNavigationAction.current = null;
      pendingExit.current = null;
      setShowDiscardPrompt(true);
      return true;
    });
    return () => subscription.remove();
  }, [allowRouteRemoval, hasUnsavedChanges]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !hasUnsavedChanges || allowRouteRemoval) return;
    const preventUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', preventUnload);
    return () => window.removeEventListener('beforeunload', preventUnload);
  }, [allowRouteRemoval, hasUnsavedChanges]);

  const handleBack = () => {
    if (!hasUnsavedChanges) {
      leaveScreen();
      return;
    }
    pendingNavigationAction.current = null;
    pendingExit.current = null;
    setShowDiscardPrompt(true);
  };

  const leaveAfterSave = () => {
    setSubmitted(true);
    pendingNavigationAction.current = null;
    pendingExit.current = () => router.replace('/(tabs)/history' as never);
    setAllowRouteRemoval(true);
  };

  const handleSave = async () => {
    if (saveInFlight.current || submitted) return;
    setError('');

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
    saveInFlight.current = true;
    setSaving(true);
    try {
      await saveMeasurement({ id: existing?.id, userId: '', systolic, diastolic, pulse, measuredAt, notes: draft.notes.trim() });
      leaveAfterSave();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Não foi possível sincronizar agora.';
      if (message.startsWith('Medição salva localmente')) {
        leaveAfterSave();
        return;
      }
      setError(message);
      Alert.alert(
        'Não foi possível salvar a medição',
        message,
      );
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      <Screen>
        <Header title={existing ? 'Editar medição' : 'Registrar medição'} subtitle="Insira os valores do seu aparelho." onBack={handleBack} />
        <View style={[styles.disclaimer, { backgroundColor: colors.lavenderSoft }]}><Feather name="info" size={16} color={colors.accentForeground} /><Text style={[styles.disclaimerText, { color: colors.accentForeground }]}>Os valores são inseridos manualmente. Este registro não é um diagnóstico médico.</Text></View>
        <View style={styles.row}><View style={styles.half}><Field label="Data" value={draft.date} onChangeText={(value) => set('date', value)} placeholder="AAAA-MM-DD" autoCapitalize="none" /></View><View style={styles.half}><Field label="Hora" value={draft.time} onChangeText={(value) => set('time', value)} placeholder="08:00" autoCapitalize="none" /></View></View>
        <Field label="Pressão sistólica (mmHg)" value={draft.systolic} onChangeText={(value) => set('systolic', value)} placeholder="Ex.: 120" keyboardType="numeric" autoCapitalize="none" />
        <Field label="Pressão diastólica (mmHg)" value={draft.diastolic} onChangeText={(value) => set('diastolic', value)} placeholder="Ex.: 80" keyboardType="numeric" autoCapitalize="none" />
        <Field label="Pulso (bpm)" value={draft.pulse} onChangeText={(value) => set('pulse', value)} placeholder="Ex.: 72" keyboardType="numeric" autoCapitalize="none" />
        <Field label="Observação (opcional)" value={draft.notes} onChangeText={(value) => set('notes', value)} placeholder="Ex.: após exercício, antes do café..." multiline />
        {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
        <PrimaryButton label={saving ? 'Salvando...' : submitted ? 'Medição enviada' : existing ? 'Salvar alterações' : 'Salvar medição'} onPress={() => void handleSave()} disabled={saving || submitted} icon="check" />
        <Text style={[styles.helper, { color: colors.mutedForeground }]}>Você pode registrar várias medições no mesmo dia.</Text>
      </Screen>
      <Modal visible={showDiscardPrompt} transparent animationType="fade" onRequestClose={() => setShowDiscardPrompt(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Descartar medição?</Text>
            <Text style={[styles.modalDescription, { color: colors.mutedForeground }]}>Você tem dados preenchidos que ainda não foram salvos.</Text>
            <Pressable testID="button-continuar-editando" accessibilityRole="button" onPress={() => { pendingNavigationAction.current = null; pendingExit.current = null; setShowDiscardPrompt(false); }} style={[styles.modalButton, { borderColor: colors.border }]}>
              <Text style={[styles.modalButtonText, { color: colors.foreground }]}>Continuar editando</Text>
            </Pressable>
            <Pressable testID="button-sair-sem-salvar" accessibilityRole="button" onPress={() => { setShowDiscardPrompt(false); setAllowRouteRemoval(true); }} style={[styles.modalButton, { backgroundColor: colors.destructive }]}>
              <Text style={[styles.modalButtonText, { color: colors.primaryForeground }]}>Sair sem salvar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  disclaimer: { flexDirection: 'row', gap: 9, padding: 13, borderRadius: 15, marginBottom: 20 },
  disclaimerText: { flex: 1, fontSize: 12, lineHeight: 18, fontFamily: 'Inter_500Medium' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  error: { fontSize: 12, lineHeight: 18, fontFamily: 'Inter_600SemiBold', marginTop: -3, marginBottom: 7 },
  helper: { textAlign: 'center', fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 12 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(15, 32, 58, 0.42)' },
  modalCard: { borderRadius: 22, borderWidth: 1, padding: 20 },
  modalTitle: { fontSize: 19, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  modalDescription: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular', marginBottom: 18 },
  modalButton: { minHeight: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 },
  modalButtonText: { fontSize: 14, fontFamily: 'Inter_700Bold' },
});