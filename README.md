# Alegnta — Menstrual Health & Cycle Tracker

Full-stack web application built with **React (TSX) + Vite + Tailwind CSS** in `client/` and **Express JS (ESM) + PostgreSQL** in `server/`.

## Features

- **Amharic-First Localization**: Defaults to Amharic (`am`) with a seamless switch to English (`en`), backed by organized translation files (`client/src/i18n/locales/am.json` and `en.json`) and `/api/preferences` cookie preference support.
- **Menstrual Calendar & Cycle Overview**: Monthly calendar highlighting logged periods, expected periods, ovulation estimates, and fertile windows, alongside current cycle phase information.
- **Discreet Access & Protected Space**: Five intentional taps within 3 seconds on the header emblem opens the protected Alegnta workspace (`ProtectedSpace`) in memory, with navigation to Incident Reporting, Safety Information, and the Community Map while preserving the selected language.
- **Anonymous Incident Reporting (Phase 1)**: The protected **Incident Reporting** view submits a report without any account, name or phone number. Only the incident type is required; description, transport/place, approximate time, area and optional exact coordinates can all be skipped. The form explains what is collected and how it is used before submission, and the API answers with a receipt code only.
- **Journey Fingerprint (Phase 2)**: Inside the same form, an optional **Journey Fingerprint** section records what a commuter remembers about the vehicle and journey when no plate is known: minibus / city bus / light rail, route or destination, boarding and drop-off points, approximate journey minutes, vehicle colour and description. The registration number is optional and every field except the transport type can be skipped.
- **Report moderation (Phase 3)**: A staff console at `/admin` lists reports with pagination and safe filters (status, category, transport, received date), opens one report for an authorised reviewer, and moves it through `pending_review` → `reviewed` → `approved_for_aggregation` / `rejected`. Every review and status change is written to an audit log that has no column for report content. Only `approved_for_aggregation` reports contribute to public statistics.
- **Community Safety Intelligence**: Recurring concerns are aggregated from reports a moderator approved for aggregation, by approximate area, transport type, concern category and time period. Groups stay hidden until they reach the configurable `SAFETY_MIN_REPORTS` threshold, and the result appears both in the staff analytics dashboard (`/admin` → **Analytics**) and as **Recurring patterns** on the community safety map. Provenance is explicit: moderated anonymous reports, community-submitted concerns, and synthetic demonstration data are never merged into one number.
- **First-Hours Support Guide**: A bilingual (English/Amharic) guide in the protected space that asks only **How long has it been?** and then explains urgent medical assessment, HIV PEP, emergency contraception, examination and evidence collection, psychological support, and legal/survivor support in general terms. It is readable without an account or a report, keeps the selected time in component memory, and marks every clinical section **Awaiting clinical review** until qualified Ethiopian clinicians and GBV specialists approve the wording. The verified support directory lists only organisations whose details were confirmed directly.
- **Community Safety Map & Safe Stop Reporting (Feature 3)**: The protected **Community Map** view shows an interactive OpenStreetMap/Leaflet map of Addis Ababa with only moderated, aggregated concern areas. Filters narrow by concern category and transport type, and the Safe Stop form reports poorly lit waiting areas, isolated stops, harassment near transport terminals and unsafe walking routes — by approximate map pick or by choosing a broad neighbourhood, never an address.
- **Donor Registration & Charity Support**: `/donors` offers donor registration/login, approved campaign browsing, clearly labeled simulated contributions, and a private donation history. Verified organizations manage campaigns under `/organizations/campaigns`; administrators review them under `/admin/charity`. Public impact separates provider-confirmed payments from demo activity and never exposes donor or beneficiary identities.
- **Quick Exit**: Returns immediately to the ordinary period-tracker interface (`Escape` key or **Quick Exit / ፈጣን መውጫ** button), unmounts the protected views, and discards any in-memory drafts.
- **Mobile & Slow-Connection Ready**: Lightweight bundle, system-first Ethiopic Unicode font fallback (`Noto Sans Ethiopic`, `Nyala`, `Ebrima`, `Abyssinica SIL`, `Kefa`), and `44px+` touch targets for ordinary Android screens.

