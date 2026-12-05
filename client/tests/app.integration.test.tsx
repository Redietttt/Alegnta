import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { ProtectedSpace } from '../src/components/protected';
import { getTranslations } from '../src/i18n';

let lastIncidentBody: Record<string, unknown> | null = null;

function mockPreferencesApi(initialLanguage: 'am' | 'en' = 'am') {
  let currentLanguage = initialLanguage;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/api/incidents') && init?.method === 'POST') {
      lastIncidentBody = JSON.parse(String(init.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          referenceCode: 'ALG-TEST1-23456',
          receivedAt: '2026-12-05T00:00:00.000Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/api/preferences')) {
      if (init?.method === 'PUT' && typeof init.body === 'string') {
        const parsed = JSON.parse(init.body) as { language: 'am' | 'en' };
        currentLanguage = parsed.language;
      }
      return new Response(
        JSON.stringify({
          language: currentLanguage,
          defaultLanguage: 'am',
          supportedLanguages: ['am', 'en'],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  });
}

function triggerDiscreetAccess(brandLabel: string) {
  const brandButton = screen.getByRole('button', { name: brandLabel });
  for (let i = 0; i < 5; i++) {
    fireEvent.click(brandButton);
  }
}

describe('Alegnta full user journey, i18n, and privacy', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
    lastIncidentBody = null;
  });

  it('defaults to Amharic and supports switching to English', async () => {
    mockPreferencesApi('am');
    render(<App />);

    expect(document.documentElement.lang).toBe('am');
    expect(screen.getByText('የወር አበባ ቀን መቁጠሪያ')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ወደ እንግሊዝኛ ቀይር' }));

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en');
    });
    expect(screen.getByText('Menstrual Calendar')).toBeInTheDocument();
  });

  it('stores cycle data in sessionStorage only and clears it cleanly', () => {
    mockPreferencesApi('am');
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'ዛሬ እንደጀመረ መዝግብ' }));
    expect(window.sessionStorage.getItem('alegnta_cycle_session_v1')).not.toBeNull();
    expect(window.localStorage.length).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'ውሂብ አጽዳ' }));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'በዚህ ክፍለ-ጊዜ የተመዘገቡ የዑደት መረጃዎችን በሙሉ ማጽዳት ይፈልጋሉ?',
      })
    );

    expect(window.sessionStorage.getItem('alegnta_cycle_session_v1')).not.toContain('"202');
    expect(screen.getByText('ሁሉም የዑደት መረጃዎች ከዚህ ክፍለ-ጊዜ ተሰርዘዋል።')).toBeInTheDocument();
  });

  it('completes discreet access, protected navigation, language preservation, privacy checks, and quick exit', async () => {
    mockPreferencesApi('am');
    render(<App />);

    // 1. Discreet 5-tap entry into Alegnta in Amharic
    triggerDiscreetAccess('አለኝታ');
    expect(screen.getByText('ወደ አለኝታ እንኳን በደህና መጡ')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('');

    // 2. Navigate to Incident Reporting and submit an anonymous report
    fireEvent.click(screen.getByRole('button', { name: 'ሪፖርት ክፈት' }));
    fireEvent.click(screen.getByText('የፆታዊ ትንኮራኩር'));
    const detailsField = screen.getByLabelText('ማጋራት የሚፈልጉት ዝርዝር (አማራጭ)');
    fireEvent.change(detailsField, {
      target: { value: 'Private draft near Bole' },
    });
    fireEvent.click(screen.getByLabelText('የሚሰበሰበው መረጃና አጠቃቀሙን ተረድቻለሁ።'));
    fireEvent.click(screen.getByRole('button', { name: 'ማንነት ሳይገለጽ አስገባ' }));
    await waitFor(() => {
      expect(screen.getByText('ALG-TEST1-23456')).toBeInTheDocument();
    });
    expect(lastIncidentBody).toEqual({
      category: 'sexual_harassment',
      description: 'Private draft near Bole',
      locale: 'am',
    });

    // 3. Verify zero persistence in localStorage, sessionStorage, or URL
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.getItem('alegnta_cycle_session_v1') ?? '').not.toContain(
      'Private draft near Bole'
    );
    expect(window.location.href).not.toContain('Bole');
    expect(window.location.href).not.toContain('report');

    // 4. Switch language to English while staying inside Incident Reporting
    fireEvent.click(screen.getByRole('button', { name: 'ወደ እንግሊዝኛ ቀይር' }));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en');
    });
    expect(screen.getByRole('heading', { name: 'Report received' })).toBeInTheDocument();

    // 5. Navigate to Safety Information (verify honest Quick Exit limitation notice) & Community Map
    fireEvent.click(screen.getByRole('button', { name: 'Safety Information' }));
    expect(
      screen.getByText(
        'Quick Exit does not erase your browser history, visited URLs, or mobile network/ISP traces.'
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Community Map' }));
    expect(
      screen.getByRole('heading', { name: 'Reported concern areas' })
    ).toBeInTheDocument();

    // 6. Quick Exit returns to period tracker in English and clears in-memory draft
    fireEvent.click(screen.getByRole('button', { name: 'Quick Exit' }));
    expect(screen.getByText('Menstrual Calendar')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');

    // Re-enter to confirm previous draft was wiped from memory
    triggerDiscreetAccess('Alegnta');
    fireEvent.click(screen.getByRole('button', { name: 'Open Reporting' }));
    expect(screen.queryByText('ALG-TEST1-23456')).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('What would you like to share? (optional)')
    ).toHaveValue('');

    // 7. Escape key also triggers Quick Exit
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByText('Menstrual Calendar')).toBeInTheDocument();
  });

  it('attaches optional journey fingerprint details to the anonymous report', async () => {
    mockPreferencesApi('en');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Alegnta' })).toBeInTheDocument();
    });
    triggerDiscreetAccess('Alegnta');
    fireEvent.click(screen.getByRole('button', { name: 'Open Reporting' }));
    fireEvent.click(screen.getByText('Sexual harassment'));

    fireEvent.click(screen.getByLabelText('Add journey details'));
    fireEvent.click(screen.getByRole('radio', { name: 'Minibus' }));
    fireEvent.change(screen.getByLabelText('Route or destination (optional)'), {
      target: { value: 'Meskel Square to Bole' },
    });
    fireEvent.change(screen.getByLabelText('Boarding point (optional)'), {
      target: { value: 'Meskel Square' },
    });
    fireEvent.change(screen.getByLabelText('Journey time in minutes (optional)'), {
      target: { value: '25' },
    });
    fireEvent.change(screen.getByLabelText('Vehicle colour (optional)'), {
      target: { value: 'blue' },
    });
    fireEvent.change(screen.getByLabelText('Registration number (optional)'), {
      target: { value: 'aa-3-12345' },
    });

    fireEvent.click(screen.getByLabelText('I understand what is collected and how it is used.'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit anonymously' }));

    await waitFor(() => {
      expect(lastIncidentBody).not.toBeNull();
    });
    expect(lastIncidentBody).toEqual({
      category: 'sexual_harassment',
      locale: 'en',
      journeyFingerprint: {
        transportMode: 'minibus',
        routeOrDestination: 'Meskel Square to Bole',
        boardingLocation: 'Meskel Square',
        journeyMinutes: 25,
        vehicleColor: 'blue',
        registrationNumber: 'aa-3-12345',
      },
    });
  });

  it('supports external feature integration slots on ProtectedSpace', () => {
    const t = getTranslations('en');
    const onQuickExit = vi.fn();

    render(
      <ProtectedSpace
        language="en"
        t={t}
        onChangeLanguage={vi.fn()}
        onQuickExit={onQuickExit}
        renderReport={() => <div>Custom Feature 2 Report Module</div>}
        renderMap={() => <div>Custom Feature 3 Map Module</div>}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Reporting' }));
    expect(screen.getByText('Custom Feature 2 Report Module')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Community Map' }));
    expect(screen.getByText('Custom Feature 3 Map Module')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quick Exit' }));
    expect(onQuickExit).toHaveBeenCalledTimes(1);
  });
});
