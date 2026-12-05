import { useState, type FormEvent } from 'react';
import type { Language, TranslationDictionary } from '../../i18n';
import {
  CATEGORY_CODES,
  TIME_OF_DAY,
  TRANSPORT_TYPES,
  type CategoryCode,
  type IncidentReportInput,
  type IncidentReportReceipt,
  type TimeOfDay,
  type TransportType,
} from '../../types/incident';
import {
  JourneyFingerprintFields,
  createEmptyJourney,
  toJourneyPayload,
  validateJourney,
  type JourneyDraft,
} from './JourneyFingerprintFields';

const DESCRIPTION_MAX = 2000;
const LOCATION_MAX = 160;

const fieldClasses =
  'mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-teal-500 focus:bg-white focus:outline-none';

const labelClasses = 'block text-xs font-semibold text-stone-700 sm:text-sm';

type ReportErrorKey = keyof TranslationDictionary['protected']['reportView']['errors'];

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

interface IncidentReportViewProps {
  language: Language;
  t: TranslationDictionary;
}

export function IncidentReportView({ language, t }: IncidentReportViewProps) {
  const rv = t.protected.reportView;

  const [category, setCategory] = useState<CategoryCode | ''>('');
  const [description, setDescription] = useState('');
  const [transportType, setTransportType] = useState<TransportType | ''>('');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | ''>('');
  const [occurredOn, setOccurredOn] = useState('');
  const [area, setArea] = useState('');
  const [shareExact, setShareExact] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [consent, setConsent] = useState(false);
  const [showJourney, setShowJourney] = useState(false);
  const [journey, setJourney] = useState<JourneyDraft>(createEmptyJourney());

  const [error, setError] = useState<ReportErrorKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<IncidentReportReceipt | null>(null);

  function resetFields() {
    setCategory('');
    setDescription('');
    setTransportType('');
    setTimeOfDay('');
    setOccurredOn('');
    setArea('');
    setShareExact(false);
    setLatitude('');
    setLongitude('');
    setConsent(false);
    setShowJourney(false);
    setJourney(createEmptyJourney());
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!category) {
      setError('categoryRequired');
      return;
    }
    if (!consent) {
      setError('consentRequired');
      return;
    }

    if (showJourney) {
      const journeyError = validateJourney(journey);
      if (journeyError) {
        setError(journeyError);
        return;
      }
    }

    let preciseLocation: IncidentReportInput['preciseLocation'];
    if (shareExact) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      const valid =
        latitude.trim() !== '' &&
        longitude.trim() !== '' &&
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180;
      if (!valid) {
        setError('coordinatesInvalid');
        return;
      }
      preciseLocation = { latitude: lat, longitude: lng };
    }

    // Optional fields are omitted entirely rather than sent empty.
    const payload: IncidentReportInput = { category, locale: language };
    const trimmedDescription = description.trim();
    if (trimmedDescription) payload.description = trimmedDescription;
    if (transportType) payload.transportType = transportType;
    if (timeOfDay) payload.timeOfDay = timeOfDay;
    if (occurredOn) payload.occurredOn = occurredOn;
    const trimmedArea = area.trim();
    if (trimmedArea) payload.approximateLocation = trimmedArea;
    if (preciseLocation) payload.preciseLocation = preciseLocation;
    if (showJourney) {
      const journeyPayload = toJourneyPayload(journey);
      if (journeyPayload) payload.journeyFingerprint = journeyPayload;
    }

    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.status === 201) {
        const data = (await response.json()) as IncidentReportReceipt;
        setReceipt(data);
        resetFields();
        return;
      }

      if (response.status === 429) setError('rateLimited');
      else if (response.status === 413) setError('tooLarge');
      else if (response.status === 400 || response.status === 415) {
        const body = (await response.json().catch(() => null)) as {
          fields?: { path?: string }[];
        } | null;
        const paths = Array.isArray(body?.fields)
          ? body.fields.map((field) => String(field?.path ?? ''))
          : [];
        if (paths.includes('journeyFingerprint.transportMode')) setError('journeyModeRequired');
        else if (paths.includes('journeyFingerprint.journeyMinutes')) setError('journeyMinutesInvalid');
        else if (paths.includes('journeyFingerprint.registrationNumber')) {
          setError('journeyRegistrationInvalid');
        } else setError('invalid');
      }
      else setError('generic');
    } catch {
      setError('network');
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <section
        aria-labelledby="incident-receipt-heading"
        className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2
          id="incident-receipt-heading"
          className="text-lg font-bold text-teal-900 sm:text-xl"
        >
          {rv.successTitle}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600 sm:text-sm">
          {rv.successBody}
        </p>

        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
          {rv.referenceLabel}
        </p>
        <p className="mt-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 font-mono text-lg tracking-[0.1em] text-stone-900">
          {receipt.referenceCode}
        </p>

        <p className="mt-4 text-xs leading-relaxed text-stone-600 sm:text-sm">
          {rv.successNote}
        </p>

        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="mt-5 min-h-[44px] rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          {rv.submitAnother}
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-bold text-stone-900 sm:text-xl">{rv.title}</h2>
      <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">{rv.subtitle}</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <fieldset className="border-0 p-0">
          <legend className="flex items-baseline gap-2 p-0 text-xs font-semibold text-stone-700 sm:text-sm">
            {rv.categoryLabel}
            <span className="text-[11px] font-medium uppercase tracking-wide text-teal-700">
              {rv.required}
            </span>
          </legend>

          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CATEGORY_CODES.map((code) => {
              const active = category === code;
              return (
                <label
                  key={code}
                  className={`flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition focus-within:ring-2 focus-within:ring-teal-500/40 sm:text-sm ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-teal-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="incident-category"
                    value={code}
                    checked={active}
                    onChange={() => {
                      setError(null);
                      setCategory(code);
                    }}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                      active ? 'border-white bg-white' : 'border-stone-300 bg-white'
                    }`}
                  >
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-700" />}
                  </span>
                  <span>{rv.categories[code]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="incident-description" className={labelClasses}>
            {rv.descriptionLabel}
          </label>
          <textarea
            id="incident-description"
            rows={4}
            maxLength={DESCRIPTION_MAX}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={rv.descriptionPlaceholder}
            className={`${fieldClasses} resize-y leading-relaxed`}
          />
          <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-stone-500">
            <span>{rv.descriptionHelp}</span>
            <span aria-hidden="true">
              {description.length}/{DESCRIPTION_MAX}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="incident-transport" className={labelClasses}>
              {rv.transportLabel}
            </label>
            <select
              id="incident-transport"
              value={transportType}
              onChange={(event) => setTransportType(event.target.value as TransportType | '')}
              className={fieldClasses}
            >
              <option value="">{rv.unspecified}</option>
              {TRANSPORT_TYPES.map((code) => (
                <option key={code} value={code}>
                  {rv.transports[code]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="incident-time-of-day" className={labelClasses}>
              {rv.timeOfDayLabel}
            </label>
            <select
              id="incident-time-of-day"
              value={timeOfDay}
              onChange={(event) => setTimeOfDay(event.target.value as TimeOfDay | '')}
              className={fieldClasses}
            >
              <option value="">{rv.unspecified}</option>
              {TIME_OF_DAY.map((code) => (
                <option key={code} value={code}>
                  {rv.timesOfDay[code]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="incident-date" className={labelClasses}>
              {rv.dateLabel}
            </label>
            <input
              id="incident-date"
              type="date"
              max={todayIsoDate()}
              value={occurredOn}
              onChange={(event) => setOccurredOn(event.target.value)}
              className={fieldClasses}
            />
          </div>

          <div>
            <label htmlFor="incident-area" className={labelClasses}>
              {rv.areaLabel}
            </label>
            <input
              id="incident-area"
              type="text"
              maxLength={LOCATION_MAX}
              autoComplete="off"
              value={area}
              onChange={(event) => setArea(event.target.value)}
              placeholder={rv.areaPlaceholder}
              aria-describedby="incident-area-help"
              className={fieldClasses}
            />
          </div>
        </div>
        <p id="incident-area-help" className="-mt-2 text-[11px] leading-relaxed text-stone-500">
          {rv.areaHelp}
        </p>

        <div className="rounded-xl border border-teal-100 bg-teal-50/40 px-4 py-3.5">
          <label className="flex items-start gap-3 text-xs text-stone-700 sm:text-sm">
            <input
              type="checkbox"
              aria-label={rv.journey.toggle}
              checked={showJourney}
              onChange={(event) => {
                setError(null);
                setShowJourney(event.target.checked);
                if (!event.target.checked) setJourney(createEmptyJourney());
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-teal-700"
            />
            <span>
              <span className="font-medium text-stone-800">{rv.journey.toggle}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-stone-500">
                {rv.journey.toggleHelp}
              </span>
            </span>
          </label>
        </div>

        {showJourney && (
          <JourneyFingerprintFields value={journey} onChange={setJourney} t={t} />
        )}

        <div className="rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3.5">
          <label className="flex items-start gap-3 text-xs text-stone-700 sm:text-sm">
            <input
              type="checkbox"
              checked={shareExact}
              onChange={(event) => setShareExact(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-teal-700"
            />
            <span>
              <span className="font-medium text-stone-800">{rv.exactToggle}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-stone-500">
                {rv.exactHelp}
              </span>
            </span>
          </label>

          {shareExact && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="incident-latitude" className={labelClasses}>
                  {rv.latitudeLabel}
                </label>
                <input
                  id="incident-latitude"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={-90}
                  max={90}
                  value={latitude}
                  onChange={(event) => setLatitude(event.target.value)}
                  placeholder="9.0108"
                  className={fieldClasses}
                />
              </div>
              <div>
                <label htmlFor="incident-longitude" className={labelClasses}>
                  {rv.longitudeLabel}
                </label>
                <input
                  id="incident-longitude"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={-180}
                  max={180}
                  value={longitude}
                  onChange={(event) => setLongitude(event.target.value)}
                  placeholder="38.7613"
                  className={fieldClasses}
                />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-4">
          <h3 className="text-xs font-bold text-teal-900 sm:text-sm">{rv.privacyTitle}</h3>
          <ul className="mt-2.5 space-y-2">
            {rv.privacyItems.map((item) => (
              <li
                key={item}
                className="flex gap-2.5 text-[11px] leading-relaxed text-stone-700 sm:text-xs"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-700 sm:text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              setError(null);
              setConsent(event.target.checked);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-teal-700"
          />
          <span>{rv.consentLabel}</span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm"
          >
            {rv.errors[error]}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto sm:px-6"
        >
          {submitting ? rv.submitting : rv.submit}
        </button>
      </form>
    </section>
  );
}
