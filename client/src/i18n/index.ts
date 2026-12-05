import am from './locales/am.json';
import en from './locales/en.json';

export type Language = 'am' | 'en';
export type TranslationDictionary = typeof en;

const translations: Record<Language, TranslationDictionary> = {
  am,
  en,
};

export function getTranslations(language: Language): TranslationDictionary {
  return translations[language] ?? translations.am;
}

export function interpolate(
  template: string,
  values: Record<string, string | number>
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template
  );
}
