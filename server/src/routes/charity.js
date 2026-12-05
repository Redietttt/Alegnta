import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireDonorAuth } from '../lib/donorAuth.js';
import { requireOrganizationAuth } from '../lib/orgAuth.js';
import { requireModerator } from '../lib/moderatorAuth.js';

const router = Router();
const CATEGORIES = [
  'emergency_assistance',
  'temporary_accommodation',
  'medical_support',
  'education_scholarships',
  'skills_employment',
  'womens_empowerment',
];
const campaignSchema = z.object({
  title: z.string().trim().min(5).max(120),
  category: z.enum(CATEGORIES),
  description: z.string().trim().min(30).max(3000),
  goalAmount: z.number().int().min(1).max(50_000_000),
}).strict();
const donationSchema = z.object({
  campaignId: z.string().uuid(),
  amount: z.number().int().min(1).max(50_000_000),
  idempotencyKey: z.string().uuid(),
}).strict();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireJson(req, res, next) {
  if (!req.is('application/json')) return res.status(415).json({ error: 'unsupported_media_type' });
  return next();
}

function campaignSelect(where) {
  return `select c.id, c.organization_id, c.title, c.category, c.description,
                 c.goal_amount, c.status, c.created_at, c.updated_at,
                 o.name as organization_name, o.verified_at,
                 coalesce(sum(d.amount) filter (where d.status = 'completed'), 0)::int as amount_raised,
                 coalesce(sum(d.amount) filter (where d.status = 'simulated'), 0)::int as demo_amount,
                 count(d.id) filter (where d.status in ('completed', 'simulated'))::int as donation_count
            from charity_campaigns c
            join organizations o on o.id = c.organization_id
            left join charity_donations d on d.campaign_id = c.id
           ${where}
           group by c.id, o.id`;
}

function serializeCampaign(row) {
  return {
    id: row.id,
    organizationId: row.organization_id,
    title: row.title,
    category: row.category,
    description: row.description,
    goalAmount: row.goal_amount,
    amountRaised: row.amount_raised,
    simulatedAmount: row.demo_amount,
    donationCount: row.donation_count,
    status: row.status,
    organizationName: row.organization_name,
    organizationVerifiedAt: row.verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/campaigns', async (_req, res, next) => {
  try {
    const result = await pool.query(
      `${campaignSelect(`where c.status = 'approved' and o.verification_status = 'verified'`)}
       order by c.created_at desc`,
    );
    return res.json({ campaigns: result.rows.map(serializeCampaign), categories: CATEGORIES });
  } catch (error) {
    return next(error);
  }
});

router.get('/campaigns/mine', requireOrganizationAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `${campaignSelect('where c.organization_id = $1')} order by c.created_at desc`,
      [req.organization.id],
    );
    return res.json({ campaigns: result.rows.map(serializeCampaign) });
  } catch (error) {
    return next(error);
  }
});

