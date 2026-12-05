import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { encryptField } from '../src/lib/encryption.js';
import { INCIDENT_STATUSES } from '../src/lib/validation.js';

// Token-based admin API tests. They need a migrated PostgreSQL database; when
// DATABASE_URL is absent the whole suite is skipped instead of failing a checkout
// that has no database configured.
const TOKEN = 'test-admin-token-0123456789abcdef';
process.env.MODERATOR_TOKEN = TOKEN;

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('Report moderation API', { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, () => {
  let server;
  let baseUrl;
  const createdIds = [];

  // A category that the other suites do not use, so filters are deterministic.
  const CATEGORY = 'stalking_intimidation';

  async function insertReport({
    status = 'pending_review',
    transport = 'minibus',
    description = 'fixture description',
    category = CATEGORY,
  } = {}) {
    const id = randomUUID();
    const referenceCode = `TST-${id.slice(0, 5).toUpperCase()}-${id.slice(5, 10).toUpperCase()}`;
    await pool.query(
      `insert into incident_reports
         (id, reference_code, category, transport_type, occurred_on, description_ciphertext, locale, status)
       values ($1, $2, $3, $4, '2026-12-01', $5, 'en', $6)`,
      [
        id,
        referenceCode,
        category,
        transport,
        encryptField(description, `incident:${id}:description`),
        status,
      ],
    );
    createdIds.push(id);
    return { id, referenceCode, description };
  }

  function admin(path, init = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'X-Moderator-Token': TOKEN,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  }

  function patchStatus(id, body) {
    return admin(`/api/admin/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  before(async () => {
    const schema = await readFile(new URL('../src/db/schema.sql', import.meta.url), 'utf8');
    await pool.query(schema);

    const app = createApp({ clientUrl: 'http://localhost:5173' });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (createdIds.length > 0) {
      await pool.query('delete from moderation_audit_log where incident_id = any($1::uuid[])', [
        createdIds,
      ]);
      await pool.query('delete from incident_reports where id = any($1::uuid[])', [createdIds]);
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  it('rejects anonymous and invalid-token access to every admin route', async () => {
    for (const route of ['/api/admin/session', '/api/admin/reports', '/api/admin/audit']) {
      const anonymous = await fetch(`${baseUrl}${route}`);
      assert.equal(anonymous.status, 401, `${route} must be closed to anonymous callers`);
    }

    const wrongToken = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { 'X-Moderator-Token': 'not-the-configured-token' },
    });
    assert.equal(wrongToken.status, 401);
  });

  it('returns no public read path for an individual report', async () => {
    const fixture = await insertReport({ description: 'public read probe' });

    for (const route of [
      `/api/incidents/${fixture.id}`,
      `/api/incidents/${fixture.referenceCode}`,
    ]) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 404);
      const body = await res.json();
      assert.equal(body.error, 'not_found');
      assert.ok(!JSON.stringify(body).includes('public read probe'));
    }
  });

  it('exposes the moderation vocabulary to an authenticated reviewer', async () => {
    const res = await admin('/api/admin/session');
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.ok, true);
    assert.deepEqual(body.statuses, [...INCIDENT_STATUSES]);
    assert.ok(body.categories.includes('transit_harassment'));
    assert.ok(body.transports.includes('minibus'));
  });

  it('paginates the queue and returns no report content in list rows', async () => {
    await insertReport({ transport: 'walking' });
    await insertReport({ transport: 'walking' });
    await insertReport({ transport: 'walking' });

    const first = await admin(
      `/api/admin/reports?category=${CATEGORY}&status=pending_review&pageSize=2&page=1`,
    );
    assert.equal(first.status, 200);
    const firstBody = await first.json();

    assert.equal(firstBody.page, 1);
    assert.equal(firstBody.pageSize, 2);
    assert.equal(firstBody.items.length, 2);
    assert.ok(firstBody.total >= 3);
    assert.ok(firstBody.totalPages >= 2);
    assert.equal(firstBody.items[0].description, undefined);
    assert.equal(firstBody.items[0].approximateLocation, undefined);

    const second = await admin(
      `/api/admin/reports?category=${CATEGORY}&status=pending_review&pageSize=2&page=2`,
    );
    const secondBody = await second.json();

    const firstIds = firstBody.items.map((item) => item.id);
    const secondIds = secondBody.items.map((item) => item.id);
    assert.equal(new Set([...firstIds, ...secondIds]).size, firstIds.length + secondIds.length);
  });

  it('rejects malformed filters and SQL injection attempts without touching the table', async () => {
    const attempts = [
      ['status', "' OR 1=1--"],
      ['category', "'; DROP TABLE incident_reports; --"],
      ['transport', "' UNION SELECT id, reference_code FROM incident_reports --"],
      ['from', '2026-13-45'],
      ['to', 'not-a-date'],
      ['page', '1;DROP'],
      ['pageSize', '5000'],
    ];

    for (const [field, value] of attempts) {
      const res = await admin(`/api/admin/reports?${field}=${encodeURIComponent(value)}`);
      assert.equal(res.status, 400, `${field}=${value} must be rejected`);
      const body = await res.json();
      assert.equal(body.error, 'invalid_filter');
      assert.equal(body.field, field);
    }

    const table = await pool.query(
      `select count(*)::int as count
         from information_schema.tables
        where table_schema = 'public' and table_name = 'incident_reports'`,
    );
    assert.equal(table.rows[0].count, 1);
  });

  it('validates status updates and refuses unexpected fields', async () => {
    const fixture = await insertReport({ description: 'status validation probe' });

    for (const status of ['approved', 'pending', "rejected'; drop table incident_reports; --"]) {
      const res = await patchStatus(fixture.id, { status });
      assert.equal(res.status, 400, `status ${status} must be rejected`);
      assert.equal((await res.json()).error, 'invalid_status');
    }

    const extraField = await patchStatus(fixture.id, {
      status: 'rejected',
      reason: 'report content must never reach the audit log',
    });
    assert.equal(extraField.status, 400);
    assert.equal((await extraField.json()).error, 'unexpected_fields');

    const missing = await patchStatus(randomUUID(), { status: 'rejected' });
    assert.equal(missing.status, 404);

    const detail = await admin(`/api/admin/reports/${randomUUID()}`);
    assert.equal(detail.status, 404);
  });

  it('moves reports through the lifecycle and counts only approved reports publicly', async () => {
    const lifecycle = [
      await insertReport({ transport: 'bus', description: 'lifecycle probe one' }),
      await insertReport({ transport: 'bus', description: 'lifecycle probe two' }),
      await insertReport({ transport: 'bus', description: 'lifecycle probe three' }),
    ];

    const baselineResponse = await fetch(`${baseUrl}/api/safety/incidents/summary`);
    const baselineBody = await baselineResponse.json();
    const baseline =
      baselineBody.groups.find(
        (group) => group.category === CATEGORY && group.transportType === 'bus',
      )?.reportCount ?? 0;

    for (const fixture of lifecycle) {
      const res = await patchStatus(fixture.id, { status: 'approved_for_aggregation' });
      assert.equal(res.status, 200);

      const body = await res.json();
      assert.equal(body.status, 'approved_for_aggregation');
      assert.equal(body.audit.action, 'status_changed');
      assert.equal(body.audit.fromStatus, 'pending_review');
      assert.equal(body.audit.toStatus, 'approved_for_aggregation');
    }

    const summary = await fetch(`${baseUrl}/api/safety/incidents/summary`);
    assert.equal(summary.status, 200);
    const summaryBody = await summary.json();
    const group = summaryBody.groups.find(
      (entry) => entry.category === CATEGORY && entry.transportType === 'bus',
    );

    assert.ok(group, 'an approved group above the threshold must be published');
    assert.equal(group.reportCount, baseline + 3);
    assert.equal(group.id, undefined);
    assert.ok(!JSON.stringify(summaryBody).includes('lifecycle probe'));
    assert.ok(!JSON.stringify(summaryBody).includes(lifecycle[0].referenceCode));

    // Rejecting one report drops it from the public aggregate.
    const reject = await patchStatus(lifecycle[2].id, { status: 'rejected' });
    assert.equal(reject.status, 200);

    const afterReject = await (await fetch(`${baseUrl}/api/safety/incidents/summary`)).json();
    const groupAfterReject = afterReject.groups.find(
      (entry) => entry.category === CATEGORY && entry.transportType === 'bus',
    );

    if (baseline + 2 >= afterReject.threshold) {
      assert.ok(groupAfterReject);
      assert.equal(groupAfterReject.reportCount, baseline + 2);
    } else {
      assert.equal(groupAfterReject, undefined);
    }
  });

  it('audits reviews without storing report content in the log', async () => {
    const fixture = await insertReport({ description: 'audited review probe' });

    const detail = await admin(`/api/admin/reports/${fixture.id}`);
    assert.equal(detail.status, 200);
    const detailBody = await detail.json();
    assert.equal(detailBody.report.description, 'audited review probe');

    const rows = await pool.query(
      `select action, reference_code, from_status, to_status, actor
         from moderation_audit_log
        where incident_id = $1`,
      [fixture.id],
    );
    assert.ok(rows.rows.some((row) => row.action === 'report_viewed'));

    const serialized = JSON.stringify(rows.rows);
    assert.ok(!serialized.includes('audited review probe'));
    assert.ok(!serialized.includes(TOKEN));

    const auditList = await admin('/api/admin/audit?pageSize=5');
    assert.equal(auditList.status, 200);
    const auditBody = await auditList.json();
    assert.ok(auditBody.items.some((entry) => entry.action === 'report_viewed'));
    assert.ok(!JSON.stringify(auditBody).includes('audited review probe'));
  });

  it('returns the original receipt for a repeated identical submission', async () => {
    const payload = {
      category: 'other',
      description: `duplicate probe ${randomUUID()}`,
      locale: 'en',
    };

    const first = await fetch(`${baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(first.status, 201);
    const firstBody = await first.json();

    const second = await fetch(`${baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(second.status, 200);
    const secondBody = await second.json();
    assert.equal(secondBody.referenceCode, firstBody.referenceCode);
    assert.equal(secondBody.duplicate, true);

    const rows = await pool.query(
      `select id from incident_reports where reference_code = $1`,
      [firstBody.referenceCode],
    );
    assert.equal(rows.rowCount, 1);
    createdIds.push(rows.rows[0].id);
  });

  it('writes no report content or tokens to the request log', async () => {
    const lines = [];
    const originalLog = console.log;
    console.log = (...args) => {
      lines.push(args.map((value) => String(value)).join(' '));
    };

    const payload = { category: 'other', description: `log probe ${randomUUID()}`, locale: 'en' };

    try {
      const submit = await fetch(`${baseUrl}/api/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(submit.status, 201);
      const body = await submit.json();

      const rows = await pool.query(
        `select id from incident_reports where reference_code = $1`,
        [body.referenceCode],
      );
      createdIds.push(rows.rows[0].id);

      await admin('/api/admin/reports?pageSize=1');
    } finally {
      console.log = originalLog;
    }

    const log = lines.join('\n');
    assert.ok(!log.includes('log probe'), 'descriptions must never be logged');
    assert.ok(!log.includes(TOKEN), 'the admin token must never be logged');
    assert.ok(lines.some((line) => line.startsWith('POST /')), 'the request line is still logged');
  });
});
