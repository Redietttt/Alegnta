import { pool } from '../db/pool.js';
import {
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_TRANSPORT_LABELS,
} from './incidentCatalog.js';

// Community safety intelligence.
//
// Only reports a moderator approved for aggregation can be counted, and only
// counts leave this module: no ids, references, descriptions, exact locations,
// routes or registration numbers. Individual report timestamps are reduced to a
// date, and the same ~550 m grid the public map uses is the smallest geography
// that is ever returned.
//
// Provenance is kept explicit and never blended:
//   moderator_approved  incident reports a moderator reviewed and approved
//   community_submitted approved community map concerns, not independently verified
//   synthetic_demo      seeded demonstration data, excluded from every real total
export const PROVENANCE = Object.freeze({
  MODERATOR_APPROVED: 'moderator_approved',
  COMMUNITY_SUBMITTED: 'community_submitted',
  SYNTHETIC_DEMO: 'synthetic_demo',
});

export const PROVENANCE_LABELS = Object.freeze({
  moderator_approved: {
    label: 'Moderated anonymous reports',
    description:
      'Anonymous incident reports a moderator reviewed and approved for aggregation. Approval means the report met the review rules; it does not independently prove that an incident occurred.',
  },
  community_submitted: {
    label: 'Community-submitted concerns',
    description:
      'Approved submissions to the community safety map. They are community concerns, not independently verified incidents.',
  },
  synthetic_demo: {
    label: 'Synthetic demonstration data',
    description:
      'Seed data used to demonstrate the map. It is never counted as a real report.',
  },
});

export const JOURNEY_MODE_LABELS = Object.freeze({
  minibus: 'Minibus',
  city_bus: 'City bus',
  light_rail: 'Light rail',
});

const PLACE_KINDS = Object.freeze({
  minibus: { id: 'minibus_route', label: 'Minibus route or terminal' },
  bus: { id: 'bus_stop_or_route', label: 'Bus stop or city bus route' },
  bajaj: { id: 'street_hail', label: 'Bajaj pick-up area' },
  taxi: { id: 'street_hail', label: 'Taxi pick-up area' },
  walking: { id: 'walking_route', label: 'Walking route' },
  waiting_area: { id: 'stop_or_terminal', label: 'Stop, terminal or waiting area' },
  other: { id: 'unspecified', label: 'Place not specified' },
});

const TIME_OF_DAY_LABELS = Object.freeze({
  early_morning: 'Early morning',
  morning: 'Morning',
  midday: 'Midday',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
  unknown: 'Unknown',
});

function placeKindFor(transportType) {
  return PLACE_KINDS[transportType] ?? { id: 'unspecified', label: 'Place not specified' };
}

function categoryLabel(value) {
  return INCIDENT_CATEGORY_LABELS[value] ?? value;
}

function transportLabel(value) {
  if (!value) return 'Transport not specified';
  return INCIDENT_TRANSPORT_LABELS[value] ?? value;
}

function toDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function countBy(rows, labelFor) {
  return rows.map((row) => ({
    id: row.id,
    label: labelFor(row.id),
    count: row.n,
  }));
}

/**
 * One report may be counted once in each dimension, never cross-tabulated across
 * all four at once: a single cell would shrink towards one person.
 */
