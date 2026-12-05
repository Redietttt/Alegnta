import { useEffect, useRef, useState } from 'react';

type Category =
  | 'emergency_assistance'
  | 'temporary_accommodation'
  | 'medical_support'
  | 'education_scholarships'
  | 'skills_employment'
  | 'womens_empowerment';

interface Campaign {
  id: string;
  title: string;
  category: Category;
  description: string;
  goalAmount: number;
  amountRaised: number;
  simulatedAmount: number;
  donationCount: number;
  organizationName: string;
  status: string;
}

interface Donor {
  id: string;
  email: string;
  displayName: string;
  donorType: 'individual' | 'organization';
}

interface Donation {
  id: string;
  campaignId: string;
  campaignTitle: string;
  organizationName: string;
  amount: number;
  currency: string;
  status: 'simulated' | 'pending' | 'completed' | 'failed';
  createdAt: string;
}

const CATEGORY_LABELS: Record<Category, string> = {
  emergency_assistance: 'Emergency financial assistance',
  temporary_accommodation: 'Temporary accommodation',
  medical_support: 'Medical support',
  education_scholarships: 'Education and scholarships',
  skills_employment: 'Skills training and employment support',
  womens_empowerment: "Women's empowerment",
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Request failed');
  return body as T;
}

function birr(value: number) {
  return new Intl.NumberFormat('en-ET', { maximumFractionDigits: 0 }).format(value);
}

