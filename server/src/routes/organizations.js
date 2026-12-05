import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';
import { encryptField } from '../lib/encryption.js';
import {
  clearOrgSessionCookie,
  createOrgSession,
  hashPassword,
  ORG_SESSION_COOKIE,
  parseCookies,
  revokeOrgSession,
  setOrgSessionCookie,
  verifyPasswordConstantTime,
} from '../lib/orgAuth.js';
import {
  serializeOrganizationPrivate,
  serializePublicOrganization,
} from '../lib/orgSerializer.js';
import {
  ORGANIZATION_TYPE_LABELS,
  ORGANIZATION_TYPES,
  orgLoginSchema,
  orgRegisterSchema,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  VERIFICATION_STATUSES,
} from '../lib/orgValidation.js';

const router = Router();

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'rate_limited' });
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: 'too_many_attempts' });
  },
});

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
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
 * GET /api/organizations/meta
 * Bilingual vocabulary for registration forms and directory filters.
 */
router.get('/meta', (_req, res) => {
  res.json({
    organizationTypes: ORGANIZATION_TYPES.map((id) => ({
      id,
      label: ORGANIZATION_TYPE_LABELS[id].en,
      labelAm: ORGANIZATION_TYPE_LABELS[id].am,
    })),
    serviceCategories: SERVICE_CATEGORIES.map((id) => ({
      id,
      label: SERVICE_CATEGORY_LABELS[id].en,
      labelAm: SERVICE_CATEGORY_LABELS[id].am,
    })),
    verificationStatuses: VERIFICATION_STATUSES,
  });
});

/**
 * GET /api/organizations/directory
 * Public support directory. Returns ONLY organizations with
 * verification_status = 'verified' and their published support services.
 */
