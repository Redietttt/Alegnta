import { timingSafeEqual } from 'node:crypto';
import { moderatorToken } from './config.js';

// Shared guard for reviewer-only endpoints (safety-map moderation and journey
// fingerprint review). Access requires a long token configured via
// MODERATOR_TOKEN; when it is missing, review is disabled entirely.

function tokensMatch(provided, expected) {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

export function requireModerator(req, res, next) {
  const expected = moderatorToken();
  if (!expected) {
    return res.status(503).json({ error: 'Moderation is not configured on this server.' });
  }

  const provided = req.get('x-moderator-token') ?? '';
  if (!tokensMatch(provided, expected)) {
    return res.status(401).json({ error: 'A valid moderator token is required.' });
  }

  // Review replies must never be cached or shared.
  res.set('Cache-Control', 'no-store');
  return next();
}
