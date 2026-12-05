import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { safetySettings } from '../lib/config.js';
import { requireModerator } from '../lib/moderatorAuth.js';
import { buildAdminAnalytics, buildPublicIntelligence } from '../lib/intelligence.js';

// Community safety intelligence endpoints.
//
// The public route publishes only counts, only for groups at or above the
// configured threshold, and never a report, route, vehicle or exact coordinate.
// The admin route exposes the same aggregates plus the withheld groups so
// authorised staff can see why a public cluster has not appeared yet.

const publicRouter = Router();
const adminRouter = Router();

const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'rate_limited' });
  },
});

publicRouter.get('/intelligence', analyticsLimiter, async (_req, res, next) => {
  const { threshold, windowDays } = safetySettings();
  try {
    const payload = await buildPublicIntelligence({ threshold, windowDays });
    // Aggregated counts with no identifying content: safe for a short shared cache.
    res.set('Cache-Control', 'public, max-age=60');
    return res.json(payload);
  } catch (error) {
    return next(error);
  }
});

adminRouter.get('/analytics', requireModerator, async (_req, res, next) => {
  const { threshold, windowDays } = safetySettings();
  try {
    const payload = await buildAdminAnalytics({ threshold, windowDays });
    return res.json(payload);
  } catch (error) {
    return next(error);
  }
});

export { adminRouter as adminAnalyticsRouter };
export default publicRouter;
