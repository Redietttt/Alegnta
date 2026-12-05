import { Router } from 'express';
import { pool } from '../db/pool.js';
import { serializeService } from '../lib/orgSerializer.js';
import { ORGANIZATION_TYPE_LABELS } from '../lib/orgValidation.js';
import {
  DIRECTORY_SERVICE_LABELS,
  DIRECTORY_SERVICE_TYPES,
  FIRST_HOURS_GUIDE,
} from '../lib/supportGuide.js';

// First-Hours Support Guide and verified support directory.
//
// Both routes are public and require no account, no report and no identifier.
// Nothing about the reader is accepted: there is no query parameter, body or
// cookie that records which time option a visitor looked at. Only listed
// organisations with verification_status = 'verified' are ever returned, and
// their contact details are stored with the listing rather than invented here.

const router = Router();

const DIRECTORY_QUERY = `
  select id,
         organisation_name,
         organisation_name_am,
         service_type,
         area,
         address,
         phone,
         hours,
         languages,
         services,
         verified_at
    from support_directory
   where verification_status = 'verified'
   order by organisation_name asc
`;

const VERIFIED_ORGS_QUERY = `
  select id,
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
   order by name asc
`;

const ORG_TYPE_TO_DIRECTORY_SERVICE = {
  healthcare: 'medical',
  counselling: 'psychological',
  legal_aid: 'legal',
  shelter: 'shelter',
  hotline: 'hotline',
};

function localised(value, language) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  return value[language] ?? value.en ?? null;
}

async function loadDirectory() {
  const [directoryResult, orgsResult] = await Promise.all([
    pool.query(DIRECTORY_QUERY),
    pool.query(VERIFIED_ORGS_QUERY),
  ]);

  const orgIds = orgsResult.rows.map((row) => row.id);
  const publishedServicesByOrg = new Map();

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
      const list = publishedServicesByOrg.get(service.organization_id) ?? [];
      list.push(serializeService(service));
      publishedServicesByOrg.set(service.organization_id, list);
    }
  }

  const legacyEntries = directoryResult.rows.map((row) => ({
    id: row.id,
    name: row.organisation_name,
    nameAm: row.organisation_name_am,
    serviceType: row.service_type,
    serviceLabel: localised(DIRECTORY_SERVICE_LABELS[row.service_type], 'en') ?? row.service_type,
    area: row.area,
    address: row.address,
    phone: row.phone,
    hours: row.hours,
    languages: row.languages ?? [],
    services: row.services,
    verifiedAt: row.verified_at,
  }));

  const orgEntries = orgsResult.rows.map((row) => {
    const mappedServiceType = ORG_TYPE_TO_DIRECTORY_SERVICE[row.organization_type] ?? 'other';
    const typeLabel = ORGANIZATION_TYPE_LABELS[row.organization_type];
    const publishedServices = publishedServicesByOrg.get(row.id) ?? [];
    const servicesSummary =
      publishedServices.length > 0
        ? publishedServices.map((s) => s.title).join(', ')
        : (row.services_offered ?? []).join(', ') || row.description;

    return {
      id: row.id,
      name: row.name,
      nameAm: row.name_am,
      serviceType: mappedServiceType,
      serviceLabel: localised(typeLabel, 'en') ?? row.organization_type,
      serviceLabelAm: localised(typeLabel, 'am') ?? row.organization_type,
      organizationType: row.organization_type,
      area: `${row.city}, ${row.region}`,
      region: row.region,
      city: row.city,
      address: row.physical_address,
      phone: row.contact_phone,
      email: row.contact_email,
      websiteOrSocial: row.website_or_social,
      hours: publishedServices.find((s) => s.availabilityHours)?.availabilityHours ?? null,
      languages: row.languages_supported ?? [],
      services: servicesSummary,
      description: row.description,
      publishedServices,
      verifiedAt: row.verified_at,
    };
  });

  const entries = [...legacyEntries, ...orgEntries].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  return {
    entries,
    verifiedCount: entries.length,
    serviceTypes: DIRECTORY_SERVICE_TYPES.map((id) => ({
      id,
      label: localised(DIRECTORY_SERVICE_LABELS[id], 'en') ?? id,
      labelAm: localised(DIRECTORY_SERVICE_LABELS[id], 'am') ?? id,
    })),
    note: FIRST_HOURS_GUIDE.directoryNote,
  };
}

router.get('/first-hours', async (_req, res, next) => {
  try {
    const directory = await loadDirectory();
    res.set('Cache-Control', 'public, max-age=60');
    return res.json({
      guide: FIRST_HOURS_GUIDE,
      directory,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/directory', async (_req, res, next) => {
  try {
    const directory = await loadDirectory();
    res.set('Cache-Control', 'public, max-age=60');
    return res.json({ generatedAt: new Date().toISOString(), ...directory });
  } catch (error) {
    return next(error);
  }
});

export default router;
