import express, { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';
import { decryptBuffer, encryptBuffer, encryptField } from '../lib/encryption.js';
import { requireOrganizationAuth } from '../lib/orgAuth.js';
import {
  serializeDocumentMetadata,
  serializeOrganizationPrivate,
  serializeService,
} from '../lib/orgSerializer.js';
import {
  MAX_DOCUMENTS_PER_ORG,
  orgProfileUpdateSchema,
  orgServiceSchema,
  orgServiceUpdateSchema,
  validateUploadedDocument,
} from '../lib/orgValidation.js';

const router = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'unsupported_media_type' });
  }
  return next();
}

function requireMultipart(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return res.status(415).json({ error: 'unsupported_media_type' });
  }
  return next();
}

function formatValidationErrors(zodError) {
  return zodError.issues.map((issue) => ({
    path: issue.path.join('.') || 'body',
    code: issue.code,
  }));
}

/**
 * GET /api/org/me
 * Returns the authenticated organization's profile, documents metadata, and services.
 */
router.get('/me', requireOrganizationAuth, async (req, res, next) => {
  const orgId = req.organization.id;
  try {
    const [docsResult, servicesResult] = await Promise.all([
      pool.query(
        `select id, original_filename, mime_type, file_size, document_label, uploaded_at
           from organization_documents
          where organization_id = $1
          order by uploaded_at desc`,
        [orgId],
      ),
      pool.query(
        `select id, organization_id, title, category, description,
                availability_hours, contact_phone, contact_email,
                languages, is_published, created_at, updated_at
           from organization_services
          where organization_id = $1
          order by created_at desc`,
        [orgId],
      ),
    ]);

    return res.json({
      organization: serializeOrganizationPrivate(req.organization),
      documents: docsResult.rows.map(serializeDocumentMetadata),
      services: servicesResult.rows.map(serializeService),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/org/profile
 * Updates profile and contact fields for the authenticated organization.
 * Verification status fields are strictly disallowed in the schema and never updated here.
 */
router.patch('/profile', requireOrganizationAuth, requireJson, async (req, res, next) => {
  const parsed = orgProfileUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_profile_update',
      fields: formatValidationErrors(parsed.error),
    });
  }

  const data = parsed.data;
  const orgId = req.organization.id;
  const updates = [];
  const values = [];

  const pushUpdate = (column, value) => {
    values.push(value);
    updates.push(`${column} = $${values.length}`);
  };

  if (data.organizationName !== undefined) pushUpdate('name', data.organizationName);
  if (data.organizationNameAm !== undefined) pushUpdate('name_am', data.organizationNameAm);
  if (data.organizationType !== undefined) pushUpdate('organization_type', data.organizationType);
  if (data.registrationInfo !== undefined) {
    const ciphertext = data.registrationInfo
      ? encryptField(data.registrationInfo, `org:${orgId}:registration_info`)
      : null;
    pushUpdate('registration_info_ciphertext', ciphertext);
    pushUpdate('has_registration_info', Boolean(ciphertext));
  }
  if (data.description !== undefined) pushUpdate('description', data.description);
  if (data.region !== undefined) pushUpdate('region', data.region);
  if (data.city !== undefined) pushUpdate('city', data.city);
  if (data.physicalAddress !== undefined) pushUpdate('physical_address', data.physicalAddress);
  if (data.contactEmail !== undefined) pushUpdate('contact_email', data.contactEmail);
  if (data.contactPhone !== undefined) pushUpdate('contact_phone', data.contactPhone);
  if (data.websiteOrSocial !== undefined) pushUpdate('website_or_social', data.websiteOrSocial);
  if (data.servicesOffered !== undefined) pushUpdate('services_offered', data.servicesOffered);
  if (data.languagesSupported !== undefined) {
    pushUpdate('languages_supported', data.languagesSupported);
  }

  updates.push('updated_at = now()');
  values.push(orgId);

  try {
    const result = await pool.query(
      `update organizations
          set ${updates.join(', ')}
        where id = $${values.length}
        returning *`,
      values,
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    return res.json({
      organization: serializeOrganizationPrivate(result.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/org/documents
 * Uploads and encrypts an applicable supporting document for admin review.
 */
router.post(
  '/documents',
  requireOrganizationAuth,
  requireMultipart,
  express.raw({ type: 'multipart/form-data', limit: '6mb' }),
  async (req, res, next) => {
    const orgId = req.organization.id;

    try {
      const countRes = await pool.query(
        `select count(*)::int as total from organization_documents where organization_id = $1`,
        [orgId],
      );
      if ((countRes.rows[0]?.total ?? 0) >= MAX_DOCUMENTS_PER_ORG) {
        return res.status(400).json({ error: 'document_limit_reached' });
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'document_required' });
      }

      let formData;
      try {
        formData = await new Response(req.body, {
          headers: { 'content-type': req.headers['content-type'] },
        }).formData();
      } catch {
        return res.status(400).json({ error: 'invalid_multipart_payload' });
      }

      const fileEntry = formData.get('file');
      if (!fileEntry || typeof fileEntry === 'string' || typeof fileEntry.arrayBuffer !== 'function') {
        return res.status(400).json({ error: 'document_required' });
      }

      const rawLabel = formData.get('label');
      const documentLabel =
        typeof rawLabel === 'string' && rawLabel.trim() !== ''
          ? rawLabel.trim().slice(0, 120)
          : null;

      const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());
      const validated = validateUploadedDocument({
        buffer: fileBuffer,
        mimeType: fileEntry.type,
        filename: fileEntry.name,
      });

      if (validated.error) {
        return res.status(400).json({ error: validated.error });
      }

      const docId = randomUUID();
      const ciphertext = encryptBuffer(validated.buffer, `org-doc:${orgId}:${docId}`);

      const inserted = await pool.query(
        `insert into organization_documents (
           id, organization_id, original_filename, mime_type,
           file_size, document_label, content_ciphertext
         ) values ($1, $2, $3, $4, $5, $6, $7)
         returning id, original_filename, mime_type, file_size, document_label, uploaded_at`,
        [
          docId,
          orgId,
          validated.filename,
          validated.mimeType,
          validated.size,
          documentLabel,
          ciphertext,
        ],
      );

      return res.status(201).json({
        document: serializeDocumentMetadata(inserted.rows[0]),
      });
    } catch (error) {
      return next(error);
    }
  },
);

/**
 * GET /api/org/documents/:docId
 * Downloads a decrypted supporting document owned by the authenticated organization.
 */
router.get('/documents/:docId', requireOrganizationAuth, async (req, res, next) => {
  const { docId } = req.params;
  if (!UUID_PATTERN.test(docId)) {
    return res.status(400).json({ error: 'invalid_document_id' });
  }

  try {
    const result = await pool.query(
      `select id, organization_id, original_filename, mime_type, content_ciphertext
         from organization_documents
        where id = $1 and organization_id = $2`,
      [docId, req.organization.id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    const row = result.rows[0];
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
 * DELETE /api/org/documents/:docId
 */
router.delete('/documents/:docId', requireOrganizationAuth, async (req, res, next) => {
  const { docId } = req.params;
  if (!UUID_PATTERN.test(docId)) {
    return res.status(400).json({ error: 'invalid_document_id' });
  }

  try {
    const result = await pool.query(
      `delete from organization_documents where id = $1 and organization_id = $2 returning id`,
      [docId, req.organization.id],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }
    return res.json({ deleted: true, id: docId });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/org/services
 * Creates a support service. Only verified organizations can publish services publicly.
 */
router.post('/services', requireOrganizationAuth, requireJson, async (req, res, next) => {
  const parsed = orgServiceSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_service',
      fields: formatValidationErrors(parsed.error),
    });
  }

  const data = parsed.data;
  if (data.isPublished && req.organization.verification_status !== 'verified') {
    return res.status(403).json({ error: 'verification_required_to_publish' });
  }

  try {
    const inserted = await pool.query(
      `insert into organization_services (
         organization_id, title, category, description,
         availability_hours, contact_phone, contact_email, languages, is_published
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       returning *`,
      [
        req.organization.id,
        data.title,
        data.category,
        data.description,
        data.availabilityHours ?? null,
        data.contactPhone ?? null,
        data.contactEmail ?? null,
        data.languages ?? [],
        Boolean(data.isPublished),
      ],
    );

    return res.status(201).json({
      service: serializeService(inserted.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * PATCH /api/org/services/:serviceId
 * Updates a support service owned by the organization.
 */
router.patch('/services/:serviceId', requireOrganizationAuth, requireJson, async (req, res, next) => {
  const { serviceId } = req.params;
  if (!UUID_PATTERN.test(serviceId)) {
    return res.status(400).json({ error: 'invalid_service_id' });
  }

  const parsed = orgServiceUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_service',
      fields: formatValidationErrors(parsed.error),
    });
  }

  const data = parsed.data;
  if (data.isPublished === true && req.organization.verification_status !== 'verified') {
    return res.status(403).json({ error: 'verification_required_to_publish' });
  }

  const updates = [];
  const values = [];
  const pushUpdate = (column, value) => {
    values.push(value);
    updates.push(`${column} = $${values.length}`);
  };

  if (data.title !== undefined) pushUpdate('title', data.title);
  if (data.category !== undefined) pushUpdate('category', data.category);
  if (data.description !== undefined) pushUpdate('description', data.description);
  if (data.availabilityHours !== undefined) pushUpdate('availability_hours', data.availabilityHours);
  if (data.contactPhone !== undefined) pushUpdate('contact_phone', data.contactPhone);
  if (data.contactEmail !== undefined) pushUpdate('contact_email', data.contactEmail);
  if (data.languages !== undefined) pushUpdate('languages', data.languages);
  if (data.isPublished !== undefined) pushUpdate('is_published', data.isPublished);

  updates.push('updated_at = now()');
  values.push(serviceId, req.organization.id);

  try {
    const updated = await pool.query(
      `update organization_services
          set ${updates.join(', ')}
        where id = $${values.length - 1} and organization_id = $${values.length}
        returning *`,
      values,
    );

    if (updated.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    return res.json({
      service: serializeService(updated.rows[0]),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * DELETE /api/org/services/:serviceId
 */
router.delete('/services/:serviceId', requireOrganizationAuth, async (req, res, next) => {
  const { serviceId } = req.params;
  if (!UUID_PATTERN.test(serviceId)) {
    return res.status(400).json({ error: 'invalid_service_id' });
  }

  try {
    const result = await pool.query(
      `delete from organization_services where id = $1 and organization_id = $2 returning id`,
      [serviceId, req.organization.id],
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not_found' });
    }
    return res.json({ deleted: true, id: serviceId });
  } catch (error) {
    return next(error);
  }
});

export default router;
