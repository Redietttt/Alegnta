import { useState } from 'react';

interface TagListFieldProps {
  id: string;
  label: string;
  helpText: string;
  presets: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  addLabel: string;
}

export function TagListField({
  id,
  label,
  helpText,
  presets,
  selected,
  onChange,
  placeholder,
  addLabel,
}: TagListFieldProps) {
  const [customValue, setCustomValue] = useState('');

  function toggleItem(item: string) {
    const exists = selected.some((v) => v.toLowerCase() === item.toLowerCase());
    if (exists) {
      onChange(selected.filter((v) => v.toLowerCase() !== item.toLowerCase()));
    } else {
      onChange([...selected, item]);
    }
  }

  function handleAddCustom() {
    const trimmed = customValue.trim();
    if (trimmed.length < 2) return;
    if (!selected.some((v) => v.toLowerCase() === trimmed.toLowerCase())) {
      onChange([...selected, trimmed]);
    }
    setCustomValue('');
  }

  return (
    <div>
      <p className="text-xs font-semibold text-stone-800 sm:text-sm">{label}</p>
      <p className="mt-0.5 text-xs text-stone-600">{helpText}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        {presets.map((preset) => {
          const active = selected.some((v) => v.toLowerCase() === preset.toLowerCase());
          return (
            <button
              key={preset}
              type="button"
              onClick={() => toggleItem(preset)}
              aria-pressed={active}
              className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-teal-300 hover:bg-teal-50'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>

      {selected.filter(
        (item) => !presets.some((preset) => preset.toLowerCase() === item.toLowerCase()),
      ).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selected
            .filter(
              (item) => !presets.some((preset) => preset.toLowerCase() === item.toLowerCase()),
            )
            .map((custom) => (
              <span
                key={custom}
                className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900"
              >
                {custom}
                <button
                  type="button"
                  onClick={() => toggleItem(custom)}
                  aria-label={`Remove ${custom}`}
                  className="text-teal-700 hover:text-teal-950"
                >
                  ×
                </button>
              </span>
            ))}
        </div>
      )}

      <div className="mt-2.5 flex gap-2">
        <input
          id={id}
          type="text"
          value={customValue}
          onChange={(event) => setCustomValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAddCustom();
            }
          }}
          placeholder={placeholder}
          className="min-h-[40px] flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-1.5 text-xs text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none sm:text-sm"
        />
        <button
          type="button"
          onClick={handleAddCustom}
          className="min-h-[40px] rounded-xl border border-teal-200 bg-teal-50 px-3.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
        >
          {addLabel}
        </button>
      </div>
    </div>
  );
}
