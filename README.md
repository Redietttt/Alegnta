# Alegnta — Menstrual Health & Cycle Tracker

Full-stack web application built with **React (TSX) + Vite + Tailwind CSS** in `client/` and **Express JS (ESM) + PostgreSQL** in `server/`.

## Features

- **Amharic-First Localization**: Defaults to Amharic (`am`) with a seamless switch to English (`en`), backed by organized translation files (`client/src/i18n/locales/am.json` and `en.json`) and `/api/preferences` cookie preference support.
- **Menstrual Calendar & Cycle Overview**: Monthly calendar highlighting logged periods, expected periods, ovulation estimates, and fertile windows, alongside current cycle phase information.
- **Discreet Access & Protected Space**: Five intentional taps within 3 seconds on the header emblem opens the protected Alegnta workspace (`ProtectedSpace`) in memory, with navigation to Incident Reporting, Safety Information, and the Community Map while preserving the selected language.
- **Anonymous Incident Reporting (Phase 1)**: The protected **Incident Reporting** view submits a report without any account, name or phone number. Only the incident type is required; description, transport/place, approximate time, area and optional exact coordinates can all be skipped. The form explains what is collected and how it is used before submission, and the API answers with a receipt code only.
- **Community Safety Map & Safe Stop Reporting (Feature 3)**: The protected **Community Map** view shows an interactive OpenStreetMap/Leaflet map of Addis Ababa with only moderated, aggregated concern areas. Filters narrow by concern category and transport type, and the Safe Stop form reports poorly lit waiting areas, isolated stops, harassment near transport terminals and unsafe walking routes — by approximate map pick or by choosing a broad neighbourhood, never an address.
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
- **Protected Frontend Slots**:
  - `ProtectedSpace` in `client/src/components/protected/ProtectedSpace.tsx` accepts optional `renderReport`, `renderSafety`, and `renderMap` render props (`ProtectedSectionRenderProps`) so feature modules can plug in without modifying navigation, language sync, or Quick Exit behavior. When `renderReport` is not supplied, the built-in `IncidentReportView` submits to `/api/incidents`. `App.tsx` passes `SafetyMapView` into the `renderMap` slot.

## Anonymous incident reporting API

`POST /api/incidents` accepts JSON with a required `category` and optional `description`,
`transportType`, `timeOfDay`, `occurredOn`, `approximateLocation`, `preciseLocation`
(`{ latitude, longitude }`) and `locale` (`en` | `am`).

```json
{
  "category": "transit_harassment",
  "description": "optional free text, max 2000 characters",
  "transportType": "minibus",
  "timeOfDay": "evening",
  "occurredOn": "2026-11-28",
  "approximateLocation": "Bole area, near Meskel Square",
  "preciseLocation": { "latitude": 9.0108, "longitude": 38.7613 },
  "locale": "en"
}
```

The response contains only a receipt — `{ "referenceCode": "ALG-…", "receivedAt": "…" }`.
There is no endpoint that returns report content: Phase 1 has no public or anonymous read path.

Server hardening for this route: `helmet` security headers, `Cache-Control: no-store`,
a 16 kB JSON body cap, a 120 requests / 15 min API limit, a 5 reports / hour submission
limit, JSON-only submissions, CORS restricted to `CLIENT_URL`, and a strict schema that
rejects unknown keys so no extra identifiers can be attached to a report.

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
   npm run db:migrate          # incident_reports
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
