import type { Language } from '../i18n';
import type { CycleState } from '../types/cycle';
import {
  clampNumber,
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
} from './cycle';

const CYCLE_SESSION_KEY = 'alegnta_cycle_session_v1';
const LANGUAGE_SESSION_KEY = 'alegnta_language_v1';

export function createEmptyCycleState(): CycleState {
  return {
    lastPeriodStart: null,
    cycleLength: DEFAULT_CYCLE_LENGTH,
    periodLength: DEFAULT_PERIOD_LENGTH,
    entries: {},
  };
}

export function loadCycleSession(): CycleState {
  try {
    const raw = window.sessionStorage.getItem(CYCLE_SESSION_KEY);
    if (!raw) return createEmptyCycleState();

    const parsed = JSON.parse(raw) as Partial<CycleState>;
    return {
      lastPeriodStart:
        typeof parsed.lastPeriodStart === 'string' && parsed.lastPeriodStart
          ? parsed.lastPeriodStart
          : null,
      cycleLength: clampNumber(
        Number(parsed.cycleLength ?? DEFAULT_CYCLE_LENGTH),
        21,
        45
      ),
      periodLength: clampNumber(
        Number(parsed.periodLength ?? DEFAULT_PERIOD_LENGTH),
        2,
        10
      ),
      entries:
        parsed.entries && typeof parsed.entries === 'object'
          ? parsed.entries
          : {},
    };
  } catch {
    return createEmptyCycleState();
  }
}

export function saveCycleSession(state: CycleState): void {
  try {
    window.sessionStorage.setItem(CYCLE_SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore sessionStorage write errors in restricted browsing modes
  }
}

export function clearCycleSession(): CycleState {
  try {
    window.sessionStorage.removeItem(CYCLE_SESSION_KEY);
  } catch {
    // Ignore sessionStorage removal errors
  }
  return createEmptyCycleState();
}

export function loadSessionLanguage(): Language {
  try {
    const saved = window.sessionStorage.getItem(LANGUAGE_SESSION_KEY);
    return saved === 'en' ? 'en' : 'am';
  } catch {
    return 'am';
  }
}

export function saveSessionLanguage(language: Language): void {
  try {
    window.sessionStorage.setItem(LANGUAGE_SESSION_KEY, language);
  } catch {
    // Ignore sessionStorage write errors
  }
}
