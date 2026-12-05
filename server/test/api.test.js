import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

describe('Express API contracts', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp({ clientUrl: 'http://localhost:5173' });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns ok from GET /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.timestamp, 'string');
    assert.equal(typeof body.uptimeSeconds, 'number');
  });

  it('defaults GET /api/preferences to Amharic (am)', async () => {
    const res = await fetch(`${baseUrl}/api/preferences`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, {
      language: 'am',
      defaultLanguage: 'am',
      supportedLanguages: ['am', 'en'],
    });
  });

  it('persists language preference via cookie on PUT /api/preferences', async () => {
    const putRes = await fetch(`${baseUrl}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'en' }),
    });
    assert.equal(putRes.status, 200);
    const putBody = await putRes.json();
    assert.equal(putBody.language, 'en');

    const cookieHeader = putRes.headers.get('set-cookie');
    assert.ok(cookieHeader && cookieHeader.includes('alegnta_lang=en'));

    const getRes = await fetch(`${baseUrl}/api/preferences`, {
      headers: { Cookie: 'alegnta_lang=en' },
    });
    assert.equal(getRes.status, 200);
    const getBody = await getRes.json();
    assert.equal(getBody.language, 'en');
  });

  it('rejects unsupported languages on PUT /api/preferences', async () => {
    const res = await fetch(`${baseUrl}/api/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'fr' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Unsupported language/);
  });
});
