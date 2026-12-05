import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

const client = new pg.Client({ connectionString });

try {
  const sql = await readFile(join(here, 'schema.sql'), 'utf8');
  await client.connect();
  await client.query(sql);
  console.log('Schema applied: incident_reports is ready.');
} catch (error) {
  console.error('Migration failed:', error.code ?? error.name, '-', error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
