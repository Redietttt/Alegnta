import { createHmac, randomBytes } from 'node:crypto';

// IP addresses are never stored or logged. For the lifetime of the process we
// keep only a keyed hash of the address so repeat submissions can be throttled
// without retaining anything that identifies the reporter.
const SALT = process.env.PRIVACY_SALT || randomBytes(32).toString('hex');

export function requestFingerprint(req) {
  const address = req.ip || req.socket?.remoteAddress || 'unknown';
  return createHmac('sha256', SALT).update(address).digest('hex').slice(0, 32);
}

/**
 * Small in-memory rate limiter. Deliberately ephemeral: restarting the server
 * clears all buckets, and nothing is written to the database.
 */
export function createRateLimiter({ windowMs, max }) {
  const buckets = new Map();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.min(windowMs, 60_000));
  sweep.unref?.();

  return function rateLimit(req, res, next) {
    const key = requestFingerprint(req);
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (bucket.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'Too many reports from this connection. Please try again later.',
      });
    }

    bucket.count += 1;
    return next();
  };
}
