import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { isCategoryId, isTransportId } from '../lib/catalog.js';
import { moderatorToken } from '../lib/config.js';
import { query } from '../db.js';

// Moderator-only endpoints. The public site never calls these and never shows
// individual reports. Access requires a long token configured on the server via
// MODERATOR_TOKEN; if it is missing, moderation is disabled entirely.

const router = Router();

function tokensMatch(provided, expected) {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

router.use((req, res, next) => {
  const expected = moderatorToken();
  if (!expected) {
    return res.status(503).json({ error: 'Moderation is not configured on this server.' });
  }

  const provided = req.get('x-moderator-token') ?? '';
  if (!tokensMatch(provided, expected)) {
    return res.status(401).json({ error: 'A valid moderator token is required.' });
  }

  res.set('Cache-Control', 'no-store');
  return next();
});

router.get('/queue', async (req, res, next) => {
  const requestedStatus = typeof req.query.status === 'string' ? req.query.status : 'pending';
  const status = ['pending', 'approved', 'rejected'].includes(requestedStatus) ? requestedStatus : 'pending';
  const limit = Math.min(Math.max(Number.parseInt(String(req.query.limit ?? '50'), 10) || 50, 1), 100);

  try {
    const result = await query(
      `SELECT id::int AS id,
              category,
              transport_type,
              area_key,
              grid_lat::float8 AS lat,
              grid_lng::float8 AS lng,
              note,
              status,
              is_demo,
              created_at,
              moderated_at
         FROM safe_stop_reports
        WHERE status = $1
        ORDER BY created_at ASC
        LIMIT $2`,
      [status, limit]
    );

    return res.json({ status, reports: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.patch('/reports/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'A numeric report id is required.' });
  }

  const status = req.body?.status;
  if (status !== 'approved' && status !== 'rejected') {
    return res.status(400).json({ error: 'Status must be "approved" or "rejected".' });
  }

  try {
    const result = await query(
      `UPDATE safe_stop_reports
          SET status = $1, moderated_at = now()
        WHERE id = $2
        RETURNING id::int AS id, category, transport_type, area_key, status, moderated_at`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const report = result.rows[0];
    if (!isCategoryId(report.category) || !isTransportId(report.transport_type)) {
      // Defensive only: the CHECK constraints make this unreachable.
      return res.status(500).json({ error: 'Stored report has an unknown category.' });
    }

    return res.json({ report });
  } catch (error) {
    return next(error);
  }
});

export default router;
