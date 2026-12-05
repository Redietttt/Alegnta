import type { TranslationDictionary } from '../i18n';
import { interpolate } from '../i18n';
import type { CycleState, CycleSummary } from '../types/cycle';
import { formatReadableDate } from '../utils/cycle';

interface CycleOverviewProps {
  t: TranslationDictionary;
  state: CycleState;
  summary: CycleSummary | null;
  onLogToday: () => void;
}

export function CycleOverview({
  t,
  state,
  summary,
  onLogToday,
}: CycleOverviewProps) {
  if (!summary) {
    return (
      <section className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
              {t.overview.title}
            </p>
            <h2 className="mt-1 text-lg font-bold text-stone-900 sm:text-xl">
              {t.overview.noDataTitle}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              {t.overview.noDataDescription}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogToday}
            className="min-h-[44px] shrink-0 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 active:scale-[0.99]"
          >
            {t.overview.logToday}
          </button>
        </div>
      </section>
    );
  }

  const phaseInfo = t.phases[summary.phase];
  const phaseRange =
    summary.phase === 'menstrual'
      ? interpolate(phaseInfo.range, { end: summary.phaseRanges.menstrualEnd })
      : summary.phase === 'follicular'
        ? interpolate(phaseInfo.range, {
            start: summary.phaseRanges.follicularStart,
            end: summary.phaseRanges.follicularEnd,
          })
        : summary.phase === 'ovulation'
          ? interpolate(phaseInfo.range, {
              start: summary.phaseRanges.ovulationStart,
              end: summary.phaseRanges.ovulationEnd,
            })
          : interpolate(phaseInfo.range, {
              start: summary.phaseRanges.lutealStart,
              end: summary.phaseRanges.lutealEnd,
            });

  const nextCountdown =
    summary.daysUntilNextPeriod > 0
      ? interpolate(t.overview.daysRemaining, {
          days: summary.daysUntilNextPeriod,
        })
      : summary.daysUntilNextPeriod === 0
        ? t.overview.dueToday
        : interpolate(t.overview.daysLate, {
            days: Math.abs(summary.daysUntilNextPeriod),
          });

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">
            {t.overview.cycleDayLabel}
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700">
            {interpolate(t.overview.cycleDayValue, { day: summary.cycleDay })}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {t.overview.cycleLengthLabel}:{' '}
            {interpolate(t.overview.daysUnit, { count: state.cycleLength })}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">
            {t.overview.nextPeriodLabel}
          </p>
          <p className="mt-1 text-lg font-bold text-stone-900">
            {formatReadableDate(summary.nextPeriodStart, t.calendar.months)}
          </p>
          <p className="mt-1 text-xs font-medium text-rose-600">
            {nextCountdown}
          </p>
        </div>

        <div className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">
            {t.overview.fertileWindowLabel}
          </p>
          <p className="mt-1 text-base font-bold text-teal-800">
            {formatReadableDate(summary.fertileStart, t.calendar.months)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            – {formatReadableDate(summary.fertileEnd, t.calendar.months)}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-rose-100 bg-rose-50/70 p-4">
          <div>
            <p className="text-xs font-medium text-stone-600">
              {t.overview.periodLengthLabel}
            </p>
            <p className="mt-1 text-lg font-bold text-stone-900">
              {interpolate(t.overview.daysUnit, { count: state.periodLength })}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogToday}
            className="mt-3 min-h-[40px] w-full rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
          >
            {t.overview.logToday}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            {t.overview.currentPhaseLabel}:
          </span>
          <span className="rounded-full bg-rose-100 px-3 py-0.5 text-xs font-semibold text-rose-800">
            {phaseInfo.name}
          </span>
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
            {phaseRange}
          </span>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-stone-700">
          {phaseInfo.description}
        </p>
      </div>
    </section>
  );
}
