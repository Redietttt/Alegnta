import type { FirstHoursResponse } from '../types/support';

/**
 * Fetches the First-Hours Support Guide and the verified directory.
 * No selection, identifier or medical information is sent with the request.
 */
export async function fetchFirstHoursGuide(signal?: AbortSignal) {
  const response = await fetch('/api/support/first-hours', {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Could not load the support guide.');
  }

  return (await response.json()) as FirstHoursResponse;
}
