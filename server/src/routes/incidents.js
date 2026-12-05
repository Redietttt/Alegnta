import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { encryptField } from '../lib/encryption.js';
import { incidentReportSchema } from '../lib/validation.js';
import { requestFingerprint } from '../lib/rateLimit.js';
import { isWithinMapBounds, toApproximateLocation } from '../lib/geo.js';
import {
  findRecentDuplicate,
  rememberSubmission,
  submissionKey,
} from '../lib/submissionGuard.js';

const router = Router();

const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const INSERT_REPORT = `
  insert into incident_reports (
    id, reference_code, category, transport_type, time_of_day, occurred_on,
    approximate_location_ciphertext, description_ciphertext, precise_location_ciphertext,
    locale, status, area_key, grid_lat, grid_lng
  ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_review', $11, $12, $13)
`;

const INSERT_JOURNEY = `
  insert into journey_fingerprints (
    incident_id, transport_mode, journey_minutes, vehicle_color,
    route_ciphertext, boarding_ciphertext, drop_off_ciphertext,
    vehicle_description_ciphertext, registration_ciphertext
  ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
`;

function createReferenceCode() {
  const bytes = randomBytes(10);
  let body = '';
  for (const byte of bytes) {
    body += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
  }
  return `ALG-${body.slice(0, 5)}-${body.slice(5)}`;
}

// Each submission is capped per address; the body itself is capped globally.
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'rate_limited' });
  },
});

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'unsupported_media_type' });
  }
  return next();
}

router.post('/', submitLimiter, requireJson, async (req, res) => {
  const parsed = incidentReportSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    // Field paths and issue codes only: never echo submitted values back.
    return res.status(400).json({
      error: 'invalid_report',
      fields: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'report',
        code: issue.code,
      })),
    });
  }

  const report = parsed.data;
  const journey = report.journeyFingerprint;

  // Basic duplicate protection: an identical submission from the same client within
  // ten minutes returns the original receipt instead of storing a second report.
  const duplicateKey = submissionKey(requestFingerprint(req), report);
  const duplicate = findRecentDuplicate(duplicateKey);
  if (duplicate) {
    return res.status(200).json({ ...duplicate, duplicate: true });
  }
  const id = randomUUID();
  const referenceCode = createReferenceCode();
  const aad = (field) => `incident:${id}:${field}`;
  const journeyAad = (field) => `journey:${id}:${field}`;
  const preciseLocation = report.preciseLocation
    ? `${report.preciseLocation.latitude.toFixed(5)},${report.preciseLocation.longitude.toFixed(5)}`
    : undefined;

  // The same ~550 m grid the public map uses. Only the cell centre is stored, and
  // only when the reporter chose to add coordinates inside the map area; the
  // selected point itself is never written down.
  const coarseArea =
    report.preciseLocation &&
    isWithinMapBounds(report.preciseLocation.latitude, report.preciseLocation.longitude)
      ? toApproximateLocation(report.preciseLocation.latitude, report.preciseLocation.longitude)
      : null;

  const client = await pool.connect().catch((error) => {
    console.error('[incidents] connection failed:', error.code ?? error.name);
    return null;
  });
  if (!client) {
    return res.status(503).json({ error: 'report_not_stored' });
  }

  try {
    // One transaction: a journey fingerprint is only meaningful together with the
    // incident report it describes, so neither row is stored without the other.
    await client.query('begin');

    await client.query(INSERT_REPORT, [
      id,
      referenceCode,
      report.category,
      report.transportType ?? null,
      report.timeOfDay ?? null,
      report.occurredOn ?? null,
      encryptField(report.approximateLocation, aad('approximate_location')),
      encryptField(report.description, aad('description')),
      encryptField(preciseLocation, aad('precise_location')),
      report.locale ?? 'en',
      coarseArea?.areaKey ?? null,
      coarseArea?.gridLat ?? null,
      coarseArea?.gridLng ?? null,
    ]);

    if (journey) {
      await client.query(INSERT_JOURNEY, [
        id,
        journey.transportMode,
        journey.journeyMinutes ?? null,
        journey.vehicleColor ?? null,
        encryptField(journey.routeOrDestination, journeyAad('route')),
        encryptField(journey.boardingLocation, journeyAad('boarding')),
        encryptField(journey.dropOffLocation, journeyAad('drop_off')),
        encryptField(journey.vehicleDescription, journeyAad('vehicle_description')),
        encryptField(journey.registrationNumber, journeyAad('registration')),
      ]);
    }

    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    // Codes only: constraint messages can embed the submitted values.
    console.error('[incidents] insert failed:', error.code ?? error.name);
    return res.status(503).json({ error: 'report_not_stored' });
  } finally {
    client.release();
  }

  // Only the receipt leaves the server. No report content or vehicle details are
  // returned to an anonymous caller, at write time or afterwards.
  const receipt = {
    referenceCode,
    receivedAt: new Date().toISOString(),
  };
  rememberSubmission(duplicateKey, receipt);

  return res.status(201).json(receipt);
});

export default router;