async function loadModeratedAggregates(windowDays) {
  const [statuses, windowApproved, categories, transports, times, months, areas, journeyModes] =
    await Promise.all([
      pool.query(
        `select status, count(*)::int as n
           from incident_reports
          group by status`,
      ),
      pool.query(
        `select count(*)::int as n
           from incident_reports
          where status = 'approved_for_aggregation'
            and created_at >= now() - make_interval(days => $1)`,
        [windowDays],
      ),
      pool.query(
        `select category as id, count(*)::int as n
           from incident_reports
          where status = 'approved_for_aggregation'
            and created_at >= now() - make_interval(days => $1)
          group by category
          order by n desc, category asc`,
        [windowDays],
      ),
      pool.query(
        `select coalesce(transport_type, 'unspecified') as id, count(*)::int as n
           from incident_reports
          where status = 'approved_for_aggregation'
            and created_at >= now() - make_interval(days => $1)
          group by coalesce(transport_type, 'unspecified')
          order by n desc, id asc`,
        [windowDays],
      ),
      pool.query(
        `select time_of_day as id, count(*)::int as n
           from incident_reports
          where status = 'approved_for_aggregation'
            and created_at >= now() - make_interval(days => $1)
            and time_of_day is not null
          group by time_of_day
          order by n desc, time_of_day asc`,
        [windowDays],
      ),
      pool.query(
        `select to_char(date_trunc('month', coalesce(occurred_on, created_at::date)), 'YYYY-MM') as id,
                count(*)::int as n
           from incident_reports
          where status = 'approved_for_aggregation'
            and coalesce(occurred_on, created_at::date) >= (now() - make_interval(days => $1))::date
          group by 1
          order by 1 asc`,
        [windowDays],
      ),
      pool.query(
        `select area_key,
                grid_lat::float8 as lat,
                grid_lng::float8 as lng,
                category,
                transport_type,
                count(*)::int as n,
                to_char(max(created_at), 'YYYY-MM-DD') as last_reported_on
           from incident_reports
          where status = 'approved_for_aggregation'
            and area_key is not null
            and grid_lat is not null
            and grid_lng is not null
            and created_at >= now() - make_interval(days => $1)
          group by area_key, grid_lat, grid_lng, category, transport_type
          order by n desc, area_key asc, category asc`,
        [windowDays],
      ),
      pool.query(
        `select j.transport_mode as id, count(*)::int as n
           from journey_fingerprints j
           join incident_reports r on r.id = j.incident_id
          where r.status = 'approved_for_aggregation'
            and r.created_at >= now() - make_interval(days => $1)
          group by j.transport_mode
          order by n desc, j.transport_mode asc`,
        [windowDays],
      ),
    ]);

  const statusCounts = Object.fromEntries(statuses.rows.map((row) => [row.status, row.n]));

  return {
    statusCounts,
    approvedInWindow: windowApproved.rows[0]?.n ?? 0,
    categories: countBy(categories.rows, categoryLabel),
    transports: countBy(transports.rows, (id) =>
      id === 'unspecified' ? 'Transport not specified' : transportLabel(id),
    ),
    timesOfDay: countBy(times.rows, (id) => TIME_OF_DAY_LABELS[id] ?? id),
    months: months.rows.map((row) => ({ period: row.id, count: row.n })),
    journeyModes: countBy(journeyModes.rows, (id) => JOURNEY_MODE_LABELS[id] ?? id),
    areas: areas.rows.map((row) => {
      const place = placeKindFor(row.transport_type);
      return {
        id: `${row.area_key}:${row.category}:${row.transport_type ?? 'unspecified'}`,
        areaKey: row.area_key,
        lat: row.lat,
        lng: row.lng,
        category: row.category,
        categoryLabel: categoryLabel(row.category),
        transportType: row.transport_type,
        transportLabel: transportLabel(row.transport_type),
        placeKind: place.id,
        placeKindLabel: place.label,
        reportCount: row.n,
        lastReportedOn: toDateOnly(row.last_reported_on),
        provenance: PROVENANCE.MODERATOR_APPROVED,
      };
    }),
  };
}

/**
 * Public map of approved community submissions. Demonstration rows are returned
 * separately and are never added to a real count.
 */
async function loadCommunityAreas(windowDays) {
  const result = await pool.query(
    `select area_key,
            grid_lat::float8 as lat,
            grid_lng::float8 as lng,
            category,
            transport_type,
            count(*)::int as n,
            to_char(max(created_at), 'YYYY-MM-DD') as last_reported_on,
            bool_and(is_demo) as is_demo
       from safe_stop_reports
      where status = 'approved'
        and created_at >= now() - make_interval(days => $1)
      group by area_key, grid_lat, grid_lng, category, transport_type
      order by n desc, area_key asc`,
    [windowDays],
  );

  return result.rows.map((row) => {
    const place = placeKindFor(row.transport_type);
    return {
      id: `community:${row.area_key}:${row.category}:${row.transport_type}`,
      areaKey: row.area_key,
      lat: row.lat,
      lng: row.lng,
      category: row.category,
      categoryLabel: categoryLabel(row.category),
      transportType: row.transport_type,
      transportLabel: transportLabel(row.transport_type),
      placeKind: place.id,
      placeKindLabel: place.label,
      reportCount: row.n,
      lastReportedOn: toDateOnly(row.last_reported_on),
      provenance: row.is_demo ? PROVENANCE.SYNTHETIC_DEMO : PROVENANCE.COMMUNITY_SUBMITTED,
    };
  });
}

