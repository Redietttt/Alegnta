import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

const REPORT_ID = '11111111-1111-4111-8111-111111111111';

let statusPatchBody: unknown = null;
let lastTokenSeen: string | null = null;
let currentStatus = 'pending_review';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockApi({ sessionAccepted }: { sessionAccepted: boolean }) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const headers = new Headers(init?.headers);
    if (url.includes('/api/admin/')) lastTokenSeen = headers.get('X-Moderator-Token');

    if (url.includes('/api/preferences')) {
      return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
    }

    if (url.endsWith('/api/admin/session')) {
      if (!sessionAccepted) return json({ error: 'A valid moderator token is required.' }, 401);
      return json({
        ok: true,
        actor: 'moderator',
        statuses: ['pending_review', 'reviewed', 'approved_for_aggregation', 'rejected'],
        categories: ['transit_harassment', 'other'],
        transports: ['minibus', 'bus'],
        journeyModes: ['minibus', 'city_bus', 'light_rail'],
        vehicleColors: ['blue'],
      });
    }

    if (url.includes('/status') && init?.method === 'PATCH') {
      statusPatchBody = JSON.parse(String(init.body));
      currentStatus = 'approved_for_aggregation';
      return json({
        unchanged: false,
        referenceCode: 'ALG-ADM01-0001',
        status: 'approved_for_aggregation',
      });
    }

    if (url.includes('/api/admin/reports/')) {
      return json({
        report: {
          id: REPORT_ID,
          referenceCode: 'ALG-ADM01-0001',
          category: 'transit_harassment',
          transportType: 'minibus',
          timeOfDay: 'evening',
          occurredOn: '2026-12-01',
          locale: 'en',
          status: currentStatus,
          createdAt: '2026-12-05T08:00:00.000Z',
          description: 'Reported description for review',
          approximateLocation: 'Bole area',
          preciseLocation: null,
          journey: null,
        },
      });
    }

    if (url.includes('/api/admin/reports')) {
      return json({
        page: 1,
        pageSize: 10,
        total: 1,
        totalPages: 1,
        items: [
          {
            id: REPORT_ID,
            referenceCode: 'ALG-ADM01-0001',
            category: 'transit_harassment',
            transportType: 'minibus',
            timeOfDay: 'evening',
            occurredOn: '2026-12-01',
            locale: 'en',
            status: currentStatus,
            createdAt: '2026-12-05T08:00:00.000Z',
            hasJourneyFingerprint: true,
            journeyTransportMode: 'minibus',
            similarRecent: 0,
          },
        ],
      });
    }

    if (url.includes('/api/admin/audit')) {
      return json({ page: 1, pageSize: 20, total: 0, totalPages: 1, items: [] });
    }

    return json({ error: 'Not found' }, 404);
  });
}

describe('Admin moderation console', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/admin');
    vi.restoreAllMocks();
    statusPatchBody = null;
    lastTokenSeen = null;
    currentStatus = 'pending_review';
  });

  it('stays closed without a valid admin token', async () => {
    mockApi({ sessionAccepted: false });
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Report moderation' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Administrator token'), {
      target: { value: 'wrong-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('That token was not accepted.');
    });

    expect(lastTokenSeen).toBe('wrong-token');
    expect(window.localStorage.length).toBe(0);
    expect(screen.queryByText('ALG-ADM01-0001')).not.toBeInTheDocument();
  });

  it('lists reports, opens one, and records a status change', async () => {
    mockApi({ sessionAccepted: true });
    render(<App />);

    fireEvent.change(screen.getByLabelText('Administrator token'), {
      target: { value: 'valid-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByText('ALG-ADM01-0001')).toBeInTheDocument();
    });
    expect(screen.getByText(/Page 1 of 1/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Review' }));

    await waitFor(() => {
      expect(screen.getByText('Reported description for review')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approved for aggregation' }));

    await waitFor(() => {
      expect(statusPatchBody).toEqual({ status: 'approved_for_aggregation' });
    });
    await waitFor(() => {
      expect(
        screen.getByText(/Status updated to Approved for aggregation/),
      ).toBeInTheDocument();
    });
  });
});
