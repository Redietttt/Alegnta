// Display labels for the incident-report vocabulary. Kept beside the validation
// enums so the public aggregate can describe its groups without the client
// needing a second copy of the catalog.

export const INCIDENT_CATEGORY_LABELS = Object.freeze({
  sexual_harassment: 'Sexual harassment',
  unwanted_physical_contact: 'Unwanted physical contact',
  stalking_intimidation: 'Stalking or intimidation',
  transit_harassment: 'Transit harassment',
  unsafe_stop: 'Unsafe stop or waiting area',
  other: 'Other safety concern',
});

export const INCIDENT_TRANSPORT_LABELS = Object.freeze({
  minibus: 'Minibus',
  bus: 'City bus',
  bajaj: 'Bajaj',
  taxi: 'Taxi',
  walking: 'Walking',
  waiting_area: 'Waiting area',
  other: 'Other',
});
