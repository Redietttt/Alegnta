import type { TranslationDictionary } from '../../i18n';
import {
  JOURNEY_TRANSPORT_MODES,
  VEHICLE_COLORS,
  type JourneyFingerprintInput,
  type JourneyTransportMode,
  type VehicleColor,
} from '../../types/incident';

const JOURNEY_TEXT_MAX = 160;
const VEHICLE_DESCRIPTION_MAX = 300;
const REGISTRATION_MAX = 20;
const PLATE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/;

const fieldClasses =
  'mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-teal-500 focus:outline-none';

const labelClasses = 'block text-xs font-semibold text-stone-700 sm:text-sm';

export interface JourneyDraft {
  transportMode: JourneyTransportMode | '';
  routeOrDestination: string;
  boardingLocation: string;
  dropOffLocation: string;
  journeyMinutes: string;
  vehicleColor: VehicleColor | '';
  vehicleDescription: string;
  registrationNumber: string;
}

export type JourneyErrorKey =
  | 'journeyModeRequired'
  | 'journeyMinutesInvalid'
  | 'journeyRegistrationInvalid';

export function createEmptyJourney(): JourneyDraft {
  return {
    transportMode: '',
    routeOrDestination: '',
    boardingLocation: '',
    dropOffLocation: '',
    journeyMinutes: '',
    vehicleColor: '',
    vehicleDescription: '',
    registrationNumber: '',
  };
}

/** Client-side checks mirroring the server, so mistakes are caught before sending. */
export function validateJourney(draft: JourneyDraft): JourneyErrorKey | null {
  if (!draft.transportMode) return 'journeyModeRequired';

  const minutes = draft.journeyMinutes.trim();
  if (minutes !== '') {
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1 || value > 360) return 'journeyMinutesInvalid';
  }

  const plate = draft.registrationNumber.trim();
  if (plate !== '' && !PLATE_PATTERN.test(plate)) return 'journeyRegistrationInvalid';

  return null;
}

/** Empty fields are omitted rather than sent as empty strings. */
export function toJourneyPayload(draft: JourneyDraft): JourneyFingerprintInput | undefined {
  if (!draft.transportMode) return undefined;

  const payload: JourneyFingerprintInput = { transportMode: draft.transportMode };

  const route = draft.routeOrDestination.trim();
  if (route) payload.routeOrDestination = route;
  const boarding = draft.boardingLocation.trim();
  if (boarding) payload.boardingLocation = boarding;
  const dropOff = draft.dropOffLocation.trim();
  if (dropOff) payload.dropOffLocation = dropOff;
  if (draft.journeyMinutes.trim() !== '') payload.journeyMinutes = Number(draft.journeyMinutes);
  if (draft.vehicleColor) payload.vehicleColor = draft.vehicleColor;
  const description = draft.vehicleDescription.trim();
  if (description) payload.vehicleDescription = description;
  const plate = draft.registrationNumber.trim();
  if (plate) payload.registrationNumber = plate;

  return payload;
}

interface JourneyFingerprintFieldsProps {
  value: JourneyDraft;
  onChange: (next: JourneyDraft) => void;
  t: TranslationDictionary;
}

