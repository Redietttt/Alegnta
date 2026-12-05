import { useEffect, useMemo, useRef, useState } from 'react';
import { CycleInfoSection } from './components/CycleInfoSection';
import { CycleOverview } from './components/CycleOverview';
import { CycleSettings } from './components/CycleSettings';
import { DayLogPanel } from './components/DayLogPanel';
import { Header } from './components/Header';
import { MenstrualCalendar } from './components/MenstrualCalendar';
import { ProtectedSpace } from './components/protected/ProtectedSpace';
import SafetyMapView from './components/SafetyMapView';
import AdminConsole from './components/admin/AdminConsole';
import { DonorPortal } from './components/DonorPortal';
import CharityAdmin from './components/admin/CharityAdmin';
import {
  OrganizationPortal,
  type OrganizationPortalTab,
} from './components/organizations/OrganizationPortal';
import { getTranslations, type Language } from './i18n';
import type { CycleState, DayEntry, FlowLevel, SymptomKey } from './types/cycle';
import {
  clampNumber,
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  getCycleSummary,
  toDateKey,
} from './utils/cycle';
import {
  clearCycleSession,
  loadCycleSession,
  loadSessionLanguage,
  saveCycleSession,
  saveSessionLanguage,
} from './utils/session';

const EMPTY_DAY_ENTRY: DayEntry = {
  isPeriod: false,
  flow: 'medium',
  symptoms: [],
  note: '',
};

