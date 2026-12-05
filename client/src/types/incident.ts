export const CATEGORY_CODES = [
  'sexual_harassment',
  'unwanted_physical_contact',
  'stalking_intimidation',
  'transit_harassment',
  'unsafe_stop',
  'other',
] as const;

export const TRANSPORT_TYPES = [
  'minibus',
  'bus',
  'bajaj',
  'taxi',
  'walking',
  'waiting_area',
  'other',
] as const;

export const TIME_OF_DAY = [
  'early_morning',
  'morning',
  'midday',
  'afternoon',
  'evening',
  'night',
  'unknown',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];
export type TransportType = (typeof TRANSPORT_TYPES)[number];
export type TimeOfDay = (typeof TIME_OF_DAY)[number];
export type Locale = 'en' | 'am';

/** Mirrors the strict server schema; empty optional fields are omitted. */
export interface IncidentReportInput {
  category: CategoryCode;
  description?: string;
  transportType?: TransportType;
  occurredOn?: string;
  timeOfDay?: TimeOfDay;
  approximateLocation?: string;
  preciseLocation?: { latitude: number; longitude: number };
  locale: Locale;
}

/** The only thing the API returns for a report. */
export interface IncidentReportReceipt {
  referenceCode: string;
  receivedAt: string;
}
