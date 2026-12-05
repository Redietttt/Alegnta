import { useState } from 'react';

interface Campaign {
  id: string;
  title: string;
  category: string;
  description: string;
  goalAmount: number;
  amountRaised: number;
  simulatedAmount: number;
  status: string;
  organizationName: string;
}

interface Overview {
  campaigns: Campaign[];
  totals: {
    donation_count: number;
    confirmed_amount: number;
    simulated_amount: number;
  };
}

async function adminRequest<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      'X-Moderator-Token': token,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? 'Request failed');
  return body as T;
}

export default function CharityAdmin() {
  const [token, setToken] = useState('');
  const [draft, setDraft] = useState('');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(nextToken = token) {
    setBusy(true);
    setError('');
    try {
      const data = await adminRequest<Overview>('/api/charity/admin/overview', nextToken);
      setOverview(data);
      setToken(nextToken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load charity dashboard');
    } finally {
      setBusy(false);
    }
  }

  async function review(campaignId: string, status: 'approved' | 'rejected') {
    setBusy(true);
    setError('');
    try {
      await adminRequest(`/api/charity/admin/campaigns/${campaignId}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update campaign');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f8f7] text-stone-800">
      <header className="border-b border-teal-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700">Alegnta staff tools</p>
            <h1 className="text-xl font-bold">Charity review & impact</h1>
          </div>
          <a href="/admin" className="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold">Safety admin</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Donation totals distinguish provider-confirmed payments from simulated demo activity. Simulated entries are never marked paid.</p>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error.replaceAll('_', ' ')}</p>}
        {!overview ? (
          <form className="mx-auto max-w-lg space-y-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200" onSubmit={(event) => { event.preventDefault(); void load(draft); }}>
            <h2 className="font-bold">Administrator access</h2>
            <label className="block text-sm font-medium">Moderator token
              <input required type="password" autoComplete="current-password" value={draft} onChange={(event) => setDraft(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
            </label>
            <button disabled={busy} className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white">{busy ? 'Checking…' : 'Open charity dashboard'}</button>
          </form>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Summary label="Donations" value={overview.totals.donation_count.toLocaleString()} />
              <Summary label="Provider-confirmed (ETB)" value={overview.totals.confirmed_amount.toLocaleString()} />
              <Summary label="Simulated demo (ETB)" value={overview.totals.simulated_amount.toLocaleString()} />
            </div>
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Campaigns</h2>
                <button disabled={busy} onClick={() => void load()} className="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold">Refresh</button>
              </div>
              <div className="space-y-3">
                {overview.campaigns.map((campaign) => (
                  <article key={campaign.id} className="rounded-xl border border-stone-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold">{campaign.title}</h3>
                        <p className="text-sm text-stone-600">Organization: {campaign.organizationName} · {campaign.category.replaceAll('_', ' ')}</p>
                      </div>
                      <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold">{campaign.status.replaceAll('_', ' ')}</span>
                    </div>
                    <p className="my-3 whitespace-pre-line text-sm text-stone-700">{campaign.description}</p>
                    <p className="mb-3 text-xs text-stone-600">Goal {campaign.goalAmount.toLocaleString()} ETB · Confirmed {campaign.amountRaised.toLocaleString()} ETB · Simulated {campaign.simulatedAmount.toLocaleString()} ETB</p>
                    {campaign.status === 'pending_review' && (
                      <div className="flex gap-2">
                        <button disabled={busy} onClick={() => void review(campaign.id, 'approved')} className="min-h-10 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white">Approve</button>
                        <button disabled={busy} onClick={() => void review(campaign.id, 'rejected')} className="min-h-10 rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-800">Reject</button>
                      </div>
                    )}
                  </article>
                ))}
                {!overview.campaigns.length && <p className="text-sm text-stone-500">No campaigns submitted.</p>}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200"><p className="text-xs text-stone-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>;
}