## Privacy & Quick Exit Limitations

- **Cycle data**: Stored strictly in the browser's `sessionStorage` (`alegnta_cycle_session_v1`) and clearable via **Clear Data / ውሂብ አጽዳ**; never sent to the Express backend.
- **Protected space**: Protected navigation state and the incident form's in-progress answers exist solely in React component memory and are discarded on Quick Exit. Nothing is written to `localStorage`, `sessionStorage`, or URL parameters/hashes. A report leaves the browser only when the person explicitly submits the form.
- **Incident reports**: Descriptions, approximate-location text and exact coordinates are encrypted with AES-256-GCM in the API before they reach PostgreSQL, with the report id and column name bound as additional authenticated data. Reports are never written to server logs, and no endpoint returns report content to an anonymous caller.
- **Safety map reports**: A map pick is snapped to a ~550 m grid cell before insert, so the exact point is never stored — only the cell and a coarse area key. Reports stay `pending` until a moderator approves them, and an area is published only once it holds at least three approved reports inside the window. The public endpoint returns counts per area and category and never an individual report, note, id or timestamp.
- **Quick Exit limitations**: Clicking Quick Exit immediately switches back to the period tracker and clears in-memory drafts, **but it cannot delete browser history, operating-system logs, or mobile network/ISP traces**. Users on shared devices should use private browsing when available.

## Integration Boundaries

- **Backend API contracts**:
  - `GET /api/health` — Server health check
  - `GET /api/preferences` / `PUT /api/preferences` — Language preference (`am` | `en`) stored via `alegnta_lang` cookie
  - `POST /api/incidents` — Anonymous incident report; responds with `{ referenceCode, receivedAt }` and nothing else
  - `GET /api/safety/map` — Public aggregated concern areas (`?category=` and `?transport=` filters)
  - `POST /api/safety/reports` — Anonymous safe-stop report; responds with a pending receipt only
  - `GET /api/safety/moderation/queue`, `PATCH /api/safety/moderation/reports/:id` — Moderator-only, require the `X-Moderator-Token` header; not called by the client
  - `GET /api/moderation/journey-fingerprints`, `GET /api/moderation/journey-fingerprints/:incidentId` — Moderator-only journey fingerprint aggregate and review; never exposed publicly
  - `GET /api/admin/session`, `GET /api/admin/reports`, `GET /api/admin/reports/:id`, `PATCH /api/admin/reports/:id/status`, `GET /api/admin/audit` — Staff-only, require the `X-Moderator-Token` header and are rate-limited; not called by the survivor-facing app
  - `GET /api/safety/incidents/summary` — Public counts of reports approved for aggregation (thresholded, no report content)
  - `GET /api/safety/intelligence` — Public, thresholded aggregation by approximate area, category, transport, time band and journey mode; counts only
  - `GET /api/admin/analytics` — Staff-only aggregation with withheld groups flagged; requires `X-Moderator-Token`
  - `GET /api/support/first-hours` — Public First-Hours Support Guide plus the verified directory; accepts no reader data
  - `GET /api/support/directory` — Public verified support listings only
  - `POST /api/donors/register`, `POST /api/donors/login`, `POST /api/donors/logout`, `GET /api/donors/me` — Donor accounts and donation history; authenticated with an HttpOnly session cookie
  - `GET /api/charity/campaigns`, `POST /api/charity/donations` — Approved campaigns and authenticated donor contributions
  - `GET /api/charity/campaigns/mine`, `POST /api/charity/campaigns`, `PATCH /api/charity/campaigns/:id` — Verified-organization campaign management; submissions and edits require moderator approval
  - `GET /api/charity/admin/overview`, `PATCH /api/charity/admin/campaigns/:id` — Moderator-token-only campaign review and aggregate donation monitoring
