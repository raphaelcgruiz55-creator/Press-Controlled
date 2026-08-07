import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';

export function Screen({ children, scroll = true, padded = true }: { children: React.ReactNode; scroll?: boolean; padded?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const content = (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 92 }, padded && styles.horizontal]}>
      {children}
    </View>
  );
  if (!scroll) return content;
  return <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} style={{ backgroundColor: colors.background }}>{content}</ScrollView>;
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.brandRow}>
      <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
        <Ionicons name="pulse" size={compact ? 18 : 24} color={colors.primaryForeground} />
      </View>
      {!compact && <Text style={[styles.brandName, { color: colors.foreground }]}>Pressão <Text style={{ color: colors.primary }}>Controlada</Text></Text>}
    </View>
  );
}

export function Header({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack?: () => void }) {
  const colors = useColors();
  return (
    <View style={styles.header}>
      {onBack && <Pressable testID="header-back" onPress={onBack} hitSlop={12} style={styles.iconButton}><Feather name="arrow-left" size={22} color={colors.foreground} /></Pressable>}
      <View style={styles.headerCopy}>
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        {subtitle && <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text>}
      </View>
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled = false, icon, variant = 'primary' }: { label: string; onPress: () => void; disabled?: boolean; icon?: keyof typeof Feather.glyphMap; variant?: 'primary' | 'secondary' | 'danger' }) {
  const colors = useColors();
  const backgroundColor = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.dangerSoft : colors.secondary;
  const foreground = variant === 'primary' ? colors.primaryForeground : variant === 'danger' ? colors.destructive : colors.secondaryForeground;
  return (
    <Pressable testID={`button-${label}`} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.primaryButton, { backgroundColor }, disabled && styles.disabled, pressed && styles.pressed]}>
      {icon && <Feather name={icon} size={18} color={foreground} />}
      <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  return <Pressable disabled={disabled} onPress={onPress} hitSlop={8} style={({ pressed }) => [pressed && styles.pressed, disabled && styles.disabled]}><Text style={[styles.textButton, { color: colors.primary }]}>{label}</Text></Pressable>;
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = 'default', secureTextEntry, multiline, error, autoCapitalize = 'sentences' }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; keyboardType?: 'default' | 'email-address' | 'numeric'; secureTextEntry?: boolean; multiline?: boolean; error?: string; autoCapitalize?: 'none' | 'sentences' }) {
  const colors = useColors();
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>{label}</Text>
      <TextInput testID={`input-${label}`} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.mutedForeground} keyboardType={keyboardType} secureTextEntry={secureTextEntry} multiline={multiline} autoCapitalize={autoCapitalize} style={[styles.input, { backgroundColor: colors.card, borderColor: error ? colors.destructive : colors.input, color: colors.foreground }, multiline && styles.multiline]} />
      {error && <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>;
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const colors = useColors();
  return <View style={styles.sectionTitle}><Text style={[styles.sectionHeading, { color: colors.foreground }]}>{title}</Text>{action && onAction && <TextButton label={action} onPress={onAction} />}</View>;
}

export function LoadingState() {
  const colors = useColors();
  return <View style={styles.loading}><ActivityIndicator size="small" color={colors.primary} /></View>;
}

export function EmptyState({ title, description, icon = 'activity', action, onAction }: { title: string; description: string; icon?: keyof typeof Feather.glyphMap; action?: string; onAction?: () => void }) {
  const colors = useColors();
  return <Card style={styles.emptyCard}><View style={[styles.emptyIcon, { backgroundColor: colors.navySoft }]}><Feather name={icon} size={25} color={colors.primary} /></View><Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text><Text style={[styles.emptyDescription, { color: colors.mutedForeground }]}>{description}</Text>{action && onAction && <PrimaryButton label={action} onPress={onAction} icon="plus" />}</Card>;
}

export function MetricPill({ value, label, tone = 'primary' }: { value: string; label: string; tone?: 'primary' | 'success' | 'accent' }) {
  const colors = useColors();
  const color = tone === 'success' ? colors.success : tone === 'accent' ? colors.accentForeground : colors.primary;
  const bg = tone === 'success' ? colors.navySoft : tone === 'accent' ? colors.lavenderSoft : colors.secondary;
  return <View style={[styles.metricPill, { backgroundColor: bg }]}><Text style={[styles.metricValue, { color }]}>{value}</Text><Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  horizontal: { paddingHorizontal: 20 },
  scrollContent: { flexGrow: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  brandIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 20, fontFamily: 'Inter_700Bold', letterSpacing: -0.4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  headerCopy: { flex: 1 },
  title: { fontSize: 27, lineHeight: 33, fontFamily: 'Inter_700Bold', letterSpacing: -0.6 },
  subtitle: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular', marginTop: 4 },
  iconButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { minHeight: 54, borderRadius: 16, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 8 },
  buttonText: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  textButton: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.42 },
  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 15, paddingHorizontal: 15, fontSize: 15, fontFamily: 'Inter_400Regular' },
  multiline: { minHeight: 108, paddingTop: 14, textAlignVertical: 'top' },
  errorText: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 6 },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, marginBottom: 16 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionHeading: { fontSize: 18, fontFamily: 'Inter_700Bold', letterSpacing: -0.3 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 160 },
  emptyCard: { alignItems: 'center', paddingVertical: 28 },
  emptyIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontFamily: 'Inter_700Bold', marginBottom: 7, textAlign: 'center' },
  emptyDescription: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20, maxWidth: 290, marginBottom: 14 },
  metricPill: { borderRadius: 16, padding: 14, flex: 1 },
  metricValue: { fontSize: 22, fontFamily: 'Inter_700Bold', letterSpacing: -0.5 },
  metricLabel: { fontSize: 11, fontFamily: 'Inter_500Medium', marginTop: 5 },
});

export const uiStyles = styles;