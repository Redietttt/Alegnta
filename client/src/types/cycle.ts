export type FlowLevel = 'light' | 'medium' | 'heavy';

export type SymptomKey =
  | 'cramps'
  | 'fatigue'
  | 'headache'
  | 'bloating'
  | 'backache'
  | 'moodChanges';

export type CyclePhaseKey = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';

export interface DayEntry {
  isPeriod: boolean;
  flow?: FlowLevel;
  symptoms: SymptomKey[];
  note: string;
}

export interface CycleState {
  lastPeriodStart: string | null;
  cycleLength: number;
  periodLength: number;
  entries: Record<string, DayEntry>;
}

export interface CalendarCell {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
}

export interface DayClassification {
  isLoggedPeriod: boolean;
  isPredictedPeriod: boolean;
  isFertile: boolean;
  isOvulation: boolean;
  hasSymptomsOrNote: boolean;
}

export interface CycleSummary {
  cycleDay: number;
  nextPeriodStart: string;
  daysUntilNextPeriod: number;
  fertileStart: string;
  fertileEnd: string;
  ovulationDate: string;
  phase: CyclePhaseKey;
  phaseRanges: {
    menstrualEnd: number;
    follicularStart: number;
    follicularEnd: number;
    ovulationStart: number;
    ovulationEnd: number;
    lutealStart: number;
    lutealEnd: number;
  };
}
