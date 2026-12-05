import type { TranslationDictionary } from '../i18n';
import type { DayEntry, FlowLevel, SymptomKey } from '../types/cycle';
import { formatReadableDate } from '../utils/cycle';

interface DayLogPanelProps {
  t: TranslationDictionary;
  selectedDateKey: string;
  entry: DayEntry;
  onTogglePeriod: () => void;
  onChangeFlow: (flow: FlowLevel) => void;
  onToggleSymptom: (symptom: SymptomKey) => void;
  onChangeNote: (note: string) => void;
  onClearDay: () => void;
}

const FLOW_LEVELS: FlowLevel[] = ['light', 'medium', 'heavy'];
const SYMPTOM_KEYS: SymptomKey[] = [
  'cramps',
  'fatigue',
  'headache',
  'bloating',
  'backache',
  'moodChanges',
];

export function DayLogPanel({
  t,
  selectedDateKey,
  entry,
  onTogglePeriod,
  onChangeFlow,
  onToggleSymptom,
  onChangeNote,
  onClearDay,
}: DayLogPanelProps) {
  const hasEntryData =
    entry.isPeriod ||
    entry.symptoms.length > 0 ||
    entry.note.trim().length > 0;

  return (
    <section className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3.5">
        <div>
          <p className="text-xs font-medium text-stone-500">
            {t.dayLog.selectedDate}
          </p>
          <h2 className="text-base font-bold text-stone-900 sm:text-lg">
            {formatReadableDate(selectedDateKey, t.calendar.months)}
          </h2>
        </div>

        {hasEntryData && (
          <button
            type="button"
            onClick={onClearDay}
            className="min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-rose-700"
          >
            {t.dayLog.clearDay}
          </button>
        )}
      </div>

      <div className="mt-4 space-y-5">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-100 bg-rose-50/50 p-3.5">
          <div>
            <p className="text-sm font-semibold text-stone-900">
              {t.dayLog.periodDayToggle}
            </p>
            <p className="text-xs text-stone-600">{t.dayLog.periodDayHelp}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={entry.isPeriod}
            onClick={onTogglePeriod}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
              entry.isPeriod ? 'bg-rose-600' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                entry.isPeriod ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {entry.isPeriod && (
          <div>
            <p className="text-xs font-semibold text-stone-700">
              {t.dayLog.flowLabel}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {FLOW_LEVELS.map((level) => {
                const active = (entry.flow ?? 'medium') === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => onChangeFlow(level)}
                    aria-pressed={active}
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-rose-50'
                    }`}
                  >
                    {t.dayLog.flows[level]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-stone-700">
            {t.dayLog.symptomsLabel}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SYMPTOM_KEYS.map((symptom) => {
              const active = entry.symptoms.includes(symptom);
              return (
                <button
                  key={symptom}
                  type="button"
                  onClick={() => onToggleSymptom(symptom)}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-rose-600 bg-rose-100 text-rose-900'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {t.dayLog.symptoms[symptom]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="day-note"
            className="block text-xs font-semibold text-stone-700"
          >
            {t.dayLog.noteLabel}
          </label>
          <textarea
            id="day-note"
            rows={2}
            value={entry.note}
            onChange={(event) => onChangeNote(event.target.value)}
            placeholder={t.dayLog.notePlaceholder}
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none"
          />
        </div>

        <p className="text-[11px] text-stone-500">{t.dayLog.savedLocally}</p>
      </div>
    </section>
  );
}
