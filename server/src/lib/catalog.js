// Single source of truth for the concern categories and transport types used by
// the Community Safety Map. Kept in sync with the CHECK constraints in
// src/sql/schema.sql.

export const CATEGORIES = Object.freeze([
  {
    id: 'lighting',
    label: 'Poorly lit waiting areas',
    shortLabel: 'Poor lighting',
    description: 'Waiting areas, stops or underpasses with little or no lighting.',
  },
  {
    id: 'isolation',
    label: 'Isolated bus stops',
    shortLabel: 'Isolated stops',
    description: 'Stops that feel far from people, shops or busy roads.',
  },
  {
    id: 'harassment',
    label: 'Harassment around transport terminals',
    shortLabel: 'Harassment',
    description: 'Unwanted attention or harassment reported near terminals and taxi ranks.',
  },
  {
    id: 'walking_route',
    label: 'Unsafe walking routes near transport stops',
    shortLabel: 'Walking routes',
    description: 'Walking paths to or from a stop that feel unsafe to use.',
  },
]);

export const TRANSPORT_TYPES = Object.freeze([
  { id: 'minibus_taxi', label: 'Minibus taxi' },
  { id: 'city_bus', label: 'City bus' },
  { id: 'bajaj', label: 'Bajaj (tuk-tuk)' },
  { id: 'ride_hailing', label: 'Ride-hailing' },
  { id: 'on_foot', label: 'On foot' },
  { id: 'other', label: 'Other transport' },
]);

const CATEGORY_IDS = new Set(CATEGORIES.map((entry) => entry.id));
const TRANSPORT_IDS = new Set(TRANSPORT_TYPES.map((entry) => entry.id));

export function isCategoryId(value) {
  return typeof value === 'string' && CATEGORY_IDS.has(value);
}

export function isTransportId(value) {
  return typeof value === 'string' && TRANSPORT_IDS.has(value);
}
