import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppState } from '@/context/AppContext';
import { useColors } from '@/hooks/useColors';
import { Card, EmptyState, MetricPill, PrimaryButton, Screen, SectionTitle } from '@/components/AppUI';
import type { DateRange } from '@/types/app';
import { formatMeasurementDate, measurementTimestamp } from '@/utils/date';

function TrendChart({ range, values }: { range: DateRange; values: { systolic: number; diastolic: number }[] }) {
  const colors = useColors();
  if (!values.length) {
    return <View style={[styles.chartEmpty, { backgroundColor: colors.muted }]}><Feather name="activity" size={20} color={colors.mutedForeground} /><Text style={[styles.chartEmptyText, { color: colors.mutedForeground }]}>Registre medições para acompanhar sua evolução</Text></View>;
  }
  const width = 300;
  const height = 126;
  const min = Math.min(...values.flatMap((item) => [item.systolic, item.diastolic])) - 8;
  const max = Math.max(...values.flatMap((item) => [item.systolic, item.diastolic])) + 8;
  const points = (key: 'systolic' | 'diastolic') => values.map((item, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - ((item[key] - min) / (max - min)) * height;
    return `${x},${y}`;
  }).join(' ');
  const Svg = require('react-native-svg').default;
  const { Polyline, Circle, Line } = require('react-native-svg') as typeof import('react-native-svg');
  return (
    <View>
      <Svg width="100%" height={height + 20} viewBox={`0 0 ${width} ${height + 20}`}>
        {[0, 1, 2, 3].map((line) => <Line key={line} x1="0" x2={width} y1={(height / 3) * line} y2={(height / 3) * line} stroke={colors.border} strokeWidth="1" />)}
        <Polyline points={points('systolic')} fill="none" stroke={colors.primary} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <Polyline points={points('diastolic')} fill="none" stroke={colors.accentForeground} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((item, index) => {
          const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
          const y = height - ((item.systolic - min) / (max - min)) * height;
          return <Circle key={`${item.systolic}-${index}`} cx={x} cy={y} r="4" fill={colors.primary} />;
        })}
      </Svg>
      <View style={styles.chartLegend}><View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: colors.primary }]} /><Text style={[styles.legendText, { color: colors.mutedForeground }]}>Sistólica</Text></View><View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: colors.accentForeground }]} /><Text style={[styles.legendText, { color: colors.mutedForeground }]}>Diastólica</Text></View><Text style={[styles.rangeLabel, { color: colors.mutedForeground }]}>{range === 'all' ? 'Todas' : `${range} dias`}</Text></View>
    </View>
  );
}