function publicClusters(areas, threshold) {
  // The threshold applies to every cluster, whatever its provenance. A synthetic
  // group is still shown as synthetic so it can never be mistaken for real data.
  return areas.filter((area) => area.reportCount >= threshold);
}

export function provenanceCatalog() {
  return Object.entries(PROVENANCE_LABELS).map(([id, entry]) => ({
    id,
    label: entry.label,
    description: entry.description,
  }));
}

/** Aggregates for the public community safety map. */
export async function buildPublicIntelligence({ threshold, windowDays }) {
  const [moderated, community] = await Promise.all([
    loadModeratedAggregates(windowDays),
    loadCommunityAreas(windowDays),
  ]);

  const allAreas = [...moderated.areas, ...community];
  const clusters = publicClusters(allAreas, threshold);
  const withheld = allAreas.length - clusters.length;

  return {
    generatedAt: new Date().toISOString(),
    windowDays,
    threshold,
    method: {
      gridSizeMeters: 550,
      crossTabulation:
        'Each published group combines at most an approximate area, a concern category and a transport type. Reports are never broken down by area, category, transport and time at once.',
      suppression:
        'Any group smaller than the configured threshold is withheld rather than shown with a count. Individual report timestamps are reduced to a date.',
    },
    provenance: provenanceCatalog(),
    clusters,
    byCategory: moderated.categories.filter((entry) => entry.count >= threshold),
    byTransport: moderated.transports.filter((entry) => entry.count >= threshold),
    byTimeOfDay: moderated.timesOfDay.filter((entry) => entry.count >= threshold),
    byJourneyMode: moderated.journeyModes.filter((entry) => entry.count >= threshold),
    withheldGroupCount: withheld,
  };
}

/** Authorised analytics for the admin dashboard. */
export async function buildAdminAnalytics({ threshold, windowDays }) {
  const [moderated, community] = await Promise.all([
    loadModeratedAggregates(windowDays),
    loadCommunityAreas(windowDays),
  ]);

  const approved = moderated.statusCounts.approved_for_aggregation ?? 0;
  const all = Object.values(moderated.statusCounts).reduce((sum, value) => sum + value, 0);
  const realCommunity = community.filter(
    (area) => area.provenance === PROVENANCE.COMMUNITY_SUBMITTED,
  );
  const demoCommunity = community.filter(
    (area) => area.provenance === PROVENANCE.SYNTHETIC_DEMO,
  );

  const areas = [...moderated.areas, ...community].map((area) => ({
    ...area,
    publicVisible: area.reportCount >= threshold,
  }));

  return {
    generatedAt: new Date().toISOString(),
    windowDays,
    threshold,
    totals: {
      allReports: all,
      pendingReview: moderated.statusCounts.pending_review ?? 0,
      reviewed: moderated.statusCounts.reviewed ?? 0,
      approvedForAggregation: approved,
      rejected: moderated.statusCounts.rejected ?? 0,
      approvedInWindow: moderated.approvedInWindow,
      communityConcerns: realCommunity.length,
      demonstrationGroups: demoCommunity.length,
    },
    publication: {
      threshold,
      windowDays,
      publishedGroups: areas.filter((area) => area.publicVisible).length,
      withheldGroups: areas.filter((area) => !area.publicVisible).length,
    },
    byCategory: moderated.categories,
    byTransport: moderated.transports,
    byTimeOfDay: moderated.timesOfDay,
    byMonth: moderated.months,
    journeyModes: moderated.journeyModes,
    areas,
    provenance: provenanceCatalog(),
  };
}
