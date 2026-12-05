import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.INCIDENT_ENCRYPTION_KEY);
const ADMIN_TOKEN = process.env.MODERATOR_TOKEN && process.env.MODERATOR_TOKEN.length >= 16
  ? process.env.MODERATOR_TOKEN
  : 'test-moderator-token-123456';

if (!process.env.MODERATOR_TOKEN || process.env.MODERATOR_TOKEN.length < 16) {
  process.env.MODERATOR_TOKEN = ADMIN_TOKEN;
}

const TEST_DOMAIN = 'orgtest.alegnta.local';

function extractSessionCookie(response) {
  const setCookie = response.headers.get('set-cookie');
  if (!setCookie) return null;
  return setCookie.split(';')[0];
}

function validRegistrationPayload(suffix, overrides = {}) {
  return {
    accountEmail: `account-${suffix}@${TEST_DOMAIN}`,
    password: 'StrongPassword123',
    organizationName: `Org Test Support ${suffix}`,
    organizationNameAm: `የሙከራ ድርጅት ${suffix}`,
    organizationType: 'womens_support',
    registrationInfo: `Custom License Ref #${suffix}`,
    description: 'Confidential shelter, legal advice, and counselling for women and girls.',
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    physicalAddress: 'Bole Sub-city, Woreda 03',
    contactEmail: `contact-${suffix}@${TEST_DOMAIN}`,
    contactPhone: '+251 11 555 0100',
    websiteOrSocial: 'https://example.org/support',
    servicesOffered: ['Psychological counselling', 'Legal aid'],
    languagesSupported: ['Amharic', 'English'],
    ...overrides,
  };
}

