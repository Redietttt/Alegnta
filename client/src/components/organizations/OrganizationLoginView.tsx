import { useState, type FormEvent } from 'react';
import type { TranslationDictionary } from '../../i18n';
import { loginOrganization, OrgApiError } from '../../lib/organizationsApi';
import type { OrganizationProfile } from '../../types/organizations';

interface OrganizationLoginViewProps {
  t: TranslationDictionary;
  onLoggedIn: (org: OrganizationProfile) => void;
  onGoToRegister: () => void;
}

export function OrganizationLoginView({
  t,
  onLoggedIn,
  onGoToRegister,
}: OrganizationLoginViewProps) {
  const copy = t.organizations.login;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const org = await loginOrganization(email.trim(), password);
      onLoggedIn(org);
    } catch (err) {
      if (err instanceof OrgApiError) {
        if (err.status === 429) {
          setError(copy.errors.tooMany);
        } else if (err.status === 400 || err.status === 401) {
          setError(copy.errors.invalid);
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
    <section className="mx-auto max-w-md rounded-2xl border border-teal-100 bg-white p-6 shadow-xs sm:p-7">
      <h1 className="text-lg font-bold text-stone-900 sm:text-xl">{copy.title}</h1>
      <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">{copy.subtitle}</p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="org-login-email" className="block text-xs font-semibold text-stone-800">
            {copy.emailLabel}
          </label>
          <input
            id="org-login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="org-login-password"
            className="block text-xs font-semibold text-stone-800"
          >
            {copy.passwordLabel}
          </label>
          <input
            id="org-login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 focus:border-teal-500 focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {submitting ? copy.submitting : copy.submit}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-stone-600">
        {copy.noAccount}{' '}
        <button
          type="button"
          onClick={onGoToRegister}
          className="font-semibold text-teal-800 underline hover:text-teal-950"
        >
          {copy.registerLink}
        </button>
      </p>
    </section>
  );
}
