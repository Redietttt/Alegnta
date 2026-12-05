import type {
  CalendarCell,
  CyclePhaseKey,
  CycleState,
  CycleSummary,
  DayClassification,
} from '../types/cycle';

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;

const MS_PER_DAY = 86_400_000;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function addDays(dateKey: string, offsetDays: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utc = Date.UTC(year, (month || 1) - 1, (day || 1) + offsetDays);
  const result = new Date(utc);
  const y = result.getUTCFullYear();
  const m = String(result.getUTCMonth() + 1).padStart(2, '0');
  const d = String(result.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDays(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / MS_PER_DAY);
}

export function formatReadableDate(
  dateKey: string,
  monthNames: string[]
): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const monthLabel = monthNames[(month || 1) - 1] ?? '';
  return `${monthLabel} ${day}, ${year}`;
}

export function getMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startWeekday + i);
    cells.push({
      dateKey: toDateKey(cellDate),
      dayOfMonth: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }

  return cells;
}

export function getCycleSummary(
  state: CycleState,
  todayKey: string
): CycleSummary | null {
  if (!state.lastPeriodStart) return null;

  const cycleLength = clampNumber(state.cycleLength, 21, 45);
  const periodLength = clampNumber(state.periodLength, 2, 10);

  const daysSinceStart = diffDays(state.lastPeriodStart, todayKey);
  if (daysSinceStart < 0) {
    return null;
  }

  const cycleDay = daysSinceStart + 1;
  const nextPeriodStart = addDays(state.lastPeriodStart, cycleLength);
  const daysUntilNextPeriod = diffDays(todayKey, nextPeriodStart);

  const ovulationOffset = Math.max(periodLength + 2, cycleLength - 14);
  const fertileStartOffset = Math.max(periodLength, ovulationOffset - 4);
  const fertileEndOffset = Math.min(cycleLength - 2, ovulationOffset + 1);

  const ovulationDate = addDays(state.lastPeriodStart, ovulationOffset);
  const fertileStart = addDays(state.lastPeriodStart, fertileStartOffset);
  const fertileEnd = addDays(state.lastPeriodStart, fertileEndOffset);

  const dayInCycle = ((cycleDay - 1) % cycleLength) + 1;

  let phase: CyclePhaseKey = 'luteal';
  if (dayInCycle <= periodLength) {
    phase = 'menstrual';
  } else if (dayInCycle < fertileStartOffset + 1) {
    phase = 'follicular';
  } else if (dayInCycle <= fertileEndOffset + 1) {
    phase = 'ovulation';
  }

  return {
    cycleDay,
    nextPeriodStart,
    daysUntilNextPeriod,
    fertileStart,
    fertileEnd,
    ovulationDate,
    phase,
    phaseRanges: {
      menstrualEnd: periodLength,
      follicularStart: periodLength + 1,
      follicularEnd: Math.max(periodLength + 1, fertileStartOffset),
      ovulationStart: fertileStartOffset + 1,
      ovulationEnd: fertileEndOffset + 1,
      lutealStart: Math.min(cycleLength, fertileEndOffset + 2),
      lutealEnd: cycleLength,
    },
  };
}

export function classifyCalendarDay(
  dateKey: string,
  state: CycleState
): DayClassification {
  const entry = state.entries[dateKey];
  const isLoggedPeriod = Boolean(entry?.isPeriod);
  const hasSymptomsOrNote = Boolean(
    entry && (entry.symptoms.length > 0 || entry.note.trim().length > 0)
  );

  let isPredictedPeriod = false;
  let isFertile = false;
  let isOvulation = false;

  if (state.lastPeriodStart) {
    const cycleLength = clampNumber(state.cycleLength, 21, 45);
    const periodLength = clampNumber(state.periodLength, 2, 10);
    const diff = diffDays(state.lastPeriodStart, dateKey);

    if (diff >= 0 && diff <= cycleLength * 6) {
      const dayInCycle = diff % cycleLength;
      const ovulationOffset = Math.max(periodLength + 2, cycleLength - 14);
      const fertileStartOffset = Math.max(periodLength, ovulationOffset - 4);
      const fertileEndOffset = Math.min(cycleLength - 2, ovulationOffset + 1);

      if (!isLoggedPeriod && dayInCycle < periodLength) {
        isPredictedPeriod = true;
      }

      if (dayInCycle === ovulationOffset && !isLoggedPeriod) {
        isOvulation = true;
      }

      if (
        dayInCycle >= fertileStartOffset &&
        dayInCycle <= fertileEndOffset &&
        !isLoggedPeriod
      ) {
        isFertile = true;
      }
    }
  }

  return {
    isLoggedPeriod,
    isPredictedPeriod,
    isFertile,
    isOvulation,
    hasSymptomsOrNote,
  };
}
