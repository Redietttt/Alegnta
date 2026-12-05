import type { AdminAnalytics } from '../types/intelligence';
import type {
  AdminFilters,
  AdminReportDetail,
  AdminReportPage,
  AdminSession,
  AuditPage,
  IncidentStatus,
  StatusUpdateResult,
} from '../types/admin';

/**
 * Administrator API client.
 *
 * The token lives only in React state — never in localStorage, sessionStorage,
 * cookies or the URL — and travels in the X-Moderator-Token header.
 */
export class AdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
  }
}

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/admin${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Accept: 'application/json',
      'X-Moderator-Token': token,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body,
  });

  if (!response.ok) {
    let message = 'The request could not be completed.';
    try {
      const body = (await response.json()) as { error?: string };
      if (typeof body.error === 'string') message = body.error;
    } catch {
      // Non-JSON error bodies keep the fallback message.
    }
    throw new AdminApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function toQuery(filters: AdminFilters, page: number, pageSize: number) {
  const search = new URLSearchParams();
  if (filters.status) search.set('status', filters.status);
  if (filters.category) search.set('category', filters.category);
  if (filters.transport) search.set('transport', filters.transport);
  if (filters.from) search.set('from', filters.from);
  if (filters.to) search.set('to', filters.to);
  search.set('page', String(page));
  search.set('pageSize', String(pageSize));
  return search.toString();
}

export function fetchAdminSession(token: string) {
  return request<AdminSession>(token, '/session');
}

export function fetchAdminReports(
  token: string,
  filters: AdminFilters,
  page: number,
  pageSize = 10,
) {
  return request<AdminReportPage>(token, `/reports?${toQuery(filters, page, pageSize)}`);
}

export async function fetchAdminReport(token: string, id: string) {
  const body = await request<{ report: AdminReportDetail }>(token, `/reports/${id}`);
  return body.report;
}

export function updateAdminReportStatus(
  token: string,
  id: string,
  status: IncidentStatus,
) {
  return request<StatusUpdateResult>(token, `/reports/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function fetchAuditLog(token: string, page: number, pageSize = 20) {
  return request<AuditPage>(token, `/audit?page=${page}&pageSize=${pageSize}`);
}

export function fetchAdminAnalytics(token: string) {
  return request<AdminAnalytics>(token, '/analytics');
}