- **Protected Frontend Slots**:
  - `ProtectedSpace` in `client/src/components/protected/ProtectedSpace.tsx` accepts optional `renderReport`, `renderSafety`, and `renderMap` render props (`ProtectedSectionRenderProps`) so feature modules can plug in without modifying navigation, language sync, or Quick Exit behavior. When `renderReport` is not supplied, the built-in `IncidentReportView` submits to `/api/incidents`. `App.tsx` passes `SafetyMapView` into the `renderMap` slot.

## Donor registration and charity support

Apply the current PostgreSQL schema with `npm run db:migrate` before using the charity routes. Donors register with a name, email, password and donor type; passwords are scrypt-hashed and sessions are opaque, HttpOnly cookies. Campaigns can only be created by an authenticated, already-verified organization and remain private until an administrator approves them.

The hackathon contribution flow is intentionally simulation-only: it stores a `simulated` donation, displays that status in history and impact summaries, and never claims money was paid. No card numbers or banking passwords are accepted or stored. Only provider-confirmed `completed` records count as real amounts raised. A payment-provider callback must not transition a donation to `completed` until a locally supported provider is selected and its server-side signature/transaction verification and idempotency requirements are implemented.

## Anonymous incident reporting API

`POST /api/incidents` accepts JSON with a required `category` and optional `description`,
`transportType`, `timeOfDay`, `occurredOn`, `approximateLocation`, `preciseLocation`
(`{ latitude, longitude }`), an optional `journeyFingerprint` and `locale` (`en` | `am`).

```json
{
  "category": "transit_harassment",
  "description": "optional free text, max 2000 characters",
  "transportType": "minibus",
  "timeOfDay": "evening",
  "occurredOn": "2026-11-28",
  "approximateLocation": "Bole area, near Meskel Square",
  "preciseLocation": { "latitude": 9.0108, "longitude": 38.7613 },
  "journeyFingerprint": {
    "transportMode": "minibus",
    "routeOrDestination": "Meskel Square to Bole",
    "boardingLocation": "Meskel Square",
    "dropOffLocation": "Bole",
    "journeyMinutes": 25,
    "vehicleColor": "blue",
    "vehicleDescription": "optional free text, max 300 characters",
    "registrationNumber": "optional, max 20 characters"
  },
  "locale": "en"
}
```

The response contains only a receipt — `{ "referenceCode": "ALG-…", "receivedAt": "…" }`.
There is no endpoint that returns report content: Phase 1 has no public or anonymous read path.

### Journey fingerprint

`journeyFingerprint` is optional and is stored in `journey_fingerprints` in the same
transaction as its incident report, keyed by the report id. Only `transportMode`
(`minibus` | `city_bus` | `light_rail`) is required; `routeOrDestination`,
`boardingLocation`, `dropOffLocation`, `journeyMinutes` (1–360), `vehicleColor`,
`vehicleDescription` and `registrationNumber` can each be omitted, so a report can be
sent with almost no memory of the vehicle.

Route, boarding point, drop-off point, vehicle description and registration number are
encrypted with AES-256-GCM under `journey:<report id>:<field>`. Transport mode, colour
and journey minutes stay readable so fingerprints can be aggregated. There is no public
read path: the only readers are moderator-only endpoints that require
`X-Moderator-Token` — `GET /api/moderation/journey-fingerprints` (aggregate counts by
mode, colour and plate availability) and
`GET /api/moderation/journey-fingerprints/:incidentId` (one decrypted fingerprint for
authorised review). Fingerprints support aggregated safety analysis and never accuse a
driver or passenger.

Server hardening for this route: `helmet` security headers, `Cache-Control: no-store`,
a 16 kB JSON body cap, a 120 requests / 15 min API limit, a 5 reports / hour submission
limit, JSON-only submissions, CORS restricted to `CLIENT_URL`, and a strict schema that
rejects unknown keys so no extra identifiers can be attached to a report.

## Report moderation (Feature 2, Phase 3)

Reports start in `pending_review`. A reviewer moves them to `reviewed`, then either
`approved_for_aggregation` or `rejected`. The console lives at `/admin` and keeps the token
in memory only.

