import { useEffect, useState } from 'react';
import {
  AdminApiError,
  downloadAdminOrganizationDocument,
  fetchAdminOrganizationDetail,
  fetchAdminOrganizations,
  updateAdminOrganizationVerification,
} from '../../lib/adminApi';
import type {
  AdminOrganizationDetail,
  AdminOrganizationPage,
  OrganizationType,
  VerificationStatus,
} from '../../types/organizations';

interface AdminOrganizationsTabProps {
  token: string;
  onUnauthorised: () => void;
}

const STATUS_LABELS: Record<VerificationStatus, string> = {
  pending_verification: 'Pending verification',
  verified: 'Verified',
  rejected: 'Rejected',
};

const TYPE_LABELS: Record<OrganizationType, string> = {
  womens_support: "Women's support organization",
  charity: 'Charity / humanitarian',
  ngo: 'NGO / civil society',
  legal_aid: 'Legal aid provider',
  healthcare: 'Healthcare provider',
  counselling: 'Counselling organization',
  shelter: 'Safe house / shelter',
  hotline: 'Helpline / hotline',
  other: 'Other',
};

function statusClasses(status: VerificationStatus) {
  switch (status) {
    case 'verified':
      return 'bg-emerald-100 text-emerald-900';
    case 'rejected':
      return 'bg-rose-100 text-rose-900';
    default:
      return 'bg-amber-100 text-amber-900';
  }
}

