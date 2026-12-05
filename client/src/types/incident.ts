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

/** Transport modes offered by the Journey Fingerprint form. */
export const JOURNEY_TRANSPORT_MODES = ['minibus', 'city_bus', 'light_rail'] as const;

/** Fixed palette stored in clear for aggregated safety analysis. */
export const VEHICLE_COLORS = [
  'white',
  'silver',
  'grey',
  'black',
  'blue',
  'red',
  'green',
  'yellow',
  'other',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];
export type TransportType = (typeof TRANSPORT_TYPES)[number];
export type TimeOfDay = (typeof TIME_OF_DAY)[number];
export type JourneyTransportMode = (typeof JOURNEY_TRANSPORT_MODES)[number];
export type VehicleColor = (typeof VEHICLE_COLORS)[number];
export type Locale = 'en' | 'am';

/**
 * Optional journey details. Only the transport mode is required; every other
 * field can be left out, so a report can still be sent when little is remembered.
 */
export interface JourneyFingerprintInput {
  transportMode: JourneyTransportMode;
  routeOrDestination?: string;
  boardingLocation?: string;
  dropOffLocation?: string;
  journeyMinutes?: number;
  vehicleColor?: VehicleColor;
  vehicleDescription?: string;
  registrationNumber?: string;
}

/** Mirrors the strict server schema; empty optional fields are omitted. */
export interface IncidentReportInput {
  category: CategoryCode;
  description?: string;
  transportType?: TransportType;
  occurredOn?: string;
  timeOfDay?: TimeOfDay;
  approximateLocation?: string;
  preciseLocation?: { latitude: number; longitude: number };
  journeyFingerprint?: JourneyFingerprintInput;
  locale: Locale;
}

/** The only thing the API returns for a report. */
export interface IncidentReportReceipt {
  referenceCode: string;
  receivedAt: string;
}
