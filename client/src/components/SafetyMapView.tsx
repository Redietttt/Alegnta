import { useEffect, useRef, useState } from 'react';
import FilterBar from './FilterBar';
import ReportForm from './ReportForm';
import SafetyMap from './SafetyMap';
import { fetchIncidentSummary, fetchSafetyIntelligence, fetchSafetyMap } from '../lib/api';
import { categoryColor, categoryLabel, formatRelativeDate, transportLabel } from '../lib/safety';
import type { IncidentSummaryResponse, LocationPoint, SafetyMapResponse } from '../types/safety';
import type { PublicIntelligence } from '../types/intelligence';

/**
 * Feature 3 — Community Safety Map.
 *
 * Self-contained module so it can be mounted inside ProtectedSpace's map slot
 * without touching the cycle tracker, navigation, language sync or Quick Exit.
 * Only aggregated, moderated areas are ever requested from the API.
 */
export default function SafetyMapView() {
  const [dataset, setDataset] = useState<SafetyMapResponse | null>(null);
  const [incidentSummary, setIncidentSummary] = useState<IncidentSummaryResponse | null>(null);
  const [intelligence, setIntelligence] = useState<PublicIntelligence | null>(null);
  const [category, setCategory] = useState('');
  const [transport, setTransport] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const [location, setLocation] = useState<LocationPoint | null>(null);
  const [picking, setPicking] = useState(false);

  const hasLoadedRef = useRef(false);
  const mapSectionRef = useRef<HTMLElement | null>(null);
  const reportSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    if (hasLoadedRef.current) setRefreshing(true);
    else setLoading(true);
    setError(null);

    fetchSafetyMap({ category, transport }, controller.signal)
      .then((data) => {
        setDataset(data);
        hasLoadedRef.current = true;
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return;
        setError(
          requestError instanceof Error ? requestError.message : 'Could not load the safety map.'
        );
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => controller.abort();
  }, [category, transport, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    fetchIncidentSummary(controller.signal)
      .then(setIncidentSummary)
      .catch(() => setIncidentSummary(null));
    fetchSafetyIntelligence(controller.signal)
      .then(setIntelligence)
      .catch(() => setIntelligence(null));
    return () => controller.abort();
  }, []);

  const categories = dataset?.categories ?? [];
  const transportTypes = dataset?.transportTypes ?? [];
  const areas = dataset?.areas ?? [];

  function requestPick() {
    setPicking(true);
    mapSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function handleMapPick(lat: number, lng: number) {
    setLocation({ lat, lng, label: 'Approximate point on the map', source: 'map' });
    setPicking(false);
    requestAnimationFrame(() => {
      reportSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  function handleLocationChange(next: LocationPoint | null) {
    setLocation(next);
    if (next?.source === 'map') setPicking(false);
  }

  function resetFilters() {
    setCategory('');
    setTransport('');
  }

  return (
    <section aria-labelledby="safety-map-heading" className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="safety-map-heading" className="text-lg font-bold text-stone-900 sm:text-xl">
              Community safety map
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
              Anonymous reports about transport stops and walking routes, reviewed by moderators and
              shown only as broad, aggregated areas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dataset?.demoDataPresent && (
              <span className="badge-demo rounded-full px-2.5 py-1 text-[11px] font-medium">
                Demonstration data
              </span>
            )}
            <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600">
              {areas.length} {areas.length === 1 ? 'area' : 'areas'}
            </span>
          </div>
        </div>

        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-stone-700 sm:text-xs">
          This map shows community-reported concerns. It is not a verified incident log and does not
          rate whether any place is safe or dangerous.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <section
          id="map"
          ref={mapSectionRef}
          aria-labelledby="map-heading"
          className="card-surface rounded-2xl border border-teal-100 p-4 shadow-xs sm:p-5"
        >
          <h3 id="map-heading" className="text-base font-bold text-stone-900">
            Reported concern areas
          </h3>
          <p className="mt-1 text-xs text-stone-600">
            Moderated community reports, grouped into approximate areas.
          </p>

          <FilterBar
            categories={categories}
            transportTypes={transportTypes}
            category={category}
            transport={transport}
            onCategoryChange={setCategory}
            onTransportChange={setTransport}
            onReset={resetFilters}
          />

          {error && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setRetryCount((value) => value + 1)}
                className="min-h-9 rounded-lg border border-rose-300 bg-white px-3 text-xs font-medium text-rose-800 hover:bg-rose-100"
              >
                Try again
              </button>
            </div>
          )}

          <div className="mt-4">
            <SafetyMap
              areas={areas}
              categories={categories}
              transportTypes={transportTypes}
              draftLocation={location}
              picking={picking}
              onPick={handleMapPick}
              clusters={intelligence?.clusters ?? []}
              provenance={intelligence?.provenance ?? []}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-600">
            <span className="text-stone-500">
              {loading
                ? 'Loading areas…'
                : refreshing
                  ? 'Updating…'
                  : `${areas.length} aggregated areas shown`}
            </span>
            <span className="hidden h-3 w-px bg-stone-200 sm:block" aria-hidden="true" />
            {categories.map((entry) => (
              <span key={entry.id} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${categoryColor(entry.id).dot}`}
                  aria-hidden="true"
                />
                {entry.shortLabel}
              </span>
            ))}
          </div>

          {!loading && !error && areas.length === 0 && (
            <p className="mt-3 rounded-xl border border-stone-200 bg-white/70 px-3.5 py-3 text-sm leading-relaxed text-stone-600">
              No areas meet the reporting threshold for these filters yet. An area appears only
              after at least {dataset?.threshold ?? 3} moderated reports are grouped together. A new
              report can help — it stays private and is reviewed first.
            </p>
          )}

          <p className="mt-3 text-[11px] leading-relaxed text-stone-500">
            Dashed outlines are demonstration data. Reports describe what people noticed; they are
            not verified incidents and do not label a place as dangerous.
          </p>

          <details className="mt-4 rounded-xl border border-stone-200 bg-white/70">
            <summary className="cursor-pointer px-3.5 py-3 text-sm font-medium text-stone-700">
              View these areas as a list
            </summary>
            <ul className="space-y-2.5 border-t border-stone-200 px-3.5 py-3 text-sm">
              {areas.map((area) => (
                <li
                  key={area.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
                >
                  <span className="text-stone-800">
                    {categoryLabel(categories, area.category)}
                    <span className="text-stone-500">
                      {' '}
                      · {transportLabel(transportTypes, area.transportType)}
                    </span>
                  </span>
                  <span className="text-xs text-stone-500">
                    {area.reportCount} reports · {formatRelativeDate(area.lastReportedAt)} · approx.{' '}
                    {Math.round(area.radiusMeters)} m area
                    {area.isDemo ? ' · demonstration data' : ''}
                  </span>
                </li>
              ))}
              {areas.length === 0 && (
                <li className="text-stone-500">No aggregated areas to list.</li>
              )}
            </ul>
          </details>
        </section>

        <div ref={reportSectionRef}>
          <ReportForm
            categories={categories}
            transportTypes={transportTypes}
            location={location}
            picking={picking}
            onRequestPick={requestPick}
            onLocationChange={handleLocationChange}
            onReportSubmitted={() => setLocation(null)}
          />
        </div>
      </div>

      <section
        aria-labelledby="approved-incidents-heading"
        className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 id="approved-incidents-heading" className="text-base font-bold text-stone-900">
              Approved anonymous reports
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Incident reports a moderator reviewed and approved for aggregation, counted by concern
              and transport. Only counts are shown — never a report, route or vehicle.
            </p>
          </div>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600">
            {(incidentSummary?.groups.length ?? 0)}{' '}
            {(incidentSummary?.groups.length ?? 0) === 1 ? 'group' : 'groups'}
          </span>
        </div>

        {(incidentSummary?.groups.length ?? 0) > 0 ? (
          <ul className="mt-3 space-y-2 text-sm">
            {incidentSummary?.groups.map((group) => (
              <li
                key={`${group.category}:${group.transportType ?? 'unspecified'}`}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
              >
                <span className="text-stone-800">
                  {group.categoryLabel}
                  <span className="text-stone-500"> · {group.transportLabel}</span>
                </span>
                <span className="text-xs text-stone-500">{group.reportCount} approved reports</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl border border-stone-200 bg-white/70 px-3.5 py-3 text-sm leading-relaxed text-stone-600">
            No approved group has reached {incidentSummary?.threshold ?? 3} reports yet. Pending,
            reviewed and rejected reports never appear here.
          </p>
        )}
      </section>

      <section
        aria-labelledby="recurring-patterns-heading"
        className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 id="recurring-patterns-heading" className="text-base font-bold text-stone-900">
              Recurring patterns
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Groups of approved reports that meet the publication threshold, by approximate area,
              concern and transport. These are patterns in what people reported — not proof that a
              particular person, driver or vehicle did anything.
            </p>
          </div>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600">
            {intelligence?.clusters.length ?? 0}{' '}
            {(intelligence?.clusters.length ?? 0) === 1 ? 'pattern' : 'patterns'}
          </span>
        </div>

        {(intelligence?.clusters.length ?? 0) > 0 ? (
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {intelligence?.clusters.map((cluster) => (
              <li key={cluster.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
                <span className="text-stone-800">
                  {cluster.categoryLabel}
                  <span className="text-stone-500"> · {cluster.placeKindLabel}</span>
                  <span className="block text-[11px] text-stone-500">
                    {cluster.transportLabel} · approx.{' '}
                    {cluster.lat.toFixed(3)}, {cluster.lng.toFixed(3)}
                  </span>
                </span>
                <span className="text-right text-xs text-stone-500">
                  {cluster.reportCount} approved reports
                  <span className="block text-[10px] text-stone-500">
                    {cluster.provenance === 'moderator_approved'
                      ? 'Moderated reports'
                      : cluster.provenance === 'synthetic_demo'
                        ? 'Synthetic demonstration data'
                        : 'Community-submitted concerns'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl border border-stone-200 bg-white/70 px-3.5 py-3 text-sm leading-relaxed text-stone-600">
            No recurring pattern has reached {intelligence?.threshold ?? 3} approved reports yet.
            Small groups stay hidden, and demonstration data is never mixed into these counts.
          </p>
        )}

        <p className="mt-3 text-[11px] leading-relaxed text-stone-500">
          {intelligence?.method.suppression ??
            'Groups below the publication threshold are withheld rather than shown with a count.'}{' '}
          {intelligence?.method.crossTabulation ?? ''}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
          <p className="text-sm font-semibold text-stone-900">Approximate by design</p>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            Locations are snapped to a roughly 550 m grid before they are saved, so an exact pin is
            never stored. Reports carry no account, name or contact details.
          </p>
        </div>
        <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
          <p className="text-sm font-semibold text-stone-900">Small groups stay hidden</p>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            An area and category only appears once at least {dataset?.threshold ?? 3} approved
            reports are grouped together. Rejected and pending reports never reach the public map.
          </p>
        </div>
      </div>
    </section>
  );
}
