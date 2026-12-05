import type {
  IncidentSummaryResponse,
  NewReportPayload,
  ReportReceipt,
  SafetyMapResponse,
} from '../types/safety';
import type { PublicIntelligence } from '../types/intelligence';

interface MapFilters {
  category?: string;
  transport?: string;
}

async function readError(response: Response, fallback: string) {
  try {
    const body: { error?: string } = await response.json();
    return typeof body.error === 'string' ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchSafetyMap(filters: MapFilters, signal?: AbortSignal) {
  const search = new URLSearchParams();
  if (filters.category) search.set('category', filters.category);
  if (filters.transport) search.set('transport', filters.transport);

  const queryString = search.toString();
  const response = await fetch(`/api/safety/map${queryString ? `?${queryString}` : ''}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await readError(response, 'Could not load the safety map.'));
  }

  return (await response.json()) as SafetyMapResponse;
}

export async function fetchIncidentSummary(signal?: AbortSignal) {
  const response = await fetch('/api/safety/incidents/summary', {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await readError(response, 'Could not load approved report counts.'));
  }

  return (await response.json()) as IncidentSummaryResponse;
}

export async function fetchSafetyIntelligence(signal?: AbortSignal) {
  const response = await fetch('/api/safety/intelligence', {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(await readError(response, 'Could not load aggregated safety patterns.'));
  }

  return (await response.json()) as PublicIntelligence;
}

export async function submitSafetyReport(payload: NewReportPayload) {
  const response = await fetch('/api/safety/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await readError(response, 'Could not send your report.'));
  }

  return (await response.json()) as ReportReceipt;
}