export default function AdminOrganizationsTab({
  token,
  onUnauthorised,
}: AdminOrganizationsTabProps) {
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [data, setData] = useState<AdminOrganizationPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminOrganizationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState<VerificationStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setListError(null);

    fetchAdminOrganizations(
      token,
      {
        status: statusFilter || undefined,
        type: typeFilter || undefined,
        q: search.trim() || undefined,
      },
      page,
    )
      .then((next) => {
        if (active) setData(next);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof AdminApiError && error.status === 401) {
          onUnauthorised();
          return;
        }
        setListError('Could not load organization applications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, statusFilter, typeFilter, search, page, refreshKey, onUnauthorised]);

  async function openOrganization(id: string) {
    setDetailLoading(true);
    setDetailError(null);
    setNotice(null);

    try {
      const detail = await fetchAdminOrganizationDetail(token, id);
      setSelected(detail);
      setReviewNotes(detail.organization.verificationNotes ?? '');
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        onUnauthorised();
        return;
      }
      setDetailError('Could not load organization application details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleVerification(nextStatus: VerificationStatus) {
    if (!selected) return;
    setUpdatingStatus(nextStatus);
    setDetailError(null);
    setNotice(null);

    try {
      const updated = await updateAdminOrganizationVerification(
        token,
        selected.organization.id,
        nextStatus,
        reviewNotes.trim() || null,
      );
      setSelected({ ...selected, organization: updated });
      setNotice(`Organization status updated to ${STATUS_LABELS[nextStatus]}.`);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        onUnauthorised();
        return;
      }
      setDetailError('Could not update verification status.');
    } finally {
      setUpdatingStatus(null);
    }
  }

  async function handleDownloadDoc(docId: string, filename: string) {
    if (!selected) return;
    setDetailError(null);
    try {
      const blob = await downloadAdminOrganizationDocument(
        token,
        selected.organization.id,
        docId,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDetailError('Could not download the supporting document.');
    }
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-stone-900 sm:text-xl">
              Organization verification
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
              Review submitted organization details and applicable documentation. Only{' '}
              <strong>verified</strong> organizations appear in the public support directory.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-white"
          >
            Refresh
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="org-filter-status" className="block text-[11px] font-semibold text-stone-600">
              Verification status
            </label>
            <select
              id="org-filter-status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
            >
              <option value="">All statuses</option>
              <option value="pending_verification">Pending verification</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div>
            <label htmlFor="org-filter-type" className="block text-[11px] font-semibold text-stone-600">
              Organization type
            </label>
            <select
              id="org-filter-type"
              value={typeFilter}
              onChange={(e) => {
                setPage(1);
                setTypeFilter(e.target.value);
              }}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs"
            >
              <option value="">All types</option>
              {(Object.keys(TYPE_LABELS) as OrganizationType[]).map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="org-filter-search" className="block text-[11px] font-semibold text-stone-600">
              Search
            </label>
            <input
              id="org-filter-search"
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Name, city, region, or email"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-xs"
            />
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="text-base font-bold text-stone-900">Applications</h2>

          {listError && (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {listError}
            </p>
          )}

          <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200">
            <table className="min-w-full divide-y divide-stone-200 text-left text-xs">
              <thead className="bg-stone-50 text-[10px] uppercase tracking-wide text-stone-500">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Organization</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Location</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Docs</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={selected?.organization.id === item.id ? 'bg-teal-50/50' : undefined}
                  >
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-stone-900">{item.name}</span>
                      <span className="block text-[10px] text-stone-500">
                        {TYPE_LABELS[item.organizationType] ?? item.organizationType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {item.city}, {item.region}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {item.documentCount}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses(
                          item.verificationStatus,
                        )}`}
                      >
                        {STATUS_LABELS[item.verificationStatus]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void openOrganization(item.id)}
                        className="min-h-[32px] rounded-lg border border-teal-200 bg-white px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        Review application
                      </button>
                    </td>
                  </tr>
                ))}

                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-stone-500">
                      No organization applications match these filters.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-stone-500">
                      Loading organizations…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
            <span>
              Page {data?.page ?? 1} of {data?.totalPages ?? 1} · {data?.total ?? 0} organizations
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                disabled={!data || data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!data || data.page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[36px] rounded-lg border border-stone-200 bg-stone-50 px-3 font-semibold disabled:opacity-50"
              >
                Next
              </button>
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-teal-100 bg-white p-4 shadow-xs sm:p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-bold text-stone-900">Application review</h2>

          {!selected && !detailLoading && (
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              Select an organization to review its registration details, contact information, and
              applicable documentation.
            </p>
          )}

          {detailLoading && <p className="mt-2 text-xs text-stone-600">Loading details…</p>}

          {detailError && (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {detailError}
            </p>
          )}

          {notice && (
            <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              {notice}
            </p>
          )}

          {selected && (
            <div className="mt-3 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-stone-900">{selected.organization.name}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusClasses(
                    selected.organization.verificationStatus,
                  )}`}
                >
                  {STATUS_LABELS[selected.organization.verificationStatus]}
                </span>
              </div>

              <dl className="grid grid-cols-1 gap-2 rounded-xl bg-stone-50 p-3 text-[11px]">
                <div>
                  <dt className="font-semibold text-stone-500">Type</dt>
                  <dd className="text-stone-900">
                    {TYPE_LABELS[selected.organization.organizationType]}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">
                    Registration / license info (where applicable)
                  </dt>
                  <dd className="text-stone-900">
                    {selected.organization.registrationInfo || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">Address</dt>
                  <dd className="text-stone-900">
                    {selected.organization.physicalAddress}, {selected.organization.city},{' '}
                    {selected.organization.region}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">Public contact</dt>
                  <dd className="text-stone-900">
                    {selected.organization.contactPhone} · {selected.organization.contactEmail}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">Account email</dt>
                  <dd className="text-stone-900">{selected.organization.accountEmail}</dd>
                </div>
                {selected.organization.websiteOrSocial && (
                  <div>
                    <dt className="font-semibold text-stone-500">Website / social</dt>
                    <dd className="break-all text-teal-800">
                      {selected.organization.websiteOrSocial}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-semibold text-stone-500">Languages</dt>
                  <dd className="text-stone-900">
                    {selected.organization.languagesSupported.join(', ')}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-stone-500">Services offered</dt>
                  <dd className="text-stone-900">
                    {selected.organization.servicesOffered.join(', ')}
                  </dd>
                </div>
              </dl>

              <div>
                <p className="text-[11px] font-semibold text-stone-500">Description</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-800">
                  {selected.organization.description}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-stone-500">
                  Applicable documentation ({selected.documents.length})
                </p>
                {selected.documents.length === 0 ? (
                  <p className="mt-1 text-[11px] text-stone-500">No documents uploaded.</p>
                ) : (
                  <ul className="mt-1 space-y-1.5">
                    {selected.documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-stone-800">
                            {doc.documentLabel ? `${doc.documentLabel} — ` : ''}
                            {doc.originalFilename}
                          </p>
                          <p className="text-[10px] text-stone-500">
                            {doc.mimeType} · {Math.max(1, Math.round(doc.fileSize / 1024))} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDownloadDoc(doc.id, doc.originalFilename)}
                          className="shrink-0 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-900 hover:bg-teal-100"
                        >
                          Download
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <label htmlFor="org-review-notes" className="block text-[11px] font-semibold text-stone-600">
                  Review notes (visible to the organization)
                </label>
                <textarea
                  id="org-review-notes"
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Optional feedback, verification note, or rejection reason"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  disabled={updatingStatus !== null}
                  onClick={() => void handleVerification('verified')}
                  className="min-h-[40px] rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {updatingStatus === 'verified' ? 'Saving…' : 'Approve & Verify'}
                </button>
                <button
                  type="button"
                  disabled={updatingStatus !== null}
                  onClick={() => void handleVerification('rejected')}
                  className="min-h-[40px] rounded-xl bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                >
                  {updatingStatus === 'rejected' ? 'Saving…' : 'Reject application'}
                </button>
                <button
                  type="button"
                  disabled={updatingStatus !== null}
                  onClick={() => void handleVerification('pending_verification')}
                  className="min-h-[38px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                >
                  {updatingStatus === 'pending_verification' ? 'Saving…' : 'Set Pending verification'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
