import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

// Community safety intelligence tests. They need a migrated PostgreSQL database;
// without DATABASE_URL the suite is skipped rather than failing a checkout.
const TOKEN = 'test-intelligence-token-0123456789';
process.env.MODERATOR_TOKEN = TOKEN;
process.env.SAFETY_MIN_REPORTS = '3';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const PREFIX = 'INTTEST';

describe(
  'Community safety intelligence API',
  { skip: hasDatabase ? false : 'DATABASE_URL is not set' },
  () => {
    let server;
    let baseUrl;
    const areaKey = `${PREFIX}-${randomUUID().slice(0, 8)}`;
    const secondAreaKey = `${PREFIX}-other-${randomUUID().slice(0, 8)}`;

    async function insertApproved({ count, category, transportType, key, lat, lng, status }) {
      for (let index = 0; index < count; index += 1) {
        await pool.query(
          `insert into incident_reports
             (id, reference_code, category, transport_type, time_of_day, occurred_on,
              locale, status, area_key, grid_lat, grid_lng)
           values ($1, $2, $3, $4, 'evening', current_date - 3, 'en', $5, $6, $7, $8)`,
          [
            randomUUID(),
            `${PREFIX}-${randomUUID().slice(0, 12)}`,
            category,
            transportType,
            status,
            key,
            lat,
            lng,
          ],
        );
      }
    }

    before(async () => {
      server = createApp({ clientUrl: 'http://localhost:5173' }).listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;

      // Three approved geocoded reports publish as a cluster.
      await insertApproved({
        count: 3,
        category: 'transit_harassment',
        transportType: 'minibus',
        key: areaKey,
        lat: 9.01,
        lng: 38.76,
        status: 'approved_for_aggregation',
      });
      // Two approved reports in another cell are real but below the threshold.
      await insertApproved({
        count: 2,
        category: 'transit_harassment',
        transportType: 'bus',
        key: secondAreaKey,
        lat: 8.99,
        lng: 38.74,
        status: 'approved_for_aggregation',
      });
      // Pending and rejected reports in the same cell must never be counted.
      await insertApproved({
        count: 4,
        category: 'stalking_intimidation',
        transportType: 'minibus',
        key: areaKey,
        lat: 9.01,
        lng: 38.76,
        status: 'pending_review',
      });
      await insertApproved({
        count: 4,
        category: 'other',
        transportType: 'minibus',
        key: areaKey,
        lat: 9.01,
        lng: 38.76,
        status: 'rejected',
      });
    });

    after(async () => {
      await pool.query(`delete from incident_reports where reference_code like $1`, [
        `${PREFIX}-%`,
      ]);
      await new Promise((resolve) => server.close(resolve));
    });

    it('publishes only thresholded aggregates with a provenance label', async () => {
      const response = await fetch(`${baseUrl}/api/safety/intelligence`);
      assert.equal(response.status, 200);
      const body = await response.json();

      assert.equal(body.threshold, 3);
      assert.ok(Array.isArray(body.provenance));
      assert.ok(body.provenance.some((entry) => entry.id === 'moderator_approved'));

      const ours = body.clusters.filter((cluster) => cluster.areaKey === areaKey);
      assert.equal(ours.length, 1);
      assert.equal(ours[0].reportCount, 3);
      assert.equal(ours[0].provenance, 'moderator_approved');
      assert.equal(ours[0].placeKind, 'minibus_route');

      // The below-threshold cell is withheld, not shown with a count of 2.
      assert.equal(
        body.clusters.filter((cluster) => cluster.areaKey === secondAreaKey).length,
        0,
      );
      assert.ok(body.clusters.every((cluster) => cluster.reportCount >= body.threshold));
      assert.ok(body.withheldGroupCount >= 1);

      // Unapproved reports in the same cell never contribute.
      const others = body.clusters.filter(
        (cluster) => cluster.areaKey === areaKey && cluster.category !== 'transit_harassment',
      );
      assert.equal(others.length, 0);
    });

    it('never returns report content, references or exact locations', async () => {
      const response = await fetch(`${baseUrl}/api/safety/intelligence`);
      const body = await response.json();
      const serialised = JSON.stringify(body);

      for (const forbidden of [
        'referenceCode',
        'registration',
        'vehicleDescription',
        'routeOrDestination',
        'preciseLocation',
        'ciphertext',
        'journeyMinutes',
      ]) {
        assert.equal(serialised.includes(forbidden), false, forbidden);
      }

      // Only the provenance explanations use the word 'description'; no cluster
      // carries a report's own description field.
      for (const cluster of body.clusters) {
        assert.equal('description' in cluster, false);
        assert.equal('note' in cluster, false);
      }
    });

    it('requires a moderator token for the analytics aggregate', async () => {
      const anonymous = await fetch(`${baseUrl}/api/admin/analytics`);
      assert.equal(anonymous.status, 401);

      const response = await fetch(`${baseUrl}/api/admin/analytics`, {
        headers: { 'X-Moderator-Token': TOKEN },
      });
      assert.equal(response.status, 200);
      const body = await response.json();

      assert.ok(body.totals.approvedForAggregation >= 5);
      assert.ok(body.totals.pendingReview >= 4);
      assert.deepEqual(body.publication.threshold, 3);

      const published = body.areas.find(
        (area) => area.areaKey === areaKey && area.category === 'transit_harassment',
      );
      assert.equal(published.publicVisible, true);

      const withheld = body.areas.find((area) => area.areaKey === secondAreaKey);
      assert.equal(withheld.reportCount, 2);
      assert.equal(withheld.publicVisible, false);

      assert.deepEqual(
        body.provenance.map((entry) => entry.id).sort(),
        ['community_submitted', 'moderator_approved', 'synthetic_demo'],
      );
    });

    it('counts journey modes only for approved reports', async () => {
      const reportId = randomUUID();
      await pool.query(
        `insert into incident_reports (id, reference_code, category, status)
         values ($1, $2, 'other', 'approved_for_aggregation')`,
        [reportId, `${PREFIX}-J-${randomUUID().slice(0, 8)}`],
      );
      await pool.query(
        `insert into journey_fingerprints (incident_id, transport_mode)
         values ($1, 'light_rail')`,
        [reportId],
      );

      const response = await fetch(`${baseUrl}/api/admin/analytics`, {
        headers: { 'X-Moderator-Token': TOKEN },
      });
      const body = await response.json();
      const mode = body.journeyModes.find((entry) => entry.id === 'light_rail');
      assert.ok(mode);
      assert.ok(mode.count >= 1);
    });
  },
);