- `GET /api/admin/session` — validates the token and returns the status/category vocabulary
- `GET /api/admin/reports?status=&category=&transport=&from=&to=&page=&pageSize=` — paginated queue of non-sensitive columns only
- `GET /api/admin/reports/:id` — decrypts one report for review; the opening is audited before content is returned
- `PATCH /api/admin/reports/:id/status` — `{ "status": "approved_for_aggregation" }`; audited, strict body
- `GET /api/admin/audit?page=&pageSize=` — audit trail

Authentication is the long-lived `MODERATOR_TOKEN` the safety-map moderation uses, sent as
`X-Moderator-Token`. Without a configured token every admin route answers `503`; an anonymous
caller gets `401`, and no route returns a report to an anonymous caller.

Protections:

- `helmet`, `Cache-Control: no-store`, CORS restricted to `CLIENT_URL`, JSON body cap.
- 120 requests / 15 min API limit, 5 submissions / hour per client, and 10 failed token
  checks per 15 min per address (successful checks are not counted).
- Duplicate protection: an identical submission from the same client within 10 minutes
  returns the original receipt instead of a second report. The queue also flags a report when
  another report with the same category, transport and incident date arrived within 24 hours,
  so reviewers can spot repeated or spammed submissions.
- Filter values are whitelisted and page sizes bounded; SQL uses bound parameters only and
  the sort order is fixed, so filters cannot alter the query.
- The audit log stores action, reference code, status transition, a generic actor label and
  time — never a description, location, route or registration number.
- Public statistics (`GET /api/safety/incidents/summary`) count only
  `approved_for_aggregation` reports, grouped by category and transport, and only once a
  group reaches `SAFETY_MIN_REPORTS` (floor 3). The safety map shows those counts beside its
  moderated areas.

## Community safety map API (Feature 3)

`GET /api/safety/map` returns only approved reports, grouped by grid cell, category and
transport type, with groups below `SAFETY_MIN_REPORTS` (default 3, floor 3) removed:

```json
{
  "generatedAt": "2026-12-05T09:00:00.000Z",
  "threshold": 3,
  "windowDays": 365,
  "gridSizeMeters": 556,
  "demoDataPresent": true,
  "categories": [{ "id": "lighting", "label": "Poor lighting" }],
  "transportTypes": [{ "id": "bus_stop", "label": "Bus stop" }],
  "areas": [
    {
      "id": "addis-ketema:lighting:bus_stop",
      "areaKey": "addis-ketema",
      "lat": 9.03,
      "lng": 38.74,
      "radiusMeters": 340,
      "category": "lighting",
      "transportType": "bus_stop",
      "reportCount": 4,
      "lastReportedAt": "2026-11-30T18:20:00.000Z",
      "isDemo": true
    }
  ]
}
```

`POST /api/safety/reports` accepts `category` and `transportType` (both required), an
optional `note` (max 300 characters; phone numbers, emails and links are rejected) and a
`location` of `{ "lat": number, "lng": number }` inside Addis Ababa. Coordinates are
snapped to a 0.005° grid before insert and new reports are always `pending`:

```json
{
  "report": { "id": 42, "status": "pending", "submittedAt": "…", "approximateArea": "addis-ketema" },
  "message": "Thank you. Your report is anonymous and will be reviewed before it can contribute to an approximate area on the map."
}
```

Such groups are only a count of community reports. They are not safety ratings and must
never be presented as a claim that a place is dangerous. The map labels seeded rows as
demonstration data.

Moderation uses the `X-Moderator-Token` header (`MODERATOR_TOKEN`, minimum 16 characters;
moderation is disabled when unset): `GET /api/safety/moderation/queue?status=pending` and
`PATCH /api/safety/moderation/reports/:id` with `{ "status": "approved" | "rejected" }`.

## Community safety intelligence

Only `approved_for_aggregation` incident reports are counted, plus community map
submissions that a moderator approved. Pending, reviewed and rejected reports never
contribute. Every value returned is a count or a coarse label — there is no report id,
reference code, description, route, registration number or exact coordinate.

