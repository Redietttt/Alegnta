import { useEffect, useState, type FormEvent } from 'react';
import {
  AdminApiError,
  fetchAdminReport,
  fetchAdminReports,
  fetchAdminSession,
  fetchAuditLog,
  updateAdminReportStatus,
} from '../../lib/adminApi';
import AnalyticsDashboard from './AnalyticsDashboard';
import AdminOrganizationsTab from './AdminOrganizationsTab';
import type {
  AdminFilters,
  AdminReportDetail,
  AdminReportPage,
  AdminSession,
  AuditPage,
  IncidentStatus,
} from '../../types/admin';

const STATUS_LABELS: Record<IncidentStatus, string> = {
  pending_review: 'Pending review',
  reviewed: 'Reviewed',
  approved_for_aggregation: 'Approved for aggregation',
  rejected: 'Rejected',
};

const CATEGORY_LABELS: Record<string, string> = {
  sexual_harassment: 'Sexual harassment',
  unwanted_physical_contact: 'Unwanted physical contact',
  stalking_intimidation: 'Stalking or intimidation',
  transit_harassment: 'Transit harassment',
  unsafe_stop: 'Unsafe stop',
  other: 'Other',
};

const TRANSPORT_LABELS: Record<string, string> = {
  minibus: 'Minibus',
  bus: 'City bus',
  bajaj: 'Bajaj',
  taxi: 'Taxi',
  walking: 'Walking',
  waiting_area: 'Waiting area',
  other: 'Other',
  city_bus: 'City bus',
  light_rail: 'Light rail',
};

const TIME_LABELS: Record<string, string> = {
  early_morning: 'Early morning',
  morning: 'Morning',
  midday: 'Midday',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
  unknown: 'Unknown',
};

const EMPTY_FILTERS: AdminFilters = {
  status: '',
  category: '',
  transport: '',
  from: '',
  to: '',
};

function categoryLabel(value: string | null) {
  if (!value) return '—';
  return CATEGORY_LABELS[value] ?? value;
}

