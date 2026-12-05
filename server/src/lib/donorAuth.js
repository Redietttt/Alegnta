import { randomBytes } from 'node:crypto';
import { pool } from '../db/pool.js';
import { hashSessionToken, parseCookies } from './orgAuth.js';

const COOKIE = 'alegnta_donor_session';
const TTL_SECONDS = 60 * 60 * 24 * 7;

export async function createDonorSession(donorId, db = pool) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + TTL_SECONDS * 1000);
  await db.query(
    `insert into donor_sessions (donor_id, token_hash, expires_at) values ($1, $2, $3)`,
    [donorId, hashSessionToken(token), expiresAt.toISOString()],
  );
  return { token, expiresAt };
}

export function setDonorSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${TTL_SECONDS}; SameSite=Lax; HttpOnly${secure}`,
  );
}

export async function revokeDonorSession(token) {
  if (!token) return;
  await pool.query(`delete from donor_sessions where token_hash = $1`, [hashSessionToken(token)]);
}

export function clearDonorSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly${secure}`);
}

export async function requireDonorAuth(req, res, next) {
  try {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return res.status(401).json({ error: 'authentication_required' });
    const result = await pool.query(
      `select d.id, d.email, d.display_name, d.donor_type, d.contact_phone, d.created_at
         from donor_sessions s join donors d on d.id = s.donor_id
        where s.token_hash = $1 and s.expires_at > now()`,
      [hashSessionToken(token)],
    );
    if (!result.rowCount) {
      clearDonorSessionCookie(res);
      return res.status(401).json({ error: 'authentication_required' });
    }
    req.donor = result.rows[0];
    req.donorSessionToken = token;
    res.set('Cache-Control', 'no-store');
    return next();
  } catch (error) {
    return next(error);
  }
}
