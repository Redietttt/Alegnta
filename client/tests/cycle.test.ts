import { describe, expect, it } from 'vitest';
import am from '../src/i18n/locales/am.json';
import en from '../src/i18n/locales/en.json';
import {
  classifyCalendarDay,
  getCycleSummary,
  getMonthGrid,
} from '../src/utils/cycle';
import { createEmptyCycleState } from '../src/utils/session';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return collectLeafKeys(value as Record<string, unknown>, next);
    }
    return [next];
  });
}

describe('i18n translation parity and public neutrality', () => {
  it('has identical keys between am.json and en.json', () => {
    const amKeys = collectLeafKeys(am).sort();
    const enKeys = collectLeafKeys(en).sort();
    expect(amKeys).toEqual(enKeys);
  });

  it('contains Ethiopic Unicode text in Amharic translations', () => {
    expect(/[\u1200-\u137F]/.test(JSON.stringify(am))).toBe(true);
  });

  it('keeps public homepage translations free of safety/crisis terms', () => {
    const publicEn = JSON.stringify({
      meta: en.meta,
      header: en.header,
      overview: en.overview,
      phases: en.phases,
      calendar: en.calendar,
      dayLog: en.dayLog,
      settings: en.settings,
      info: en.info,
      footer: en.footer,
    }).toLowerCase();

    for (const term of ['abuse', 'violence', 'shelter', 'panic', 'quick exit', 'incident']) {
      expect(publicEn).not.toContain(term);
    }
  });
});

describe('cycle calculations', () => {
  it('computes cycle day, phase, and next period estimate', () => {
    const state = {
      ...createEmptyCycleState(),
      lastPeriodStart: '2026-12-01',
      cycleLength: 28,
      periodLength: 5,
    };

    const summary = getCycleSummary(state, '2026-12-03');
    expect(summary).not.toBeNull();
    expect(summary?.cycleDay).toBe(3);
    expect(summary?.phase).toBe('menstrual');
    expect(summary?.nextPeriodStart).toBe('2026-12-29');
    expect(summary?.daysUntilNextPeriod).toBe(26);
  });

  it('classifies logged periods, predicted periods, and ovulation window', () => {
    const state = {
      ...createEmptyCycleState(),
      lastPeriodStart: '2026-12-01',
      cycleLength: 28,
      periodLength: 5,
      entries: {
        '2026-12-01': {
          isPeriod: true,
          flow: 'medium' as const,
          symptoms: ['cramps' as const],
          note: '',
        },
      },
    };

    expect(classifyCalendarDay('2026-12-01', state).isLoggedPeriod).toBe(true);
    expect(classifyCalendarDay('2026-12-02', state).isPredictedPeriod).toBe(true);
    expect(classifyCalendarDay('2026-12-15', state).isOvulation).toBe(true);
    expect(classifyCalendarDay('2026-12-15', state).isFertile).toBe(true);
  });

  it('generates a complete 7-column month grid', () => {
    const grid = getMonthGrid(2026, 11);
    expect(grid.length % 7).toBe(0);
    expect(grid.some((cell) => cell.dateKey === '2026-12-01' && cell.inCurrentMonth)).toBe(true);
  });
});
