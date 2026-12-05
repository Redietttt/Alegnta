import type { TranslationDictionary } from '../i18n';
import type { CycleState } from '../types/cycle';
import { classifyCalendarDay, getMonthGrid } from '../utils/cycle';

interface MenstrualCalendarProps {
  t: TranslationDictionary;
  state: CycleState;
  todayKey: string;
  selectedDateKey: string;
  viewYear: number;
  viewMonth: number;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToToday: () => void;
}

export function MenstrualCalendar({
  t,
  state,
  todayKey,
  selectedDateKey,
  viewYear,
  viewMonth,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
}: MenstrualCalendarProps) {
  const cells = getMonthGrid(viewYear, viewMonth);
  const monthTitle = `${t.calendar.months[viewMonth] ?? ''} ${viewYear}`;

  return (
    <section className="rounded-2xl border border-rose-100 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-stone-900 sm:text-lg">
            {t.calendar.title}
          </h2>
          <p className="text-xs text-stone-500">{t.calendar.tapHint}</p>
        </div>

        <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:gap-1.5">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label={t.calendar.prevMonth}
            className="flex min-h-[42px] min-w-[42px] shrink-0 touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 transition hover:bg-stone-100"
          >
            ‹
          </button>
          <span className="min-w-0 flex-1 truncate px-1 text-center text-xs font-semibold text-stone-900 sm:min-w-[152px] sm:flex-none sm:text-sm">
            {monthTitle}
          </span>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label={t.calendar.nextMonth}
            className="flex min-h-[42px] min-w-[42px] shrink-0 touch-manipulation items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 transition hover:bg-stone-100"
          >
            ›
          </button>
          <button
            type="button"
            onClick={onGoToToday}
            className="ml-1 min-h-[42px] shrink-0 touch-manipulation rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 sm:px-3"
          >
            {t.calendar.today}
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center sm:gap-1.5">
        {t.calendar.weekdaysShort.map((weekday) => (
          <div
            key={weekday}
            className="py-1.5 text-[11px] font-semibold text-stone-500 sm:text-xs"
          >
            {weekday}
          </div>
        ))}

        {cells.map((cell) => {
          const info = classifyCalendarDay(cell.dateKey, state);
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === selectedDateKey;

          let toneClass = cell.inCurrentMonth
            ? 'bg-stone-50/70 text-stone-800 hover:bg-rose-50'
            : 'bg-transparent text-stone-300 hover:bg-stone-50';

          if (info.isLoggedPeriod) {
            toneClass = 'bg-rose-600 text-white hover:bg-rose-700 font-semibold';
          } else if (info.isPredictedPeriod) {
            toneClass =
              'border border-dashed border-rose-400 bg-rose-50 text-rose-900 hover:bg-rose-100';
          } else if (info.isOvulation) {
            toneClass =
              'border-2 border-teal-500 bg-teal-50 text-teal-900 font-semibold hover:bg-teal-100';
          } else if (info.isFertile) {
            toneClass = 'bg-teal-50/80 text-teal-800 hover:bg-teal-100';
          }

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey)}
              aria-pressed={isSelected}
              className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl text-sm transition sm:min-h-[50px] ${toneClass} ${
                isSelected ? 'ring-2 ring-stone-900 ring-offset-1' : ''
              } ${!cell.inCurrentMonth && !info.isLoggedPeriod ? 'opacity-60' : ''}`}
            >
              <span>{cell.dayOfMonth}</span>
              <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
                {isToday && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      info.isLoggedPeriod ? 'bg-white' : 'bg-stone-900'
                    }`}
                  />
                )}
                {info.hasSymptomsOrNote && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      info.isLoggedPeriod ? 'bg-rose-200' : 'bg-amber-500'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-stone-100 pt-4 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-rose-600" />
          {t.calendar.legend.loggedPeriod}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-rose-400 bg-rose-50" />
          {t.calendar.legend.predictedPeriod}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-teal-50 ring-1 ring-teal-200" />
          {t.calendar.legend.fertileWindow}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border-2 border-teal-500 bg-teal-50" />
          {t.calendar.legend.ovulationDay}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-stone-900" />
          {t.calendar.legend.today}
        </span>
      </div>
    </section>
  );
}
