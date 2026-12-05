import { useEffect, useState } from 'react';
import type { Language, TranslationDictionary } from '../../i18n';
import { fetchFirstHoursGuide } from '../../lib/support';
import type {
  FirstHoursResponse,
  FirstHoursTimeOption,
  SupportDirectory,
} from '../../types/support';

interface FirstHoursGuideViewProps {
  language: Language;
  t: TranslationDictionary;
}

function formatVerifiedDate(value: string | null, language: Language) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(language === 'am' ? 'am-ET' : 'en-GB', {
    year: 'numeric',
    month: 'short',
  });
}

function DirectoryPanel({
  directory,
  language,
  t,
}: {
  directory: SupportDirectory;
  language: Language;
  t: TranslationDictionary;
}) {
  const copy = t.protected.firstHours;

  return (
    <section
      aria-labelledby="support-directory-heading"
      className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="support-directory-heading" className="text-base font-bold text-stone-900 sm:text-lg">
            {copy.directoryTitle}
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-stone-600">
            {copy.directorySubtitle}
          </p>
        </div>
        <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-600">
          {directory.verifiedCount} {directory.verifiedCount === 1 ? copy.verifiedListing : copy.verifiedListings}
        </span>
      </div>

      <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-stone-700">
        {directory.note[language]}
      </p>

      {directory.entries.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 px-4 py-5">
          <p className="text-sm font-semibold text-stone-800">{copy.directoryEmpty}</p>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">{copy.directoryEmptyHint}</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {directory.entries.map((entry) => {
            const service = directory.serviceTypes.find((item) => item.id === entry.serviceType);
            const verifiedOn = formatVerifiedDate(entry.verifiedAt, language);
            return (
              <li key={entry.id} className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-bold text-stone-900">
                    {language === 'am' ? (entry.nameAm ?? entry.name) : entry.name}
                  </p>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                    {copy.verified}
                    {verifiedOn ? ` · ${verifiedOn}` : ''}
                  </span>
                </div>
                <p className="mt-1 text-xs text-teal-800">
                  {entry.serviceLabelAm && language === 'am'
                    ? entry.serviceLabelAm
                    : entry.organizationType
                      ? entry.serviceLabel
                      : service
                        ? language === 'am'
                          ? service.labelAm
                          : service.label
                        : entry.serviceLabel}
                </p>
                {entry.description && (
                  <p className="mt-2 text-xs leading-relaxed text-stone-700">{entry.description}</p>
                )}
                {entry.services && !entry.description && (
                  <p className="mt-2 text-xs leading-relaxed text-stone-700">{entry.services}</p>
                )}
                <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-stone-600 sm:grid-cols-2">
                  {entry.area && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryArea}:</dt>
                      <dd>{entry.area}</dd>
                    </div>
                  )}
                  {entry.address && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryAddress}:</dt>
                      <dd>{entry.address}</dd>
                    </div>
                  )}
                  {entry.phone && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryPhone}:</dt>
                      <dd>
                        <a href={`tel:${entry.phone.replace(/\s+/g, '')}`} className="text-teal-800 underline">
                          {entry.phone}
                        </a>
                      </dd>
                    </div>
                  )}
                  {entry.email && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryEmail}:</dt>
                      <dd>
                        <a href={`mailto:${entry.email}`} className="text-teal-800 underline">
                          {entry.email}
                        </a>
                      </dd>
                    </div>
                  )}
                  {entry.hours && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryHours}:</dt>
                      <dd>{entry.hours}</dd>
                    </div>
                  )}
                  {entry.languages && entry.languages.length > 0 && (
                    <div className="flex gap-1.5">
                      <dt className="font-semibold text-stone-500">{copy.directoryLanguages}:</dt>
                      <dd>{entry.languages.join(', ')}</dd>
                    </div>
                  )}
                  {entry.websiteOrSocial && /^https?:\/\//i.test(entry.websiteOrSocial) && (
                    <div className="flex gap-1.5 sm:col-span-2">
                      <dt className="font-semibold text-stone-500">{copy.directoryWebsite}:</dt>
                      <dd>
                        <a
                          href={entry.websiteOrSocial}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all text-teal-800 underline"
                        >
                          {entry.websiteOrSocial}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                {entry.publishedServices && entry.publishedServices.length > 0 && (
                  <div className="mt-3 border-t border-stone-100 pt-2.5">
                    <p className="text-[11px] font-semibold text-stone-700">
                      {copy.directoryServicesTitle}
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {entry.publishedServices.map((svc) => (
                        <li
                          key={svc.id}
                          className="rounded-lg bg-teal-50/50 px-3 py-2 text-xs text-stone-700"
                        >
                          <span className="font-semibold text-stone-900">{svc.title}</span>
                          {svc.availabilityHours ? ` · ${svc.availabilityHours}` : ''}
                          <p className="mt-0.5 text-[11px] text-stone-600">{svc.description}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/70 px-4 py-3 text-xs text-stone-700">
        <span>{copy.directoryOrgCta}</span>
        <div className="flex flex-wrap gap-2">
          <a
            href="/organizations/register"
            className="rounded-lg border border-teal-200 bg-white px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-50"
          >
            {copy.directoryOrgRegister}
          </a>
          <a
            href="/organizations/login"
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-100"
          >
            {copy.directoryOrgLogin}
          </a>
        </div>
      </div>
    </section>
  );
}

/**
 * Feature 4 — First-Hours Support Guide.
 *
 * The reader chooses an approximate elapsed time and reads support information.
 * The choice stays in this component's state: it is never posted, stored or
 * logged, and the guide itself is readable without an account or a report.
 */
export function FirstHoursGuideView({ language, t }: FirstHoursGuideViewProps) {
  const copy = t.protected.firstHours;
  const [data, setData] = useState<FirstHoursResponse | null>(null);
  const [selected, setSelected] = useState<FirstHoursTimeOption['id'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);

    fetchFirstHoursGuide(controller.signal)
      .then((next) => {
        setData(next);
        setLoading(false);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return;
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [retryCount]);

  if (loading) {
    return (
      <section className="rounded-2xl border border-teal-100 bg-white p-6 text-sm text-stone-600">
        {copy.loading}
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        <p>{copy.error}</p>
        <button
          type="button"
          onClick={() => setRetryCount((value) => value + 1)}
          className="mt-3 min-h-[44px] rounded-xl border border-rose-300 bg-white px-4 text-xs font-semibold"
        >
          {copy.retry}
        </button>
      </section>
    );
  }

  const { guide, directory } = data;
  const chosen = guide.timeOptions.find((option) => option.id === selected) ?? null;

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold text-stone-900 sm:text-xl">{copy.title}</h2>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600 sm:text-sm">
          {copy.subtitle}
        </p>

        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-stone-800 sm:text-xs">
          <strong className="font-semibold">{copy.reviewBadge}: </strong>
          {guide.reviewNote[language]}
        </p>

        <div className="mt-4" role="radiogroup" aria-labelledby="time-question">
          <p id="time-question" className="text-sm font-bold text-stone-900">
            {copy.chooseLabel}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">{copy.chooseHelp}</p>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {guide.timeOptions.map((option) => {
              const active = option.id === selected;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelected(option.id)}
                  className={`min-h-[48px] touch-manipulation rounded-xl border px-4 py-2.5 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  {option.label[language]}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-stone-500">{copy.keepNote}</p>
        </div>

        {chosen && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-3 text-sm leading-relaxed text-teal-950"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              {copy.selectedLabel}: {chosen.label[language]}
            </p>
            <p className="mt-1">{chosen.framing[language]}</p>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 sm:p-5">
        <p className="text-sm font-semibold text-teal-950">{copy.after72Title}</p>
        <p className="mt-1 text-xs leading-relaxed text-stone-700 sm:text-sm">
          {guide.afterSeventyTwoHours[language]}
        </p>
      </div>

      <div>
        <h3 className="text-base font-bold text-stone-900 sm:text-lg">{copy.sectionsTitle}</h3>
        <p className="mt-1 text-xs leading-relaxed text-stone-600">{copy.sectionsSubtitle}</p>

        <div className="mt-3 space-y-3">
          {guide.sections.map((section) => (
            <article
              key={section.id}
              className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-teal-900 sm:text-base">
                  {section.title[language]}
                </h4>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                  {copy.reviewBadge}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                {section.summary[language]}
              </p>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-stone-700 sm:text-sm">
                {section.points[language].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>

      <DirectoryPanel directory={directory} language={language} t={t} />

      <div className="rounded-2xl border border-stone-200 bg-white p-4 text-[11px] leading-relaxed text-stone-600 sm:p-5">
        <p className="text-sm font-semibold text-stone-900">{copy.privacyTitle}</p>
        <p className="mt-1">{guide.privacy[language]}</p>
        <p className="mt-2">{guide.disclaimer[language]}</p>
      </div>
    </section>
  );
}
