import type { Language, TranslationDictionary } from '../../i18n';
import { OrganizationDashboardView } from './OrganizationDashboardView';
import { OrganizationLoginView } from './OrganizationLoginView';
import { OrganizationRegisterView } from './OrganizationRegisterView';
import { PublicDirectoryView } from './PublicDirectoryView';
import { CampaignManager } from './CampaignManager';

export type OrganizationPortalTab = 'directory' | 'register' | 'login' | 'dashboard' | 'campaigns';

interface OrganizationPortalProps {
  language: Language;
  t: TranslationDictionary;
  activeTab: OrganizationPortalTab;
  onNavigateTab: (tab: OrganizationPortalTab) => void;
  onChangeLanguage: (language: Language) => void;
  onBackToApp: () => void;
}

const TABS: OrganizationPortalTab[] = ['directory', 'register', 'login', 'dashboard', 'campaigns'];

export function OrganizationPortal({
  language,
  t,
  activeTab,
  onNavigateTab,
  onChangeLanguage,
  onBackToApp,
}: OrganizationPortalProps) {
  const copy = t.organizations;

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
                {copy.portalBadge}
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
                onClick={onBackToApp}
                className="min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                {copy.backToApp}
              </button>
            </div>
          </div>

          <nav aria-label={copy.portalBadge} className="mt-3 flex flex-wrap gap-1.5 border-t border-stone-100 pt-2.5">
            {TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onNavigateTab(tab)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-teal-50 hover:text-teal-900'
                  }`}
                >
                  {tab === 'campaigns' ? 'Campaigns' : copy.nav[tab]}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        {activeTab === 'directory' && <PublicDirectoryView language={language} t={t} />}
        {activeTab === 'register' && (
          <OrganizationRegisterView
            t={t}
            onRegistered={() => onNavigateTab('dashboard')}
            onGoToLogin={() => onNavigateTab('login')}
          />
        )}
        {activeTab === 'login' && (
          <OrganizationLoginView
            t={t}
            onLoggedIn={() => onNavigateTab('dashboard')}
            onGoToRegister={() => onNavigateTab('register')}
          />
        )}
        {activeTab === 'dashboard' && (
          <OrganizationDashboardView
            t={t}
            onUnauthenticated={() => onNavigateTab('login')}
            onSignedOut={() => onNavigateTab('login')}
          />
        )}
        {activeTab === 'campaigns' && <CampaignManager />}
      </main>
    </div>
  );
}
