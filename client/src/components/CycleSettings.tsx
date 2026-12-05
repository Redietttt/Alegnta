import type { TranslationDictionary } from '../i18n';
import type { CycleState } from '../types/cycle';

interface CycleSettingsProps {
  t: TranslationDictionary;
  state: CycleState;
  maxDateKey: string;
  onChangeLastPeriodStart: (dateKey: string | null) => void;
  onChangeCycleLength: (days: number) => void;
  onChangePeriodLength: (days: number) => void;
}

export function CycleSettings({
  t,
  state,
  maxDateKey,
  onChangeLastPeriodStart,
  onChangeCycleLength,
  onChangePeriodLength,
}: CycleSettingsProps) {
  return (
    <section className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs">
      <h2 className="text-base font-bold text-stone-900 sm:text-lg">
        {t.settings.title}
      </h2>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="last-period-date"
            className="block text-xs font-semibold text-stone-700"
          >
            {t.settings.lastPeriodLabel}
          </label>
          <input
            id="last-period-date"
            type="date"
            max={maxDateKey}
            value={state.lastPeriodStart ?? ''}
            onChange={(event) =>
              onChangeLastPeriodStart(event.target.value || null)
            }
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-rose-400 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="cycle-length"
            className="block text-xs font-semibold text-stone-700"
          >
            {t.settings.cycleLengthLabel}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeCycleLength(state.cycleLength - 1)}
              aria-label={t.settings.decrease}
              className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-base font-semibold text-stone-700 hover:bg-stone-100"
            >
              −
            </button>
            <input
              id="cycle-length"
              type="number"
              min={21}
              max={45}
              value={state.cycleLength}
              onChange={(event) =>
                onChangeCycleLength(Number(event.target.value))
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-sm font-semibold text-stone-900 focus:border-rose-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChangeCycleLength(state.cycleLength + 1)}
              aria-label={t.settings.increase}
              className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-base font-semibold text-stone-700 hover:bg-stone-100"
            >
              +
            </button>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {t.settings.cycleLengthHelp}
          </p>
        </div>

        <div>
          <label
            htmlFor="period-length"
            className="block text-xs font-semibold text-stone-700"
          >
            {t.settings.periodLengthLabel}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangePeriodLength(state.periodLength - 1)}
              aria-label={t.settings.decrease}
              className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-base font-semibold text-stone-700 hover:bg-stone-100"
            >
              −
            </button>
            <input
              id="period-length"
              type="number"
              min={2}
              max={10}
              value={state.periodLength}
              onChange={(event) =>
                onChangePeriodLength(Number(event.target.value))
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-sm font-semibold text-stone-900 focus:border-rose-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChangePeriodLength(state.periodLength + 1)}
              aria-label={t.settings.increase}
              className="flex min-h-[44px] min-w-[44px] touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-base font-semibold text-stone-700 hover:bg-stone-100"
            >
              +
            </button>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {t.settings.periodLengthHelp}
          </p>
        </div>
      </div>
    </section>
  );
}
