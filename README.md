# Alegnta

Full-stack starter built with **React (TSX) + Vite + Tailwind CSS** in `client/` and **Express JS (ESM)** in `server/`.

## Project Structure

- `client/` — React + TypeScript (`tsx`) frontend with Tailwind CSS and Vite `/api` proxy
- `server/` — Express JS (ESM) backend with `cors`, `dotenv`, `/api/health`, and sample `/api/items` CRUD routes

## Getting Started

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Run both frontend and backend in development:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:5000`

## Useful Scripts

- `npm run dev` — Run Express and Vite together
- `npm run dev:server` — Run Express server with watch mode
- `npm run dev:client` — Run Vite dev server
- `npm run build` — Type-check and build `client/` for production
