import { Router } from 'express';
import { pool } from '../db/pool.js';
import { decryptBuffer } from '../lib/encryption.js';
import { requireModerator } from '../lib/moderatorAuth.js';
import {
  serializeDocumentMetadata,
  serializeOrganizationPrivate,
  serializeService,
} from '../lib/orgSerializer.js';
import {
  adminOrgVerificationSchema,
  ORGANIZATION_TYPES,
  VERIFICATION_STATUSES,
} from '../lib/orgValidation.js';

const router = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTOR = 'moderator';

function readEnum(raw, allowed, field) {
  if (raw === undefined || raw === '') return { value: null };
  if (typeof raw !== 'string' || !allowed.includes(raw)) return { error: field };
  return { value: raw };
}

function readInt(raw, fallback, min, max, field) {
  if (raw === undefined || raw === '') return { value: fallback };
  if (typeof raw !== 'string' || !/^\d{1,7}$/.test(raw)) return { error: field };
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return { error: field };
  return { value: parsed };
}

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'unsupported_media_type' });
  }
  return next();
}

/**
 * GET /api/admin/organizations
 * Paginated, filterable queue of organization registrations for admin review.
 */
router.get('/', requireModerator, async (req, res, next) => {
  const status = readEnum(req.query.status, VERIFICATION_STATUSES, 'status');
  const type = readEnum(req.query.type, ORGANIZATION_TYPES, 'type');
  const page = readInt(req.query.page, 1, 1, 10_000, 'page');
  const pageSize = readInt(req.query.pageSize, 10, 1, 50, 'pageSize');

  const invalid = [status, type, page, pageSize].find((entry) => entry.error);
  if (invalid) {
    return res.status(400).json({ error: 'invalid_filter', field: invalid.error });
  }

  const search =
    typeof req.query.q === 'string' && req.query.q.trim() !== ''
      ? req.query.q.trim().slice(0, 100)
      : null;

  const filters = [status.value, type.value, search];

  try {
    const [rows, totals] = await Promise.all([
      pool.query(
        `select o.id,
                o.name,
                o.name_am,
                o.organization_type,
                o.region,
                o.city,
                o.contact_email,
                o.contact_phone,
                o.has_registration_info,
                o.verification_status,
                o.verification_notes,
                o.verified_at,
                o.reviewed_at,
                o.created_at,
                (select count(*)::int from organization_documents d where d.organization_id = o.id) as document_count,
                (select count(*)::int from organization_services s where s.organization_id = o.id) as service_count
           from organizations o
          where ($1::text is null or o.verification_status = $1)
            and ($2::text is null or o.organization_type = $2)
            and ($3::text is null or (
              o.name ilike '%' || $3 || '%'
              or o.city ilike '%' || $3 || '%'
              or o.region ilike '%' || $3 || '%'
              or o.contact_email ilike '%' || $3 || '%'
            ))
          order by
            case o.verification_status
              when 'pending_verification' then 0
              when 'rejected' then 1
              else 2
            end asc,
            o.created_at asc
          limit $4 offset $5`,
        [...filters, pageSize.value, (page.value - 1) * pageSize.value],
      ),
      pool.query(
        `select count(*)::int as total
           from organizations o
          where ($1::text is null or o.verification_status = $1)
            and ($2::text is null or o.organization_type = $2)
            and ($3::text is null or (
              o.name ilike '%' || $3 || '%'
              or o.city ilike '%' || $3 || '%'
              or o.region ilike '%' || $3 || '%'
              or o.contact_email ilike '%' || $3 || '%'
            ))`,
        filters,
      ),
    ]);

    const total = totals.rows[0]?.total ?? 0;

    return res.json({
      page: page.value,
      pageSize: pageSize.value,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize.value)),
      items: rows.rows.map((row) => ({
        id: row.id,
        name: row.name,
        nameAm: row.name_am,
        organizationType: row.organization_type,
        region: row.region,
        city: row.city,
        contactEmail: row.contact_email,
        contactPhone: row.contact_phone,
        hasRegistrationInfo: Boolean(row.has_registration_info),
        verificationStatus: row.verification_status,
        verificationNotes: row.verification_notes,
        verifiedAt: row.verified_at,
        reviewedAt: row.reviewed_at,
        createdAt: row.created_at,
        documentCount: row.document_count,
        serviceCount: row.service_count,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/admin/organizations/:id
 * Detailed application view for admin verification, including decrypted
 * registration/license info, uploaded document metadata, and services.
 */
router.get('/:id', requireModerator, async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: 'invalid_organization_id' });
  }

  try {
    const orgResult = await pool.query(`select * from organizations where id = $1`, [id]);
    if (orgResult.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    const orgRow = orgResult.rows[0];

    await pool.query(
      `insert into organization_audit_log (organization_id, organization_name, action, actor)
       values ($1, $2, 'application_viewed', $3)`,
      [id, orgRow.name, ACTOR],
    );

    const [docsResult, servicesResult] = await Promise.all([
      pool.query(
        `select id, original_filename, mime_type, file_size, document_label, uploaded_at
           from organization_documents
          where organization_id = $1
          order by uploaded_at desc`,
        [id],
      ),
      pool.query(
        `select id, organization_id, title, category, description,
                availability_hours, contact_phone, contact_email,
                languages, is_published, created_at, updated_at
           from organization_services
          where organization_id = $1
          order by created_at desc`,
        [id],
      ),
    ]);

    return res.json({
      organization: serializeOrganizationPrivate(orgRow),
      documents: docsResult.rows.map(serializeDocumentMetadata),
      services: servicesResult.rows.map(serializeService),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/admin/organizations/:id/documents/:docId
 * Decrypts an uploaded supporting document for administrator verification review.
 */
router.get('/:id/documents/:docId', requireModerator, async (req, res, next) => {
  const { id, docId } = req.params;
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(docId)) {
    return res.status(400).json({ error: 'invalid_identifier' });
  }

  try {
    const docResult = await pool.query(
      `select d.id, d.organization_id, d.original_filename, d.mime_type,
              d.content_ciphertext, o.name as organization_name
         from organization_documents d
         join organizations o on o.id = d.organization_id
        where d.id = $1 and d.organization_id = $2`,
      [docId, id],
    );

    if (docResult.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    const row = docResult.rows[0];

    await pool.query(
      `insert into organization_audit_log (organization_id, organization_name, action, actor)
       values ($1, $2, 'document_viewed', $3)`,
      [id, row.organization_name, ACTOR],
    );

    const plainBuffer = decryptBuffer(
      row.content_ciphertext,
      `org-doc:${row.organization_id}:${row.id}`,
    );

    res.set('Content-Type', row.mime_type);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Disposition', `attachment; filename="${row.original_filename}"`);
    res.set('Cache-Control', 'no-store');
    return res.send(plainBuffer);
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/admin/organizations/:id/verification
 * Moves an organization through the verification workflow:
 * pending_verification | verified | rejected.
 */
router.patch('/:id/verification', requireModerator, requireJson, async (req, res, next) => {
  const { id } = req.params;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: 'invalid_organization_id' });
  }

  const parsed = adminOrgVerificationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_verification_update',
      allowedStatuses: VERIFICATION_STATUSES,
    });
  }

  const nextStatus = parsed.data.status;
  const notes = parsed.data.notes ?? null;

  const client = await pool.connect().catch((error) => {
    console.error('[admin-orgs] db connect failed:', error.code ?? error.name);
    return null;
  });
  if (!client) {
    return res.status(503).json({ error: 'database_unavailable' });
  }

  try {
    await client.query('begin');

    const current = await client.query(
      `select id, name, verification_status from organizations where id = $1 for update`,
      [id],
    );

    if (current.rowCount === 0) {
      await client.query('rollback');
      return res.status(404).json({ error: 'not_found' });
    }

    const org = current.rows[0];
    const isVerified = nextStatus === 'verified';

    const updated = await client.query(
      `update organizations
          set verification_status = $1,
              verification_notes = $2,
              reviewed_at = now(),
              verified_at = case when $3::boolean then coalesce(verified_at, now()) else null end,
              verified_by = case when $3::boolean then $4 else null end,
              updated_at = now()
        where id = $5
        returning *`,
      [nextStatus, notes, isVerified, ACTOR, id],
    );

    // If an organization is rejected or returned to pending, unpublish its services
    // so none remain marked published if it is later re-reviewed.
    if (!isVerified) {
      await client.query(
        `update organization_services set is_published = false, updated_at = now() where organization_id = $1`,
        [id],
      );
    }

    await client.query(
      `insert into organization_audit_log
         (organization_id, organization_name, action, from_status, to_status, actor, note)
       values ($1, $2, 'status_changed', $3, $4, $5, $6)`,
      [id, org.name, org.verification_status, nextStatus, ACTOR, notes],
    );

    await client.query('commit');

    return res.json({
      organization: serializeOrganizationPrivate(updated.rows[0]),
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
});

export default router;
