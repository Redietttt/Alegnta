import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { decryptField } from '../lib/encryption.js';
import { requireModerator } from '../lib/moderatorAuth.js';
import {
  CATEGORY_CODES,
  INCIDENT_STATUSES,
  JOURNEY_TRANSPORT_MODES,
  TRANSPORT_TYPES,
  VEHICLE_COLORS,
} from '../lib/validation.js';

// Administrator endpoints for reviewing anonymous incident reports.
//
// Every route below requires X-Moderator-Token (see lib/moderatorAuth.js). There is
// no anonymous read path for a report, and no endpoint returns report content in a
// list: decrypted text is only returned by the single-report review route, whose
// access is written to the audit log.

const router = Router();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTOR = 'moderator';

// Brute-force guard for token checks: only unsuccessful attempts consume the budget.
const signInLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'too_many_attempts' });
  },
});

function readEnum(raw, allowed, field) {
  if (raw === undefined || raw === '') return { value: null };
  if (typeof raw !== 'string' || !allowed.includes(raw)) return { error: field };
  return { value: raw };
}

function readDate(raw, field) {
  if (raw === undefined || raw === '') return { value: null };
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { error: field };
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) {
    return { error: field };
  }
  return { value: raw };
}

function readInt(raw, fallback, min, max, field) {
  if (raw === undefined || raw === '') return { value: fallback };
  if (typeof raw !== 'string' || !/^\d{1,7}$/.test(raw)) return { error: field };
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return { error: field };
  return { value: parsed };
}

/**
 * GET /api/admin/session
 * Validates the token for the admin console and returns the vocabulary it needs.
 */
router.get('/session', signInLimiter, requireModerator, (_req, res) => {
  res.json({
    ok: true,
    actor: ACTOR,
    statuses: INCIDENT_STATUSES,
    categories: CATEGORY_CODES,
    transports: TRANSPORT_TYPES,
    journeyModes: JOURNEY_TRANSPORT_MODES,
    vehicleColors: VEHICLE_COLORS,
  });
});

/**
 * GET /api/admin/reports
 * Paginated, filterable queue. Only non-sensitive columns are selected: no
 * description, location text, coordinates or vehicle details.
 */
