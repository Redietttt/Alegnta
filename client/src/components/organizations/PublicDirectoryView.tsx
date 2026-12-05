import { useEffect, useState } from 'react';
import { interpolate, type Language, type TranslationDictionary } from '../../i18n';
import { fetchPublicOrganizationsDirectory } from '../../lib/organizationsApi';
import type { OrganizationType, PublicOrganizationEntry } from '../../types/organizations';

interface PublicDirectoryViewProps {
  language: Language;
  t: TranslationDictionary;
}

const ORG_TYPES: OrganizationType[] = [
  'womens_support',
  'charity',
  'ngo',
  'legal_aid',
  'healthcare',
  'counselling',
  'shelter',
  'hotline',
  'other',
];

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function PublicDirectoryView({ language, t }: PublicDirectoryViewProps) {
  const copy = t.organizations.directory;
  const typeLabels = t.organizations.types;
  const serviceCategoryLabels = t.organizations.serviceCategories;

  const [entries, setEntries] = useState<PublicOrganizationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [typeFilter, setTypeFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    fetchPublicOrganizationsDirectory({
      type: typeFilter || undefined,
      region: regionFilter.trim() || undefined,
      language: languageFilter.trim() || undefined,
      q: searchQuery.trim() || undefined,
    })
      .then((res) => {
        if (active) {
          setEntries(res.organizations);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [typeFilter, regionFilter, languageFilter, searchQuery]);

  function clearFilters() {
    setTypeFilter('');
    setRegionFilter('');
    setLanguageFilter('');
    setSearchQuery('');
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-stone-900 sm:text-xl">{copy.title}</h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600 sm:text-sm">
              {copy.subtitle}
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
            {interpolate(copy.verifiedCount, { count: entries.length })}
          </span>
        </div>

        <p className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-teal-950">
          {copy.verifiedOnlyNotice}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="dir-search" className="block text-[11px] font-semibold text-stone-600">
              {copy.searchLabel}
            </label>
            <input
              id="dir-search"
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={copy.searchPlaceholder}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-xs text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="dir-type" className="block text-[11px] font-semibold text-stone-600">
              {copy.typeLabel}
            </label>
            <select
              id="dir-type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-xs text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none sm:text-sm"
            >
              <option value="">{copy.allTypes}</option>
              {ORG_TYPES.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dir-region" className="block text-[11px] font-semibold text-stone-600">
              {copy.regionLabel}
            </label>
            <input
              id="dir-region"
              type="text"
              value={regionFilter}
              onChange={(event) => setRegionFilter(event.target.value)}
              placeholder={copy.regionPlaceholder}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-xs text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="dir-lang" className="block text-[11px] font-semibold text-stone-600">
              {copy.languageLabel}
            </label>
            <input
              id="dir-lang"
              type="text"
              value={languageFilter}
              onChange={(event) => setLanguageFilter(event.target.value)}
              placeholder={copy.languagePlaceholder}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-xs text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        {(typeFilter || regionFilter || languageFilter || searchQuery) && (
          <div className="mt-3">
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-teal-800 underline hover:text-teal-950"
            >
              {copy.clearFilters}
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div className="rounded-2xl border border-teal-100 bg-white p-6 text-sm text-stone-600">
          {copy.loading}
        </div>
      )}

      {error && !loading && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800"
        >
          {copy.error}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-stone-800">{copy.emptyTitle}</p>
          <p className="mt-1 text-xs text-stone-600">{copy.emptyHint}</p>
        </div>
      )}

      {!loading && !error && entries.length > 0 && (
        <div className="space-y-4">
          {entries.map((org) => {
            const safeUrl = safeExternalUrl(org.websiteOrSocial);
            return (
              <article
                key={org.id}
                className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                      {language === 'am' ? (org.nameAm ?? org.name) : org.name}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-teal-800">
                      {typeLabels[org.organizationType] ?? org.organizationTypeLabel} · {org.city},{' '}
                      {org.region}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                    {t.organizations.statuses.verified}
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                  {org.description}
                </p>

                <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-stone-600 sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-stone-500">{copy.addressLabel}</dt>
                    <dd className="text-stone-800">
                      {org.physicalAddress}, {org.city}, {org.region}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-stone-500">{copy.contactLabel}</dt>
                    <dd className="space-y-0.5 text-stone-800">
                      <div>
                        <a
                          href={`tel:${org.contactPhone.replace(/\s+/g, '')}`}
                          className="text-teal-800 underline"
                        >
                          {org.contactPhone}
                        </a>
                      </div>
                      <div>
                        <a href={`mailto:${org.contactEmail}`} className="text-teal-800 underline">
                          {org.contactEmail}
                        </a>
                      </div>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-stone-500">{copy.languagesLabel}</dt>
                    <dd className="text-stone-800">{org.languagesSupported.join(', ')}</dd>
                  </div>
                  {safeUrl && (
                    <div>
                      <dt className="font-semibold text-stone-500">{copy.websiteLabel}</dt>
                      <dd>
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all text-teal-800 underline"
                        >
                          {safeUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>

                {org.servicesOffered.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[11px] font-semibold text-stone-500">
                      {copy.servicesOfferedLabel}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {org.servicesOffered.map((service) => (
                        <span
                          key={service}
                          className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {org.publishedServices.length > 0 && (
                  <div className="mt-4 border-t border-stone-100 pt-3">
                    <p className="text-xs font-bold text-stone-900">
                      {copy.publishedServicesLabel}
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {org.publishedServices.map((svc) => (
                        <div
                          key={svc.id}
                          className="rounded-xl border border-teal-100 bg-teal-50/40 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <p className="text-xs font-bold text-stone-900">{svc.title}</p>
                            <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-900">
                              {serviceCategoryLabels[svc.category] ?? svc.categoryLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-stone-700">
                            {svc.description}
                          </p>
                          {(svc.availabilityHours || svc.contactPhone || svc.contactEmail) && (
                            <div className="mt-2 space-y-0.5 text-[11px] text-stone-600">
                              {svc.availabilityHours && <p>{svc.availabilityHours}</p>}
                              {svc.contactPhone && <p>{svc.contactPhone}</p>}
                              {svc.contactEmail && <p>{svc.contactEmail}</p>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
