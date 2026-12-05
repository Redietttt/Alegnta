import type { TranslationDictionary } from '../i18n';

interface CycleInfoSectionProps {
  t: TranslationDictionary;
}

export function CycleInfoSection({ t }: CycleInfoSectionProps) {
  return (
    <section className="rounded-2xl border border-rose-100 bg-white p-5 shadow-xs sm:p-6">
      <div className="mb-4">
        <h2 className="text-base font-bold text-stone-900 sm:text-lg">
          {t.info.title}
        </h2>
        <p className="text-xs text-stone-500 sm:text-sm">{t.info.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {t.info.cards.map((card) => (
          <article
            key={card.title}
            className="rounded-xl border border-stone-100 bg-[#fffaf9] p-4"
          >
            <h3 className="text-sm font-semibold text-stone-900">
              {card.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600 sm:text-sm">
              {card.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
