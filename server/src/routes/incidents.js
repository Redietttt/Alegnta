import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { encryptField } from '../lib/encryption.js';
import { incidentReportSchema } from '../lib/validation.js';

const router = Router();

const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const INSERT_REPORT = `
  insert into incident_reports (
    id, reference_code, category, transport_type, time_of_day, occurred_on,
    approximate_location_ciphertext, description_ciphertext, precise_location_ciphertext,
    locale, status
  ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'received')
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
  const id = randomUUID();
  const referenceCode = createReferenceCode();
  const aad = (field) => `incident:${id}:${field}`;
  const preciseLocation = report.preciseLocation
    ? `${report.preciseLocation.latitude.toFixed(5)},${report.preciseLocation.longitude.toFixed(5)}`
    : undefined;

  try {
    await pool.query(INSERT_REPORT, [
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
    ]);
  } catch (error) {
    // Codes only: constraint messages can embed the submitted values.
    console.error('[incidents] insert failed:', error.code ?? error.name);
    return res.status(503).json({ error: 'report_not_stored' });
  }

  // Only the receipt leaves the server. No report content is returned to an
  // anonymous caller, at write time or afterwards.
  return res.status(201).json({
    referenceCode,
    receivedAt: new Date().toISOString(),
  });
});

export default router;
