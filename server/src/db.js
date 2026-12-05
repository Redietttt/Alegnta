// Feature 3 (community safety map) reads and writes through the same pool as the
// incident-reporting routes, so the server keeps exactly one connection pool.

import { pool } from './db/pool.js';

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export function getPool() {
  return pool;
}

export function query(text, params) {
  return pool.query(text, params);
}

export async function closePool() {
  await pool.end();
}
