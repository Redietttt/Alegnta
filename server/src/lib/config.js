// Privacy settings for the public map.
//
// SAFETY_MIN_REPORTS is clamped to a floor of 3: an aggregated area can never be
// published from one or two reports, whatever the environment says. This keeps
// the "show only groups" guarantee even if the server is misconfigured.

const THRESHOLD_FLOOR = 3;
const THRESHOLD_CEILING = 20;
const WINDOW_FLOOR_DAYS = 30;
const WINDOW_CEILING_DAYS = 1095;

function readInt(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

export function safetySettings() {
  return {
    threshold: readInt(process.env.SAFETY_MIN_REPORTS, THRESHOLD_FLOOR, THRESHOLD_FLOOR, THRESHOLD_CEILING),
    windowDays: readInt(process.env.SAFETY_WINDOW_DAYS, 365, WINDOW_FLOOR_DAYS, WINDOW_CEILING_DAYS),
  };
}

export function moderatorToken() {
  const token = process.env.MODERATOR_TOKEN;
  return typeof token === 'string' && token.length >= 16 ? token : null;
}
