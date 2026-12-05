import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { closePool, getPool, isDatabaseConfigured } from '../src/db.js';

if (!isDatabaseConfigured()) {
  console.error(
    'DATABASE_URL is not set. Copy server/.env.example to server/.env and point DATABASE_URL at your PostgreSQL database.'
  );
  process.exit(1);
}

const pool = getPool();

try {
  const schema = await readFile(new URL('../src/sql/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  console.log('Safe-stop tables are ready.');
} catch (error) {
  console.error('Could not apply the schema:', error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
