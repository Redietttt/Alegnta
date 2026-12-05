import { Router } from 'express';
import { CATEGORIES, TRANSPORT_TYPES, isCategoryId, isTransportId } from '../lib/catalog.js';
import { safetySettings } from '../lib/config.js';
import { MAP_RADIUS_METERS, GRID_SIZE_DEG, isWithinMapBounds, toApproximateLocation } from '../lib/geo.js';
import { query } from '../db.js';
import { createRateLimiter } from '../lib/rateLimit.js';

const router = Router();

const submitLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
});

const EMAIL_PATTERN = /[\w.+-]+@[\w-]+\.[\w.]+/i;
const LINK_PATTERN = /(https?:\/\/|www\.)\S+/i;
const PHONE_PATTERN = /(?:\+?\d[\s().-]?){7,}\d/;

/**
 * GET /api/safety/map
 *
 * Public, aggregated view. Only approved reports are considered, only groups at
 * or above the privacy threshold are returned, and no report ids, notes,
 * timestamps per report or exact coordinates are exposed.
 */
router.get('/map', async (req, res, next) => {
  const { threshold, windowDays } = safetySettings();
  const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const rawTransport = typeof req.query.transport === 'string' ? req.query.transport.trim() : '';

  if (rawCategory && !isCategoryId(rawCategory)) {
    return res.status(400).json({ error: 'Unknown concern category filter.' });
  }
  if (rawTransport && !isTransportId(rawTransport)) {
    return res.status(400).json({ error: 'Unknown transport type filter.' });
  }

  try {
    const result = await query(
      `SELECT area_key,
              grid_lat::float8 AS lat,
              grid_lng::float8 AS lng,
              category,
              transport_type,
              count(*)::int AS report_count,
              max(created_at) AS last_reported_at,
              bool_and(is_demo) AS is_demo
         FROM safe_stop_reports
        WHERE status = 'approved'
          AND created_at >= now() - make_interval(days => $1)
          AND ($2::text IS NULL OR category = $2)
          AND ($3::text IS NULL OR transport_type = $3)
        GROUP BY area_key, grid_lat, grid_lng, category, transport_type
       HAVING count(*) >= $4
        ORDER BY report_count DESC, area_key ASC
        LIMIT 300`,
      [windowDays, rawCategory || null, rawTransport || null, threshold]
    );

    const areas = result.rows.map((row) => ({
      id: `${row.area_key}:${row.category}:${row.transport_type}`,
      areaKey: row.area_key,
      lat: row.lat,
      lng: row.lng,
      radiusMeters: MAP_RADIUS_METERS,
      category: row.category,
      transportType: row.transport_type,
      reportCount: row.report_count,
      lastReportedAt: row.last_reported_at,
      isDemo: row.is_demo,
    }));

    // Public aggregated data, safe to cache briefly for slower connections.
    res.set('Cache-Control', 'public, max-age=60');
    return res.json({
      generatedAt: new Date().toISOString(),
      threshold,
      windowDays,
      gridSizeMeters: Math.round(GRID_SIZE_DEG * 111_000),
      demoDataPresent: areas.some((area) => area.isDemo),
      categories: CATEGORIES,
      transportTypes: TRANSPORT_TYPES,
      areas,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/safety/reports
 *
 * Accepts a category, transport type, optional short note and an approximate
 * point. The point is snapped to a grid cell before the insert, so the precise
 * selection is not stored. No account, name, contact detail or address is
 * accepted. New reports are always 'pending' until a moderator reviews them.
 */
router.post('/reports', submitLimiter, async (req, res, next) => {
  const body = req.body ?? {};

  if (!isCategoryId(body.category)) {
    return res.status(400).json({ error: 'Please choose a concern category.', field: 'category' });
  }
  if (!isTransportId(body.transportType)) {
    return res.status(400).json({ error: 'Please choose a transport type.', field: 'transportType' });
  }

  const lat = Number(body.location?.lat);
  const lng = Number(body.location?.lng);
  if (!isWithinMapBounds(lat, lng)) {
    return res
      .status(400)
      .json({ error: 'Please choose an approximate location inside Addis Ababa.', field: 'location' });
  }

  let note = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string') {
      return res.status(400).json({ error: 'The optional details must be text.', field: 'note' });
    }

    const cleaned = body.note.replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim();

    if (cleaned.length > 300) {
      return res
        .status(400)
        .json({ error: 'Please keep the optional details under 300 characters.', field: 'note' });
    }
    if (EMAIL_PATTERN.test(cleaned) || LINK_PATTERN.test(cleaned) || PHONE_PATTERN.test(cleaned)) {
      return res.status(400).json({
        error: 'Please remove phone numbers, email addresses or links. Reports must stay anonymous.',
        field: 'note',
      });
    }

    note = cleaned.length > 0 ? cleaned : null;
  }

  const { gridLat, gridLng, areaKey } = toApproximateLocation(lat, lng);

  try {
    const result = await query(
      `INSERT INTO safe_stop_reports (category, transport_type, area_key, grid_lat, grid_lng, note)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, status, created_at`,
      [body.category, body.transportType, areaKey, gridLat, gridLng, note]
    );

    const row = result.rows[0];
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({
      report: {
        id: Number(row.id),
        status: row.status,
        submittedAt: row.created_at,
        approximateArea: areaKey,
      },
      message:
        'Thank you. Your report is anonymous and will be reviewed before it can contribute to an approximate area on the map.',
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
