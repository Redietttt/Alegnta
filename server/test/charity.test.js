import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const ADMIN_TOKEN = process.env.MODERATOR_TOKEN && process.env.MODERATOR_TOKEN.length >= 16
  ? process.env.MODERATOR_TOKEN
  : 'test-moderator-token-123456';
if (!process.env.MODERATOR_TOKEN || process.env.MODERATOR_TOKEN.length < 16) {
  process.env.MODERATOR_TOKEN = ADMIN_TOKEN;
}

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
const ORG_EMAIL = `org-${suffix}@charitytest.alegnta.local`;
const DONOR_EMAIL = `donor-${suffix}@charitytest.alegnta.local`;

function cookie(response, name) {
  return response.headers.get('set-cookie')?.split(';')[0].replace(`${name}=`, '') ?? '';
}

describe('charity campaign and donor API', { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, () => {
  let server;
  let baseUrl;
  let organizationId;
  let donorId;

  before(async () => {
    server = createApp({ clientUrl: 'http://localhost:5173' }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (donorId) await pool.query(`delete from charity_donations where donor_id = $1`, [donorId]);
    await pool.query(`delete from donors where email = $1`, [DONOR_EMAIL]);
    await pool.query(`delete from organizations where email = $1`, [ORG_EMAIL]);
    await new Promise((resolve) => server.close(resolve));
  });

  it('requires verified organizations and approved campaigns, then records only idempotent simulated donations', async () => {
    const orgResponse = await fetch(`${baseUrl}/api/organizations/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountEmail: ORG_EMAIL,
        password: 'StrongPassword123',
        organizationName: `Charity Test ${suffix}`,
        organizationType: 'charity',
        description: 'A verified organization supporting women through essential community services.',
        region: 'Addis Ababa',
        city: 'Addis Ababa',
        physicalAddress: 'Test location',
        contactEmail: ORG_EMAIL,
        contactPhone: '+251 11 555 0100',
        servicesOffered: ['Women support'],
        languagesSupported: ['English'],
      }),
    });
    assert.equal(orgResponse.status, 201);
    const { organization } = await orgResponse.json();
    organizationId = organization.id;
    const orgCookie = cookie(orgResponse, 'alegnta_org_session');
    const campaignPayload = {
      title: 'Emergency support for women',
      category: 'emergency_assistance',
      description: 'Short-term emergency assistance for women facing financial hardship.',
      goalAmount: 50000,
    };

    const blockedCampaign = await fetch(`${baseUrl}/api/charity/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_org_session=${orgCookie}` },
      body: JSON.stringify(campaignPayload),
    });
    assert.equal(blockedCampaign.status, 403);

    const verifyOrg = await fetch(`${baseUrl}/api/admin/organizations/${organizationId}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Moderator-Token': ADMIN_TOKEN },
      body: JSON.stringify({ status: 'verified', notes: 'Verified for the charity feature test.' }),
    });
    assert.equal(verifyOrg.status, 200);

    const campaignResponse = await fetch(`${baseUrl}/api/charity/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_org_session=${orgCookie}` },
      body: JSON.stringify(campaignPayload),
    });
    assert.equal(campaignResponse.status, 201);
    const { campaign } = await campaignResponse.json();
    assert.equal(campaign.status, 'pending_review');

    const unauthenticatedAdmin = await fetch(`${baseUrl}/api/charity/admin/overview`);
    assert.equal(unauthenticatedAdmin.status, 401);
    const approval = await fetch(`${baseUrl}/api/charity/admin/campaigns/${campaign.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Moderator-Token': ADMIN_TOKEN },
      body: JSON.stringify({ status: 'approved' }),
    });
    assert.equal(approval.status, 200);

    const publicCampaigns = await fetch(`${baseUrl}/api/charity/campaigns`);
    const publicBody = await publicCampaigns.json();
    assert.equal(publicBody.campaigns.some((item) => item.id === campaign.id), true);
    assert.equal('accountEmail' in publicBody.campaigns.find((item) => item.id === campaign.id), false);

    const donorResponse = await fetch(`${baseUrl}/api/donors/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: DONOR_EMAIL,
        password: 'DonorPassword123',
        displayName: `Donor ${suffix}`,
        donorType: 'individual',
        contactPhone: '+251 911 555 010',
      }),
    });
    assert.equal(donorResponse.status, 201);
    const donor = (await donorResponse.json()).donor;
    donorId = donor.id;
    const donorCookie = cookie(donorResponse, 'alegnta_donor_session');
    const registrationRow = await pool.query(`select password_hash from donors where id = $1`, [donorId]);
    assert.match(registrationRow.rows[0].password_hash, /^scrypt\$/);

    const donationPayload = {
      campaignId: campaign.id,
      amount: 350,
      idempotencyKey: '8b97c3c4-6030-4636-beb6-82c04ef76210',
    };
    const donationResponse = await fetch(`${baseUrl}/api/charity/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_donor_session=${donorCookie}` },
      body: JSON.stringify(donationPayload),
    });
    assert.equal(donationResponse.status, 201);
    assert.match((await donationResponse.json()).message, /No payment was made/);

    const replayResponse = await fetch(`${baseUrl}/api/charity/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_donor_session=${donorCookie}` },
      body: JSON.stringify(donationPayload),
    });
    assert.equal(replayResponse.status, 200);
    assert.equal((await replayResponse.json()).replayed, true);

    const conflictingReplay = await fetch(`${baseUrl}/api/charity/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_donor_session=${donorCookie}` },
      body: JSON.stringify({ ...donationPayload, amount: 351 }),
    });
    assert.equal(conflictingReplay.status, 409);

    const historyResponse = await fetch(`${baseUrl}/api/donors/me`, {
      headers: { Cookie: `alegnta_donor_session=${donorCookie}` },
    });
    const history = await historyResponse.json();
    assert.equal(history.donations.length, 1);
    assert.equal(history.donations[0].status, 'simulated');

    const campaignAfterDonation = (await (await fetch(`${baseUrl}/api/charity/campaigns`)).json())
      .campaigns.find((item) => item.id === campaign.id);
    assert.equal(campaignAfterDonation.amountRaised, 0);
    assert.equal(campaignAfterDonation.simulatedAmount, 350);

    const adminOverviewResponse = await fetch(`${baseUrl}/api/charity/admin/overview`, {
      headers: { 'X-Moderator-Token': ADMIN_TOKEN },
    });
    assert.equal(adminOverviewResponse.status, 200);
    const adminOverview = await adminOverviewResponse.json();
    assert.equal(adminOverview.campaigns.find((item) => item.id === campaign.id).simulatedAmount, 350);

    const editResponse = await fetch(`${baseUrl}/api/charity/campaigns/${campaign.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `alegnta_org_session=${orgCookie}` },
      body: JSON.stringify({ ...campaignPayload, title: 'Updated emergency support campaign' }),
    });
    assert.equal(editResponse.status, 200);
    assert.equal((await editResponse.json()).campaign.status, 'pending_review');
    const hiddenAfterEdit = await (await fetch(`${baseUrl}/api/charity/campaigns`)).json();
    assert.equal(hiddenAfterEdit.campaigns.some((item) => item.id === campaign.id), false);
  });
});