export function JourneyFingerprintFields({ value, onChange, t }: JourneyFingerprintFieldsProps) {
  const j = t.protected.reportView.journey;

  function update<K extends keyof JourneyDraft>(key: K, next: JourneyDraft[K]) {
    onChange({ ...value, [key]: next });
  }

  return (
    <section
      aria-labelledby="journey-fingerprint-heading"
      className="rounded-2xl border border-teal-100 bg-white p-4 sm:p-5"
    >
      <h3 id="journey-fingerprint-heading" className="text-sm font-bold text-stone-900 sm:text-base">
        {j.title}
      </h3>
      <p className="mt-1 text-[11px] leading-relaxed text-stone-600 sm:text-xs">{j.intro}</p>

      <fieldset className="mt-4 border-0 p-0">
        <legend className={`${labelClasses} p-0`}>{j.transportLabel}</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {JOURNEY_TRANSPORT_MODES.map((code) => {
            const active = value.transportMode === code;
            return (
              <label
                key={code}
                className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition focus-within:ring-2 focus-within:ring-teal-500/40 sm:text-sm ${
                  active
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-teal-50'
                }`}
              >
                <input
                  type="radio"
                  name="journey-transport"
                  value={code}
                  checked={active}
                  onChange={() => update('transportMode', code)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                    active ? 'border-white bg-white' : 'border-stone-300 bg-white'
                  }`}
                >
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-700" />}
                </span>
                <span>{j.transports[code]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="journey-route" className={labelClasses}>
            {j.routeLabel}
          </label>
          <input
            id="journey-route"
            type="text"
            maxLength={JOURNEY_TEXT_MAX}
            autoComplete="off"
            value={value.routeOrDestination}
            onChange={(event) => update('routeOrDestination', event.target.value)}
            placeholder={j.routePlaceholder}
            className={fieldClasses}
          />
        </div>

        <div>
          <label htmlFor="journey-boarding" className={labelClasses}>
            {j.boardingLabel}
          </label>
          <input
            id="journey-boarding"
            type="text"
            maxLength={JOURNEY_TEXT_MAX}
            autoComplete="off"
            value={value.boardingLocation}
            onChange={(event) => update('boardingLocation', event.target.value)}
            placeholder={j.boardingPlaceholder}
            className={fieldClasses}
          />
        </div>

        <div>
          <label htmlFor="journey-drop-off" className={labelClasses}>
            {j.dropOffLabel}
          </label>
          <input
            id="journey-drop-off"
            type="text"
            maxLength={JOURNEY_TEXT_MAX}
            autoComplete="off"
            value={value.dropOffLocation}
            onChange={(event) => update('dropOffLocation', event.target.value)}
            placeholder={j.dropOffPlaceholder}
            className={fieldClasses}
          />
        </div>

        <div>
          <label htmlFor="journey-minutes" className={labelClasses}>
            {j.minutesLabel}
          </label>
          <input
            id="journey-minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={360}
            step={1}
            value={value.journeyMinutes}
            onChange={(event) => update('journeyMinutes', event.target.value)}
            aria-describedby="journey-minutes-help"
            className={fieldClasses}
          />
          <p id="journey-minutes-help" className="mt-1.5 text-[11px] text-stone-500">
            {j.minutesHelp}
          </p>
        </div>

        <div>
          <label htmlFor="journey-color" className={labelClasses}>
            {j.colorLabel}
          </label>
          <select
            id="journey-color"
            value={value.vehicleColor}
            onChange={(event) => update('vehicleColor', event.target.value as VehicleColor | '')}
            className={fieldClasses}
          >
            <option value="">{t.protected.reportView.unspecified}</option>
            {VEHICLE_COLORS.map((color) => (
              <option key={color} value={color}>
                {j.colors[color]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="journey-registration" className={labelClasses}>
            {j.registrationLabel}
          </label>
          <input
            id="journey-registration"
            type="text"
            maxLength={REGISTRATION_MAX}
            autoComplete="off"
            spellCheck={false}
            value={value.registrationNumber}
            onChange={(event) => update('registrationNumber', event.target.value)}
            placeholder={j.registrationPlaceholder}
            aria-describedby="journey-registration-help"
            className={`${fieldClasses} font-mono uppercase tracking-wide`}
          />
          <p id="journey-registration-help" className="mt-1.5 text-[11px] leading-relaxed text-stone-500">
            {j.registrationHelp}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="journey-description" className={labelClasses}>
          {j.descriptionLabel}
        </label>
        <textarea
          id="journey-description"
          rows={2}
          maxLength={VEHICLE_DESCRIPTION_MAX}
          value={value.vehicleDescription}
          onChange={(event) => update('vehicleDescription', event.target.value)}
          placeholder={j.descriptionPlaceholder}
          className={`${fieldClasses} resize-y leading-relaxed`}
        />
      </div>

      <div className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-3">
        <p className="text-[11px] leading-relaxed text-stone-700 sm:text-xs">{j.reassurance}</p>
        <p className="text-[11px] leading-relaxed text-stone-600">{j.privacyNote}</p>
      </div>
    </section>
  );
}
