import type { SafetyCategory, TransportType } from '../types/safety';
import { categoryColor } from '../lib/safety';

interface FilterBarProps {
  categories: SafetyCategory[];
  transportTypes: TransportType[];
  category: string;
  transport: string;
  onCategoryChange: (value: string) => void;
  onTransportChange: (value: string) => void;
  onReset: () => void;
}

function chipClass(isActive: boolean) {
  return [
    'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors',
    isActive
      ? 'border-teal-700/40 bg-teal-50/80 font-medium text-teal-950'
      : 'border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300 hover:text-slate-800',
  ].join(' ');
}

export default function FilterBar({
  categories,
  transportTypes,
  category,
  transport,
  onCategoryChange,
  onTransportChange,
  onReset,
}: FilterBarProps) {
  const hasActiveFilter = Boolean(category || transport);

  return (
    <div className="mt-4 space-y-3">
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Concern category</p>
        <div
          role="group"
          aria-label="Filter by concern category"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1"
        >
          <button
            type="button"
            onClick={() => onCategoryChange('')}
            aria-pressed={category === ''}
            className={chipClass(category === '')}
          >
            All concerns
          </button>
          {categories.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onCategoryChange(entry.id)}
              aria-pressed={category === entry.id}
              className={chipClass(category === entry.id)}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${categoryColor(entry.id).dot}`}
                aria-hidden="true"
              />
              {entry.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-[16rem]">
          <label htmlFor="transport-filter" className="mb-1.5 block text-xs font-medium text-slate-600">
            Transport type
          </label>
          <select
            id="transport-filter"
            value={transport}
            onChange={(event) => onTransportChange(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-white/80 px-3 text-sm text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="">All transport types</option>
            {transportTypes.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 self-start rounded-xl px-3 text-sm font-medium text-teal-800 transition-colors hover:bg-teal-50 sm:self-auto"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
