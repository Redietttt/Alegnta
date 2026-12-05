import { FormEvent, useEffect, useState } from 'react';
import type { HealthResponse, Item } from './types/item';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [healthRes, itemsRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/items'),
        ]);

        if (!healthRes.ok || !itemsRes.ok) {
          throw new Error('Failed to reach Express backend');
        }

        const healthData: HealthResponse = await healthRes.json();
        const itemsData: { items: Item[] } = await itemsRes.json();

        setHealth(healthData);
        setItems(itemsData.items);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to connect to backend');
      } finally {
        setLoading(false);
      }
    }

    void loadInitialData();
  }, []);

  async function handleAddItem(event: FormEvent) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (!response.ok) {
        throw new Error('Could not create item');
      }
      const data: { item: Item } = await response.json();
      setItems((prev) => [...prev, data.item]);
      setNewTitle('');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function handleToggleItem(item: Item) {
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !item.completed }),
      });
      if (!response.ok) {
        throw new Error('Could not update item');
      }
      const data: { item: Item } = await response.json();
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? data.item : entry)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  }

  async function handleDeleteItem(id: number) {
    try {
      const response = await fetch(`/api/items/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error('Could not delete item');
      }
      setItems((prev) => prev.filter((entry) => entry.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Alegnta</h1>
          <p className="mt-1 text-sm text-slate-400">
            React (TSX) + Tailwind CSS + Express JS (ESM)
          </p>
        </div>

        <div className="rounded-full border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs font-medium">
          {health ? (
            <span className="flex items-center gap-2 text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              API {health.status.toUpperCase()}
            </span>
          ) : (
            <span className="flex items-center gap-2 text-amber-400">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              API Offline
            </span>
          )}
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg">
        <h2 className="text-lg font-semibold text-white">Sample Express API Items</h2>
        <p className="mt-1 text-sm text-slate-400">
          Requests to <code className="text-sky-400">/api/*</code> proxy from Vite to Express.
        </p>

        <form onSubmit={handleAddItem} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            placeholder="Add a new item..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-sky-400"
          >
            Add
          </button>
        </form>

        {loading ? (
          <p className="mt-6 text-sm text-slate-400">Loading items...</p>
        ) : items.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No items yet. Add one above.</p>
        ) : (
          <ul className="mt-5 divide-y divide-slate-800">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => void handleToggleItem(item)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-sky-500"
                  />
                  <span
                    className={`text-sm ${
                      item.completed ? 'text-slate-500 line-through' : 'text-slate-100'
                    }`}
                  >
                    {item.title}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => void handleDeleteItem(item.id)}
                  className="rounded px-2 py-1 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-rose-400"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