describe(
  'Organization registration, auth, verification, and public directory API',
  { skip: hasDatabase ? false : 'DATABASE_URL or INCIDENT_ENCRYPTION_KEY is not set' },
  () => {
    let server;
    let baseUrl;

    before(async () => {
      await pool.query(`delete from organizations where email like $1`, [`%@${TEST_DOMAIN}`]);
      server = createApp({ clientUrl: 'http://localhost:5173' }).listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(async () => {
      await pool.query(`delete from organizations where email like $1`, [`%@${TEST_DOMAIN}`]);
      await new Promise((resolve) => server.close(resolve));
    });

    it('hashes passwords, encrypts registration info, and defaults status to pending_verification', async () => {
      const payload = validRegistrationPayload('alpha');
      const res = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 201);
      const cookie = extractSessionCookie(res);
      assert.ok(cookie && cookie.startsWith('alegnta_org_session='));

      const body = await res.json();
      assert.equal(body.organization.name, payload.organizationName);
      assert.equal(body.organization.verificationStatus, 'pending_verification');
      assert.equal(body.organization.registrationInfo, payload.registrationInfo);
      assert.equal('passwordHash' in body.organization, false);

      const dbRow = await pool.query(
        `select password_hash, registration_info_ciphertext, verification_status
           from organizations where id = $1`,
        [body.organization.id],
      );
      assert.equal(dbRow.rowCount, 1);
      assert.ok(dbRow.rows[0].password_hash.startsWith('scrypt$'));
      assert.notEqual(dbRow.rows[0].password_hash, payload.password);
      assert.ok(dbRow.rows[0].registration_info_ciphertext.startsWith('v1.'));
      assert.equal(
        dbRow.rows[0].registration_info_ciphertext.includes(payload.registrationInfo),
        false,
      );
      assert.equal(dbRow.rows[0].verification_status, 'pending_verification');

      // Duplicate account email is rejected.
      const dupRes = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(dupRes.status, 409);
    });

    it('rejects invalid inputs, unsafe URLs, and self-verification attempts', async () => {
      // Self-verification attempt during registration
      const cheatReg = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          validRegistrationPayload('cheat', { verificationStatus: 'verified' }),
        ),
      });
      assert.equal(cheatReg.status, 400);

      // Unsafe javascript: URL
      const xssUrlReg = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          validRegistrationPayload('xss', { websiteOrSocial: 'javascript:alert(1)' }),
        ),
      });
      assert.equal(xssUrlReg.status, 400);

      // Weak password
      const weakPassReg = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRegistrationPayload('weak', { password: 'short' })),
      });
      assert.equal(weakPassReg.status, 400);
    });

    it('restricts dashboard endpoints to authenticated orgs and prevents self-verification on profile updates', async () => {
      const unauthMe = await fetch(`${baseUrl}/api/org/me`);
      assert.equal(unauthMe.status, 401);

      const unauthProfile = await fetch(`${baseUrl}/api/org/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city: 'Adama' }),
      });
      assert.equal(unauthProfile.status, 401);

      const payload = validRegistrationPayload('beta');
      const regRes = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(regRes.status, 201);
      const cookie = extractSessionCookie(regRes);

      // Organization cannot set its own verificationStatus via PATCH /api/org/profile
      const selfVerifyRes = await fetch(`${baseUrl}/api/org/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
        },
        body: JSON.stringify({ verificationStatus: 'verified' }),
      });
      assert.equal(selfVerifyRes.status, 400);

      // Valid profile update works
      const updateRes = await fetch(`${baseUrl}/api/org/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
        },
        body: JSON.stringify({ city: 'Hawassa', region: 'Sidama' }),
      });
      assert.equal(updateRes.status, 200);
      const updatedBody = await updateRes.json();
      assert.equal(updatedBody.organization.city, 'Hawassa');
      assert.equal(updatedBody.organization.verificationStatus, 'pending_verification');

      // Logout revokes session
      const logoutRes = await fetch(`${baseUrl}/api/organizations/logout`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      assert.equal(logoutRes.status, 200);

      const afterLogoutMe = await fetch(`${baseUrl}/api/org/me`, {
        headers: { Cookie: cookie },
      });
      assert.equal(afterLogoutMe.status, 401);

      // Wrong password rejected; valid login succeeds
      const badLogin = await fetch(`${baseUrl}/api/organizations/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: payload.accountEmail, password: 'WrongPassword99' }),
      });
      assert.equal(badLogin.status, 401);

      const goodLogin = await fetch(`${baseUrl}/api/organizations/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: payload.accountEmail, password: payload.password }),
      });
      assert.equal(goodLogin.status, 200);
      const newCookie = extractSessionCookie(goodLogin);
      assert.ok(newCookie);

      const meAfterLogin = await fetch(`${baseUrl}/api/org/me`, {
        headers: { Cookie: newCookie },
      });
      assert.equal(meAfterLogin.status, 200);
    });

    it('encrypts uploaded documents, checks magic bytes, and restricts access to owner and admin', async () => {
      const payloadA = validRegistrationPayload('doc-a');
      const payloadB = validRegistrationPayload('doc-b');

      const [resA, resB] = await Promise.all([
        fetch(`${baseUrl}/api/organizations/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadA),
        }),
        fetch(`${baseUrl}/api/organizations/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadB),
        }),
      ]);

      const orgA = (await resA.json()).organization;
      const cookieA = extractSessionCookie(resA);
      const cookieB = extractSessionCookie(resB);

      // Disguised HTML payload claiming to be PNG is rejected
      const fakePng = new FormData();
      fakePng.append(
        'file',
        new File(['<html><script>alert(1)</script></html>'], 'evil.png', { type: 'image/png' }),
      );
      const fakeRes = await fetch(`${baseUrl}/api/org/documents`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: fakePng,
      });
      assert.equal(fakeRes.status, 400);

      // Valid PDF upload succeeds and is encrypted at rest
      const pdfBytes = Buffer.from('%PDF-1.4\n%Test document payload\n%%EOF');
      const validPdf = new FormData();
      validPdf.append('label', 'Registration certificate');
      validPdf.append('file', new File([pdfBytes], 'certificate.pdf', { type: 'application/pdf' }));

      const uploadRes = await fetch(`${baseUrl}/api/org/documents`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: validPdf,
      });
      assert.equal(uploadRes.status, 201);
      const docMeta = (await uploadRes.json()).document;
      assert.equal(docMeta.documentLabel, 'Registration certificate');

      const dbDoc = await pool.query(
        `select content_ciphertext from organization_documents where id = $1`,
        [docMeta.id],
      );
      assert.equal(dbDoc.rowCount, 1);
      assert.equal(dbDoc.rows[0].content_ciphertext.includes(Buffer.from('%PDF-1.4')), false);

      // Unauthenticated user and Organization B cannot access Organization A's document
      const unauthDownload = await fetch(`${baseUrl}/api/org/documents/${docMeta.id}`);
      assert.equal(unauthDownload.status, 401);

      const crossOrgDownload = await fetch(`${baseUrl}/api/org/documents/${docMeta.id}`, {
        headers: { Cookie: cookieB },
      });
      assert.equal(crossOrgDownload.status, 404);

      // Owner can download decrypted bytes
      const ownerDownload = await fetch(`${baseUrl}/api/org/documents/${docMeta.id}`, {
        headers: { Cookie: cookieA },
      });
      assert.equal(ownerDownload.status, 200);
      assert.equal(ownerDownload.headers.get('x-content-type-options'), 'nosniff');
      const downloadedBuf = Buffer.from(await ownerDownload.arrayBuffer());
      assert.deepEqual(downloadedBuf, pdfBytes);

      // Admin can review and download decrypted document
      const adminDoc = await fetch(
        `${baseUrl}/api/admin/organizations/${orgA.id}/documents/${docMeta.id}`,
        {
          headers: { 'X-Moderator-Token': ADMIN_TOKEN },
        },
      );
      assert.equal(adminDoc.status, 200);
      assert.deepEqual(Buffer.from(await adminDoc.arrayBuffer()), pdfBytes);
    });

    it('runs the full verification workflow and exposes only verified organizations & published services publicly', async () => {
      const payload = validRegistrationPayload('workflow', {
        organizationName: 'Addis Women Legal Aid Network',
        organizationType: 'legal_aid',
      });

      const regRes = await fetch(`${baseUrl}/api/organizations/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(regRes.status, 201);
      const { organization: org } = await regRes.json();
      const cookie = extractSessionCookie(regRes);

      // Pending organization cannot publish a service
      const blockedPublish = await fetch(`${baseUrl}/api/org/services`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          title: 'Free Legal Hotline',
          category: 'legal',
          description: 'Confidential legal consultations for women.',
          availabilityHours: 'Mon-Fri 08:30-17:00',
          isPublished: true,
        }),
      });
      assert.equal(blockedPublish.status, 403);

      // Pending organization CAN save a draft service
      const draftServiceRes = await fetch(`${baseUrl}/api/org/services`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          title: 'Free Legal Hotline',
          category: 'legal',
          description: 'Confidential legal consultations for women.',
          availabilityHours: 'Mon-Fri 08:30-17:00',
          contactPhone: '+251 11 555 0909',
          isPublished: false,
        }),
      });
      assert.equal(draftServiceRes.status, 201);
      const { service: draftService } = await draftServiceRes.json();

      // Pending organization must NOT appear in any public directory endpoint
      const dirWhilePending = await fetch(`${baseUrl}/api/organizations/directory`);
      const dirPendingBody = await dirWhilePending.json();
      assert.equal(
        dirPendingBody.organizations.some((item) => item.id === org.id),
        false,
      );

      const supportDirPending = await fetch(`${baseUrl}/api/support/directory`);
      const supportPendingBody = await supportDirPending.json();
      assert.equal(
        supportPendingBody.entries.some((item) => item.id === org.id),
        false,
      );

      // Non-admin cannot access admin verification endpoints
      const unauthAdmin = await fetch(`${baseUrl}/api/admin/organizations`);
      assert.equal(unauthAdmin.status, 401);

      // Admin views organization detail (including decrypted registration info)
      const adminDetailRes = await fetch(`${baseUrl}/api/admin/organizations/${org.id}`, {
        headers: { 'X-Moderator-Token': ADMIN_TOKEN },
      });
      assert.equal(adminDetailRes.status, 200);
      const adminDetail = await adminDetailRes.json();
      assert.equal(adminDetail.organization.registrationInfo, payload.registrationInfo);

      // Admin rejects first with notes -> still absent from public directory
      const rejectRes = await fetch(`${baseUrl}/api/admin/organizations/${org.id}/verification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Moderator-Token': ADMIN_TOKEN,
        },
        body: JSON.stringify({
          status: 'rejected',
          notes: 'Please clarify office hours.',
        }),
      });
      assert.equal(rejectRes.status, 200);
      const rejectedBody = await rejectRes.json();
      assert.equal(rejectedBody.organization.verificationStatus, 'rejected');
      assert.equal(rejectedBody.organization.verificationNotes, 'Please clarify office hours.');

      const dirWhileRejected = await fetch(`${baseUrl}/api/organizations/directory`);
      assert.equal(
        (await dirWhileRejected.json()).organizations.some((item) => item.id === org.id),
        false,
      );

      // Admin verifies the organization
      const verifyRes = await fetch(`${baseUrl}/api/admin/organizations/${org.id}/verification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Moderator-Token': ADMIN_TOKEN,
        },
        body: JSON.stringify({
          status: 'verified',
          notes: 'Confirmed contact details and documentation.',
        }),
      });
      assert.equal(verifyRes.status, 200);
      const verifiedBody = await verifyRes.json();
      assert.equal(verifiedBody.organization.verificationStatus, 'verified');
      assert.ok(verifiedBody.organization.verifiedAt);

      // Verified organization can now publish its service
      const publishRes = await fetch(`${baseUrl}/api/org/services/${draftService.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ isPublished: true }),
      });
      assert.equal(publishRes.status, 200);
      assert.equal((await publishRes.json()).service.isPublished, true);

      // Verified organization + published service appear in public directory WITHOUT private fields
      const dirVerified = await fetch(`${baseUrl}/api/organizations/directory`);
      assert.equal(dirVerified.status, 200);
      const dirVerifiedBody = await dirVerified.json();
      const publicEntry = dirVerifiedBody.organizations.find((item) => item.id === org.id);
      assert.ok(publicEntry);
      assert.equal(publicEntry.name, payload.organizationName);
      assert.equal(publicEntry.publishedServices.length, 1);
      assert.equal(publicEntry.publishedServices[0].title, 'Free Legal Hotline');
      assert.equal('accountEmail' in publicEntry, false);
      assert.equal('registrationInfo' in publicEntry, false);
      assert.equal('verificationNotes' in publicEntry, false);

      // Also appears in /api/support/directory
      const supportVerified = await fetch(`${baseUrl}/api/support/directory`);
      const supportVerifiedBody = await supportVerified.json();
      const supportEntry = supportVerifiedBody.entries.find((item) => item.id === org.id);
      assert.ok(supportEntry);
      assert.equal(supportEntry.publishedServices.length, 1);

      // If admin later rejects the verified organization, it disappears from public directories
      const revokeRes = await fetch(`${baseUrl}/api/admin/organizations/${org.id}/verification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Moderator-Token': ADMIN_TOKEN,
        },
        body: JSON.stringify({ status: 'rejected', notes: 'Listing suspended' }),
      });
      assert.equal(revokeRes.status, 200);

      const dirAfterRevoke = await fetch(`${baseUrl}/api/organizations/directory`);
      assert.equal(
        (await dirAfterRevoke.json()).organizations.some((item) => item.id === org.id),
        false,
      );
    });
  },
);
