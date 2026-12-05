import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const ORG_ID = '22222222-2222-4222-8222-222222222222';
const DOC_ID = '33333333-3333-4333-8333-333333333333';
const SVC_ID = '44444444-4444-4444-8444-444444444444';

describe('Organization registration, dashboard, directory, and admin verification UI', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/organizations/directory');
    vi.restoreAllMocks();
  });

  it('shows verified organizations and published services on the public directory', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
      }
      if (url.includes('/api/organizations/directory')) {
        return json({
          total: 1,
          generatedAt: '2026-12-05T10:00:00.000Z',
          organizations: [
            {
              id: ORG_ID,
              name: 'Hope Women Support Center',
              nameAm: null,
              organizationType: 'womens_support',
              organizationTypeLabel: "Women's support organization",
              organizationTypeLabelAm: 'የሴቶች ድጋፍ ድርጅት',
              description: 'Confidential counselling and legal referrals.',
              region: 'Addis Ababa',
              city: 'Addis Ababa',
              physicalAddress: 'Bole Sub-city',
              contactEmail: 'help@hope.example.org',
              contactPhone: '+251 11 555 0101',
              websiteOrSocial: 'https://hope.example.org',
              servicesOffered: ['Psychological counselling'],
              languagesSupported: ['Amharic', 'English'],
              verifiedAt: '2026-12-05T09:00:00.000Z',
              publishedServices: [
                {
                  id: SVC_ID,
                  organizationId: ORG_ID,
                  title: '24/7 Women Support Line',
                  category: 'hotline',
                  categoryLabel: 'Telephone helpline',
                  categoryLabelAm: 'የስልክ ድጋፍ',
                  description: 'Immediate crisis support and referrals.',
                  availabilityHours: 'Daily 24 hours',
                  contactPhone: '+251 11 555 0101',
                  contactEmail: null,
                  languages: ['Amharic', 'English'],
                  isPublished: true,
                  createdAt: '2026-12-05T09:00:00.000Z',
                  updatedAt: '2026-12-05T09:00:00.000Z',
                },
              ],
            },
          ],
        });
      }
      return json({ error: 'Not found' }, 404);
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Hope Women Support Center')).toBeInTheDocument();
    });
    expect(screen.getByText('24/7 Women Support Line')).toBeInTheDocument();
    expect(screen.getByText('help@hope.example.org')).toBeInTheDocument();
  });

  it('registers an organization and lands in pending dashboard where publishing is locked', async () => {
    window.history.replaceState({}, '', '/organizations/register');

    let registeredPayload: Record<string, unknown> | null = null;
    const pendingProfile = {
      id: ORG_ID,
      accountEmail: 'login@addislegal.org',
      name: 'Addis Legal Aid Center',
      nameAm: null,
      organizationType: 'legal_aid',
      organizationTypeLabel: 'Legal aid provider',
      organizationTypeLabelAm: 'የህግ ድጋፍ አገልግሎት',
      registrationInfo: 'Registry #42',
      hasRegistrationInfo: true,
      description: 'Free legal advice and court representation for women.',
      region: 'Addis Ababa',
      city: 'Addis Ababa',
      physicalAddress: 'Arada Sub-city',
      contactEmail: 'contact@addislegal.org',
      contactPhone: '+251 11 555 0202',
      websiteOrSocial: 'https://addislegal.org',
      servicesOffered: ['Legal aid & representation'],
      languagesSupported: ['Amharic', 'English'],
      verificationStatus: 'pending_verification',
      verificationNotes: null,
      verifiedAt: null,
      reviewedAt: null,
      createdAt: '2026-12-05T10:00:00.000Z',
      updatedAt: '2026-12-05T10:00:00.000Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
      }
      if (url.endsWith('/api/organizations/register') && init?.method === 'POST') {
        registeredPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        return json({ organization: pendingProfile }, 201);
      }
      if (url.endsWith('/api/org/me')) {
        return json({
          organization: pendingProfile,
          documents: [],
          services: [],
        });
      }
      return json({ error: 'Not found' }, 404);
    });

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Register a Support Organization' }),
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Organization name \*/i), {
      target: { value: 'Addis Legal Aid Center' },
    });
    fireEvent.change(screen.getByLabelText(/Organization type \*/i), {
      target: { value: 'legal_aid' },
    });
    fireEvent.change(screen.getByLabelText(/Registration or license information/i), {
      target: { value: 'Registry #42' },
    });
    fireEvent.change(screen.getByLabelText(/Description of services \*/i), {
      target: { value: 'Free legal advice and court representation for women.' },
    });
    fireEvent.change(screen.getByLabelText(/Region \*/i), {
      target: { value: 'Addis Ababa' },
    });
    fireEvent.change(screen.getByLabelText(/City \*/i), {
      target: { value: 'Addis Ababa' },
    });
    fireEvent.change(screen.getByLabelText(/Physical address \*/i), {
      target: { value: 'Arada Sub-city' },
    });
    fireEvent.change(screen.getByLabelText(/Public contact email \*/i), {
      target: { value: 'contact@addislegal.org' },
    });
    fireEvent.change(screen.getByLabelText(/Contact phone \*/i), {
      target: { value: '+251 11 555 0202' },
    });
    fireEvent.change(screen.getByLabelText(/Website or social media page/i), {
      target: { value: 'https://addislegal.org' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Legal aid & representation' }));
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    fireEvent.change(screen.getByLabelText(/Account login email \*/i), {
      target: { value: 'login@addislegal.org' },
    });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), {
      target: { value: 'SecurePass123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm password \*/i), {
      target: { value: 'SecurePass123' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Register organization' }));

    await waitFor(() => {
      expect(screen.getByText('Addis Legal Aid Center')).toBeInTheDocument();
    });
    expect(registeredPayload).toMatchObject({
      organizationName: 'Addis Legal Aid Center',
      organizationType: 'legal_aid',
      registrationInfo: 'Registry #42',
      accountEmail: 'login@addislegal.org',
    });
    expect(screen.getByText('Pending verification')).toBeInTheDocument();

    // Open Support Services tab and confirm publishing checkbox is disabled while pending
    fireEvent.click(screen.getByRole('button', { name: 'Support Services' }));
    const publishCheckbox = screen.getByLabelText(
      /Publish this service in the public support directory/i,
    );
    expect(publishCheckbox).toBeDisabled();
  });

  it('redirects unauthenticated dashboard visits to login', async () => {
    window.history.replaceState({}, '', '/organizations/dashboard');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
      }
      if (url.endsWith('/api/org/me')) {
        return json({ error: 'authentication_required' }, 401);
      }
      return json({ error: 'Not found' }, 404);
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Organization Sign In' })).toBeInTheDocument();
    });
  });

  it('allows verified organization to publish a support service from its dashboard', async () => {
    window.history.replaceState({}, '', '/organizations/dashboard');

    let servicePostBody: Record<string, unknown> | null = null;
    const verifiedOrg = {
      id: ORG_ID,
      accountEmail: 'org@hope.org',
      name: 'Hope Support',
      nameAm: null,
      organizationType: 'counselling',
      organizationTypeLabel: 'Counselling organization',
      organizationTypeLabelAm: 'የምክር እና የስነ-ልቦና ድርጅት',
      registrationInfo: null,
      hasRegistrationInfo: false,
      description: 'Counselling services.',
      region: 'Addis Ababa',
      city: 'Addis Ababa',
      physicalAddress: 'Kirkos',
      contactEmail: 'help@hope.org',
      contactPhone: '+251 11 555 0303',
      websiteOrSocial: null,
      servicesOffered: ['Psychological counselling'],
      languagesSupported: ['Amharic'],
      verificationStatus: 'verified',
      verificationNotes: 'Verified by moderator.',
      verifiedAt: '2026-12-05T09:00:00.000Z',
      reviewedAt: '2026-12-05T09:00:00.000Z',
      createdAt: '2026-12-05T08:00:00.000Z',
      updatedAt: '2026-12-05T09:00:00.000Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
      }
      if (url.endsWith('/api/org/me')) {
        return json({ organization: verifiedOrg, documents: [], services: [] });
      }
      if (url.endsWith('/api/org/services') && init?.method === 'POST') {
        servicePostBody = JSON.parse(String(init.body)) as Record<string, unknown>;
        return json(
          {
            service: {
              id: SVC_ID,
              organizationId: ORG_ID,
              title: servicePostBody.title,
              category: servicePostBody.category,
              categoryLabel: 'Counselling',
              categoryLabelAm: 'የምክር አገልግሎት',
              description: servicePostBody.description,
              availabilityHours: servicePostBody.availabilityHours ?? null,
              contactPhone: servicePostBody.contactPhone ?? null,
              contactEmail: null,
              languages: ['Amharic'],
              isPublished: Boolean(servicePostBody.isPublished),
              createdAt: '2026-12-05T10:00:00.000Z',
              updatedAt: '2026-12-05T10:00:00.000Z',
            },
          },
          201,
        );
      }
      return json({ error: 'Not found' }, 404);
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Hope Support')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Support Services' }));
    fireEvent.change(screen.getByLabelText(/Service title \*/i), {
      target: { value: 'Trauma Counselling Clinic' },
    });
    fireEvent.change(screen.getByLabelText(/Service description \*/i), {
      target: { value: 'One-on-one confidential counselling sessions.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add service' }));

    await waitFor(() => {
      expect(screen.getByText('Trauma Counselling Clinic')).toBeInTheDocument();
    });
    expect(servicePostBody).toMatchObject({
      title: 'Trauma Counselling Clinic',
      isPublished: true,
    });
    expect(screen.getByText('Published')).toBeInTheDocument();
  });

  it('lets admins review applications, view docs, and approve organizations in AdminConsole', async () => {
    window.history.replaceState({}, '', '/admin');

    let verificationPatchBody: unknown = null;
    let orgStatus = 'pending_verification';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/preferences')) {
        return json({ language: 'en', defaultLanguage: 'am', supportedLanguages: ['am', 'en'] });
      }
      if (url.endsWith('/api/admin/session')) {
        return json({
          ok: true,
          actor: 'moderator',
          statuses: ['pending_review', 'reviewed', 'approved_for_aggregation', 'rejected'],
          categories: ['other'],
          transports: ['minibus'],
          journeyModes: ['minibus'],
          vehicleColors: ['blue'],
        });
      }
      if (url.includes('/api/admin/reports')) {
        return json({ page: 1, pageSize: 10, total: 0, totalPages: 1, items: [] });
      }
      if (url.includes('/verification') && init?.method === 'PATCH') {
        verificationPatchBody = JSON.parse(String(init.body));
        orgStatus = 'verified';
        return json({
          organization: {
            id: ORG_ID,
            accountEmail: 'org@charity.org',
            name: 'Addis Charity Hub',
            nameAm: null,
            organizationType: 'charity',
            organizationTypeLabel: 'Charity / humanitarian organization',
            organizationTypeLabelAm: 'የበጎ አድራጎት ድርጅት',
            registrationInfo: 'Charity License 77',
            hasRegistrationInfo: true,
            description: 'Community support and shelter referrals.',
            region: 'Addis Ababa',
            city: 'Addis Ababa',
            physicalAddress: 'Yeka Sub-city',
            contactEmail: 'info@charity.org',
            contactPhone: '+251 11 555 0404',
            websiteOrSocial: null,
            servicesOffered: ['Safe shelter'],
            languagesSupported: ['Amharic'],
            verificationStatus: orgStatus,
            verificationNotes: 'Documents checked.',
            verifiedAt: '2026-12-05T11:00:00.000Z',
            reviewedAt: '2026-12-05T11:00:00.000Z',
            createdAt: '2026-12-05T08:00:00.000Z',
            updatedAt: '2026-12-05T11:00:00.000Z',
          },
        });
      }
      if (url.includes(`/api/admin/organizations/${ORG_ID}`)) {
        return json({
          organization: {
            id: ORG_ID,
            accountEmail: 'org@charity.org',
            name: 'Addis Charity Hub',
            nameAm: null,
            organizationType: 'charity',
            organizationTypeLabel: 'Charity / humanitarian organization',
            organizationTypeLabelAm: 'የበጎ አድራጎት ድርጅት',
            registrationInfo: 'Charity License 77',
            hasRegistrationInfo: true,
            description: 'Community support and shelter referrals.',
            region: 'Addis Ababa',
            city: 'Addis Ababa',
            physicalAddress: 'Yeka Sub-city',
            contactEmail: 'info@charity.org',
            contactPhone: '+251 11 555 0404',
            websiteOrSocial: null,
            servicesOffered: ['Safe shelter'],
            languagesSupported: ['Amharic'],
            verificationStatus: orgStatus,
            verificationNotes: null,
            verifiedAt: null,
            reviewedAt: null,
            createdAt: '2026-12-05T08:00:00.000Z',
            updatedAt: '2026-12-05T08:00:00.000Z',
          },
          documents: [
            {
              id: DOC_ID,
              originalFilename: 'charter.pdf',
              mimeType: 'application/pdf',
              fileSize: 2048,
              documentLabel: 'Charter document',
              uploadedAt: '2026-12-05T08:00:00.000Z',
            },
          ],
          services: [],
        });
      }
      if (url.includes('/api/admin/organizations')) {
        return json({
          page: 1,
          pageSize: 10,
          total: 1,
          totalPages: 1,
          items: [
            {
              id: ORG_ID,
              name: 'Addis Charity Hub',
              nameAm: null,
              organizationType: 'charity',
              region: 'Addis Ababa',
              city: 'Addis Ababa',
              contactEmail: 'info@charity.org',
              contactPhone: '+251 11 555 0404',
              hasRegistrationInfo: true,
              verificationStatus: orgStatus,
              verificationNotes: null,
              verifiedAt: null,
              reviewedAt: null,
              createdAt: '2026-12-05T08:00:00.000Z',
              documentCount: 1,
              serviceCount: 0,
            },
          ],
        });
      }
      return json({ error: 'Not found' }, 404);
    });

    render(<App />);

    fireEvent.change(screen.getByLabelText('Administrator token'), {
      target: { value: 'valid-moderator-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Organizations' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Organizations' }));

    await waitFor(() => {
      expect(screen.getByText('Addis Charity Hub')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Review application' }));

    await waitFor(() => {
      expect(screen.getByText('Charity License 77')).toBeInTheDocument();
    });
    expect(screen.getByText(/Charter document — charter\.pdf/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Review notes/i), {
      target: { value: 'Documents checked.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve & Verify' }));

    await waitFor(() => {
      expect(verificationPatchBody).toEqual({
        status: 'verified',
        notes: 'Documents checked.',
      });
    });
    expect(screen.getByText(/Organization status updated to Verified/)).toBeInTheDocument();
  });
});
