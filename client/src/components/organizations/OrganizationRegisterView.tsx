import { useState, type FormEvent } from 'react';
import type { TranslationDictionary } from '../../i18n';
import {
  OrgApiError,
  registerOrganization,
  uploadOrgDocument,
} from '../../lib/organizationsApi';
import type { OrganizationProfile, OrganizationType } from '../../types/organizations';
import { TagListField } from './TagListField';

interface OrganizationRegisterViewProps {
  t: TranslationDictionary;
  onRegistered: (org: OrganizationProfile) => void;
  onGoToLogin: () => void;
}

const ORG_TYPES: OrganizationType[] = [
  'womens_support',
  'charity',
  'ngo',
  'legal_aid',
  'healthcare',
  'counselling',
  'shelter',
  'hotline',
  'other',
];

const SERVICE_PRESETS = [
  'Emergency medical care',
  'Psychological counselling',
  'Legal aid & representation',
  'Safe shelter',
  '24/7 helpline',
  'Case management',
  'Community outreach',
];

const LANGUAGE_PRESETS = [
  'Amharic',
  'Afaan Oromo',
  'Tigrigna',
  'Somali',
  'Sidama',
  'English',
];

export function OrganizationRegisterView({
  t,
  onRegistered,
  onGoToLogin,
}: OrganizationRegisterViewProps) {
  const copy = t.organizations.register;
  const typeLabels = t.organizations.types;

  const [organizationName, setOrganizationName] = useState('');
  const [organizationNameAm, setOrganizationNameAm] = useState('');
  const [organizationType, setOrganizationType] = useState<OrganizationType>('womens_support');
  const [registrationInfo, setRegistrationInfo] = useState('');
  const [description, setDescription] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteOrSocial, setWebsiteOrSocial] = useState('');
  const [servicesOffered, setServicesOffered] = useState<string[]>([]);
  const [languagesSupported, setLanguagesSupported] = useState<string[]>(['Amharic']);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docLabel, setDocLabel] = useState('');

  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (servicesOffered.length === 0) {
      setError(copy.errors.servicesRequired);
      return;
    }
    if (languagesSupported.length === 0) {
      setError(copy.errors.languagesRequired);
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError(copy.errors.passwordWeak);
      return;
    }
    if (password !== confirmPassword) {
      setError(copy.errors.passwordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      const org = await registerOrganization({
        accountEmail: accountEmail.trim(),
        password,
        organizationName: organizationName.trim(),
        organizationNameAm: organizationNameAm.trim() || undefined,
        organizationType,
        registrationInfo: registrationInfo.trim() || undefined,
        description: description.trim(),
        region: region.trim(),
        city: city.trim(),
        physicalAddress: physicalAddress.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        websiteOrSocial: websiteOrSocial.trim() || undefined,
        servicesOffered,
        languagesSupported,
      });

      if (docFile) {
        try {
          await uploadOrgDocument(docFile, docLabel);
        } catch {
          // Account is already created; the org can retry document upload inside the dashboard.
        }
      }

      onRegistered(org);
    } catch (err) {
      if (err instanceof OrgApiError) {
        if (err.status === 409 || err.code === 'email_already_registered') {
          setError(copy.errors.emailTaken);
        } else if (err.status === 400) {
          setError(copy.errors.invalidFields);
        } else {
          setError(copy.errors.network);
        }
      } else {
        setError(copy.errors.network);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-7">
      <h1 className="text-lg font-bold text-stone-900 sm:text-xl">{copy.title}</h1>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-stone-600 sm:text-sm">
        {copy.subtitle}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <fieldset className="space-y-4 rounded-xl border border-stone-200 p-4 sm:p-5">
          <legend className="px-2 text-sm font-bold text-teal-900">{copy.orgDetailsTitle}</legend>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-name" className="block text-xs font-semibold text-stone-800">
                {copy.nameLabel} *
              </label>
              <input
                id="org-name"
                type="text"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-name-am" className="block text-xs font-semibold text-stone-800">
                {copy.nameAmLabel}
              </label>
              <input
                id="org-name-am"
                type="text"
                value={organizationNameAm}
                onChange={(e) => setOrganizationNameAm(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="org-type" className="block text-xs font-semibold text-stone-800">
              {copy.typeLabel} *
            </label>
            <select
              id="org-type"
              value={organizationType}
              onChange={(e) => setOrganizationType(e.target.value as OrganizationType)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            >
              {ORG_TYPES.map((type) => (
                <option key={type} value={type}>
                  {typeLabels[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="org-reg-info" className="block text-xs font-semibold text-stone-800">
              {copy.registrationInfoLabel}
            </label>
            <p className="mt-0.5 text-xs text-stone-600">{copy.registrationInfoHelp}</p>
            <input
              id="org-reg-info"
              type="text"
              value={registrationInfo}
              onChange={(e) => setRegistrationInfo(e.target.value)}
              placeholder={copy.registrationInfoPlaceholder}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="org-description" className="block text-xs font-semibold text-stone-800">
              {copy.descriptionLabel} *
            </label>
            <textarea
              id="org-description"
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.descriptionPlaceholder}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-xl border border-stone-200 p-4 sm:p-5">
          <legend className="px-2 text-sm font-bold text-teal-900">{copy.locationTitle}</legend>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-region" className="block text-xs font-semibold text-stone-800">
                {copy.regionLabel} *
              </label>
              <input
                id="org-region"
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-city" className="block text-xs font-semibold text-stone-800">
                {copy.cityLabel} *
              </label>
              <input
                id="org-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="org-address" className="block text-xs font-semibold text-stone-800">
              {copy.addressLabel} *
            </label>
            <input
              id="org-address"
              type="text"
              required
              value={physicalAddress}
              onChange={(e) => setPhysicalAddress(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="org-contact-email"
                className="block text-xs font-semibold text-stone-800"
              >
                {copy.contactEmailLabel} *
              </label>
              <input
                id="org-contact-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="org-contact-phone"
                className="block text-xs font-semibold text-stone-800"
              >
                {copy.contactPhoneLabel} *
              </label>
              <input
                id="org-contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="org-website" className="block text-xs font-semibold text-stone-800">
              {copy.websiteLabel}
            </label>
            <input
              id="org-website"
              type="url"
              value={websiteOrSocial}
              onChange={(e) => setWebsiteOrSocial(e.target.value)}
              placeholder={copy.websitePlaceholder}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-5 rounded-xl border border-stone-200 p-4 sm:p-5">
          <legend className="px-2 text-sm font-bold text-teal-900">
            {copy.servicesAndLanguagesTitle}
          </legend>

          <TagListField
            id="org-custom-service"
            label={`${copy.servicesLabel} *`}
            helpText={copy.servicesHelp}
            presets={SERVICE_PRESETS}
            selected={servicesOffered}
            onChange={setServicesOffered}
            placeholder={copy.customServicePlaceholder}
            addLabel={copy.addButton}
          />

          <TagListField
            id="org-custom-language"
            label={`${copy.languagesLabel} *`}
            helpText={copy.languagesHelp}
            presets={LANGUAGE_PRESETS}
            selected={languagesSupported}
            onChange={setLanguagesSupported}
            placeholder={copy.customLanguagePlaceholder}
            addLabel={copy.addButton}
          />
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border border-stone-200 p-4 sm:p-5">
          <legend className="px-2 text-sm font-bold text-teal-900">{copy.documentsTitle}</legend>
          <p className="text-xs leading-relaxed text-stone-600">{copy.documentsHelp}</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="org-doc-label" className="block text-xs font-semibold text-stone-800">
                {copy.documentLabelInput}
              </label>
              <input
                id="org-doc-label"
                type="text"
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                placeholder={copy.documentLabelPlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="org-doc-file" className="block text-xs font-semibold text-stone-800">
                {copy.documentsTitle}
              </label>
              <input
                id="org-doc-file"
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs text-stone-700"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-xl border border-stone-200 p-4 sm:p-5">
          <legend className="px-2 text-sm font-bold text-teal-900">{copy.accountTitle}</legend>

          <div>
            <label htmlFor="org-account-email" className="block text-xs font-semibold text-stone-800">
              {copy.accountEmailLabel} *
            </label>
            <p className="mt-0.5 text-xs text-stone-600">{copy.accountEmailHelp}</p>
            <input
              id="org-account-email"
              type="email"
              required
              autoComplete="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-password" className="block text-xs font-semibold text-stone-800">
                {copy.passwordLabel} *
              </label>
              <p className="mt-0.5 text-xs text-stone-600">{copy.passwordHelp}</p>
              <input
                id="org-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="org-confirm-password"
                className="block text-xs font-semibold text-stone-800"
              >
                {copy.confirmPasswordLabel} *
              </label>
              <p className="mt-0.5 text-xs text-transparent select-none">.</p>
              <input
                id="org-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </fieldset>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 sm:text-sm"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? copy.submitting : copy.submit}
          </button>

          <p className="text-xs text-stone-600">
            {copy.haveAccount}{' '}
            <button
              type="button"
              onClick={onGoToLogin}
              className="font-semibold text-teal-800 underline hover:text-teal-950"
            >
              {copy.signInLink}
            </button>
          </p>
        </div>
      </form>
    </section>
  );
}
