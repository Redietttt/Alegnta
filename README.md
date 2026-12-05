# Alegnta — Menstrual Health & Cycle Tracker

Full-stack web application built with **React (TSX) + Vite + Tailwind CSS** in `client/` and **Express JS (ESM) + PostgreSQL** in `server/`.

## Features

- **Amharic-First Localization**: Defaults to Amharic (`am`) with a seamless switch to English (`en`), backed by organized translation files (`client/src/i18n/locales/am.json` and `en.json`) and `/api/preferences` cookie preference support.
- **Menstrual Calendar & Cycle Overview**: Monthly calendar highlighting logged periods, expected periods, ovulation estimates, and fertile windows, alongside current cycle phase information.
- **Discreet Access & Protected Space**: Five intentional taps within 3 seconds on the header emblem opens the protected Alegnta workspace (`ProtectedSpace`) in memory, with navigation to Incident Reporting, Safety Information, and the Community Map while preserving the selected language.
- **Anonymous Incident Reporting (Phase 1)**: The protected **Incident Reporting** view submits a report without any account, name or phone number. Only the incident type is required; description, transport/place, approximate time, area and optional exact coordinates can all be skipped. The form explains what is collected and how it is used before submission, and the API answers with a receipt code only.
- **Quick Exit**: Returns immediately to the ordinary period-tracker interface (`Escape` key or **Quick Exit / ፈጣን መውጫ** button), unmounts the protected views, and discards any in-memory drafts.
- **Mobile & Slow-Connection Ready**: Lightweight bundle, system-first Ethiopic Unicode font fallback (`Noto Sans Ethiopic`, `Nyala`, `Ebrima`, `Abyssinica SIL`, `Kefa`), and `44px+` touch targets for ordinary Android screens.

## Privacy & Quick Exit Limitations

- **Cycle data**: Stored strictly in the browser's `sessionStorage` (`alegnta_cycle_session_v1`) and clearable via **Clear Data / ውሂብ አጽዳ**; never sent to the Express backend.
- **Protected space**: Protected navigation state and the incident form's in-progress answers exist solely in React component memory and are discarded on Quick Exit. Nothing is written to `localStorage`, `sessionStorage`, or URL parameters/hashes. A report leaves the browser only when the person explicitly submits the form.
- **Incident reports**: Descriptions, approximate-location text and exact coordinates are encrypted with AES-256-GCM in the API before they reach PostgreSQL, with the report id and column name bound as additional authenticated data. Reports are never written to server logs, and no endpoint returns report content to an anonymous caller.
- **Quick Exit limitations**: Clicking Quick Exit immediately switches back to the period tracker and clears in-memory drafts, **but it cannot delete browser history, operating-system logs, or mobile network/ISP traces**. Users on shared devices should use private browsing when available.

## Integration Boundaries

- **Backend API contracts**:
  - `GET /api/health` — Server health check
  - `GET /api/preferences` / `PUT /api/preferences` — Language preference (`am` | `en`) stored via `alegnta_lang` cookie
  - `POST /api/incidents` — Anonymous incident report; responds with `{ referenceCode, receivedAt }` and nothing else
- **Protected Frontend Slots**:
  - `ProtectedSpace` in `client/src/components/protected/ProtectedSpace.tsx` accepts optional `renderReport`, `renderSafety`, and `renderMap` render props (`ProtectedSectionRenderProps`) so feature modules can plug in without modifying navigation, language sync, or Quick Exit behavior. When `renderReport` is not supplied, the built-in `IncidentReportView` submits to `/api/incidents`.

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
3. Create the database and schema:
   ```bash
   createdb alegnta            # or: psql -c "create database alegnta"
   npm run db:migrate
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
- `npm test` — Run client integration & privacy tests and server API tests