export default function App() {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [language, setLanguage] = useState<Language>(() => loadSessionLanguage());
  const userChangedLanguageRef = useRef(false);
  const [isProtectedOpen, setIsProtectedOpen] = useState(false);
  const [pathname, setPathname] = useState(() => window.location.pathname);

  const [cycleState, setCycleState] = useState<CycleState>(() => loadCycleSession());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [clearedNoticeVisible, setClearedNoticeVisible] = useState(false);

  const t = getTranslations(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.meta.pageTitle;
  }, [language, t.meta.pageTitle]);

  useEffect(() => {
    let active = true;

    async function syncLanguagePreference() {
      try {
        const response = await fetch('/api/preferences', {
          credentials: 'include',
        });
        if (!response.ok) return;
        const data: { language?: string } = await response.json();
        if (
          active &&
          !userChangedLanguageRef.current &&
          (data.language === 'am' || data.language === 'en')
        ) {
          setLanguage(data.language);
          saveSessionLanguage(data.language);
        }
      } catch {
        // Offline or slow connection: continue using local session default ('am')
      }
    }

    void syncLanguagePreference();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveCycleSession(cycleState);
  }, [cycleState]);

  useEffect(() => {
    function handlePopState() {
      setPathname(window.location.pathname);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  async function handleChangeLanguage(nextLanguage: Language) {
    userChangedLanguageRef.current = true;
    setLanguage(nextLanguage);
    saveSessionLanguage(nextLanguage);

    try {
      await fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ language: nextLanguage }),
      });
    } catch {
      // Language switch remains active locally even if backend is unreachable
    }
  }

  function handleLogToday() {
    setClearedNoticeVisible(false);
    setCycleState((prev) => {
      const existing = prev.entries[todayKey] ?? EMPTY_DAY_ENTRY;
      return {
        ...prev,
        lastPeriodStart: todayKey,
        entries: {
          ...prev.entries,
          [todayKey]: {
            ...existing,
            isPeriod: true,
            flow: existing.flow ?? 'medium',
          },
        },
      };
    });
    setSelectedDateKey(todayKey);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleGoToToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  }

  function updateSelectedEntry(updater: (current: DayEntry) => DayEntry) {
    setClearedNoticeVisible(false);
    setCycleState((prev) => {
      const current = prev.entries[selectedDateKey] ?? EMPTY_DAY_ENTRY;
      const updated = updater(current);
      const nextEntries = { ...prev.entries };

      const isEmpty =
        !updated.isPeriod &&
        updated.symptoms.length === 0 &&
        updated.note.trim().length === 0;

      if (isEmpty) {
        delete nextEntries[selectedDateKey];
      } else {
        nextEntries[selectedDateKey] = updated;
      }

      const nextLastPeriodStart =
        updated.isPeriod && !prev.lastPeriodStart
          ? selectedDateKey
          : prev.lastPeriodStart;

      return {
        ...prev,
        lastPeriodStart: nextLastPeriodStart,
        entries: nextEntries,
      };
    });
  }

  function handleTogglePeriod() {
    updateSelectedEntry((current) => ({
      ...current,
      isPeriod: !current.isPeriod,
      flow: current.flow ?? 'medium',
    }));
  }

  function handleChangeFlow(flow: FlowLevel) {
    updateSelectedEntry((current) => ({
      ...current,
      isPeriod: true,
      flow,
    }));
  }

  function handleToggleSymptom(symptom: SymptomKey) {
    updateSelectedEntry((current) => {
      const exists = current.symptoms.includes(symptom);
      return {
        ...current,
        symptoms: exists
          ? current.symptoms.filter((item) => item !== symptom)
          : [...current.symptoms, symptom],
      };
    });
  }

  function handleChangeNote(note: string) {
    updateSelectedEntry((current) => ({
      ...current,
      note,
    }));
  }

  function handleClearDay() {
    setCycleState((prev) => {
      const nextEntries = { ...prev.entries };
      delete nextEntries[selectedDateKey];
      return {
        ...prev,
        entries: nextEntries,
      };
    });
  }

  function handleClearSession() {
    setCycleState(clearCycleSession());
    setSelectedDateKey(todayKey);
    setClearedNoticeVisible(true);
  }

  const selectedEntry = cycleState.entries[selectedDateKey] ?? EMPTY_DAY_ENTRY;
  const summary = useMemo(
    () => getCycleSummary(cycleState, todayKey),
    [cycleState, todayKey]
  );

  const hasAnyData =
    Boolean(cycleState.lastPeriodStart) ||
    Object.keys(cycleState.entries).length > 0 ||
    cycleState.cycleLength !== DEFAULT_CYCLE_LENGTH ||
    cycleState.periodLength !== DEFAULT_PERIOD_LENGTH;

  // Staff console: a separate surface with its own token gate. It shares the API
  // base but none of the survivor-side state.
  function navigateTo(nextPath: string) {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
    }
  }

  if (/^\/admin\/?$/.test(pathname)) {
    return <AdminConsole />;
  }

  if (/^\/admin\/charity\/?$/.test(pathname)) {
    return <CharityAdmin />;
  }

  if (/^\/donors?\/?$/.test(pathname)) {
    return <DonorPortal />;
  }

  if (/^\/organizations(\/(directory|register|login|dashboard|campaigns))?\/?$/.test(pathname)) {
    let activeTab: OrganizationPortalTab = 'directory';
    if (pathname.startsWith('/organizations/register')) activeTab = 'register';
    else if (pathname.startsWith('/organizations/login')) activeTab = 'login';
    else if (pathname.startsWith('/organizations/dashboard')) activeTab = 'dashboard';
    else if (pathname.startsWith('/organizations/campaigns')) activeTab = 'campaigns';

    return (
      <OrganizationPortal
        language={language}
        t={t}
        activeTab={activeTab}
        onNavigateTab={(tab) =>
          navigateTo(tab === 'directory' ? '/organizations/directory' : `/organizations/${tab}`)
        }
        onChangeLanguage={(lang) => void handleChangeLanguage(lang)}
        onBackToApp={() => navigateTo('/')}
      />
    );
  }

  if (isProtectedOpen) {
    return (
      <ProtectedSpace
        language={language}
        t={t}
        onChangeLanguage={(lang) => void handleChangeLanguage(lang)}
        onQuickExit={() => setIsProtectedOpen(false)}
        renderMap={() => <SafetyMapView />}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#fff8f7] text-stone-800">
      <Header
        language={language}
        t={t}
        hasAnyData={hasAnyData}
        onChangeLanguage={(lang) => void handleChangeLanguage(lang)}
        onClearSession={handleClearSession}
        onEnterProtected={() => setIsProtectedOpen(true)}
      />

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        {clearedNoticeVisible && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 sm:text-sm">
            <span>{t.header.clearedNotice}</span>
            <button
              type="button"
              onClick={() => setClearedNoticeVisible(false)}
              aria-label={t.header.dismiss}
              className="rounded px-2 py-1 text-emerald-700 hover:bg-emerald-100"
            >
              ✕
            </button>
          </div>
        )}

        <CycleOverview
          t={t}
          state={cycleState}
          summary={summary}
          onLogToday={handleLogToday}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <MenstrualCalendar
              t={t}
              state={cycleState}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              viewYear={viewYear}
              viewMonth={viewMonth}
              onSelectDate={setSelectedDateKey}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onGoToToday={handleGoToToday}
            />
          </div>

          <div className="space-y-5 lg:col-span-5">
            <DayLogPanel
              t={t}
              selectedDateKey={selectedDateKey}
              entry={selectedEntry}
              onTogglePeriod={handleTogglePeriod}
              onChangeFlow={handleChangeFlow}
              onToggleSymptom={handleToggleSymptom}
              onChangeNote={handleChangeNote}
              onClearDay={handleClearDay}
            />

            <CycleSettings
              t={t}
              state={cycleState}
              maxDateKey={todayKey}
              onChangeLastPeriodStart={(dateKey) => {
                setClearedNoticeVisible(false);
                setCycleState((prev) => ({
                  ...prev,
                  lastPeriodStart: dateKey,
                }));
              }}
              onChangeCycleLength={(days) =>
                setCycleState((prev) => ({
                  ...prev,
                  cycleLength: clampNumber(days, 21, 45),
                }))
              }
              onChangePeriodLength={(days) =>
                setCycleState((prev) => ({
                  ...prev,
                  periodLength: clampNumber(days, 2, 10),
                }))
              }
            />
          </div>
        </div>

        <CycleInfoSection t={t} />
      </main>

      <footer className="border-t border-rose-100 bg-white/70">
        <div className="mx-auto max-w-5xl space-y-2 px-4 py-5 text-xs leading-relaxed text-stone-500 sm:px-6">
          <p>{t.footer.privacyNote}</p>
          <p>{t.footer.disclaimer}</p>
          <p>
            <button type="button" onClick={() => navigateTo('/donors')} className="font-semibold underline hover:text-stone-800">
              Browse charity campaigns and support women
            </button>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-stone-500">
            <span>{t.footer.orgPortalLabel}</span>
            <button
              type="button"
              onClick={() => navigateTo('/organizations/directory')}
              className="underline hover:text-stone-800"
            >
              {t.footer.orgDirectory}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/organizations/register')}
              className="underline hover:text-stone-800"
            >
              {t.footer.orgRegister}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/organizations/login')}
              className="underline hover:text-stone-800"
            >
              {t.footer.orgLogin}
            </button>
          </p>
        </div>
      </footer>
    </div>
  );
}
