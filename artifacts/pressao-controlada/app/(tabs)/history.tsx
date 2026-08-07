import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useAppState } from '@/context/AppContext';
import { Card, EmptyState, Header, Screen } from '@/components/AppUI';
import { useColors } from '@/hooks/useColors';
import type { DateRange } from '@/types/app';

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)).replace('.', '');
}

export default function HistoryScreen() {
  const colors = useColors();
  const { measurements } = useAppState();
  const [range, setRange] = useState<DateRange>('all');
  const filtered = useMemo(() => {
    if (range === 'all') return measurements;
    const cutoff = Date.now() - range * 24 * 60 * 60 * 1000;
    return measurements.filter((item) => +new Date(item.measuredAt) >= cutoff);
  }, [measurements, range]);
  return (
    <Screen>
      <Header title="Histórico" subtitle={`${measurements.length} ${measurements.length === 1 ? 'registro salvo' : 'registros salvos'}`} />
      <View style={[styles.filters, { backgroundColor: colors.muted }]}>{(['all', 7, 30, 90] as const).map((item) => <Pressable key={item} onPress={() => setRange(item)} style={[styles.filter, range === item && { backgroundColor: colors.card, shadowColor: colors.foreground, shadowOpacity: 0.06, shadowRadius: 5 }]}><Text style={[styles.filterText, { color: range === item ? colors.primary : colors.mutedForeground }]}>{item === 'all' ? 'Todas' : `${item} dias`}</Text></Pressable>)}</View>
      {!filtered.length ? <EmptyState icon="activity" title="Nenhum registro nesse período" description={measurements.length ? 'Tente outro filtro para visualizar suas medições.' : 'Suas medições aparecerão aqui depois do primeiro registro.'} action={!measurements.length ? 'Registrar medição' : undefined} onAction={() => router.push('/add-measurement' as never)} /> : <View>{filtered.map((item) => <Pressable key={item.id} onPress={() => router.push({ pathname: '/measurement' as never, params: { id: item.id } })}><Card style={styles.measurementCard}><View style={[styles.measureIcon, { backgroundColor: colors.navySoft }]}><Feather name="activity" size={19} color={colors.primary} /></View><View style={styles.measureCopy}><Text style={[styles.measureDate, { color: colors.foreground }]}>{dateLabel(item.measuredAt)}</Text><Text style={[styles.measureTime, { color: colors.mutedForeground }]}>{new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.measuredAt))}{item.notes ? ` · ${item.notes}` : ''}</Text></View><View style={styles.measureValue}><Text style={[styles.pressure, { color: colors.foreground }]}>{item.systolic} <Text style={{ color: colors.primary }}>/</Text> {item.diastolic}</Text><Text style={[styles.pulse, { color: colors.mutedForeground }]}><Feather name="heart" size={11} color={colors.destructive} /> {item.pulse} bpm</Text></View><Feather name="chevron-right" size={17} color={colors.mutedForeground} /></Card></Pressable>)}</View>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', padding: 4, borderRadius: 14, marginBottom: 20 },
  filter: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11 },
  filterText: { fontSize: 11, fontFamily: 'Inter_700Bold' },
  measurementCard: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 11, marginBottom: 10 },
  measureIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  measureCopy: { flex: 1 },
  measureDate: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  measureTime: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 4 },
  measureValue: { alignItems: 'flex-end' },
  pressure: { fontSize: 16, fontFamily: 'Inter_700Bold' },
  pulse: { fontSize: 11, fontFamily: 'Inter_500Medium', marginTop: 4 },
});