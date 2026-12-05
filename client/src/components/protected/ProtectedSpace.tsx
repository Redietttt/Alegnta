import { useEffect, useState, type ReactNode } from 'react';
import type { Language, TranslationDictionary } from '../../i18n';
import { CommunityMapView } from './CommunityMapView';
import { FirstHoursGuideView } from './FirstHoursGuideView';
import { IncidentReportView } from './IncidentReportView';
import { SafetyInfoView } from './SafetyInfoView';

export type ProtectedSection = 'home' | 'report' | 'support' | 'safety' | 'map';

export interface ProtectedSectionRenderProps {
  language: Language;
  t: TranslationDictionary;
  onQuickExit: () => void;
}

interface ProtectedSpaceProps {
  language: Language;
  t: TranslationDictionary;
  onChangeLanguage: (language: Language) => void;
  onQuickExit: () => void;
  initialSection?: ProtectedSection;
  renderReport?: (props: ProtectedSectionRenderProps) => ReactNode;
  renderSafety?: (props: ProtectedSectionRenderProps) => ReactNode;
  renderMap?: (props: ProtectedSectionRenderProps) => ReactNode;
}

const NAV_SECTIONS: ProtectedSection[] = ['home', 'report', 'support', 'safety', 'map'];

export function ProtectedSpace({
  language,
  t,
  onChangeLanguage,
  onQuickExit,
  initialSection = 'home',
  renderReport,
  renderSafety,
  renderMap,
}: ProtectedSpaceProps) {
  const [activeSection, setActiveSection] =
    useState<ProtectedSection>(initialSection);

  const sectionRenderProps: ProtectedSectionRenderProps = {
    language,
    t,
    onQuickExit,
  };

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onQuickExit();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onQuickExit]);

  return (
    <div className="min-h-screen bg-[#f4f8f7] text-stone-800">
      <header className="sticky top-0 z-20 border-b border-teal-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-5xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-teal-700 px-2.5 py-1 text-xs font-bold text-white">
                {t.meta.brandName}
              </span>
              <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                {t.protected.badge}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label={t.language.label}
                className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('am')}
                  aria-pressed={language === 'am'}
                  aria-label={t.language.switchToAm}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    language === 'am'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  {t.language.amharic}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  aria-label={t.language.switchToEn}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    language === 'en'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  {t.language.english}
                </button>
              </div>

              <button
                type="button"
                onClick={onQuickExit}
                className="min-h-[44px] touch-manipulation rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-800 active:scale-[0.98] sm:text-sm"
              >
                {t.protected.quickExit}
              </button>
            </div>
          </div>

          <nav
            aria-label={t.protected.landing.navLabel}
            className="mt-3 flex flex-wrap gap-1.5 border-t border-stone-100 pt-2.5"
          >
            {NAV_SECTIONS.map((section) => {
              const active = activeSection === section;
              return (
                <button
                  key={section}
                  type="button"
                  onClick={() => setActiveSection(section)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[40px] touch-manipulation rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-teal-50 hover:text-teal-900'
                  }`}
                >
                  {t.protected.nav[section]}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
        {activeSection === 'home' && (
          <>
            <section className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
              <h1 className="text-xl font-bold text-stone-900 sm:text-2xl">
                {t.protected.landing.title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                {t.protected.landing.subtitle}
              </p>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                {t.protected.landing.privacyBanner}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {(['report', 'support', 'safety', 'map'] as const).map((cardKey) => {
                const card = t.protected.cards[cardKey];
                return (
                  <article
                    key={cardKey}
                    className="flex flex-col justify-between rounded-2xl border border-teal-100 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                        {card.title}
                      </h2>
                      <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                        {card.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection(cardKey)}
                      className="mt-5 min-h-[44px] w-full touch-manipulation rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800 sm:text-sm"
                    >
                      {card.action}
                    </button>
                  </article>
                );
              })}
            </section>
          </>
        )}

        {activeSection === 'report' &&
          (renderReport ? (
            renderReport(sectionRenderProps)
          ) : (
            <IncidentReportView language={language} t={t} />
          ))}
        {activeSection === 'support' && (
          <FirstHoursGuideView language={language} t={t} />
        )}
        {activeSection === 'safety' &&
          (renderSafety ? (
            renderSafety(sectionRenderProps)
          ) : (
            <SafetyInfoView t={t} />
          ))}
        {activeSection === 'map' &&
          (renderMap ? renderMap(sectionRenderProps) : <CommunityMapView t={t} />)}
      </main>

      <footer className="border-t border-teal-100 bg-white/80">
        <div className="mx-auto max-w-5xl px-4 py-4 text-xs text-stone-600 sm:px-6">
          {t.protected.quickExitHint}
        </div>
      </footer>
    </div>
  );
}