- `GET /api/safety/intelligence` — public. Filters every cluster, category, transport,
time band and journey-mode group through `SAFETY_MIN_REPORTS` (floor 3, ceiling 20) and
reports how many groups were withheld as a number only.
- `GET /api/admin/analytics` — staff only (`X-Moderator-Token`). Same aggregates, but
below-threshold area groups are included and marked `publicVisible: false` so reviewers
can see why a pattern is not on the map yet.

Privacy rules applied in `server/src/lib/intelligence.js`:

- Reports carry only a ~550 m grid cell (`area_key`, `grid_lat`, `grid_lng`), computed
  from the optional coordinates at submission. The selected point itself is never stored.
- Every published group needs at least the configured number of approved reports. Small
  groups are withheld rather than shown with a count of one or two.
- A group combines at most area + category + transport; the four dimensions are never
  cross-tabulated at once, and report timestamps are reduced to a date.
- `moderator_approved`, `community_submitted` and `synthetic_demo` provenance are returned
  separately and never summed. Approval means the report passed review, not that an
  incident was independently proven, and the API and UI say so.

## First-Hours Support Guide

`GET /api/support/first-hours` returns the guide content in English and Amharic, the five
time options, and the verified directory. The client renders it in the protected space
under **First-Hours Guide**; the selection is held in React state and never sent, stored in
browser storage or written to a log.

Content status: `server/src/lib/supportGuide.js` sets `reviewStatus:
"awaiting_clinical_review"` and tags every section with the same status. The draft contains
no deadlines, doses, treatment instructions or facility contact details; those must be
supplied and approved by qualified Ethiopian clinicians and GBV specialists before the
status is changed. The interface shows the review banner on every section.

The guide states that care, examination and support remain available after 72 hours and
does not claim that evidence collection becomes impossible after any time.

### Verified support directory

`support_directory` starts empty and nothing is seeded — no organisation, phone number or
service is invented. Only rows with `verification_status = 'verified'` are returned by
`GET /api/support/directory` and `/api/support/first-hours`. To publish a listing, confirm
the details directly with the organisation, then store them with the reviewer's name and
time:

```sql
insert into support_directory
  (organisation_name, organisation_name_am, service_type, area, address, phone,
   hours, languages, services, verification_status, verified_at, verified_by)
values
  ('<confirmed name>', '<confirmed Amharic name>', 'medical', '<area>', '<address>',
   '<confirmed phone>', '<confirmed hours>', array['am', 'en'], '<confirmed services>',
   'verified', now(), '<reviewer>');
```

`service_type` is one of `medical`, `psychological`, `legal`, `shelter`, `hotline`, `other`.
An unconfirmed row can be stored as `unverified`; it will not be published.

## Getting Started

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure the API:
   ```bash
   cp server/.env.example server/.env
   ```
   Set `DATABASE_URL` for your PostgreSQL instance and generate the encryption key:
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```
   Paste the output as `INCIDENT_ENCRYPTION_KEY`. The server refuses to start without it.
   Also set `PRIVACY_SALT` and `MODERATOR_TOKEN` if you want safe-stop moderation.
3. Create the database and schema:
   ```bash
   createdb alegnta            # or: psql -c "create database alegnta"
   npm run db:migrate          # incident_reports, journey_fingerprints, audit log
   npm run db:setup            # safe_stop_reports (Feature 3)
   npm run db:seed:demo        # optional, clearly-labelled demonstration rows
   ```
4. Start both frontend and backend in development:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:5000`

## Scripts

- `npm run dev` — Run Express and Vite together
- `npm run dev:server` — Run Express server with watch mode
- `npm run dev:client` — Run Vite dev server
- `npm run build` — Type-check and build `client/` for production
- `npm run db:migrate` — Apply `server/src/db/schema.sql` to `DATABASE_URL`
- `npm run db:setup` — Apply `server/src/sql/schema.sql` (Feature 3 tables) to `DATABASE_URL`
- `npm run db:seed:demo` — Insert synthetic, pre-approved demonstration areas for the map
- `npm test` — Run client integration & privacy tests and server API tests