router.get('/reports', requireModerator, async (req, res, next) => {
  const status = readEnum(req.query.status, INCIDENT_STATUSES, 'status');
  const category = readEnum(req.query.category, CATEGORY_CODES, 'category');
  const transport = readEnum(req.query.transport, TRANSPORT_TYPES, 'transport');
  const from = readDate(req.query.from, 'from');
  const to = readDate(req.query.to, 'to');
  const page = readInt(req.query.page, 1, 1, 10_000, 'page');
  const pageSize = readInt(req.query.pageSize, 10, 1, 50, 'pageSize');

  // Unknown or malformed filters are rejected instead of being passed to SQL.
  const invalid = [status, category, transport, from, to, page, pageSize].find((entry) => entry.error);
  if (invalid) {
    return res.status(400).json({ error: 'invalid_filter', field: invalid.error });
  }

  const filters = [
    status.value,
    category.value,
    transport.value,
    from.value,
    to.value,
  ];

  try {
    const [rows, totals] = await Promise.all([
      pool.query(
        `select r.id,
                r.reference_code,
                r.category,
                r.transport_type,
                r.time_of_day,
                to_char(r.occurred_on, 'YYYY-MM-DD') as occurred_on,
                r.locale,
                r.status,
                r.created_at,
                (j.incident_id is not null) as has_journey_fingerprint,
                j.transport_mode as journey_transport_mode,
                (select count(*)
                   from incident_reports d
                  where d.id <> r.id
                    and d.category = r.category
                    and coalesce(d.transport_type, '') = coalesce(r.transport_type, '')
                    and coalesce(d.occurred_on, d.created_at::date)
                        = coalesce(r.occurred_on, r.created_at::date)
                    and d.created_at between r.created_at - interval '24 hours'
                                        and r.created_at + interval '24 hours')::int as similar_recent
           from incident_reports r
           left join journey_fingerprints j on j.incident_id = r.id
          where ($1::text is null or r.status = $1)
            and ($2::text is null or r.category = $2)
            and ($3::text is null or r.transport_type = $3)
            and ($4::date is null or r.created_at >= $4::date)
            and ($5::date is null or r.created_at < ($5::date + interval '1 day'))
          order by r.created_at asc, r.id asc
          limit $6 offset $7`,
        [...filters, pageSize.value, (page.value - 1) * pageSize.value],
      ),
      pool.query(
        `select count(*)::int as total
           from incident_reports r
          where ($1::text is null or r.status = $1)
            and ($2::text is null or r.category = $2)
            and ($3::text is null or r.transport_type = $3)
            and ($4::date is null or r.created_at >= $4::date)
            and ($5::date is null or r.created_at < ($5::date + interval '1 day'))`,
        filters,
      ),
    ]);

    const total = totals.rows[0]?.total ?? 0;

    return res.json({
      page: page.value,
      pageSize: pageSize.value,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize.value)),
      items: rows.rows.map((row) => ({
        id: row.id,
        referenceCode: row.reference_code,
        category: row.category,
        transportType: row.transport_type,
        timeOfDay: row.time_of_day,
        occurredOn: row.occurred_on,
        locale: row.locale,
        status: row.status,
        createdAt: row.created_at,
        hasJourneyFingerprint: row.has_journey_fingerprint,
        journeyTransportMode: row.journey_transport_mode,
        similarRecent: row.similar_recent,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/admin/reports/:id
 * Full, decrypted report for review. The view itself is audited before any content
 * is returned, so a review cannot happen without a matching audit entry.
 */
router.get('/reports/:id', requireModerator, async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: 'invalid_report_id' });
  }

  try {
    const result = await pool.query(
      `select r.id,
              r.reference_code,
              r.category,
              r.transport_type,
              r.time_of_day,
              to_char(r.occurred_on, 'YYYY-MM-DD') as occurred_on,
              r.locale,
              r.status,
              r.created_at,
              r.description_ciphertext,
              r.approximate_location_ciphertext,
              r.precise_location_ciphertext,
              j.transport_mode,
              j.journey_minutes,
              j.vehicle_color,
              j.route_ciphertext,
              j.boarding_ciphertext,
              j.drop_off_ciphertext,
              j.vehicle_description_ciphertext,
              j.registration_ciphertext
         from incident_reports r
         left join journey_fingerprints j on j.incident_id = r.id
        where r.id = $1`,
      [id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    const row = result.rows[0];

    try {
      await pool.query(
        `insert into moderation_audit_log (incident_id, reference_code, action)
         values ($1, $2, 'report_viewed')`,
        [id, row.reference_code],
      );
    } catch (auditError) {
      console.error('[admin] audit write failed:', auditError.code ?? auditError.name);
      return res.status(503).json({ error: 'audit_unavailable' });
    }

    const aad = (field) => `incident:${id}:${field}`;
    const journeyAad = (field) => `journey:${id}:${field}`;

    let content;
    try {
      content = {
        description: decryptField(row.description_ciphertext, aad('description')),
        approximateLocation: decryptField(
          row.approximate_location_ciphertext,
          aad('approximate_location'),
        ),
        preciseLocation: decryptField(row.precise_location_ciphertext, aad('precise_location')),
        journey:
          row.transport_mode === null
            ? null
            : {
                transportMode: row.transport_mode,
                journeyMinutes: row.journey_minutes,
                vehicleColor: row.vehicle_color,
                routeOrDestination: decryptField(row.route_ciphertext, journeyAad('route')),
                boardingLocation: decryptField(row.boarding_ciphertext, journeyAad('boarding')),
                dropOffLocation: decryptField(row.drop_off_ciphertext, journeyAad('drop_off')),
                vehicleDescription: decryptField(
                  row.vehicle_description_ciphertext,
                  journeyAad('vehicle_description'),
                ),
                registrationNumber: decryptField(
                  row.registration_ciphertext,
                  journeyAad('registration'),
                ),
              },
      };
    } catch {
      // A rotated key must not leak partial content or crash the queue.
      console.error('[admin] decryption failed');
      return res.status(500).json({ error: 'decryption_failed' });
    }

    return res.json({
      report: {
        id: row.id,
        referenceCode: row.reference_code,
        category: row.category,
        transportType: row.transport_type,
        timeOfDay: row.time_of_day,
        occurredOn: row.occurred_on,
        locale: row.locale,
        status: row.status,
        createdAt: row.created_at,
        ...content,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/admin/reports/:id/status
 * Moves a report through the moderation lifecycle and records the transition.
 */
router.patch('/reports/:id/status', requireModerator, async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: 'invalid_report_id' });
  }

  const body = req.body ?? {};
  // Strict body: no free text is accepted, so content can never reach the audit log.
  const unknownKeys = Object.keys(body).filter((key) => key !== 'status');
  if (unknownKeys.length > 0) {
    return res.status(400).json({ error: 'unexpected_fields' });
  }
  if (typeof body.status !== 'string' || !INCIDENT_STATUSES.includes(body.status)) {
    return res.status(400).json({ error: 'invalid_status', allowed: INCIDENT_STATUSES });
  }

  const nextStatus = body.status;
  const client = await pool.connect().catch((error) => {
    console.error('[admin] connection failed:', error.code ?? error.name);
    return null;
  });
  if (!client) {
    return res.status(503).json({ error: 'database_unavailable' });
  }

  try {
    await client.query('begin');
    const current = await client.query(
      `select status, reference_code from incident_reports where id = $1 for update`,
      [id],
    );

    if (current.rowCount === 0) {
      await client.query('rollback');
      return res.status(404).json({ error: 'not_found' });
    }

    const report = current.rows[0];
    if (report.status === nextStatus) {
      await client.query('commit');
      return res.json({
        unchanged: true,
        referenceCode: report.reference_code,
        status: nextStatus,
      });
    }

    await client.query(`update incident_reports set status = $1 where id = $2`, [nextStatus, id]);
    const audit = await client.query(
      `insert into moderation_audit_log
         (incident_id, reference_code, action, from_status, to_status, actor)
       values ($1, $2, 'status_changed', $3, $4, $5)
       returning id, action, from_status, to_status, actor, created_at`,
      [id, report.reference_code, report.status, nextStatus, ACTOR],
    );

    await client.query('commit');

    return res.json({
      unchanged: false,
      referenceCode: report.reference_code,
      status: nextStatus,
      audit: {
        id: audit.rows[0].id,
        action: audit.rows[0].action,
        fromStatus: audit.rows[0].from_status,
        toStatus: audit.rows[0].to_status,
        actor: audit.rows[0].actor,
        createdAt: audit.rows[0].created_at,
      },
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    console.error('[admin] status update failed:', error.code ?? error.name);
    return res.status(503).json({ error: 'update_failed' });
  } finally {
    client.release();
  }
});

/**
 * GET /api/admin/audit
 * Paginated audit trail. It contains no report content by design.
 */
router.get('/audit', requireModerator, async (req, res, next) => {
  const page = readInt(req.query.page, 1, 1, 10_000, 'page');
  const pageSize = readInt(req.query.pageSize, 20, 1, 50, 'pageSize');
  const invalid = [page, pageSize].find((entry) => entry.error);
  if (invalid) {
    return res.status(400).json({ error: 'invalid_filter', field: invalid.error });
  }

  try {
    const [rows, totals] = await Promise.all([
      pool.query(
        `select id, incident_id, reference_code, action, from_status, to_status, actor, created_at
           from moderation_audit_log
          order by created_at desc, id desc
          limit $1 offset $2`,
        [pageSize.value, (page.value - 1) * pageSize.value],
      ),
      pool.query(`select count(*)::int as total from moderation_audit_log`),
    ]);

    const total = totals.rows[0]?.total ?? 0;

    return res.json({
      page: page.value,
      pageSize: pageSize.value,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize.value)),
      items: rows.rows.map((row) => ({
        // bigserial arrives as a string from pg; the console treats it as a number.
        id: Number(row.id),
        incidentId: row.incident_id,
        referenceCode: row.reference_code,
        action: row.action,
        fromStatus: row.from_status,
        toStatus: row.to_status,
        actor: row.actor,
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