export default function HomeScreen() {
  const colors = useColors();
  const { profile, measurements } = useAppState();
  const [range, setRange] = useState<DateRange>(7);
  const last = measurements[0];
  const visible = useMemo(() => {
    if (range === 'all') return measurements.slice(0, 8).reverse();
    const cutoff = Date.now() - range * 24 * 60 * 60 * 1000;
      return measurements.filter((item) => (measurementTimestamp(item.measuredAt) ?? -Infinity) >= cutoff).slice(0, 8).reverse();
  }, [measurements, range]);
  const average = (days: number) => {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const list = measurements.filter((item) => (measurementTimestamp(item.measuredAt) ?? -Infinity) >= cutoff);
    if (!list.length) return null;
    const sys = Math.round(list.reduce((sum, item) => sum + item.systolic, 0) / list.length);
    const dia = Math.round(list.reduce((sum, item) => sum + item.diastolic, 0) / list.length);
    return `${sys} / ${dia}`;
  };
  const average7 = average(7);
  const average30 = average(30);

  return (
    <Screen>
      <View style={styles.topRow}><View><Text style={[styles.eyebrow, { color: colors.primary }]}>SEU RESUMO</Text><Text style={[styles.greeting, { color: colors.foreground }]}>Olá, {profile?.name?.split(' ')[0] ?? 'por aqui'}</Text><Text style={[styles.subGreeting, { color: colors.mutedForeground }]}>Como você está se sentindo hoje?</Text></View><Pressable onPress={() => router.push('/profile' as never)} style={[styles.avatar, { backgroundColor: colors.lavenderSoft }]}><Text style={[styles.avatarText, { color: colors.accentForeground }]}>{(profile?.name?.[0] ?? 'P').toUpperCase()}</Text></Pressable></View>
      <Card style={[styles.disclaimer, { backgroundColor: colors.navySoft, borderColor: 'transparent' }]}><View style={[styles.infoIcon, { backgroundColor: colors.primary }]}><Ionicons name="shield-checkmark-outline" size={18} color={colors.primaryForeground} /></View><View style={styles.disclaimerCopy}><Text style={[styles.disclaimerTitle, { color: colors.foreground }]}>Registro seguro e manual</Text><Text style={[styles.disclaimerText, { color: colors.mutedForeground }]}>O app não mede sua pressão e não substitui seu acompanhamento médico.</Text></View></Card>
      {last ? <Card style={styles.latestCard}><View style={styles.cardTop}><View><Text style={[styles.cardKicker, { color: colors.mutedForeground }]}>ÚLTIMA MEDIÇÃO</Text><Text style={[styles.pressureValue, { color: colors.foreground }]}>{last.systolic} <Text style={{ color: colors.primary }}>/</Text> {last.diastolic}</Text><Text style={[styles.unit, { color: colors.mutedForeground }]}>mmHg · Pulso {last.pulse} bpm</Text></View><View style={[styles.statusBadge, { backgroundColor: colors.navySoft }]}><Feather name="check-circle" size={15} color={colors.success} /><Text style={[styles.statusText, { color: colors.success }]}>Registrada</Text></View></View><View style={[styles.dateRow, { borderTopColor: colors.border }]}><Feather name="calendar" size={14} color={colors.mutedForeground} /><Text style={[styles.dateText, { color: colors.mutedForeground }]}>{formatMeasurementDate(last.measuredAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text><Pressable onPress={() => router.push({ pathname: '/measurement' as never, params: { id: last.id } })}><Text style={[styles.detailsLink, { color: colors.primary }]}>Ver detalhes</Text></Pressable></View></Card> : <EmptyState icon="heart" title="Você ainda não possui medições" description="Registre sua primeira medição para começar a acompanhar seu histórico." action="Registrar medição" onAction={() => router.push('/add-measurement' as never)} />}
      <SectionTitle title="Médias" />
      <View style={styles.metricsRow}><MetricPill value={average7 ?? '—'} label="Últimos 7 dias" tone="success" /><MetricPill value={average30 ?? '—'} label="Últimos 30 dias" tone="accent" /></View>
      <View style={styles.sectionGap}><SectionTitle title="Evolução" action="Ver histórico" onAction={() => router.push('/history' as never)} /><Card><View style={styles.filterRow}>{([7, 30, 90] as const).map((item) => <Pressable key={item} onPress={() => setRange(item)} style={[styles.filter, { backgroundColor: range === item ? colors.primary : colors.muted }]}><Text style={[styles.filterText, { color: range === item ? colors.primaryForeground : colors.mutedForeground }]}>{item} dias</Text></Pressable>)}</View><TrendChart range={range} values={visible} /></Card></View>
      <PrimaryButton label="Registrar nova medição" icon="plus" onPress={() => router.push('/add-measurement' as never)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 22 },
  eyebrow: { fontSize: 11, letterSpacing: 1.3, fontFamily: 'Inter_700Bold', marginBottom: 7 },
  greeting: { fontSize: 29, lineHeight: 34, fontFamily: 'Inter_700Bold', letterSpacing: -0.8 },
  subGreeting: { fontSize: 14, fontFamily: 'Inter_400Regular', marginTop: 5 },
  avatar: { width: 46, height: 46, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  disclaimer: { flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 18 },
  infoIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  disclaimerCopy: { flex: 1 },
  disclaimerTitle: { fontSize: 13, fontFamily: 'Inter_700Bold', marginBottom: 3 },
  disclaimerText: { fontSize: 12, lineHeight: 17, fontFamily: 'Inter_400Regular' },
  latestCard: { paddingBottom: 0 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardKicker: { fontSize: 11, letterSpacing: 1.1, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  pressureValue: { fontSize: 34, fontFamily: 'Inter_700Bold', letterSpacing: -1.1 },
  unit: { fontSize: 13, fontFamily: 'Inter_500Medium', marginTop: 4 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 9, borderRadius: 12 },
  statusText: { fontSize: 11, fontFamily: 'Inter_700Bold' },
  dateRow: { borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', paddingTop: 13, marginTop: 18 },
  dateText: { fontSize: 12, fontFamily: 'Inter_500Medium', marginLeft: 6, flex: 1 },
  detailsLink: { fontSize: 12, fontFamily: 'Inter_700Bold' },
  metricsRow: { flexDirection: 'row', gap: 10 },
  sectionGap: { marginTop: 18 },
  filterRow: { flexDirection: 'row', gap: 7, marginBottom: 16 },
  filter: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 11 },
  filterText: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  chartEmpty: { height: 145, borderRadius: 15, alignItems: 'center', justifyContent: 'center', padding: 24 },
  chartEmptyText: { textAlign: 'center', fontSize: 13, lineHeight: 19, fontFamily: 'Inter_500Medium', marginTop: 8 },
  chartLegend: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  rangeLabel: { fontSize: 11, fontFamily: 'Inter_500Medium', marginLeft: 'auto' },
});