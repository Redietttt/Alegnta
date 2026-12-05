import { createHmac, randomBytes } from 'node:crypto';

// Basic duplicate protection.
//
// A repeat submission of exactly the same payload from the same client within a
// short window returns the original receipt instead of creating a second report.
// Nothing is written to the database: the map is in memory, keyed by a keyed hash
// of the client fingerprint plus the validated payload, and it is cleared when
// the process restarts. No IP address or report content is retained here.

const SALT = process.env.PRIVACY_SALT || randomBytes(32).toString('hex');
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 2_000;

const recent = new Map();

const sweep = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of recent) {
    if (entry.expiresAt <= now) recent.delete(key);
  }
}, 60_000);
sweep.unref?.();

export function submissionKey(fingerprint, payload) {
  return createHmac('sha256', SALT)
    .update(`${fingerprint}:${JSON.stringify(payload)}`)
    .digest('hex');
}

export function findRecentDuplicate(key) {
  const entry = recent.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    recent.delete(key);
    return null;
  }
  return entry.receipt;
}

export function rememberSubmission(key, receipt) {
  // Bound the map so a burst of unique reports cannot grow it without limit.
  if (recent.size >= MAX_ENTRIES) recent.clear();
  recent.set(key, { receipt, expiresAt: Date.now() + WINDOW_MS });
}
