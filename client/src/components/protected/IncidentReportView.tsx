import { useState } from 'react';
import type { TranslationDictionary } from '../../i18n';

export interface IncidentDraft {
  category: 'harassment' | 'physical' | 'digital' | 'other';
  timeframe: string;
  area: string;
  details: string;
}

const EMPTY_DRAFT: IncidentDraft = {
  category: 'harassment',
  timeframe: '',
  area: '',
  details: '',
};

interface IncidentReportViewProps {
  t: TranslationDictionary;
}

const CATEGORIES: IncidentDraft['category'][] = [
  'harassment',
  'physical',
  'digital',
  'other',
];

export function IncidentReportView({ t }: IncidentReportViewProps) {
  const [draft, setDraft] = useState<IncidentDraft>(EMPTY_DRAFT);
  const [heldInMemory, setHeldInMemory] = useState(false);

  function handleSaveInMemory(event: React.FormEvent) {
    event.preventDefault();
    setHeldInMemory(true);
  }

  function handleClear() {
    setDraft(EMPTY_DRAFT);
    setHeldInMemory(false);
  }

  return (
    <section className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-bold text-stone-900 sm:text-xl">
        {t.protected.reportView.title}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
        {t.protected.reportView.subtitle}
      </p>

      {heldInMemory && (
        <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 sm:text-sm">
          {t.protected.reportView.savedBanner}
        </div>
      )}

      <form onSubmit={handleSaveInMemory} className="mt-5 space-y-4">
        <div>
          <p className="text-xs font-semibold text-stone-700 sm:text-sm">
            {t.protected.reportView.categoryLabel}
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CATEGORIES.map((category) => {
              const active = draft.category === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setHeldInMemory(false);
                    setDraft((prev) => ({ ...prev, category }));
                  }}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition sm:text-sm ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-teal-50'
                  }`}
                >
                  {t.protected.reportView.categories[category]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="incident-timeframe"
              className="block text-xs font-semibold text-stone-700 sm:text-sm"
            >
              {t.protected.reportView.timeframeLabel}
            </label>
            <input
              id="incident-timeframe"
              type="text"
              value={draft.timeframe}
              onChange={(event) => {
                setHeldInMemory(false);
                setDraft((prev) => ({ ...prev, timeframe: event.target.value }));
              }}
              placeholder={t.protected.reportView.timeframePlaceholder}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="incident-area"
              className="block text-xs font-semibold text-stone-700 sm:text-sm"
            >
              {t.protected.reportView.areaLabel}
            </label>
            <input
              id="incident-area"
              type="text"
              value={draft.area}
              onChange={(event) => {
                setHeldInMemory(false);
                setDraft((prev) => ({ ...prev, area: event.target.value }));
              }}
              placeholder={t.protected.reportView.areaPlaceholder}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="incident-details"
            className="block text-xs font-semibold text-stone-700 sm:text-sm"
          >
            {t.protected.reportView.detailsLabel}
          </label>
          <textarea
            id="incident-details"
            rows={4}
            value={draft.details}
            onChange={(event) => {
              setHeldInMemory(false);
              setDraft((prev) => ({ ...prev, details: event.target.value }));
            }}
            placeholder={t.protected.reportView.detailsPlaceholder}
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            {t.protected.reportView.saveDraft}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[44px] rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
          >
            {t.protected.reportView.clearDraft}
          </button>
        </div>
      </form>
    </section>
  );
}
