export function parseMeasurementDate(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') return null;

  let normalized = value.trim();
  if (!normalized) return null;

  // Hermes is stricter than browsers about PostgreSQL timestamps such as
  // "2026-08-21 09:30:00+00" and fractional seconds with more than 3 digits.
  normalized = normalized.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T');
  normalized = normalized.replace(/\.(\d{3})\d+(?=(?:Z|[+-]\d{2}(?::?\d{2})?)?$)/, '.$1');
  normalized = normalized.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  normalized = normalized.replace(/([+-]\d{2})$/, '$1:00');

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function measurementTimestamp(value: string | null | undefined): number | null {
  return parseMeasurementDate(value)?.getTime() ?? null;
}

export function formatMeasurementDate(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions,
  fallback = 'Data indisponível',
) {
  const date = parseMeasurementDate(value);
  return date ? new Intl.DateTimeFormat('pt-BR', options).format(date).replace('.', '') : fallback;
}