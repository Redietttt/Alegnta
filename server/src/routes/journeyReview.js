import { Router } from 'express';
import { pool } from '../db/pool.js';
import { decryptField } from '../lib/encryption.js';
import { requireModerator } from '../lib/moderatorAuth.js';

// Journey fingerprints are never public. A reviewer holding the moderator token
// can read one fingerprint, or aggregate counts that carry no narrative detail.
// There is deliberately no anonymous read path for this data.

const router = Router();

router.use(requireModerator);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readWindowDays(raw) {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed)) return 180;
  return Math.min(Math.max(parsed, 1), 1095);
}

/**
 * GET /api/moderation/journey-fingerprints
 *
 * Aggregated view for safety analysis: counts per transport mode, how often a
 * plate was known at all, and the vehicle colours reported. No routes, stops,
 * descriptions, plates or report ids are returned here.
 */
router.get('/', async (req, res, next) => {
  const windowDays = readWindowDays(req.query.days);

  try {
    const [modes, colors] = await Promise.all([
      pool.query(
        `select transport_mode,
                count(*)::int as total,
                count(journey_minutes)::int as with_journey_minutes,
                round(avg(journey_minutes))::int as average_journey_minutes,
                count(registration_ciphertext)::int as with_registration,
                count(vehicle_description_ciphertext)::int as with_description,
                max(created_at) as latest_at
           from journey_fingerprints
          where created_at >= now() - make_interval(days => $1)
          group by transport_mode
          order by total desc, transport_mode asc`,
        [windowDays],
      ),
      pool.query(
        `select transport_mode, vehicle_color, count(*)::int as total
           from journey_fingerprints
          where created_at >= now() - make_interval(days => $1)
            and vehicle_color is not null
          group by transport_mode, vehicle_color
          order by total desc, transport_mode asc`,
        [windowDays],
      ),
    ]);

    const total = modes.rows.reduce((sum, row) => sum + row.total, 0);
    const withRegistration = modes.rows.reduce((sum, row) => sum + row.with_registration, 0);

    return res.json({
      windowDays,
      totalFingerprints: total,
      withRegistration,
      modes: modes.rows.map((row) => ({
        transportMode: row.transport_mode,
        total: row.total,
        withJourneyMinutes: row.with_journey_minutes,
        averageJourneyMinutes: row.average_journey_minutes,
        withRegistration: row.with_registration,
        withDescription: row.with_description,
        latestAt: row.latest_at,
      })),
      colors: colors.rows.map((row) => ({
        transportMode: row.transport_mode,
        vehicleColor: row.vehicle_color,
        total: row.total,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/moderation/journey-fingerprints/:incidentId
 *
 * Full fingerprint for an authorised reviewer. Decryption is bound to this
 * incident id and field, so a ciphertext copied from another row will not open.
 */
router.get('/:incidentId', async (req, res, next) => {
  const { incidentId } = req.params;
  if (!UUID_PATTERN.test(incidentId)) {
    return res.status(400).json({ error: 'invalid_incident_id' });
  }

  try {
    const result = await pool.query(
      `select f.*, r.reference_code, r.category, r.occurred_on, r.time_of_day
         from journey_fingerprints f
         join incident_reports r on r.id = f.incident_id
        where f.incident_id = $1`,
      [incidentId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    const row = result.rows[0];
    const aad = (field) => `journey:${incidentId}:${field}`;

    return res.json({
      fingerprint: {
        incidentId,
        referenceCode: row.reference_code,
        category: row.category,
        occurredOn: row.occurred_on,
        timeOfDay: row.time_of_day,
        transportMode: row.transport_mode,
        journeyMinutes: row.journey_minutes,
        vehicleColor: row.vehicle_color,
        routeOrDestination: decryptField(row.route_ciphertext, aad('route')),
        boardingLocation: decryptField(row.boarding_ciphertext, aad('boarding')),
        dropOffLocation: decryptField(row.drop_off_ciphertext, aad('drop_off')),
        vehicleDescription: decryptField(
          row.vehicle_description_ciphertext,
          aad('vehicle_description'),
        ),
        registrationNumber: decryptField(row.registration_ciphertext, aad('registration')),
        createdAt: row.created_at,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