function transportLabel(value: string | null) {
  if (!value) return 'Not specified';
  return TRANSPORT_LABELS[value] ?? value;
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusClasses(status: string) {
  switch (status) {
    case 'approved_for_aggregation':
      return 'bg-emerald-100 text-emerald-900';
    case 'rejected':
      return 'bg-rose-100 text-rose-900';
    case 'reviewed':
      return 'bg-sky-100 text-sky-900';
    default:
      return 'bg-amber-100 text-amber-900';
  }
}

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses(status)}`}
    >
      {STATUS_LABELS[status as IncidentStatus] ?? status}
    </span>
  );
}

/**
 * Staff-only moderation console, mounted at /admin.
 *
 * It never stores the token or report content in browser storage, and it only
 * receives decrypted text for the single report a reviewer opens.
 */
export default function AdminConsole() {
  const [token, setToken] = useState('');
  const [tokenDraft, setTokenDraft] = useState('');
  const [session, setSession] = useState<AdminSession | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [filters, setFilters] = useState<AdminFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminReportPage | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selected, setSelected] = useState<AdminReportDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<IncidentStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [view, setView] = useState<'queue' | 'organizations' | 'analytics' | 'audit'>('queue');
  const [auditPage, setAuditPage] = useState(1);
  const [audit, setAudit] = useState<AuditPage | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setListError(null);

    fetchAdminReports(token, filters, page)
      .then((next) => {
        if (active) setData(next);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof AdminApiError && error.status === 401) {
          setSession(null);
          setToken('');
          setData(null);
          setSelected(null);
          setSignInError('Your token is no longer accepted. Sign in again.');
          return;
        }
        setListError('Could not load reports. Check the server and try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session, token, filters, page, refreshKey]);

  useEffect(() => {
    if (!session || view !== 'audit') return;
    let active = true;
    setAuditError(null);

    fetchAuditLog(token, auditPage)
      .then((next) => {
        if (active) setAudit(next);
      })
      .catch(() => {
        if (active) setAuditError('Could not load the audit log.');
      });

    return () => {
      active = false;
    };
  }, [session, token, view, auditPage]);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = tokenDraft.trim();
    if (!candidate) {
      setSignInError('Enter the administrator token.');
      return;
    }

    setSigningIn(true);
    setSignInError(null);
    try {
      const next = await fetchAdminSession(candidate);
      setToken(candidate);
      setTokenDraft('');
      setSession(next);
      setPage(1);
      setSelected(null);
      setNotice(null);
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 503) {
        setSignInError(
          'Moderation is not configured on this server. Set MODERATOR_TOKEN and restart the API.',
        );
      } else if (error instanceof AdminApiError && error.status === 429) {
        setSignInError('Too many attempts. Wait a few minutes and try again.');
      } else {
        setSignInError('That token was not accepted.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  function signOut() {
    setSession(null);
    setToken('');
    setTokenDraft('');
    setData(null);
    setSelected(null);
    setNotice(null);
    setDetailError(null);
    setView('queue');
    setPage(1);
  }

  async function openReport(id: string) {
    setDetailLoading(true);
    setDetailError(null);
    setNotice(null);
    try {
      setSelected(await fetchAdminReport(token, id));
    } catch {
      setDetailError('Could not open that report.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function changeStatus(nextStatus: IncidentStatus) {
    if (!selected) return;
    setUpdatingStatus(nextStatus);
    setDetailError(null);
    try {
      await updateAdminReportStatus(token, selected.id, nextStatus);
      setSelected({ ...selected, status: nextStatus });
      setNotice(`Status updated to ${STATUS_LABELS[nextStatus]}. The change was written to the audit log.`);
      setRefreshKey((value) => value + 1);
    } catch {
      setDetailError('Could not update the status. Try again.');
    } finally {
      setUpdatingStatus(null);
    }
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f8f7] px-4 py-10">
        <section className="w-full max-w-md rounded-2xl border border-teal-100 bg-white p-6 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">
            Alegnta · staff
          </p>
          <h1 className="mt-1 text-xl font-bold text-stone-900">Report moderation</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            This console is for authorised reviewers. Anonymous visitors cannot view reports or use
            these pages.
          </p>

          <form onSubmit={handleSignIn} className="mt-5 space-y-3">
            <div>
              <label htmlFor="admin-token" className="block text-xs font-semibold text-stone-700">
                Administrator token
              </label>
              <input
                id="admin-token"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={tokenDraft}
                onChange={(event) => setTokenDraft(event.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 font-mono text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            {signInError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {signInError}
              </p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="min-h-[44px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {signingIn ? 'Checking…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-4 text-[11px] leading-relaxed text-stone-500">
            The token stays in memory for this tab only. It is never written to browser storage or
            the page address.
          </p>
        </section>
      </div>
    );
  }

  const items = data?.items ?? [];
  const statusOptions = session.statuses;

  return (
    <div className="min-h-screen bg-[#f4f8f7] text-stone-800">
      <header className="sticky top-0 z-20 border-b border-teal-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-teal-700 px-2.5 py-1 text-xs font-bold text-white">
                Alegnta
              </span>
              <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                Staff review
              </span>
              <span className="text-[11px] text-stone-500">signed in as {session.actor}</span>
              <a href="/admin/charity" className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                Charity dashboard
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div role="group" className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1">
                <button
                  type="button"
                  onClick={() => setView('queue')}
                  aria-pressed={view === 'queue'}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    view === 'queue' ? 'bg-teal-700 text-white' : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  Review queue
                </button>
                <button
                  type="button"
                  onClick={() => setView('organizations')}
                  aria-pressed={view === 'organizations'}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    view === 'organizations'
                      ? 'bg-teal-700 text-white'
                      : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  Organizations
                </button>
                <button
                  type="button"
                  onClick={() => setView('analytics')}
                  aria-pressed={view === 'analytics'}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    view === 'analytics'
                      ? 'bg-teal-700 text-white'
                      : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  Analytics
                </button>
                <button
                  type="button"
                  onClick={() => setView('audit')}
                  aria-pressed={view === 'audit'}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    view === 'audit' ? 'bg-teal-700 text-white' : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  Audit log
                </button>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="min-h-[44px] rounded-xl bg-stone-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-900"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6 sm:py-7">
        {view === 'queue' && (
          <>
            <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h1 className="text-lg font-bold text-stone-900 sm:text-xl">Report moderation</h1>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                    Reports are anonymous. Only <strong>approved for aggregation</strong> reports
                    contribute to public statistics; rejected and pending reports never do.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  className="min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-white"
                >
                  Refresh
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label htmlFor="filter-status" className="block text-[11px] font-semibold text-stone-600">
                    Status
                  </label>
                  <select
                    id="filter-status"
                    value={filters.status}
                    onChange={(event) => {
                      setPage(1);
                      setFilters({ ...filters, status: event.target.value });
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
                  >
                    <option value="">All statuses</option>
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-category" className="block text-[11px] font-semibold text-stone-600">
                    Category
                  </label>
                  <select
                    id="filter-category"
                    value={filters.category}
                    onChange={(event) => {
                      setPage(1);
                      setFilters({ ...filters, category: event.target.value });
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
                  >
                    <option value="">All categories</option>
                    {session.categories.map((category) => (
                      <option key={category} value={category}>
                        {categoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-transport" className="block text-[11px] font-semibold text-stone-600">
                    Transport
                  </label>
                  <select
                    id="filter-transport"
                    value={filters.transport}
                    onChange={(event) => {
                      setPage(1);
                      setFilters({ ...filters, transport: event.target.value });
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
                  >
                    <option value="">All transport</option>
                    {session.transports.map((transport) => (
                      <option key={transport} value={transport}>
                        {transportLabel(transport)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-from" className="block text-[11px] font-semibold text-stone-600">
                    Received from
                  </label>
                  <input
                    id="filter-from"
                    type="date"
                    value={filters.from}
                    onChange={(event) => {
                      setPage(1);
                      setFilters({ ...filters, from: event.target.value });
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="filter-to" className="block text-[11px] font-semibold text-stone-600">
                    Received to
                  </label>
                  <input
                    id="filter-to"
                    type="date"
                    value={filters.to}
                    onChange={(event) => {
                      setPage(1);
                      setFilters({ ...filters, to: event.target.value });
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
                  />
                </div>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start">
              <section aria-labelledby="queue-heading" className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
                <h2 id="queue-heading" className="text-base font-bold text-stone-900">
                  Submitted reports
                </h2>

                {listError && (
                  <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    {listError}
                  </p>
                )}

                <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200">
                  <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
                    <thead className="bg-stone-50 text-[10px] uppercase tracking-wide text-stone-500">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-semibold">Reference</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Received</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Category</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 bg-white">
                      {items.map((item) => (
                        <tr key={item.id} className={selected?.id === item.id ? 'bg-teal-50/50' : undefined}>
                          <td className="px-3 py-2.5">
                            <span className="font-mono text-[11px] text-stone-800">
                              {item.referenceCode}
                            </span>
                            <span className="mt-1 flex flex-wrap gap-1">
                              {item.hasJourneyFingerprint && (
                                <span className="rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                                  Journey
                                </span>
                              )}
                              {item.similarRecent > 0 && (
                                <span
                                  title="Same category, transport and date as another report received within 24 hours"
                                  className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                                >
                                  Similar ×{item.similarRecent}
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-stone-600">{formatDateTime(item.createdAt)}</td>
                          <td className="px-3 py-2.5 text-stone-700">
                            {categoryLabel(item.category)}
                            <span className="block text-[10px] text-stone-500">
                              {transportLabel(item.transportType)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusPill status={item.status} />
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => void openReport(item.id)}
                              className="min-h-[32px] rounded-lg border border-teal-200 bg-white px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!loading && items.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-xs text-stone-500">
                            No reports match these filters.
                          </td>
                        </tr>
                      )}
                      {loading && (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-xs text-stone-500">
                            Loading reports…
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                  <span>
                    Page {data?.page ?? 1} of {data?.totalPages ?? 1} · {data?.total ?? 0} reports
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={!data || data.page <= 1}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={!data || data.page >= data.totalPages}
                      onClick={() => setPage((value) => value + 1)}
                      className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
                    >
                      Next
                    </button>
                  </span>
                </div>
              </section>

              <section
                aria-labelledby="detail-heading"
                className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5 lg:sticky lg:top-24"
              >
                <h2 id="detail-heading" className="text-base font-bold text-stone-900">
                  Report detail
                </h2>

                {!selected && !detailLoading && (
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">
                    Select a report from the queue. Report content is decrypted only for this view,
                    and every opening is written to the audit log.
                  </p>
                )}

                {detailLoading && <p className="mt-2 text-xs text-stone-600">Opening report…</p>}

                {detailError && (
                  <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    {detailError}
                  </p>
                )}

                {notice && (
                  <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                    {notice}
                  </p>
                )}

                {selected && (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-stone-900">{selected.referenceCode}</span>
                      <StatusPill status={selected.status} />
                    </div>

                    <dl className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <dt className="font-semibold text-stone-500">Category</dt>
                        <dd className="text-stone-800">{categoryLabel(selected.category)}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-stone-500">Transport</dt>
                        <dd className="text-stone-800">{transportLabel(selected.transportType)}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-stone-500">Date</dt>
                        <dd className="text-stone-800">{selected.occurredOn ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-stone-500">Time of day</dt>
                        <dd className="text-stone-800">
                          {selected.timeOfDay ? (TIME_LABELS[selected.timeOfDay] ?? selected.timeOfDay) : '—'}
                        </dd>
                      </div>
                    </dl>

                    <div>
                      <p className="text-[11px] font-semibold text-stone-500">Description</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-xl bg-stone-50 px-3 py-2 text-xs leading-relaxed text-stone-800">
                        {selected.description || 'Not provided.'}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-stone-500">Approximate area</p>
                      <p className="mt-1 text-xs text-stone-800">
                        {selected.approximateLocation || 'Not provided.'}
                      </p>
                    </div>

                    {selected.preciseLocation && (
                      <p className="font-mono text-[11px] text-stone-600">
                        Coordinates: {selected.preciseLocation}
                      </p>
                    )}

                    {selected.journey && (
                      <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3">
                        <p className="text-[11px] font-bold text-teal-900">Journey fingerprint</p>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <dt className="font-semibold text-stone-500">Mode</dt>
                            <dd className="text-stone-800">{transportLabel(selected.journey.transportMode)}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-stone-500">Minutes</dt>
                            <dd className="text-stone-800">{selected.journey.journeyMinutes ?? '—'}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-stone-500">Route</dt>
                            <dd className="text-stone-800">{selected.journey.routeOrDestination || '—'}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-stone-500">Colour</dt>
                            <dd className="text-stone-800">{selected.journey.vehicleColor || '—'}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-stone-500">Boarded</dt>
                            <dd className="text-stone-800">{selected.journey.boardingLocation || '—'}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-stone-500">Dropped off</dt>
                            <dd className="text-stone-800">{selected.journey.dropOffLocation || '—'}</dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="font-semibold text-stone-500">Vehicle</dt>
                            <dd className="text-stone-800">{selected.journey.vehicleDescription || '—'}</dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="font-semibold text-stone-500">Registration</dt>
                            <dd className="font-mono text-stone-800">
                              {selected.journey.registrationNumber || 'Not provided'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    )}

                    <div>
                      <p className="text-[11px] font-semibold text-stone-500">Set status</p>
                      <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                        {statusOptions.map((status) => (
                          <button
                            key={status}
                            type="button"
                            disabled={selected.status === status || updatingStatus !== null}
                            onClick={() => void changeStatus(status)}
                            className="min-h-[36px] rounded-lg border border-stone-200 bg-white px-3 text-left text-[11px] font-semibold text-stone-800 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updatingStatus === status ? 'Saving…' : STATUS_LABELS[status]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <p className="text-[10px] leading-relaxed text-stone-500">
                      Opening a report and every status change are recorded in the audit log. Report
                      content, routes and registration numbers are never copied into it.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {view === 'organizations' && (
          <AdminOrganizationsTab token={token} onUnauthorised={signOut} />
        )}

        {view === 'analytics' && (
          <AnalyticsDashboard token={token} onUnauthorised={signOut} />
        )}

        {view === 'audit' && (
          <section aria-labelledby="audit-heading" className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
            <h1 id="audit-heading" className="text-lg font-bold text-stone-900">
              Audit log
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Reviews and status changes only. The log has no column for report content.
            </p>

            {auditError && (
              <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {auditError}
              </p>
            )}

            <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200">
              <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
                <thead className="bg-stone-50 text-[10px] uppercase tracking-wide text-stone-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">When</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Action</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Report</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Change</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {(audit?.items ?? []).map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-3 py-2 text-stone-600">{formatDateTime(entry.createdAt)}</td>
                      <td className="px-3 py-2 text-stone-800">
                        {entry.action === 'report_viewed' ? 'Report viewed' : 'Status changed'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-stone-700">
                        {entry.referenceCode ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-stone-700">
                        {entry.fromStatus
                          ? `${STATUS_LABELS[entry.fromStatus as IncidentStatus] ?? entry.fromStatus} → ${
                              STATUS_LABELS[entry.toStatus as IncidentStatus] ?? entry.toStatus
                            }`
                          : '—'}
                      </td>
                      <td className="px-3 py-2 text-stone-600">{entry.actor}</td>
                    </tr>
                  ))}
                  {(!audit || audit.items.length === 0) && (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-xs text-stone-500">
                        No audit entries yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
              <span>
                Page {audit?.page ?? 1} of {audit?.totalPages ?? 1} · {audit?.total ?? 0} entries
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={!audit || audit.page <= 1}
                  onClick={() => setAuditPage((value) => Math.max(1, value - 1))}
                  className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!audit || audit.page >= audit.totalPages}
                  onClick={() => setAuditPage((value) => value + 1)}
                  className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
                >
                  Next
                </button>
              </span>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
