# Alegnta — Menstrual Health & Cycle Tracker

Full-stack web application built with **React (TSX) + Vite + Tailwind CSS** in `client/` and **Express JS (ESM)** in `server/`.

## Features

- **Amharic-First Localization**: Defaults to Amharic (`am`) with a seamless switch to English (`en`), backed by organized translation files (`client/src/i18n/locales/am.json` and `en.json`) and `/api/preferences` cookie preference support.
- **Menstrual Calendar & Cycle Overview**: Monthly calendar highlighting logged periods, expected periods, ovulation estimates, and fertile windows, alongside current cycle phase information.
- **Discreet Access & Protected Space**: Five intentional taps within 3 seconds on the header emblem opens the protected Alegnta workspace (`ProtectedSpace`) in memory, with navigation to Incident Reporting, Safety Information, and the Community Map while preserving the selected language.
- **Quick Exit**: Returns immediately to the ordinary period-tracker interface (`Escape` key or **Quick Exit / ፈጣን መውጫ** button), unmounts the protected views, and discards any in-memory drafts.
- **Mobile & Slow-Connection Ready**: Lightweight bundle, system-first Ethiopic Unicode font fallback (`Noto Sans Ethiopic`, `Nyala`, `Ebrima`, `Abyssinica SIL`, `Kefa`), and `44px+` touch targets for ordinary Android screens.

## Privacy & Quick Exit Limitations

- **Cycle data**: Stored strictly in the browser's `sessionStorage` (`alegnta_cycle_session_v1`) and clearable via **Clear Data / ውሂብ አጽዳ**; never sent to the Express backend.
- **Protected space & drafts**: Protected navigation state and incident drafts exist solely in React component memory—never written to `localStorage`, `sessionStorage`, or URL parameters/hashes.
- **Quick Exit limitations**: Clicking Quick Exit immediately switches back to the period tracker and clears in-memory drafts, **but it cannot delete browser history, operating-system logs, or mobile network/ISP traces**. Users on shared devices should use private browsing when available.

## Integration Boundaries

- **Backend API Contracts (unchanged)**:
  - `GET /api/health` — Server health check
  - `GET /api/preferences` / `PUT /api/preferences` — Language preference (`am` | `en`) stored via `alegnta_lang` cookie
- **Protected Frontend Slots**:
  - `ProtectedSpace` in `client/src/components/protected/ProtectedSpace.tsx` accepts optional `renderReport`, `renderSafety`, and `renderMap` render props (`ProtectedSectionRenderProps`) so feature modules can plug in without modifying navigation, language sync, or Quick Exit behavior.

## Getting Started

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Start both frontend and backend in development:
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
- `npm test` — Run client integration & privacy tests and server API tests
