import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { Card, Header, PrimaryButton, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';
import { formatMeasurementDate } from '@/utils/date';

export default function MeasurementDetailsScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { measurements, deleteMeasurement } = useAppState();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const item = measurements.find((measurement) => measurement.id === id);
  if (!item) {
    return <Screen><Header title="Medição" onBack={() => router.back()} /><Text style={[styles.missing, { color: colors.mutedForeground }]}>Esta medição não está mais disponível.</Text></Screen>;
  }
  const date = formatMeasurementDate(item.measuredAt, { day: '2-digit', month: 'long', year: 'numeric' });
  const time = formatMeasurementDate(item.measuredAt, { hour: '2-digit', minute: '2-digit' }, 'Horário indisponível');
  const remove = async () => {
    setDeleting(true);
    try {
      await deleteMeasurement(item.id);
    } catch {
      Alert.alert(
        'Alteração salva neste dispositivo',
        'A exclusão será sincronizada automaticamente quando houver conexão.',
      );
    } finally {
      setDeleting(false);
      router.replace('/(tabs)/history' as never);
    }
  };
  return (
    <Screen>
      <Header title="Detalhes da medição" subtitle={`${date} · ${time}`} onBack={() => router.back()} />
      <Card style={[styles.heroCard, { backgroundColor: colors.navySoft, borderColor: 'transparent' }]}><Text style={[styles.kicker, { color: colors.primary }]}>PRESSÃO ARTERIAL</Text><Text style={[styles.pressure, { color: colors.foreground }]}>{item.systolic} <Text style={{ color: colors.primary }}>/</Text> {item.diastolic}</Text><Text style={[styles.unit, { color: colors.mutedForeground }]}>mmHg</Text><View style={styles.status}><Feather name="check-circle" size={15} color={colors.success} /><Text style={[styles.statusText, { color: colors.success }]}>Registro salvo manualmente</Text></View></Card>
      <View style={styles.metrics}><Card style={styles.metric}><Feather name="heart" size={18} color={colors.destructive} /><Text style={[styles.metricValue, { color: colors.foreground }]}>{item.pulse}</Text><Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Pulso · bpm</Text></Card><Card style={styles.metric}><Feather name="calendar" size={18} color={colors.primary} /><Text style={[styles.metricValue, { color: colors.foreground }]}>{time}</Text><Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Horário</Text></Card></View>
      <Text style={[styles.sectionLabel, { color: colors.foreground }]}>Observação</Text>
      <Card><Text style={[styles.notes, { color: item.notes ? colors.foreground : colors.mutedForeground }]}>{item.notes || 'Nenhuma observação adicionada.'}</Text></Card>
      <PrimaryButton label="Editar medição" onPress={() => router.push({ pathname: '/add-measurement' as never, params: { id: item.id } })} icon="edit-3" />
      {confirmingDelete ? (
        <Card style={[styles.deleteConfirmation, { borderColor: colors.destructive }]}>
          <Text style={[styles.deleteTitle, { color: colors.foreground }]}>Excluir esta medição?</Text>
          <Text style={[styles.deleteDescription, { color: colors.mutedForeground }]}>Essa ação remove o registro da sua conta e não pode ser desfeita.</Text>
          <View style={styles.deleteActions}>
            <PrimaryButton label="Cancelar exclusão" onPress={() => setConfirmingDelete(false)} variant="secondary" />
            <PrimaryButton label="Excluir definitivamente" onPress={() => void remove()} disabled={deleting} variant="danger" icon="trash-2" />
          </View>
        </Card>
      ) : (
        <PrimaryButton label="Excluir medição" onPress={() => setConfirmingDelete(true)} variant="danger" icon="trash-2" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  missing: { textAlign: 'center', fontSize: 14, fontFamily: 'Inter_500Medium', marginTop: 60 },
  heroCard: { alignItems: 'center', paddingVertical: 26 },
  kicker: { fontSize: 10, letterSpacing: 1.2, fontFamily: 'Inter_700Bold' },
  pressure: { fontSize: 46, fontFamily: 'Inter_700Bold', letterSpacing: -1.6, marginTop: 9 },
  unit: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16 },
  statusText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, marginBottom: 18, padding: 15 },
  metricValue: { fontSize: 20, fontFamily: 'Inter_700Bold', marginTop: 10 },
  metricLabel: { fontSize: 11, fontFamily: 'Inter_500Medium', marginTop: 4 },
  sectionLabel: { fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 10 },
  notes: { fontSize: 14, lineHeight: 21, fontFamily: 'Inter_400Regular' },
  deleteConfirmation: { marginTop: 2, padding: 16 },
  deleteTitle: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  deleteDescription: { fontSize: 13, lineHeight: 19, fontFamily: 'Inter_400Regular', marginTop: 6 },
  deleteActions: { gap: 9, marginTop: 15 },
});