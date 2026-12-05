import { useState } from 'react';
import type { TranslationDictionary } from '../../i18n';

type ResourceFilter = 'all' | 'health' | 'counseling' | 'legal' | 'community';

interface CommunityMapViewProps {
  t: TranslationDictionary;
}

const FILTER_OPTIONS: ResourceFilter[] = [
  'all',
  'health',
  'counseling',
  'legal',
  'community',
];

export function CommunityMapView({ t }: CommunityMapViewProps) {
  const [filter, setFilter] = useState<ResourceFilter>('all');

  const visibleResources =
    filter === 'all'
      ? t.protected.mapView.resources
      : t.protected.mapView.resources.filter(
          (resource) => resource.category === filter
        );

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold text-stone-900 sm:text-xl">
          {t.protected.mapView.title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
          {t.protected.mapView.subtitle}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option;
            const label =
              option === 'all'
                ? t.protected.mapView.filterAll
                : t.protected.mapView.filters[option];
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-teal-50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-teal-200 bg-teal-50/60 p-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {visibleResources.map((resource) => (
              <div
                key={resource.name}
                className="rounded-lg border border-teal-200 bg-white p-2.5 text-xs shadow-2xs"
              >
                <span className="inline-block h-2 w-2 rounded-full bg-teal-600" />
                <p className="mt-1 font-semibold text-stone-900">
                  {resource.area}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-teal-900">
            {t.protected.mapView.mapNotice}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {visibleResources.map((resource) => {
          const categoryKey =
            resource.category as keyof typeof t.protected.mapView.filters;
          return (
            <article
              key={resource.name}
              className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs"
            >
              <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                {t.protected.mapView.filters[categoryKey]}
              </span>
              <h3 className="mt-2 text-sm font-bold text-stone-900 sm:text-base">
                {resource.name}
              </h3>
              <p className="mt-1 text-xs text-stone-600">{resource.area}</p>
              <p className="mt-1 text-xs font-medium text-stone-500">
                {resource.hours}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
