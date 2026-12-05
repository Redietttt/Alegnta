import { Router } from 'express';
import { pool } from '../db/pool.js';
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

function localised(value, language) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  return value[language] ?? value.en ?? null;
}

async function loadDirectory() {
  const result = await pool.query(DIRECTORY_QUERY);
  const entries = result.rows.map((row) => ({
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