router.post('/campaigns', requireOrganizationAuth, requireJson, async (req, res, next) => {
  if (req.organization.verification_status !== 'verified') {
    return res.status(403).json({ error: 'verified_organization_required' });
  }
  const parsed = campaignSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_campaign' });
  try {
    const { title, category, description, goalAmount } = parsed.data;
    const inserted = await pool.query(
      `insert into charity_campaigns (organization_id, title, category, description, goal_amount)
       values ($1, $2, $3, $4, $5) returning id`,
      [req.organization.id, title, category, description, goalAmount],
    );
    const result = await pool.query(
      `${campaignSelect('where c.id = $1')}`,
      [inserted.rows[0].id],
    );
    return res.status(201).json({ campaign: serializeCampaign(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/campaigns/:id', requireOrganizationAuth, requireJson, async (req, res, next) => {
  if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'invalid_campaign_id' });
  const parsed = campaignSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_campaign' });
  if (req.organization.verification_status !== 'verified') {
    return res.status(403).json({ error: 'verified_organization_required' });
  }
  try {
    const { title, category, description, goalAmount } = parsed.data;
    const updated = await pool.query(
      `update charity_campaigns
          set title = $1, category = $2, description = $3, goal_amount = $4,
              status = 'pending_review',
              reviewed_at = null,
              updated_at = now()
        where id = $5 and organization_id = $6 and status <> 'closed' returning id`,
      [title, category, description, goalAmount, req.params.id, req.organization.id],
    );
    if (!updated.rowCount) return res.status(404).json({ error: 'campaign_not_found' });
    const result = await pool.query(`${campaignSelect('where c.id = $1')}`, [req.params.id]);
    return res.json({ campaign: serializeCampaign(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

router.post('/donations', requireDonorAuth, requireJson, async (req, res, next) => {
  const parsed = donationSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_donation' });
  const { campaignId, amount, idempotencyKey } = parsed.data;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const previous = await client.query(
      `select id, campaign_id, amount, status, currency, created_at
         from charity_donations where donor_id = $1 and idempotency_key = $2`,
      [req.donor.id, idempotencyKey],
    );
    if (previous.rowCount) {
      const donation = previous.rows[0];
      if (donation.campaign_id !== campaignId || donation.amount !== amount) {
        await client.query('rollback');
        return res.status(409).json({ error: 'idempotency_key_reused' });
      }
      await client.query('commit');
      return res.json({ donation: serializeDonation(donation), replayed: true });
    }
    const campaign = await client.query(
      `select c.id from charity_campaigns c
         join organizations o on o.id = c.organization_id
        where c.id = $1 and c.status = 'approved' and o.verification_status = 'verified'
        for share of c`,
      [campaignId],
    );
    if (!campaign.rowCount) {
      await client.query('rollback');
      return res.status(404).json({ error: 'campaign_not_found' });
    }
    let replayed = false;
    let inserted = await client.query(
      `insert into charity_donations
         (donor_id, campaign_id, amount, status, idempotency_key)
       values ($1, $2, $3, 'simulated', $4)
       on conflict (donor_id, idempotency_key) do nothing
       returning id, campaign_id, amount, status, currency, created_at`,
      [req.donor.id, campaignId, amount, idempotencyKey],
    );
    if (!inserted.rowCount) {
      const replay = await client.query(
        `select id, campaign_id, amount, status, currency, created_at
           from charity_donations where donor_id = $1 and idempotency_key = $2`,
        [req.donor.id, idempotencyKey],
      );
      const donation = replay.rows[0];
      if (donation.campaign_id !== campaignId || donation.amount !== amount) {
        await client.query('rollback');
        return res.status(409).json({ error: 'idempotency_key_reused' });
      }
      inserted = replay;
      replayed = true;
    }
    await client.query('commit');
    return res.status(replayed ? 200 : 201).json({
      donation: serializeDonation(inserted.rows[0]),
      replayed,
      message: 'Simulated demo contribution only. No payment was made.',
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
});

function serializeDonation(row) {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
  };
}

router.get('/admin/overview', requireModerator, async (_req, res, next) => {
  try {
    const [campaigns, totals] = await Promise.all([
      pool.query(
        `${campaignSelect('')}
         order by case c.status when 'pending_review' then 0 else 1 end, c.created_at desc limit 100`,
      ),
      pool.query(
        `select count(*)::int as donation_count,
                coalesce(sum(amount) filter (where status = 'completed'), 0)::int as confirmed_amount,
                coalesce(sum(amount) filter (where status = 'simulated'), 0)::int as simulated_amount
           from charity_donations`,
      ),
    ]);
    return res.json({
      campaigns: campaigns.rows.map(serializeCampaign),
      totals: totals.rows[0],
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/admin/campaigns/:id', requireModerator, requireJson, async (req, res, next) => {
  if (!UUID_PATTERN.test(req.params.id)) return res.status(400).json({ error: 'invalid_campaign_id' });
  const parsed = z.object({ status: z.enum(['approved', 'rejected']) }).strict().safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: 'invalid_campaign_review' });
  try {
    const updated = await pool.query(
      `update charity_campaigns c
          set status = $1, reviewed_at = now(), updated_at = now()
         from organizations o
        where c.organization_id = o.id and c.id = $2
          and c.status = 'pending_review' and o.verification_status = 'verified'
        returning c.id`,
      [parsed.data.status, req.params.id],
    );
    if (!updated.rowCount) return res.status(404).json({ error: 'pending_campaign_not_found' });
    return res.json({ status: parsed.data.status });
  } catch (error) {
    return next(error);
  }
});

export { CATEGORIES };
export default router;
