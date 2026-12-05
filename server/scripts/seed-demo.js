import 'dotenv/config';
import { closePool, getPool, isDatabaseConfigured } from '../src/db.js';
import { CATEGORIES, TRANSPORT_TYPES } from '../src/lib/catalog.js';
import { toApproximateLocation } from '../src/lib/geo.js';

// DEMONSTRATION DATA ONLY.
//
// Every row written by this script is marked is_demo = TRUE and is surfaced in
// the interface with a "Demonstration data" label. The numbers are invented for
// layout testing; they are not real safety statistics and must not be presented
// as findings about any place.

const DEMO_LOCATIONS = [
  { name: 'Bole', lat: 8.995, lng: 38.787 },
  { name: 'Megenagna', lat: 9.019, lng: 38.802 },
  { name: 'Piassa', lat: 9.033, lng: 38.75 },
  { name: 'Merkato', lat: 9.035, lng: 38.74 },
  { name: 'Meskel Square', lat: 9.01, lng: 38.761 },
  { name: 'Saris', lat: 8.973, lng: 38.76 },
  { name: 'Gerji', lat: 8.995, lng: 38.815 },
  { name: 'Kotebe', lat: 9.035, lng: 38.845 },
  { name: 'Mexico Square', lat: 9.005, lng: 38.745 },
  { name: 'Lafto', lat: 8.98, lng: 38.735 },
  { name: 'Kality', lat: 8.935, lng: 38.76 },
  { name: 'CMC', lat: 9.02, lng: 38.845 },
  { name: 'Ayat', lat: 9.035, lng: 38.87 },
  { name: 'Torhailoch', lat: 8.985, lng: 38.72 },
];

if (!isDatabaseConfigured()) {
  console.error('DATABASE_URL is not set. Configure server/.env before seeding demonstration data.');
  process.exit(1);
}

const pool = getPool();

function buildRows() {
  const rows = [];

  DEMO_LOCATIONS.forEach((location, locationIndex) => {
    const { gridLat, gridLng, areaKey } = toApproximateLocation(location.lat, location.lng);

    // Two or three category/transport pairs per area, each with a group large
    // enough to pass the public threshold of 3 reports.
    const pairCount = 2 + (locationIndex % 2);
    for (let pairIndex = 0; pairIndex < pairCount; pairIndex += 1) {
      const category = CATEGORIES[(locationIndex + pairIndex) % CATEGORIES.length];
      const transport = TRANSPORT_TYPES[(locationIndex * 2 + pairIndex) % TRANSPORT_TYPES.length];
      const groupSize = 3 + ((locationIndex + pairIndex) % 4);

      for (let reportIndex = 0; reportIndex < groupSize; reportIndex += 1) {
        rows.push({
          category: category.id,
          transportType: transport.id,
          areaKey,
          gridLat,
          gridLng,
          daysAgo: 4 + ((locationIndex * 5 + pairIndex * 3 + reportIndex) % 90),
        });
      }
    }
  });

  return rows;
}

const rows = buildRows();

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const removed = await client.query('DELETE FROM safe_stop_reports WHERE is_demo = TRUE');

  const values = [];
  const placeholders = rows.map((row, index) => {
    const base = index * 7;
    values.push(row.category, row.transportType, row.areaKey, row.gridLat, row.gridLng, row.daysAgo, true);
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, now() - make_interval(days => $${base + 6}), $${base + 7})`;
  });

  await client.query(
    `INSERT INTO safe_stop_reports
       (category, transport_type, area_key, grid_lat, grid_lng, created_at, is_demo)
     VALUES ${placeholders.join(', ')}`,
    values
  );

  // Demonstration rows are synthetic and pre-approved so the map can be shown.
  // Real submissions always start as 'pending' and are never auto-approved.
  await client.query(
    "UPDATE safe_stop_reports SET status = 'approved', moderated_at = now() WHERE is_demo = TRUE"
  );

  await client.query('COMMIT');
  console.log(`Removed ${removed.rowCount} previous demonstration rows.`);
  console.log(`Inserted ${rows.length} DEMONSTRATION reports across ${DEMO_LOCATIONS.length} approximate areas.`);
  console.log('All seeded rows are marked is_demo = true and are labelled as demonstration data in the map.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await closePool();
}
