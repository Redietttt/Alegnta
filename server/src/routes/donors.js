import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import {
  clearDonorSessionCookie,
  createDonorSession,
  requireDonorAuth,
  revokeDonorSession,
  setDonorSessionCookie,
} from '../lib/donorAuth.js';
import {
  hashPassword,
  parseCookies,
  verifyPasswordConstantTime,
} from '../lib/orgAuth.js';

const router = Router();
const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(2).max(120),
  donorType: z.enum(['individual', 'organization']),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
}).strict();
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict();
const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true, standardHeaders: 'draft-7', legacyHeaders: false });

function requireJson(req, res, next) {
  if (!req.is('application/json')) return res.status(415).json({ error: 'unsupported_media_type' });
  return next();
}

function publicDonor(row) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    donorType: row.donor_type,
    contactPhone: row.contact_phone,
    createdAt: row.created_at,
  };
}

router.post('/register', registerLimiter, requireJson, async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_registration' });
  const input = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const inserted = await client.query(
      `insert into donors (email, password_hash, display_name, donor_type, contact_phone)
       values ($1, $2, $3, $4, $5) returning id, email, display_name, donor_type, contact_phone, created_at`,
      [input.email, await hashPassword(input.password), input.displayName, input.donorType, input.contactPhone || null],
    );
    const session = await createDonorSession(inserted.rows[0].id, client);
    await client.query('commit');
    setDonorSessionCookie(res, session.token);
    return res.status(201).json({ donor: publicDonor(inserted.rows[0]) });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    if (error?.code === '23505') return res.status(409).json({ error: 'email_already_registered' });
    return next(error);
  } finally {
    client.release();
  }
});

router.post('/login', loginLimiter, requireJson, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_credentials_format' });
  try {
    const result = await pool.query(`select * from donors where email = $1`, [parsed.data.email]);
    const row = result.rows[0] ?? null;
    const valid = await verifyPasswordConstantTime(parsed.data.password, row?.password_hash ?? null);
    if (!row || !valid) return res.status(401).json({ error: 'invalid_credentials' });
    const session = await createDonorSession(row.id);
    setDonorSessionCookie(res, session.token);
    return res.json({ donor: publicDonor(row) });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = parseCookies(req.headers.cookie).alegnta_donor_session;
    await revokeDonorSession(token);
    clearDonorSessionCookie(res);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireDonorAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `select d.id, d.campaign_id, d.amount, d.currency, d.status, d.created_at,
              c.title as campaign_title, o.name as organization_name
         from charity_donations d
         join charity_campaigns c on c.id = d.campaign_id
         join organizations o on o.id = c.organization_id
        where d.donor_id = $1 order by d.created_at desc limit 100`,
      [req.donor.id],
    );
    return res.json({
      donor: publicDonor(req.donor),
      donations: result.rows.map((row) => ({
        id: row.id,
        campaignId: row.campaign_id,
        campaignTitle: row.campaign_title,
        organizationName: row.organization_name,
        amount: row.amount,
        currency: row.currency,
        status: row.status,
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
