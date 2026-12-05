// Location privacy helpers.
//
// A coordinate is snapped to a fixed grid BEFORE it is written to the database.
// The server never stores the precise point the reporter selected, only the
// centre of the grid cell that contains it. The same grid is used when the map
// is aggregated, so a single report can never be located more precisely than
// one cell (~550 m in Addis Ababa).

export const GRID_SIZE_DEG = 0.005; // ~550 m north/south, ~540 m east/west at 9°N
export const MAP_RADIUS_METERS = 340;

// Broad bounding box around Addis Ababa. Reports outside it are rejected so the
// map cannot be used to pin down unrelated locations.
export const ADDIS_BOUNDS = Object.freeze({
  minLat: 8.8,
  maxLat: 9.15,
  minLng: 38.6,
  maxLng: 39.05,
});

function snap(value) {
  return Math.round(value / GRID_SIZE_DEG) * GRID_SIZE_DEG;
}

export function isWithinMapBounds(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= ADDIS_BOUNDS.minLat &&
    lat <= ADDIS_BOUNDS.maxLat &&
    lng >= ADDIS_BOUNDS.minLng &&
    lng <= ADDIS_BOUNDS.maxLng
  );
}

/**
 * Convert a user-selected point into the approximate location that is stored.
 * Returns the cell centre and a stable key; the input is not persisted.
 */
export function toApproximateLocation(lat, lng) {
  const gridLat = Number(snap(lat).toFixed(3));
  const gridLng = Number(snap(lng).toFixed(3));

  return {
    gridLat,
    gridLng,
    areaKey: `${gridLat.toFixed(3)}_${gridLng.toFixed(3)}`,
  };
}
