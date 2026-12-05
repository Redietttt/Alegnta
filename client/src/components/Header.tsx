import { useRef, useState } from 'react';
import type { Language, TranslationDictionary } from '../i18n';

interface HeaderProps {
  language: Language;
  t: TranslationDictionary;
  hasAnyData: boolean;
  onChangeLanguage: (language: Language) => void;
  onClearSession: () => void;
  onEnterProtected: () => void;
}

const ACCESS_TAP_COUNT = 5;
const ACCESS_WINDOW_MS = 3000;

export function Header({
  language,
  t,
  hasAnyData,
  onChangeLanguage,
  onClearSession,
  onEnterProtected,
}: HeaderProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const tapTimestampsRef = useRef<number[]>([]);

  function handleBrandTap() {
    const now = Date.now();
    const recentTaps = tapTimestampsRef.current.filter(
      (time) => now - time <= ACCESS_WINDOW_MS
    );
    recentTaps.push(now);

    if (recentTaps.length >= ACCESS_TAP_COUNT) {
      tapTimestampsRef.current = [];
      onEnterProtected();
      return;
    }

    tapTimestampsRef.current = recentTaps;
  }

  function handleClearClick() {
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    setConfirmingClear(false);
    onClearSession();
  }

  return (
    <header className="border-b border-rose-100 bg-white/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBrandTap}
            aria-label={t.meta.brandName}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 touch-manipulation select-none items-center justify-center rounded-2xl bg-rose-100 text-rose-700 transition active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
              <path d="M12 2.5C9.2 6.4 6 10.1 6 14a6 6 0 0 0 12 0c0-3.9-3.2-7.6-6-11.5Zm0 15.5a4 4 0 0 1-4-4c0-1.6.9-3.4 2.1-5.2-.1 1.6.5 3.1 1.7 4.2a3.5 3.5 0 0 0 3.9.7A4 4 0 0 1 12 18Z" />
            </svg>
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-stone-900 sm:text-xl">
              {t.meta.brandName}
            </h1>
            <p className="text-xs text-stone-500 sm:text-sm">
              {t.meta.brandTagline}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden rounded-full bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-600 sm:inline-flex">
            {t.header.sessionBadge}
          </span>

          {hasAnyData && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClearClick}
                className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  confirmingClear
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                {confirmingClear ? t.header.clearConfirm : t.header.clearSession}
              </button>
              {confirmingClear && (
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  aria-label={t.header.cancel}
                  className="min-h-[40px] rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
                >
                  ✕
                </button>
              )}
            </div>
          )}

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
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                language === 'am'
                  ? 'bg-rose-600 text-white shadow-xs'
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
              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                language === 'en'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              {t.language.english}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
