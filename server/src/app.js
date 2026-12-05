import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import preferencesRouter from './routes/preferences.js';

export function createApp({
  clientUrl = process.env.CLIENT_URL || 'http://localhost:5173',
} = {}) {
  const app = express();

  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json({ limit: '16kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/preferences', preferencesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