router.get('/directory', async (req, res, next) => {
  const typeFilter =
    typeof req.query.type === 'string' && req.query.type.trim() !== ''
      ? req.query.type.trim()
      : null;
  if (typeFilter && !ORGANIZATION_TYPES.includes(typeFilter)) {
    return res.status(400).json({ error: 'invalid_filter', field: 'type' });
  }

  const regionFilter =
    typeof req.query.region === 'string' && req.query.region.trim() !== ''
      ? req.query.region.trim().slice(0, 100)
      : null;
  const cityFilter =
    typeof req.query.city === 'string' && req.query.city.trim() !== ''
      ? req.query.city.trim().slice(0, 100)
      : null;
  const languageFilter =
    typeof req.query.language === 'string' && req.query.language.trim() !== ''
      ? req.query.language.trim().slice(0, 60)
      : null;
  const searchFilter =
    typeof req.query.q === 'string' && req.query.q.trim() !== ''
      ? req.query.q.trim().slice(0, 100)
      : null;

  try {
    const orgResult = await pool.query(
      `select id,
              name,
              name_am,
              organization_type,
              description,
              region,
              city,
              physical_address,
              contact_email,
              contact_phone,
              website_or_social,
              services_offered,
              languages_supported,
              verified_at
         from organizations
        where verification_status = 'verified'
          and ($1::text is null or organization_type = $1)
          and ($2::text is null or lower(region) = lower($2))
          and ($3::text is null or lower(city) = lower($3))
          and ($4::text is null or exists (
            select 1 from unnest(languages_supported) as lang
            where lower(lang) = lower($4)
          ))
          and ($5::text is null or (
            name ilike '%' || $5 || '%'
            or coalesce(name_am, '') ilike '%' || $5 || '%'
            or description ilike '%' || $5 || '%'
            or region ilike '%' || $5 || '%'
            or city ilike '%' || $5 || '%'
          ))
        order by name asc`,
      [typeFilter, regionFilter, cityFilter, languageFilter, searchFilter],
    );

    const orgIds = orgResult.rows.map((row) => row.id);
    const servicesByOrg = new Map();

    if (orgIds.length > 0) {
      const servicesResult = await pool.query(
        `select s.id,
                s.organization_id,
                s.title,
                s.category,
                s.description,
                s.availability_hours,
                s.contact_phone,
                s.contact_email,
                s.languages,
                s.is_published,
                s.created_at,
                s.updated_at
           from organization_services s
           join organizations o on o.id = s.organization_id
          where s.organization_id = any($1::uuid[])
            and o.verification_status = 'verified'
            and s.is_published = true
          order by s.created_at asc`,
        [orgIds],
      );

      for (const service of servicesResult.rows) {
        const list = servicesByOrg.get(service.organization_id) ?? [];
        list.push(service);
        servicesByOrg.set(service.organization_id, list);
      }
    }

    const organizations = orgResult.rows.map((row) =>
      serializePublicOrganization(row, servicesByOrg.get(row.id) ?? []),
    );

    return res.json({
      organizations,
      total: organizations.length,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/organizations/register
 * Registers a new organization account in 'pending_verification' status.
 */
router.post('/register', registerLimiter, requireJson, async (req, res, next) => {
  const parsed = orgRegisterSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_registration',
      fields: formatValidationErrors(parsed.error),
    });
  }

  const input = parsed.data;
  const orgId = randomUUID();
  const passwordHash = await hashPassword(input.password);
  const registrationCiphertext = input.registrationInfo
    ? encryptField(input.registrationInfo, `org:${orgId}:registration_info`)
    : null;

  const client = await pool.connect().catch((error) => {
    console.error('[organizations] db connect failed:', error.code ?? error.name);
    return null;
  });
  if (!client) {
    return res.status(503).json({ error: 'database_unavailable' });
  }

  try {
    await client.query('begin');

    const inserted = await client.query(
      `insert into organizations (
         id, email, password_hash, name, name_am, organization_type,
         registration_info_ciphertext, has_registration_info,
         description, region, city, physical_address,
         contact_email, contact_phone, website_or_social,
         services_offered, languages_supported, verification_status
       ) values (
         $1, $2, $3, $4, $5, $6,
         $7, $8,
         $9, $10, $11, $12,
         $13, $14, $15,
         $16, $17, 'pending_verification'
       )
       returning *`,
      [
        orgId,
        input.accountEmail,
        passwordHash,
        input.organizationName,
        input.organizationNameAm ?? null,
        input.organizationType,
        registrationCiphertext,
        Boolean(registrationCiphertext),
        input.description,
        input.region,
        input.city,
        input.physicalAddress,
        input.contactEmail,
        input.contactPhone,
        input.websiteOrSocial ?? null,
        input.servicesOffered,
        input.languagesSupported,
      ],
    );

    const session = await createOrgSession(orgId, client);
    await client.query('commit');

    setOrgSessionCookie(res, session.token);
    res.set('Cache-Control', 'no-store');

    return res.status(201).json({
      organization: serializeOrganizationPrivate(inserted.rows[0]),
    });
  } catch (error) {
    await client.query('rollback').catch(() => {});
    if (error?.code === '23505') {
      return res.status(409).json({ error: 'email_already_registered' });
    }
    return next(error);
  } finally {
    client.release();
  }
});

/**
 * POST /api/organizations/login
 * Authenticates an organization account and sets an HttpOnly session cookie.
 */
router.post('/login', loginLimiter, requireJson, async (req, res, next) => {
  const parsed = orgLoginSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'invalid_credentials_format',
      fields: formatValidationErrors(parsed.error),
    });
  }

  const { email, password } = parsed.data;

  try {
    const result = await pool.query(
      `select * from organizations where email = $1`,
      [email],
    );
    const row = result.rows[0] ?? null;
    const valid = await verifyPasswordConstantTime(password, row?.password_hash ?? null);

    if (!row || !valid) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }

    const session = await createOrgSession(row.id);
    setOrgSessionCookie(res, session.token);
    res.set('Cache-Control', 'no-store');

    return res.json({
      organization: serializeOrganizationPrivate(row),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/organizations/logout
 * Revokes the current organization session and clears the session cookie.
 */
router.post('/logout', async (req, res, next) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[ORG_SESSION_COOKIE];
    await revokeOrgSession(token);
    clearOrgSessionCookie(res);
    res.set('Cache-Control', 'no-store');
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
