import { z } from 'zod';

export const CATEGORY_CODES = Object.freeze([
  'sexual_harassment',
  'unwanted_physical_contact',
  'stalking_intimidation',
  'transit_harassment',
  'unsafe_stop',
  'other',
]);

export const TRANSPORT_TYPES = Object.freeze([
  'minibus',
  'bus',
  'bajaj',
  'taxi',
  'walking',
  'waiting_area',
  'other',
]);

// Moderation lifecycle for a report. Only 'approved_for_aggregation' may
// contribute to public statistics.
export const INCIDENT_STATUSES = Object.freeze([
  'pending_review',
  'reviewed',
  'approved_for_aggregation',
  'rejected',
]);

export const TIME_OF_DAY = Object.freeze([
  'early_morning',
  'morning',
  'midday',
  'afternoon',
  'evening',
  'night',
  'unknown',
]);

const DESCRIPTION_MAX = 2000;
const LOCATION_MAX = 160;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealPastDate(value) {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  if (parsed.toISOString().slice(0, 10) !== value) return false;
  if (value < '2000-01-01') return false;
  return value <= new Date().toISOString().slice(0, 10);
}

const optionalText = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const optionalPastDate = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().regex(ISO_DATE).refine(isRealPastDate).optional(),
);

/**
 * Strict schema: unknown keys are rejected, so a client cannot smuggle a name,
 * phone number or any other identifier into a report.
 */
export const JOURNEY_TRANSPORT_MODES = Object.freeze(['minibus', 'city_bus', 'light_rail']);

// A short, fixed palette. Colour is stored in clear so reviewers can aggregate
// vehicle descriptions without decrypting every row.
export const VEHICLE_COLORS = Object.freeze([
  'white',
  'silver',
  'grey',
  'black',
  'blue',
  'red',
  'green',
  'yellow',
  'other',
]);

const JOURNEY_TEXT_MAX = 160;
const VEHICLE_DESCRIPTION_MAX = 300;
const REGISTRATION_MAX = 20;
const PLATE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/;

const optionalPlate = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim().toUpperCase();
    return trimmed === '' ? undefined : trimmed;
  },
  z.string().regex(PLATE_PATTERN).optional(),
);

/**
 * Optional journey fingerprint. Only the transport mode is required: the point of
 * the fingerprint is to accept whatever a commuter remembers about the vehicle
 * and route, even when that is almost nothing.
 */
export const journeyFingerprintSchema = z
  .object({
    transportMode: z.enum(JOURNEY_TRANSPORT_MODES),
    routeOrDestination: optionalText(JOURNEY_TEXT_MAX),
    boardingLocation: optionalText(JOURNEY_TEXT_MAX),
    dropOffLocation: optionalText(JOURNEY_TEXT_MAX),
    journeyMinutes: z.number().int().min(1).max(360).optional(),
    vehicleColor: z.enum(VEHICLE_COLORS).optional(),
    vehicleDescription: optionalText(VEHICLE_DESCRIPTION_MAX),
    registrationNumber: optionalPlate,
  })
  .strict();

/**
 * Strict schema: unknown keys are rejected, so a client cannot smuggle a name,
 * phone number or any other identifier into a report.
 */
export const incidentReportSchema = z
  .object({
    category: z.enum(CATEGORY_CODES),
    description: optionalText(DESCRIPTION_MAX),
    transportType: z.enum(TRANSPORT_TYPES).optional(),
    occurredOn: optionalPastDate,
    timeOfDay: z.enum(TIME_OF_DAY).optional(),
    approximateLocation: optionalText(LOCATION_MAX),
    preciseLocation: z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      })
      .strict()
      .optional(),
    journeyFingerprint: journeyFingerprintSchema.optional(),
    locale: z.enum(['en', 'am']).optional(),
  })
  .strict();

export const LIMITS = Object.freeze({
  description: DESCRIPTION_MAX,
  location: LOCATION_MAX,
  journeyText: JOURNEY_TEXT_MAX,
  vehicleDescription: VEHICLE_DESCRIPTION_MAX,
  registrationNumber: REGISTRATION_MAX,
});