export function DonorPortal() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [donor, setDonor] = useState<Donor | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [selected, setSelected] = useState<Campaign | null>(null);
  const [view, setView] = useState<'campaigns' | 'dashboard'>('campaigns');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [donorType, setDonorType] = useState<'individual' | 'organization'>('individual');
  const [contactPhone, setContactPhone] = useState('');
  const [amount, setAmount] = useState('100');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const idempotencyKey = useRef<string | null>(null);

  async function loadCampaigns() {
    const data = await request<{ campaigns: Campaign[] }>('/api/charity/campaigns');
    setCampaigns(data.campaigns);
  }

  async function loadDashboard() {
    const data = await request<{ donor: Donor; donations: Donation[] }>('/api/donors/me');
    setDonor(data.donor);
    setDonations(data.donations);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      request<{ campaigns: Campaign[] }>('/api/charity/campaigns'),
      request<{ donor: Donor; donations: Donation[] }>('/api/donors/me').catch(() => null),
    ])
      .then(([campaignData, dashboardData]) => {
        if (!active) return;
        setCampaigns(campaignData.campaigns);
        if (dashboardData) {
          setDonor(dashboardData.donor);
          setDonations(dashboardData.donations);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load campaigns');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const path = authMode === 'register' ? '/api/donors/register' : '/api/donors/login';
      await request(path, {
        method: 'POST',
        body: JSON.stringify(
          authMode === 'register'
            ? { email, password, displayName, donorType, contactPhone }
            : { email, password },
        ),
      });
      await loadDashboard();
      setPassword('');
      setView(selected ? 'campaigns' : 'dashboard');
      setNotice('You are signed in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.replaceAll('_', ' ') : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  }

  async function handleDonation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (!donor) {
      setAuthMode('login');
      setView('dashboard');
      setError('Sign in or register to continue with a demo contribution.');
      return;
    }
    const value = Number(amount);
    if (!Number.isSafeInteger(value) || value < 1) {
      setError('Enter a whole-number amount in ETB.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    idempotencyKey.current ??= crypto.randomUUID();
    try {
      await request('/api/charity/donations', {
        method: 'POST',
        body: JSON.stringify({
          campaignId: selected.id,
          amount: value,
          idempotencyKey: idempotencyKey.current,
        }),
      });
      idempotencyKey.current = null;
      setNotice('Demo contribution recorded. No payment was made.');
      await Promise.all([loadCampaigns(), loadDashboard()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.replaceAll('_', ' ') : 'Contribution failed');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await request('/api/donors/logout', { method: 'POST' });
      setDonor(null);
      setDonations([]);
      setView('campaigns');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign out');
    }
  }

  return (
    <div className="min-h-screen bg-[#fff8f7] text-stone-800">
      <header className="border-b border-rose-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-700">Alengta giving</p>
            <h1 className="text-xl font-bold text-stone-900">Support women-led change</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-rose-50" onClick={() => setView('campaigns')}>Campaigns</button>
            {donor ? (
              <>
                <button className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-rose-50" onClick={() => setView('dashboard')}>My dashboard</button>
                <button className="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold" onClick={() => void signOut()}>Sign out</button>
              </>
            ) : (
              <button className="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold" onClick={() => setView('dashboard')}>Donor sign in</button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Hackathon demo:</strong> contributions are simulated records only. No money is transferred and no card or banking details are collected.
        </div>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

        {view === 'dashboard' ? (
          donor ? (
            <section className="space-y-5">
              <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
                <p className="text-sm text-stone-500">Donor dashboard</p>
                <h2 className="text-2xl font-bold">{donor.displayName}</h2>
                <p className="text-sm text-stone-600">{donor.email} · {donor.donorType}</p>
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
                <h2 className="mb-4 text-lg font-bold">Donation history</h2>
                {donations.length ? (
                  <div className="divide-y divide-stone-100">
                    {donations.map((donation) => (
                      <div key={donation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-semibold">{donation.campaignTitle}</p>
                          <p className="text-sm text-stone-500">{donation.organizationName} · {new Date(donation.createdAt).toLocaleDateString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{birr(donation.amount)} ETB</p>
                          <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">{donation.status === 'simulated' ? 'Simulated demo' : donation.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-stone-500">Your contributions will appear here.</p>}
              </div>
            </section>
          ) : (
            <section className="mx-auto max-w-lg rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 sm:p-7">
              <h2 className="text-xl font-bold">{authMode === 'register' ? 'Create a donor account' : 'Donor sign in'}</h2>
              <p className="mb-5 mt-1 text-sm text-stone-600">Your account is for tracking demo contributions. Never enter payment credentials here.</p>
              <form className="space-y-4" onSubmit={(event) => void handleAuth(event)}>
                {authMode === 'register' && (
                  <>
                    <label className="block text-sm font-medium">Full name or organization name
                      <input required minLength={2} maxLength={120} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
                    </label>
                    <label className="block text-sm font-medium">Donor type
                      <select value={donorType} onChange={(event) => setDonorType(event.target.value as typeof donorType)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3">
                        <option value="individual">Individual</option>
                        <option value="organization">Organization</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium">Contact phone (optional)
                      <input maxLength={40} value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
                    </label>
                  </>
                )}
                <label className="block text-sm font-medium">Email address
                  <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
                </label>
                <label className="block text-sm font-medium">Password
                  <input required minLength={authMode === 'register' ? 10 : 1} type="password" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
                </label>
                <button disabled={busy} className="btn-primary min-h-11 w-full rounded-lg px-4 font-semibold">{busy ? 'Please wait…' : authMode === 'register' ? 'Register' : 'Sign in'}</button>
              </form>
              <button className="mt-4 text-sm font-semibold text-rose-800 underline" onClick={() => { setError(''); setAuthMode(authMode === 'login' ? 'register' : 'login'); }}>
                {authMode === 'register' ? 'Already registered? Sign in' : 'New donor? Create an account'}
              </button>
            </section>
          )
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <section>
              <div className="mb-4">
                <h2 className="text-2xl font-bold">Approved campaigns</h2>
                <p className="text-sm text-stone-600">Campaigns are published only after both the organization and campaign are verified.</p>
              </div>
              {loading ? <p>Loading campaigns…</p> : campaigns.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {campaigns.map((campaign) => (
                    <article key={campaign.id} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
                      <span className="mb-2 w-fit rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">{CATEGORY_LABELS[campaign.category]}</span>
                      <h3 className="text-lg font-bold">{campaign.title}</h3>
                      <p className="mt-1 text-sm text-stone-600">Verified organization: <strong>{campaign.organizationName}</strong></p>
                      <p className="my-3 flex-1 whitespace-pre-line text-sm leading-6 text-stone-700">{campaign.description}</p>
                      <p className="text-sm font-semibold">Confirmed: {birr(campaign.amountRaised)} / {birr(campaign.goalAmount)} ETB</p>
                      <p className="text-xs text-stone-500">Demo-only contributions: {birr(campaign.simulatedAmount)} ETB · {campaign.donationCount} contributions</p>
                      <button className="mt-4 min-h-11 rounded-lg bg-rose-700 px-4 font-semibold text-white hover:bg-rose-800" onClick={() => { setSelected(campaign); setAmount('100'); idempotencyKey.current = null; setError(''); }}>
                        Contribute to campaign
                      </button>
                    </article>
                  ))}
                </div>
              ) : <p className="rounded-xl bg-white p-5 text-sm text-stone-600">No approved campaigns are available yet.</p>}
            </section>
            <aside className="h-fit rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
              <h2 className="text-lg font-bold">Demo contribution</h2>
              {selected ? (
                <form className="mt-3 space-y-4" onSubmit={(event) => void handleDonation(event)}>
                  <p className="text-sm text-stone-600">{selected.title}</p>
                  <label className="block text-sm font-medium">Amount (ETB)
                    <input type="number" min="1" max="50000000" step="1" required value={amount} onChange={(event) => { setAmount(event.target.value); idempotencyKey.current = null; }} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
                  </label>
                  <p className="text-xs leading-5 text-stone-500">This records a simulated demo contribution only. No payment is processed or marked completed.</p>
                  <button disabled={busy} className="btn-primary min-h-11 w-full rounded-lg px-4 font-semibold">{busy ? 'Recording…' : 'Record simulated contribution'}</button>
                </form>
              ) : <p className="mt-2 text-sm text-stone-600">Choose a campaign to enter a contribution amount.</p>}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
