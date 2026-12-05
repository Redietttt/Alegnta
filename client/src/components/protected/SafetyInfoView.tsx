import type { TranslationDictionary } from '../../i18n';

interface SafetyInfoViewProps {
  t: TranslationDictionary;
}

export function SafetyInfoView({ t }: SafetyInfoViewProps) {
  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold text-stone-900 sm:text-xl">
          {t.protected.safetyView.title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
          {t.protected.safetyView.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {t.protected.safetyView.sections.map((section) => (
          <article
            key={section.title}
            className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs"
          >
            <h3 className="text-base font-bold text-teal-900">
              {section.title}
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
              {section.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
