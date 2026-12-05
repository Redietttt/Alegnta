import { useState } from 'react';
import type { FormEvent } from 'react';
import type {
  LocationPoint,
  ReportReceipt,
  SafetyCategory,
  TransportType,
} from '../types/safety';
import { ADDIS_AREAS } from '../lib/safety';
import { submitSafetyReport } from '../lib/api';

interface ReportFormProps {
  categories: SafetyCategory[];
  transportTypes: TransportType[];
  location: LocationPoint | null;
  picking: boolean;
  onRequestPick: () => void;
  onLocationChange: (location: LocationPoint | null) => void;
  onReportSubmitted: () => void;
}

const inputClass =
  'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none';
const labelClass = 'mb-1.5 block text-sm font-medium text-slate-700';
const secondaryButtonClass =
  'inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50';

export default function ReportForm({
  categories,
  transportTypes,
  location,
  picking,
  onRequestPick,
  onLocationChange,
  onReportSubmitted,
}: ReportFormProps) {
  const [category, setCategory] = useState('');
  const [transportType, setTransportType] = useState('');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [mode, setMode] = useState<'map' | 'manual'>('map');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReportReceipt | null>(null);

  const selectedCategory = categories.find((entry) => entry.id === category);
  const optionsReady = categories.length > 0 && transportTypes.length > 0;

  function handleUseMap() {
    setMode('map');
    onRequestPick();
  }

  function handleAreaChange(value: string) {
    if (!value) {
      onLocationChange(null);
      return;
    }

    const area = ADDIS_AREAS.find((entry) => entry.id === value);
    if (!area) return;

    onLocationChange({ lat: area.lat, lng: area.lng, label: area.label, source: 'area', areaId: area.id });
  }

  function resetForm() {
    setCategory('');
    setTransportType('');
    setNote('');
    setConsent(false);
    setMode('map');
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!category) {
      setError('Please choose the concern you want to report.');
      return;
    }
    if (!transportType) {
      setError('Please choose the transport type involved.');
      return;
    }
    if (!location) {
      setError('Please set an approximate location on the map or choose an area.');
      return;
    }
    if (!consent) {
      setError('Please confirm you understand how the report is used.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitSafetyReport({
        category,
        transportType,
        note: note.trim() ? note.trim() : undefined,
        location: { lat: location.lat, lng: location.lng },
      });

      setReceipt(result);
      resetForm();
      onLocationChange(null);
      onReportSubmitted();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not send your report.');
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <section
        aria-labelledby="report-received-heading"
        className="card-surface rounded-2xl border border-teal-200/80 p-5 shadow-sm sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
            style={{ backgroundImage: 'linear-gradient(135deg, #17796a 0%, #37699b 100%)' }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 10.5l3.5 3.5L16 5.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div>
            <h2 id="report-received-heading" className="text-lg font-semibold text-slate-900">
              Report received
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{receipt.message}</p>
            <p className="mt-3 text-xs text-slate-500">
              Reference #{receipt.report.id} · status: pending review
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200/80 bg-white/70 p-3.5 text-sm text-slate-600">
          <p className="font-medium text-slate-800">What happens next</p>
          <p className="mt-1.5 leading-relaxed">
            A moderator reviews the report for privacy and relevance. It can then contribute to an
            approximate area once at least three approved reports exist for that area and category.
            Individual reports are never shown.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="btn-primary mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium transition-colors"
        >
          Report another concern
        </button>
      </section>
    );
  }

  return (
    <section
      id="report"
      aria-labelledby="report-heading"
      className="card-surface scroll-mt-24 rounded-2xl border border-slate-200/80 p-5 shadow-sm sm:p-6"
    >
      <h2 id="report-heading" className="text-lg font-semibold text-slate-900">
        Report a safety concern
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
        Anonymous and reviewed before publishing. Share what you noticed at a stop, terminal or
        walking route — not who was involved.
      </p>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor="report-category" className={labelClass}>
            Concern category <span className="text-rose-700">*</span>
          </label>
          <select
            id="report-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            disabled={!optionsReady}
            required
            className={inputClass}
          >
            <option value="">{optionsReady ? 'Select a concern…' : 'Loading options…'}</option>
            {categories.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
          {selectedCategory && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{selectedCategory.description}</p>
          )}
        </div>

        <div>
          <label htmlFor="report-transport" className={labelClass}>
            Transport type <span className="text-rose-700">*</span>
          </label>
          <select
            id="report-transport"
            value={transportType}
            onChange={(event) => setTransportType(event.target.value)}
            disabled={!optionsReady}
            required
            className={inputClass}
          >
            <option value="">{optionsReady ? 'Select a transport type…' : 'Loading options…'}</option>
            {transportTypes.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className={labelClass}>
            Approximate location <span className="text-rose-700">*</span>
          </legend>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="How to set the location">
            <button
              type="button"
              onClick={handleUseMap}
              aria-pressed={mode === 'map'}
              className={
                mode === 'map'
                  ? 'inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-700/40 bg-teal-50/80 px-3 text-sm font-medium text-teal-900'
                  : secondaryButtonClass
              }
            >
              Pick on map
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              aria-pressed={mode === 'manual'}
              className={
                mode === 'manual'
                  ? 'inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-700/40 bg-teal-50/80 px-3 text-sm font-medium text-teal-900'
                  : secondaryButtonClass
              }
            >
              Choose area
            </button>
          </div>

          <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
            {mode === 'map' ? (
              <div className="space-y-2">
                <p className="text-xs leading-relaxed text-slate-600">
                  {picking
                    ? 'Tap the map above to drop an approximate point.'
                    : location?.source === 'map'
                      ? 'Approximate point saved. It is snapped to a ~550 m area before it is stored.'
                      : 'No point selected yet. The map is above — choose a point near the stop or route.'}
                </p>
                {!picking && (
                  <button type="button" onClick={handleUseMap} className={secondaryButtonClass}>
                    {location?.source === 'map' ? 'Change point on map' : 'Select a point on the map'}
                  </button>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="report-area" className="mb-1.5 block text-xs font-medium text-slate-600">
                  Broad area in Addis Ababa
                </label>
                <select
                  id="report-area"
                  value={location?.areaId ?? ''}
                  onChange={(event) => handleAreaChange(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select an area…</option>
                  {ADDIS_AREAS.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500">
                  Neighbourhood level only — no street addresses or landmarks are stored.
                </p>
              </div>
            )}
          </div>

          {location && (
            <p className="mt-2 text-xs text-slate-500">
              Selected: <span className="font-medium text-slate-700">{location.label}</span>
              {location.source === 'map' ? ' (approximate point)' : ''}
            </p>
          )}
        </fieldset>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor="report-note" className="text-sm font-medium text-slate-700">
              Optional details
            </label>
            <span className="text-xs text-slate-500">{note.length}/300</span>
          </div>
          <textarea
            id="report-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 300))}
            rows={3}
            maxLength={300}
            placeholder="What did you notice? For example: the waiting area has no working lights after 7 pm."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            Do not include names, phone numbers, emails, links or exact addresses. Those details are
            rejected to protect everyone involved.
          </p>
        </div>

        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-200/80 bg-white/60 p-3 text-xs leading-relaxed text-slate-600">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>
            I understand this report is anonymous, will be reviewed by a moderator, and will only
            ever appear as part of an approximate area.
          </span>
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !optionsReady}
          className="btn-primary inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition-colors"
        >
          {submitting ? 'Sending report…' : 'Send anonymous report'}
        </button>

        <p className="text-center text-xs text-slate-500">
          No account, name or phone number is collected at any point.
        </p>
      </form>
    </section>
  );
}
