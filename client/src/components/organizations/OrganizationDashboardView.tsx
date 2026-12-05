import { useEffect, useState, type FormEvent } from 'react';
import type { TranslationDictionary } from '../../i18n';
import {
  createOrgService,
  deleteOrgDocument,
  deleteOrgService,
  fetchOrgDocumentBlob,
  fetchOrgMe,
  logoutOrganization,
  OrgApiError,
  updateOrgProfile,
  updateOrgService,
  uploadOrgDocument,
} from '../../lib/organizationsApi';
import type {
  OrganizationDashboardData,
  OrganizationType,
  ServiceCategory,
} from '../../types/organizations';
import { TagListField } from './TagListField';

interface OrganizationDashboardViewProps {
  t: TranslationDictionary;
  onUnauthenticated: () => void;
  onSignedOut: () => void;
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

const SERVICE_CATEGORIES: ServiceCategory[] = [
  'medical',
  'psychological',
  'legal',
  'shelter',
  'hotline',
  'womens_support',
  'counselling',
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

function statusStyle(status: string) {
  switch (status) {
    case 'verified':
      return {
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
        banner: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      };
    case 'rejected':
      return {
        badge: 'bg-rose-100 text-rose-900 border-rose-200',
        banner: 'border-rose-200 bg-rose-50 text-rose-950',
      };
    default:
      return {
        badge: 'bg-amber-100 text-amber-900 border-amber-200',
        banner: 'border-amber-200 bg-amber-50 text-amber-950',
      };
  }
}

export function OrganizationDashboardView({
  t,
  onUnauthenticated,
  onSignedOut,
}: OrganizationDashboardViewProps) {
  const copy = t.organizations.dashboard;
  const regCopy = t.organizations.register;
  const typeLabels = t.organizations.types;
  const categoryLabels = t.organizations.serviceCategories;
  const statusLabels = t.organizations.statuses;

  const [data, setData] = useState<OrganizationDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'profile' | 'services' | 'documents'>('profile');

  // Profile form state
  const [name, setName] = useState('');
  const [nameAm, setNameAm] = useState('');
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
  const [languagesSupported, setLanguagesSupported] = useState<string[]>([]);

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Service form state
  const [svcTitle, setSvcTitle] = useState('');
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>('womens_support');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcHours, setSvcHours] = useState('');
  const [svcPhone, setSvcPhone] = useState('');
  const [svcEmail, setSvcEmail] = useState('');
  const [svcPublish, setSvcPublish] = useState(false);
  const [svcSaving, setSvcSaving] = useState(false);
  const [svcError, setSvcError] = useState<string | null>(null);

  // Document upload state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docLabel, setDocLabel] = useState('');
  const [docUploading, setDocUploading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  function hydrateProfile(next: OrganizationDashboardData) {
    setData(next);
    const org = next.organization;
    setName(org.name);
    setNameAm(org.nameAm ?? '');
    setOrganizationType(org.organizationType);
    setRegistrationInfo(org.registrationInfo ?? '');
    setDescription(org.description);
    setRegion(org.region);
    setCity(org.city);
    setPhysicalAddress(org.physicalAddress);
    setContactEmail(org.contactEmail);
    setContactPhone(org.contactPhone);
    setWebsiteOrSocial(org.websiteOrSocial ?? '');
    setServicesOffered(org.servicesOffered);
    setLanguagesSupported(org.languagesSupported);
    setSvcPublish(org.verificationStatus === 'verified');
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchOrgMe()
      .then((next) => {
        if (active) {
          hydrateProfile(next);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoading(false);
        if (err instanceof OrgApiError && err.status === 401) {
          onUnauthenticated();
        }
      });

    return () => {
      active = false;
    };
  }, [onUnauthenticated]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileNotice(null);
    setProfileError(null);
    setProfileSaving(true);

    try {
      const updatedOrg = await updateOrgProfile({
        organizationName: name.trim(),
        organizationNameAm: nameAm.trim() || null,
        organizationType,
        registrationInfo: registrationInfo.trim() || null,
        description: description.trim(),
        region: region.trim(),
        city: city.trim(),
        physicalAddress: physicalAddress.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        websiteOrSocial: websiteOrSocial.trim() || null,
        servicesOffered,
        languagesSupported,
      });
      setData((prev) => (prev ? { ...prev, organization: updatedOrg } : prev));
      setProfileNotice(copy.profileSaved);
    } catch (err) {
      if (err instanceof OrgApiError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      setProfileError(regCopy.errors.invalidFields);
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleAddService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    setSvcError(null);
    setSvcSaving(true);

    try {
      const created = await createOrgService({
        title: svcTitle.trim(),
        category: svcCategory,
        description: svcDescription.trim(),
        availabilityHours: svcHours.trim() || undefined,
        contactPhone: svcPhone.trim() || undefined,
        contactEmail: svcEmail.trim() || undefined,
        languages: data.organization.languagesSupported,
        isPublished: data.organization.verificationStatus === 'verified' ? svcPublish : false,
      });
      setData((prev) => (prev ? { ...prev, services: [created, ...prev.services] } : prev));
      setSvcTitle('');
      setSvcDescription('');
      setSvcHours('');
      setSvcPhone('');
      setSvcEmail('');
    } catch (err) {
      if (err instanceof OrgApiError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      setSvcError(regCopy.errors.invalidFields);
    } finally {
      setSvcSaving(false);
    }
  }

  async function handleTogglePublish(serviceId: string, nextPublished: boolean) {
    setSvcError(null);
    try {
      const updated = await updateOrgService(serviceId, { isPublished: nextPublished });
      setData((prev) =>
        prev
          ? {
              ...prev,
              services: prev.services.map((item) => (item.id === serviceId ? updated : item)),
            }
          : prev,
      );
    } catch (err) {
      if (err instanceof OrgApiError && err.status === 403) {
        setSvcError(copy.publishLockedNotice);
      } else {
        setSvcError(regCopy.errors.network);
      }
    }
  }

  async function handleDeleteService(serviceId: string) {
    try {
      await deleteOrgService(serviceId);
      setData((prev) =>
        prev
          ? { ...prev, services: prev.services.filter((item) => item.id !== serviceId) }
          : prev,
      );
    } catch {
      setSvcError(regCopy.errors.network);
    }
  }

  async function handleUploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!docFile) return;
    setDocError(null);
    setDocUploading(true);

    try {
      const uploaded = await uploadOrgDocument(docFile, docLabel);
      setData((prev) => (prev ? { ...prev, documents: [uploaded, ...prev.documents] } : prev));
      setDocFile(null);
      setDocLabel('');
    } catch {
      setDocError(regCopy.errors.invalidFields);
    } finally {
      setDocUploading(false);
    }
  }

  async function handleDownloadDocument(docId: string, filename: string) {
    try {
      const blob = await fetchOrgDocumentBlob(docId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDocError(regCopy.errors.network);
    }
  }

  async function handleDeleteDocument(docId: string) {
    try {
      await deleteOrgDocument(docId);
      setData((prev) =>
        prev
          ? { ...prev, documents: prev.documents.filter((item) => item.id !== docId) }
          : prev,
      );
    } catch {
      setDocError(regCopy.errors.network);
    }
  }

  async function handleSignOut() {
    await logoutOrganization().catch(() => {});
    onSignedOut();
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-teal-100 bg-white p-6 text-sm text-stone-600">
        {copy.loading}
      </section>
    );
  }

  if (!data) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <p className="font-bold">{copy.authRequiredTitle}</p>
        <p className="mt-1 text-xs">{copy.authRequiredBody}</p>
      </section>
    );
  }

  const org = data.organization;
  const isVerified = org.verificationStatus === 'verified';
  const styles = statusStyle(org.verificationStatus);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-stone-900 sm:text-xl">{org.name}</h1>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles.badge}`}
              >
                {statusLabels[org.verificationStatus]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {typeLabels[org.organizationType]} · {org.accountEmail}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            {copy.signOut}
          </button>
        </div>

        <div role="status" className={`mt-4 rounded-xl border px-4 py-3 text-xs leading-relaxed sm:text-sm ${styles.banner}`}>
          <p>{copy.statusBanners[org.verificationStatus]}</p>
          {org.verificationNotes && (
            <p className="mt-2 border-t border-current/20 pt-2 font-medium">
              <strong>{copy.adminNotesLabel}: </strong>
              {org.verificationNotes}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
          {(['profile', 'services', 'documents'] as const).map((tabId) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setTab(tabId)}
              aria-pressed={tab === tabId}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition sm:text-sm ${
                tab === tabId
                  ? 'bg-teal-700 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-teal-50 hover:text-teal-900'
              }`}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>
      </div>

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dash-name" className="block text-xs font-semibold text-stone-800">
                {regCopy.nameLabel}
              </label>
              <input
                id="dash-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="dash-name-am" className="block text-xs font-semibold text-stone-800">
                {regCopy.nameAmLabel}
              </label>
              <input
                id="dash-name-am"
                type="text"
                value={nameAm}
                onChange={(e) => setNameAm(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="dash-type" className="block text-xs font-semibold text-stone-800">
                {regCopy.typeLabel}
              </label>
              <select
                id="dash-type"
                value={organizationType}
                onChange={(e) => setOrganizationType(e.target.value as OrganizationType)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              >
                {ORG_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {typeLabels[type]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dash-reg-info" className="block text-xs font-semibold text-stone-800">
                {regCopy.registrationInfoLabel}
              </label>
              <input
                id="dash-reg-info"
                type="text"
                value={registrationInfo}
                onChange={(e) => setRegistrationInfo(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dash-desc" className="block text-xs font-semibold text-stone-800">
              {regCopy.descriptionLabel}
            </label>
            <textarea
              id="dash-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="dash-region" className="block text-xs font-semibold text-stone-800">
                {regCopy.regionLabel}
              </label>
              <input
                id="dash-region"
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="dash-city" className="block text-xs font-semibold text-stone-800">
                {regCopy.cityLabel}
              </label>
              <input
                id="dash-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="dash-address" className="block text-xs font-semibold text-stone-800">
                {regCopy.addressLabel}
              </label>
              <input
                id="dash-address"
                type="text"
                required
                value={physicalAddress}
                onChange={(e) => setPhysicalAddress(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="dash-contact-email"
                className="block text-xs font-semibold text-stone-800"
              >
                {regCopy.contactEmailLabel}
              </label>
              <input
                id="dash-contact-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="dash-contact-phone"
                className="block text-xs font-semibold text-stone-800"
              >
                {regCopy.contactPhoneLabel}
              </label>
              <input
                id="dash-contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="dash-website" className="block text-xs font-semibold text-stone-800">
                {regCopy.websiteLabel}
              </label>
              <input
                id="dash-website"
                type="url"
                value={websiteOrSocial}
                onChange={(e) => setWebsiteOrSocial(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>
          </div>

          <TagListField
            id="dash-custom-service"
            label={regCopy.servicesLabel}
            helpText={regCopy.servicesHelp}
            presets={SERVICE_PRESETS}
            selected={servicesOffered}
            onChange={setServicesOffered}
            placeholder={regCopy.customServicePlaceholder}
            addLabel={regCopy.addButton}
          />

          <TagListField
            id="dash-custom-language"
            label={regCopy.languagesLabel}
            helpText={regCopy.languagesHelp}
            presets={LANGUAGE_PRESETS}
            selected={languagesSupported}
            onChange={setLanguagesSupported}
            placeholder={regCopy.customLanguagePlaceholder}
            addLabel={regCopy.addButton}
          />

          {profileError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {profileError}
            </p>
          )}
          {profileNotice && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              {profileNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={profileSaving}
            className="min-h-[44px] rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {profileSaving ? copy.profileSaving : copy.profileSave}
          </button>
        </form>
      )}

      {tab === 'services' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-bold text-stone-900">{copy.servicesSectionTitle}</h2>
            {!isVerified && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                {copy.publishLockedNotice}
              </p>
            )}

            <form onSubmit={handleAddService} className="mt-4 space-y-3 rounded-xl border border-stone-200 p-4">
              <h3 className="text-sm font-bold text-stone-900">{copy.addServiceTitle}</h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="svc-title" className="block text-xs font-semibold text-stone-800">
                    {copy.serviceTitleLabel} *
                  </label>
                  <input
                    id="svc-title"
                    type="text"
                    required
                    value={svcTitle}
                    onChange={(e) => setSvcTitle(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-cat" className="block text-xs font-semibold text-stone-800">
                    {copy.serviceCategoryLabel} *
                  </label>
                  <select
                    id="svc-cat"
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value as ServiceCategory)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {categoryLabels[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="svc-desc" className="block text-xs font-semibold text-stone-800">
                  {copy.serviceDescriptionLabel} *
                </label>
                <textarea
                  id="svc-desc"
                  required
                  minLength={5}
                  rows={2}
                  value={svcDescription}
                  onChange={(e) => setSvcDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="svc-hours" className="block text-xs font-semibold text-stone-800">
                    {copy.serviceHoursLabel}
                  </label>
                  <input
                    id="svc-hours"
                    type="text"
                    value={svcHours}
                    onChange={(e) => setSvcHours(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-phone" className="block text-xs font-semibold text-stone-800">
                    {copy.servicePhoneLabel}
                  </label>
                  <input
                    id="svc-phone"
                    type="tel"
                    value={svcPhone}
                    onChange={(e) => setSvcPhone(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svc-email" className="block text-xs font-semibold text-stone-800">
                    {copy.serviceEmailLabel}
                  </label>
                  <input
                    id="svc-email"
                    type="email"
                    value={svcEmail}
                    onChange={(e) => setSvcEmail(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
                <input
                  type="checkbox"
                  disabled={!isVerified}
                  checked={isVerified && svcPublish}
                  onChange={(e) => setSvcPublish(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 text-teal-700"
                />
                <span>{copy.servicePublishLabel}</span>
              </label>

              {svcError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
                  {svcError}
                </p>
              )}

              <button
                type="submit"
                disabled={svcSaving}
                className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 sm:text-sm"
              >
                {svcSaving ? copy.addingService : copy.addServiceSubmit}
              </button>
            </form>

            <div className="mt-4 space-y-2.5">
              {data.services.length === 0 ? (
                <p className="text-xs text-stone-500">{copy.noServices}</p>
              ) : (
                data.services.map((svc) => (
                  <div
                    key={svc.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-stone-200 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-stone-900">{svc.title}</p>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                          {categoryLabels[svc.category]}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            svc.isPublished
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {svc.isPublished ? copy.publishedBadge : copy.draftBadge}
                        </span>
                      </div>
                      <p className="text-xs text-stone-700">{svc.description}</p>
                      {(svc.availabilityHours || svc.contactPhone || svc.contactEmail) && (
                        <p className="text-[11px] text-stone-500">
                          {[svc.availabilityHours, svc.contactPhone, svc.contactEmail]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isVerified && !svc.isPublished}
                        onClick={() => void handleTogglePublish(svc.id, !svc.isPublished)}
                        className="min-h-[36px] rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {svc.isPublished ? copy.unpublishToggle : copy.publishToggle}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteService(svc.id)}
                        className="min-h-[36px] rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        {copy.deleteService}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'documents' && (
        <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-stone-900">{copy.documentsSectionTitle}</h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">{copy.documentsProtectedNote}</p>

          <form onSubmit={handleUploadDocument} className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-stone-200 p-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor="dash-doc-label" className="block text-xs font-semibold text-stone-800">
                {regCopy.documentLabelInput}
              </label>
              <input
                id="dash-doc-label"
                type="text"
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                placeholder={regCopy.documentLabelPlaceholder}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="dash-doc-file" className="block text-xs font-semibold text-stone-800">
                {regCopy.documentsTitle}
              </label>
              <input
                id="dash-doc-file"
                type="file"
                required
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={docUploading || !docFile}
              className="min-h-[42px] rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 sm:text-sm"
            >
              {docUploading ? copy.uploadingDoc : copy.uploadDocButton}
            </button>
          </form>

          {docError && (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
              {docError}
            </p>
          )}

          <div className="mt-4 space-y-2">
            {data.documents.length === 0 ? (
              <p className="text-xs text-stone-500">{copy.noDocuments}</p>
            ) : (
              data.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-bold text-stone-900 sm:text-sm">
                      {doc.documentLabel ? `${doc.documentLabel} — ` : ''}
                      {doc.originalFilename}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {doc.mimeType} · {Math.max(1, Math.round(doc.fileSize / 1024))} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDownloadDocument(doc.id, doc.originalFilename)}
                      className="min-h-[36px] rounded-lg border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                    >
                      {copy.downloadDoc}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDocument(doc.id)}
                      className="min-h-[36px] rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                    >
                      {copy.deleteDoc}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
