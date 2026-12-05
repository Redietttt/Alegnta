import { useEffect, useRef, useState } from 'react';
import { AdminApiError, fetchAdminAnalytics } from '../../lib/adminApi';
import type { AdminAnalytics } from '../../types/intelligence';

/**
 * Community safety intelligence dashboard (staff only).
 *
 * Every number comes from the aggregation endpoint: approved reports only, counts
 * only, and groups below the publication threshold are flagged rather than hidden
 * so a reviewer can see why a map pattern has not appeared. No report text,
 * reference, route, plate or exact location is present in this payload.
 */

interface AnalyticsDashboardProps {
  token: string;
  onUnauthorised: () => void;
}

function BarList({
  title,
  description,
  items,
  emptyLabel,
}: {
  title: string;
  description: string;
  items: { id: string; label: string; count: number }[];
  emptyLabel: string;
}) {
  const max = items.reduce((value, item) => Math.max(value, item.count), 0);

  return (
    <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
      <h3 className="text-sm font-bold text-stone-900">{title}</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">{description}</p>

      {items.length === 0 ? (
        <p className="mt-3 text-xs text-stone-500">{emptyLabel}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-stone-700">{item.label}</span>
                <span className="font-mono text-[11px] text-stone-500">{item.count}</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{ width: `${max === 0 ? 0 : Math.round((item.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Kpi({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-stone-900">{value}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-stone-600">{note}</p>
    </div>
  );
}

export default function AnalyticsDashboard({ token, onUnauthorised }: AnalyticsDashboardProps) {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Keep the callback in a ref so an inline parent handler does not restart the
  // request on every render.
  const onUnauthorisedRef = useRef(onUnauthorised);
  useEffect(() => {
    onUnauthorisedRef.current = onUnauthorised;
  }, [onUnauthorised]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchAdminAnalytics(token)
      .then((next) => {
        if (active) setData(next);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof AdminApiError && requestError.status === 401) {
          onUnauthorisedRef.current();
          return;
        }
        setError('Could not load the analytics aggregates.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, refreshKey]);

  if (loading && !data) {
    return <p className="text-sm text-stone-600">Loading aggregates…</p>;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <p>{error}</p>
        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          className="mt-2 min-h-[36px] rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-stone-900 sm:text-xl">
              Community safety intelligence
            </h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600 sm:text-sm">
              Recurring concerns in approved, anonymised reports over the last {data.windowDays}{' '}
              days. Counts only — no report text, reference, route, vehicle or exact location.
              A pattern describes what people reported; it does not show that any individual
              committed harassment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            className="min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-white"
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi
            label="Approved in window"
            value={data.totals.approvedInWindow}
            note="Reports that met the review rules and feed the aggregates."
          />
          <Kpi
            label="Awaiting review"
            value={data.totals.pendingReview}
            note="Not counted anywhere until a moderator approves them."
          />
          <Kpi
            label="Rejected"
            value={data.totals.rejected}
            note="Excluded from every total and from the public map."
          />
          <Kpi
            label="Published groups"
            value={data.publication.publishedGroups}
            note={`Groups with at least ${data.publication.threshold} approved reports.`}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-stone-600">
          <span>All submitted reports: {data.totals.allReports}</span>
          <span>Reviewed, not approved: {data.totals.reviewed}</span>
          <span>
            Withheld from public view, below threshold: {data.publication.withheldGroups}
          </span>
          <span>Community map concerns: {data.totals.communityConcerns}</span>
          <span>Demonstration groups (excluded from real totals): {data.totals.demonstrationGroups}</span>
        </div>
      </section>

      {data.byMonth.length > 1 && (
        <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="text-sm font-bold text-stone-900">Approved reports by month</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
            Based on the reported date where one was given, otherwise on the date the report was
            received. Months below the threshold are not published on the map.
          </p>
          <div className="mt-4 flex h-32 items-end gap-2">
            {data.byMonth.map((month) => {
              const max = Math.max(...data.byMonth.map((entry) => entry.count));
              return (
                <div key={month.period} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] text-stone-500">{month.count}</span>
                  <div
                    className="w-full rounded-t bg-teal-600/80"
                    style={{ height: `${Math.max(6, (month.count / max) * 100)}%` }}
                    title={`${month.period}: ${month.count} approved reports`}
                  />
                  <span className="text-[10px] text-stone-500">{month.period.slice(2)}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BarList
          title="By concern category"
          description="Approved reports in this window, grouped by what was reported."
          items={data.byCategory}
          emptyLabel="No approved reports in this window yet."
        />
        <BarList
          title="By transport"
          description="Minibus, city bus and other transport types mentioned in approved reports."
          items={data.byTransport}
          emptyLabel="No approved reports with a transport type yet."
        />
        <BarList
          title="By time of day"
          description="Coarse time bands only. Exact timestamps are never aggregated."
          items={data.byTimeOfDay}
          emptyLabel="No approved reports with a time of day yet."
        />
        <BarList
          title="By journey mode"
          description="Journey fingerprints attached to approved reports, including light rail."
          items={data.journeyModes}
          emptyLabel="No approved report has a journey fingerprint yet."
        />
        <BarList
          title="By place kind"
          description="Concerns grouped into routes, stops, terminals and walking routes."
          items={Array.from(
            data.areas.reduce((map, area) => {
              const current = map.get(area.placeKind) ?? {
                id: area.placeKind,
                label: area.placeKindLabel,
                count: 0,
              };
              current.count += area.reportCount;
              map.set(area.placeKind, current);
              return map;
            }, new Map<string, { id: string; label: string; count: number }>()),
          ).map(([, value]) => value)}
          emptyLabel="No geocoded approved reports yet."
        />
      </div>

      <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
        <h3 className="text-sm font-bold text-stone-900">Approximate areas</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
          The smallest geography shown is a roughly 550 m grid cell. Groups marked <strong>below threshold</strong> are visible to staff only and never
          appear on the public map.
        </p>

        <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200">
          <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
            <thead className="bg-stone-50 text-[10px] uppercase tracking-wide text-stone-500">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Area</th>
                <th scope="col" className="px-3 py-2 font-semibold">Concern</th>
                <th scope="col" className="px-3 py-2 font-semibold">Transport</th>
                <th scope="col" className="px-3 py-2 font-semibold">Provenance</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Reports</th>
                <th scope="col" className="px-3 py-2 font-semibold">Publication</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {data.areas.map((area) => (
                <tr key={area.id}>
                  <td className="px-3 py-2 font-mono text-[11px] text-stone-700">
                    {area.lat.toFixed(3)}, {area.lng.toFixed(3)}
                  </td>
                  <td className="px-3 py-2 text-stone-800">{area.categoryLabel}</td>
                  <td className="px-3 py-2 text-stone-700">{area.transportLabel}</td>
                  <td className="px-3 py-2 text-stone-600">
                    {area.provenance === 'moderator_approved'
                      ? 'Moderated reports'
                      : area.provenance === 'synthetic_demo'
                        ? 'Demonstration data'
                        : 'Community concerns'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-stone-800">
                    {area.reportCount}
                  </td>
                  <td className="px-3 py-2">
                    {area.publicVisible ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                        Published
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        Below threshold
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {data.areas.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-xs text-stone-500">
                    No geocoded approved reports yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-[11px] leading-relaxed text-stone-700">
        <p className="font-semibold text-stone-900">How to read these numbers</p>
        <ul className="mt-2 space-y-1.5">
          {data.provenance.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.label}:</strong> {entry.description}
            </li>
          ))}
        </ul>
        <p className="mt-2">
          Counts reflect what was submitted and approved. They are not a rate per passenger, they
          are not adjusted for how many people travel on a route, and they do not identify any
          individual.
        </p>
      </section>
    </div>
  );
}
