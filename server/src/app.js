import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import healthRouter from './routes/health.js';
import adminRouter from './routes/admin.js';
import incidentSummaryRouter from './routes/incidentSummary.js';
import incidentsRouter from './routes/incidents.js';
import intelligenceRouter, { adminAnalyticsRouter } from './routes/intelligence.js';
import supportRouter from './routes/support.js';
import journeyReviewRouter from './routes/journeyReview.js';
import preferencesRouter from './routes/preferences.js';
import safetyRouter from './routes/safety.js';
import moderationRouter from './routes/moderation.js';
import organizationsRouter from './routes/organizations.js';
import orgDashboardRouter from './routes/orgDashboard.js';
import adminOrganizationsRouter from './routes/adminOrganizations.js';
import donorsRouter from './routes/donors.js';
import charityRouter from './routes/charity.js';

export function createApp({ clientUrl, allowedOrigins = config.allowedOrigins } = {}) {
  const app = express();
  const origins = clientUrl ? [clientUrl] : allowedOrigins;

  app.disable('x-powered-by');
  app.set('etag', false);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.use(
    cors({
      origin: origins,
      // PATCH is used by the moderator endpoints; tokens travel in a header.
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Moderator-Token'],
      credentials: true,
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: config.jsonBodyLimit, type: 'application/json' }));

  // Reports and preferences are not public content: keep replies out of shared caches.
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Pragma', 'no-cache');
    next();
  });

  // Request logging intentionally omits bodies, query strings and client addresses.
  app.use((req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
      console.log(`${req.method} ${req.path} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    next();
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: 'rate_limited' });
    },
  });

  app.use('/api', apiLimiter);
  app.use('/api/health', healthRouter);
  app.use('/api/preferences', preferencesRouter);
  app.use('/api/incidents', incidentsRouter);
  app.use('/api/admin', adminAnalyticsRouter);
  app.use('/api/admin/organizations', adminOrganizationsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/organizations', organizationsRouter);
  app.use('/api/org', orgDashboardRouter);
  app.use('/api/donors', donorsRouter);
  app.use('/api/charity', charityRouter);
  app.use('/api/safety/incidents', incidentSummaryRouter);
  app.use('/api/safety', intelligenceRouter);
  app.use('/api/support', supportRouter);
  app.use('/api/moderation/journey-fingerprints', journeyReviewRouter);
  app.use('/api/safety/moderation', moderationRouter);
  app.use('/api/safety', safetyRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  app.use((error, _req, res, _next) => {
    // Log the error class and status only: never the request body.
    if (error?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'report_too_large' });
    }
    if (error?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_json' });
    }

    // A reachable API without a migrated database is a service condition, not a
    // bug: the safety map and incident receipts both need PostgreSQL.
    const databaseUnavailable = [
      'ECONNREFUSED',
      'ENOTFOUND',
      'ETIMEDOUT',
      '28P01',
      '3D000',
      '42P01',
    ];
    if (databaseUnavailable.includes(error?.code)) {
      console.error('[error] database unavailable:', error.code);
      return res.status(503).json({ error: 'database_unavailable' });
    }

    console.error('[error]', error?.name ?? 'Error', error?.status ?? 500);
    return res.status(500).json({ error: 'internal_error' });
  });

  return app;
}
