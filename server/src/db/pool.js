import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'alegnta-api',
  ...(config.databaseSsl ? { ssl: { rejectUnauthorized: true } } : {}),
});

// Log the error class/code only: driver messages can contain connection details
// or, on constraint failures, fragments of the values we must not expose.
pool.on('error', (error) => {
  console.error('[db] unexpected pool error:', error.code ?? error.name);
});
