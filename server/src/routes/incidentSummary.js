import { Router } from 'express';
import { pool } from '../db/pool.js';
import { safetySettings } from '../lib/config.js';
import {
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_TRANSPORT_LABELS,
} from '../lib/incidentCatalog.js';

// Public aggregate of incident reports that a moderator approved for aggregation.
//
// Only counts are returned — no ids, references, descriptions, locations or
// vehicle details — and a group is published only once it reaches the same
// threshold the community safety map uses. 'reviewed', 'pending_review' and
// 'rejected' reports never contribute.

const router = Router();

router.get('/summary', async (_req, res, next) => {
  const { threshold, windowDays } = safetySettings();

  try {
    const result = await pool.query(
      `select category,
              transport_type,
              count(*)::int as report_count,
              max(created_at) as last_approved_at
         from incident_reports
        where status = 'approved_for_aggregation'
          and created_at >= now() - make_interval(days => $1)
        group by category, transport_type
       having count(*) >= $2
        order by report_count desc, category asc, transport_type asc`,
      [windowDays, threshold],
    );

    res.set('Cache-Control', 'public, max-age=60');
    return res.json({
      generatedAt: new Date().toISOString(),
      windowDays,
      threshold,
      groups: result.rows.map((row) => ({
        category: row.category,
        categoryLabel: INCIDENT_CATEGORY_LABELS[row.category] ?? row.category,
        transportType: row.transport_type,
        transportLabel: row.transport_type
          ? (INCIDENT_TRANSPORT_LABELS[row.transport_type] ?? row.transport_type)
          : 'Transport not specified',
        reportCount: row.report_count,
        lastApprovedAt: row.last_approved_at,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
