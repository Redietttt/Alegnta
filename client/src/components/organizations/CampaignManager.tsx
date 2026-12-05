import { useEffect, useState } from 'react';

const CATEGORIES = [
  ['emergency_assistance', 'Emergency financial assistance'],
  ['temporary_accommodation', 'Temporary accommodation'],
  ['medical_support', 'Medical support'],
  ['education_scholarships', 'Education and scholarships'],
  ['skills_employment', 'Skills training and employment support'],
  ['womens_empowerment', "Women's empowerment"],
] as const;

interface Campaign {
  id: string;
  title: string;
  category: string;
  description: string;
  goalAmount: number;
  amountRaised: number;
  simulatedAmount: number;
  status: string;
}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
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

export function CampaignManager() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0][0]);
  const [description, setDescription] = useState('');
  const [goalAmount, setGoalAmount] = useState('10000');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    const data = await jsonRequest<{ campaigns: Campaign[] }>('/api/charity/campaigns/mine');
    setCampaigns(data.campaigns);
  }

  useEffect(() => {
    load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load campaigns'))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await jsonRequest(editingId ? `/api/charity/campaigns/${editingId}` : '/api/charity/campaigns', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify({ title, category, description, goalAmount: Number(goalAmount) }),
      });
      setEditingId(null);
      setTitle('');
      setDescription('');
      await load();
      setNotice(editingId ? 'Campaign updated and sent for administrator approval.' : 'Campaign submitted for administrator approval.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message.replaceAll('_', ' ') : 'Unable to submit campaign');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-teal-100 bg-white p-5 shadow-xs sm:p-6">
      <div>
        <h2 className="text-lg font-bold text-stone-900">Charity campaigns</h2>
        <p className="mt-1 text-sm text-stone-600">Only verified organizations can submit campaigns. Every campaign is reviewed before it is public.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error === 'authentication required' ? 'Sign in to your organization account to manage campaigns.' : error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      <form className="space-y-3 rounded-xl border border-stone-200 p-4" onSubmit={(event) => void submit(event)}>
        <h3 className="font-semibold">{editingId ? 'Edit campaign' : 'Submit a campaign'}</h3>
        <label className="block text-sm font-medium">Campaign title
          <input required minLength={5} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
        </label>
        <label className="block text-sm font-medium">Category
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3">
            {CATEGORIES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Description
          <textarea required minLength={30} maxLength={3000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
        </label>
        <label className="block text-sm font-medium">Fundraising goal (ETB)
          <input required type="number" min="1" max="50000000" step="1" value={goalAmount} onChange={(event) => setGoalAmount(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3" />
        </label>
        <button disabled={saving} className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">{saving ? 'Saving…' : editingId ? 'Save and resubmit for approval' : 'Submit for approval'}</button>
        {editingId && <button type="button" onClick={() => { setEditingId(null); setTitle(''); setDescription(''); }} className="ml-3 text-sm underline">Cancel</button>}
      </form>
      <div>
        <h3 className="mb-2 font-semibold">Your campaigns</h3>
        {loading ? <p className="text-sm text-stone-500">Loading…</p> : campaigns.length ? (
          <div className="space-y-2">
            {campaigns.map((campaign) => (
              <article key={campaign.id} className="rounded-xl border border-stone-200 p-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <h4 className="font-semibold">{campaign.title}</h4>
                  <span className="rounded-full bg-stone-100 px-2 py-1 text-xs font-semibold">{campaign.status.replaceAll('_', ' ')}</span>
                </div>
                <p className="mt-1 text-xs text-stone-600">Goal: {campaign.goalAmount.toLocaleString()} ETB · Confirmed: {campaign.amountRaised.toLocaleString()} ETB · Simulated demo: {campaign.simulatedAmount.toLocaleString()} ETB</p>
                {campaign.status !== 'closed' && (
                  <button type="button" onClick={() => {
                    setEditingId(campaign.id);
                    setTitle(campaign.title);
                    setCategory(campaign.category);
                    setDescription(campaign.description);
                    setGoalAmount(String(campaign.goalAmount));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }} className="mt-2 text-sm font-semibold text-teal-800 underline">Edit</button>
                )}
              </article>
            ))}
          </div>
        ) : <p className="text-sm text-stone-500">No campaigns submitted yet.</p>}
      </div>
    </section>
  );
}
