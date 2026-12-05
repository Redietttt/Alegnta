import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

// First-Hours Support Guide and verified directory tests. The guide route needs a
// migrated database only for the directory table; without DATABASE_URL the suite
// is skipped.
const hasDatabase = Boolean(process.env.DATABASE_URL);
const PREFIX = 'INTTEST-SUPPORT';

describe(
  'First-Hours Support Guide API',
  { skip: hasDatabase ? false : 'DATABASE_URL is not set' },
  () => {
    let server;
    let baseUrl;
    const verifiedName = `${PREFIX} verified clinic`;
    const unverifiedName = `${PREFIX} unconfirmed clinic`;

    before(async () => {
      server = createApp({ clientUrl: 'http://localhost:5173' }).listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;

      await pool.query(
        `insert into support_directory
           (id, organisation_name, service_type, area, phone, hours, services,
            verification_status, verified_at, verified_by)
         values ($1, $2, 'medical', 'Test area', '+000 000 0000', 'Mon–Fri',
                 'Test services only', 'verified', now(), 'test-reviewer')`,
        [randomUUID(), verifiedName],
      );
      await pool.query(
        `insert into support_directory
           (id, organisation_name, service_type, phone, verification_status)
         values ($1, $2, 'legal', '+111 111 1111', 'unverified')`,
        [randomUUID(), unverifiedName],
      );
    });

    after(async () => {
      await pool.query(`delete from support_directory where organisation_name like $1`, [
        `${PREFIX}%`,
      ]);
      await new Promise((resolve) => server.close(resolve));
    });

    it('serves the guide to anonymous readers with a review status', async () => {
      const response = await fetch(`${baseUrl}/api/support/first-hours`);
      assert.equal(response.status, 200);
      const body = await response.json();

      assert.equal(body.guide.reviewStatus, 'awaiting_clinical_review');
      assert.ok(body.guide.timeOptions.some((option) => option.id === 'over_72h'));
      assert.ok(body.guide.timeOptions.some((option) => option.id === 'unsure'));
      assert.ok(body.guide.afterSeventyTwoHours.en.length > 0);

      const ids = body.guide.sections.map((section) => section.id);
      for (const required of [
        'urgent_medical',
        'hiv_pep',
        'emergency_contraception',
        'examination_evidence',
        'psychological_support',
        'legal_support',
      ]) {
        assert.ok(ids.includes(required), required);
      }
      assert.ok(body.guide.sections.every((section) => section.reviewStatus === 'awaiting_clinical_review'));

      // Both languages must be present for every clinical section.
      for (const section of body.guide.sections) {
        assert.ok(section.title.en && section.title.am);
        assert.ok(section.points.en.length > 0 && section.points.am.length > 0);
      }
    });

    it('invents no doses, deadlines or treatment instructions', async () => {
      const response = await fetch(`${baseUrl}/api/support/first-hours`);
      const body = await response.json();
      const serialised = JSON.stringify(body.guide);

      for (const pattern of [
        /\b\d+\s?(mg|ml|mcg|tablet|capsule|pill|dose)/i,
        /\btake\s+\d/i,
        /\bwithin\s+\d+\s+hours\b/i,
        /\bstart(ed)?\s+within\b/i,
      ]) {
        assert.equal(pattern.test(serialised), false, String(pattern));
      }
    });

    it('returns only verified directory entries', async () => {
      const response = await fetch(`${baseUrl}/api/support/directory`);
      assert.equal(response.status, 200);
      const body = await response.json();

      const names = body.entries.map((entry) => entry.name);
      assert.ok(names.includes(verifiedName));
      assert.equal(names.includes(unverifiedName), false);
      assert.ok(body.entries.every((entry) => entry.verifiedAt !== null));
      assert.equal(body.verifiedCount, body.entries.length);
    });

    it('reads the guide without an account, a report or any stored selection', async () => {
      const response = await fetch(`${baseUrl}/api/support/first-hours`);
      assert.equal(response.status, 200);
      // No cookies or identifiers are set by either guide route.
      assert.equal(response.headers.get('set-cookie'), null);
    });
  },
);
