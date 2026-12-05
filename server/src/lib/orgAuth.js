import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { pool } from '../db/pool.js';

const scrypt = promisify(scryptCallback);

const SCRYPT_PREFIX = 'scrypt';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 };

export const ORG_SESSION_COOKIE = 'alegnta_org_session';
export const ORG_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Pre-computed dummy hash used when an account email is not found during login,
// keeping response timing consistent so logins do not enumerate accounts.
const DUMMY_HASH =
  'scrypt$00000000000000000000000000000000$' + '00'.repeat(KEY_LENGTH);

export async function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const derived = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  return `${SCRYPT_PREFIX}$${salt}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') {
    await verifyPassword(password, DUMMY_HASH).catch(() => {});
    return false;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  if (expectedBuffer.length !== KEY_LENGTH) return false;

  const derived = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  const derivedBuffer = Buffer.from(derived);
  if (derivedBuffer.length !== expectedBuffer.length) return false;

  return timingSafeEqual(derivedBuffer, expectedBuffer);
}

export async function verifyPasswordConstantTime(password, storedHash) {
  if (!storedHash) {
    // Perform one scrypt derivation against a dummy salt so unknown emails take
    // comparable CPU time to wrong-password attempts.
    await verifyPassword(password, DUMMY_HASH);
    return false;
  }
  return verifyPassword(password, storedHash);
}

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const rawKey = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!rawKey) continue;
    try {
      cookies[rawKey] = decodeURIComponent(rawValue);
    } catch {
      cookies[rawKey] = rawValue;
    }
  }
  return cookies;
}

export async function createOrgSession(organizationId, dbClient = pool) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ORG_SESSION_TTL_SECONDS * 1000);

  await dbClient.query(
    `insert into organization_sessions (organization_id, token_hash, expires_at)
     values ($1, $2, $3)`,
    [organizationId, tokenHash, expiresAt.toISOString()],
  );

  return { token, expiresAt };
}

export async function revokeOrgSession(token) {
  if (!token) return;
  await pool.query(`delete from organization_sessions where token_hash = $1`, [
    hashSessionToken(token),
  ]);
}

export function setOrgSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${ORG_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${ORG_SESSION_TTL_SECONDS}; SameSite=Lax; HttpOnly${secure}`,
  );
}

export function clearOrgSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${ORG_SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly${secure}`,
  );
}

export async function requireOrganizationAuth(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[ORG_SESSION_COOKIE];
    if (!token) {
      return res.status(401).json({ error: 'authentication_required' });
    }

    const tokenHash = hashSessionToken(token);
    const result = await pool.query(
      `select o.id,
              o.email,
              o.name,
              o.name_am,
              o.organization_type,
              o.registration_info_ciphertext,
              o.has_registration_info,
              o.description,
              o.region,
              o.city,
              o.physical_address,
              o.contact_email,
              o.contact_phone,
              o.website_or_social,
              o.services_offered,
              o.languages_supported,
              o.verification_status,
              o.verification_notes,
              o.verified_at,
              o.reviewed_at,
              o.created_at,
              o.updated_at
         from organization_sessions s
         join organizations o on o.id = s.organization_id
        where s.token_hash = $1
          and s.expires_at > now()`,
      [tokenHash],
    );

    if (result.rowCount === 0) {
      clearOrgSessionCookie(res);
      return res.status(401).json({ error: 'authentication_required' });
    }

    res.set('Cache-Control', 'no-store');
    req.organization = result.rows[0];
    req.orgSessionToken = token;
    return next();
  } catch (error) {
    return next(error);
  }
}
