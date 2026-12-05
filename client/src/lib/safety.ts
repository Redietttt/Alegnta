import type { SafetyCategory, TransportType } from '../types/safety';

export const ADDIS_CENTER: [number, number] = [9.0192, 38.7525];
export const ADDIS_ZOOM = 12;

/** Presentation colours for aggregated areas. Muted, not alarmist. */
export const CATEGORY_COLORS: Record<string, { stroke: string; fill: string; dot: string }> = {
  lighting: { stroke: '#b45309', fill: '#d97706', dot: 'bg-amber-600' },
  isolation: { stroke: '#4f46e5', fill: '#6366f1', dot: 'bg-indigo-600' },
  harassment: { stroke: '#9f1239', fill: '#be123c', dot: 'bg-rose-700' },
  walking_route: { stroke: '#0f766e', fill: '#0d9488', dot: 'bg-teal-700' },
};

export const FALLBACK_CATEGORY_COLORS = { stroke: '#475569', fill: '#64748b', dot: 'bg-slate-600' };

export function categoryColor(categoryId: string) {
  return CATEGORY_COLORS[categoryId] ?? FALLBACK_CATEGORY_COLORS;
}

export function categoryLabel(categories: SafetyCategory[], categoryId: string) {
  return categories.find((entry) => entry.id === categoryId)?.label ?? 'Transport safety concern';
}

export function transportLabel(transportTypes: TransportType[], transportId: string) {
  return transportTypes.find((entry) => entry.id === transportId)?.label ?? 'Transport';
}

/**
 * Broad Addis Ababa areas offered for manual location entry. Deliberately large
 * neighbourhoods rather than exact addresses, so manual reports keep the same
 * privacy standard as map picks.
 */
export const ADDIS_AREAS = [
  { id: 'bole', label: 'Bole', lat: 8.995, lng: 38.787 },
  { id: 'megenagna', label: 'Megenagna', lat: 9.019, lng: 38.802 },
  { id: 'piassa', label: 'Piassa', lat: 9.033, lng: 38.75 },
  { id: 'merkato', label: 'Merkato', lat: 9.035, lng: 38.74 },
  { id: 'meskel', label: 'Meskel Square', lat: 9.01, lng: 38.761 },
  { id: 'saris', label: 'Saris', lat: 8.973, lng: 38.76 },
  { id: 'gerji', label: 'Gerji', lat: 8.995, lng: 38.815 },
  { id: 'kotebe', label: 'Kotebe', lat: 9.035, lng: 38.845 },
  { id: 'mexico', label: 'Mexico Square', lat: 9.005, lng: 38.745 },
  { id: 'lafto', label: 'Lafto', lat: 8.98, lng: 38.735 },
  { id: 'kality', label: 'Kality', lat: 8.935, lng: 38.76 },
  { id: 'cmc', label: 'CMC', lat: 9.02, lng: 38.845 },
  { id: 'ayat', label: 'Ayat', lat: 9.035, lng: 38.87 },
  { id: 'entoto', label: 'Entoto', lat: 9.075, lng: 38.76 },
  { id: 'torhailoch', label: 'Torhailoch', lat: 8.985, lng: 38.72 },
  { id: 'wingate', label: 'Wingate', lat: 9.03, lng: 38.78 },
];

export function formatRelativeDate(isoDate: string) {
  const timestamp = new Date(isoDate).getTime();
  if (!Number.isFinite(timestamp)) return 'recently';

  const days = Math.max(0, Math.round((Date.now() - timestamp) / 86_400_000));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  if (days < 60) return 'about a month ago';
  return `${Math.round(days / 30)} months ago`;
}
