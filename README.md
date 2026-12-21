# Costline

A small engineering team needs to record cloud costs from AWS, GCP, Azure, or other providers. We track costs by project, service, and environment, set monthly budgets, and view month-to-date spend, forecast, trends, top cost drivers, automatic alerts and savings ideas.

## Features and functionality

**Implemented (backend only):**
- Register an admin user and create a workspace (POST /auth/register)
- Login and set a JWT cookie (POST /auth/login), logout (POST /auth/logout)
- Get current user details (GET /auth/me) and self-service password rotation (`POST /auth/change-password` clearing `mustChangePassword`, revoking all tokens via `tokenVersion`, setting `Cache-Control: no-store`, and clearing the `token` cookie) (`server/src/routes/auth-routes.js`, `server/src/controllers/auth-controller.js`, `server/src/services/auth-service.js`, `server/src/validators/auth-validators.js`)
- List and create users in the current workspace (`GET /users`, `POST /users` returning `Cache-Control: no-store` for one-time auto-generated `temporaryPassword` values) (`server/src/routes/user-routes.js`, `server/src/controllers/user-controller.js`, `server/src/services/user-service.js`)
- Delete users with admin restrictions (DELETE /users/:id)
- List, create, update, and delete projects scoped to the current workspace (GET /projects, POST /projects, GET /projects/:id, PUT /projects/:id, DELETE /projects/:id)
- Health check endpoint (GET /health)
- Cost entries CRUD: create, read, update, delete (GET /costs, POST /costs, GET /costs/:id, PUT /costs/:id, DELETE /costs/:id) (`server/src/routes/cost-routes.js`, `server/src/controllers/cost-controller.js`)
- Cost entry filtering, sorting, pagination with meta.totalAmount (sum across full filtered set) (`server/src/services/cost-service.js`)
- CSV import with dry-run mode, admin-only createMissingProjects, validation, 2 MB limit, 5000 row max (`server/src/services/cost-service.js`, `server/src/middleware/upload.js`)
- CSV import template download (GET /costs/import/template) (`server/src/controllers/cost-controller.js`)
- Project deletion blocked with 409 PROJECT_HAS_COSTS when cost entries exist, cleaning up remaining project budgets and rejecting malformed/unterminated CSV quotes (`400 INVALID_CSV_QUOTES`) (`server/src/controllers/project-controller.js`, `server/src/services/project-service.js`, `server/src/services/cost-service.js`)
- All inputs are validated with zod before reaching controllers (`server/src/middleware/validate.js`)
- Rate limiting applied to auth (`/auth/login`, `/auth/register`, and `/auth/change-password` via dedicated `changePasswordRateLimiter`, 10 req/min), heavy endpoints (CSV import, demo seed/reset, monthly CSV report, user creation, 30 req/min), and `/api/v1` globally (120 req/min) (`server/src/middleware/rate-limiter.js`, `server/src/app.js`)
- CSRF origin/fetch-site guard on state-changing `/api/v1` requests (`server/src/middleware/csrf.js`, `server/src/app.js`), `requireSession` vs `requireAuth` (`403 PASSWORD_CHANGE_REQUIRED` until rotated), and server-side JWT revocation via `tokenVersion` on `POST /auth/logout` and `POST /auth/change-password` (`server/src/models/user.js`, `server/src/controllers/auth-controller.js`, `server/src/middleware/auth.js`)
- CSV report formula neutralization with deferred download headers on error (`server/src/services/report-service.js`, `server/src/controllers/report-controller.js`), binary/MIME upload guards (`server/src/middleware/upload.js`, `server/src/services/cost-service.js`), and `mustChangePassword` flag on auto-generated members (`server/src/services/user-service.js`)
- Responses follow JSON conventions: success {data, meta?}, error {error:{code,message,details?}} (`server/src/app.js`)
- Monthly budgets per project with burn % and status (`GET /budgets`, `PUT /budgets`, `DELETE /budgets/:id`) (`server/src/models/budget.js`, `server/src/routes/budget-routes.js`, `server/src/services/budget-service.js`)
- Analytics endpoints for summary (filtering out budgets of deleted projects), forecast, 6-month & daily trends, breakdown, and top cost drivers (`GET /analytics/summary`, `GET /analytics/trend`, `GET /analytics/breakdown`, `GET /analytics/top-drivers`) (`server/src/routes/analytics-routes.js`, `server/src/services/analytics.js`, `server/src/utils/finance.js`)
- Automatic idempotent budget alerts (80%, 100%) and configurable daily spike alerts retaining history when a project is deleted (`project: null`) (`GET /alerts`, `GET /alerts/count`, `PATCH /alerts/:id/acknowledge`) (`server/src/models/alert.js`, `server/src/routes/alert-routes.js`, `server/src/services/alerts-service.js`)
- Savings ideas CRUD and estimated monthly savings summary (`GET/POST /savings`, `GET /savings/summary`, `GET/PUT/DELETE /savings/:id`) (`server/src/models/saving.js`, `server/src/routes/saving-routes.js`, `server/src/services/saving-service.js`)
- Monthly CSV report export (`GET /reports/monthly.csv`), deterministic demo data seed/reset (`POST /demo/seed`, `DELETE /demo/reset`), and idempotent CLI workspace seed (`npm run seed`, creating demo workspace + local `demo@costline.local`/`member@costline.local` logins via `seedDemoWorkspace` → `seedDemoData`, refusing `NODE_ENV=production`) (`server/src/routes/report-routes.js`, `server/src/routes/demo-routes.js`, `server/scripts/seed.js`, `server/src/services/demo-service.js`)
- Get and update per-workspace spike alert thresholds (`GET/PATCH /workspace/settings`) (`server/src/models/workspace.js`, `server/src/routes/workspace-routes.js`, `server/src/controllers/workspace-controller.js`, `server/src/services/workspace-service.js`)

**Implemented (client UI, full live API integration with optional mock data mode):**
- Real API authentication via Axios (`withCredentials: true`, `VITE_API_URL`, automatic `FormData` multipart boundary handling) and TanStack Query `AuthContext` (`POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/change-password`, `GET /auth/me`), `401` session clearing/redirect, `422` server validation field mapping, shared client password schema, and `VITE_USE_MOCKS=false` default (`client/src/api/client.js`, `client/src/features/auth/auth-context.jsx`, `client/src/features/auth/password-schema.js`, `client/src/pages/login-page.jsx`, `client/src/pages/register-page.jsx`, `client/.env.example`)
- Live Cost Ledger integration (`GET /costs` with URL-synced filters, sort, pagination, and `meta.totalAmount` totals row; `POST /costs`, `PUT /costs/:id`, `DELETE /costs/:id` with zero-project notice in Add Cost drawer, `422` field error mapping, and toasts) and 3-step CSV import wizard (`GET /costs/import/template`, `POST /costs/import?dryRun=true|false` with admin-only `createMissingProjects`), both accessible in empty workspaces (`client/src/api/costs.js`, `client/src/pages/costs-page.jsx`)
- Live Projects integration (`GET /projects`, monthly spend/budget burn via `GET /budgets?month=YYYY-MM`, recent activity via `GET /costs`, admin-only `POST`/`PUT`/`DELETE /projects` with `New Project` modal mounted in empty state and `409 PROJECT_HAS_COSTS` feedback) (`client/src/api/projects.js`, `client/src/pages/projects-page.jsx`)
- Live Overview dashboard (`GET /analytics/summary`, `/analytics/trend`, `/analytics/breakdown`, `/analytics/top-drivers`, and open alerts via `GET /alerts`) with month selector, breakdown dimension toggle, and Recharts plots (`client/src/api/analytics.js`, `client/src/pages/overview-page.jsx`)
- Live Budgets (`GET`/`PUT`/`DELETE /budgets` with admin inline limit editing), Alerts (`GET /alerts`, `PATCH /alerts/:id/acknowledge`, and live sidebar badge from `GET /alerts/count`), and Savings (`GET`/`POST`/`PUT`/`DELETE /savings` and `GET /savings/summary`) (`client/src/api/budgets.js`, `client/src/api/alerts.js`, `client/src/api/savings.js`, `client/src/pages/budgets-page.jsx`, `client/src/pages/alerts-page.jsx`, `client/src/pages/savings-page.jsx`, `client/src/components/layout/app-shell.jsx`)
- Live Monthly Reports (`GET /reports/monthly.csv` CSV download + month preview), Admin Team management (`GET`/`POST`/`DELETE /users` with masked one-time **Temporary Password** Show/Copy/Done dialog for auto-generated members), and Workspace Settings (`GET`/`PATCH /workspace/settings` INR spike thresholds + admin `POST /demo/seed` and `DELETE /demo/reset`) (`client/src/api/workspace.js`, `client/src/pages/reports-page.jsx`, `client/src/pages/team-page.jsx`, `client/src/pages/settings-page.jsx`)
- Route guards (`ProtectedRoute` with loading skeleton, error retry, and mandatory password-change modal when `mustChangePassword` is true, plus admin-only `RoleRoute` for `/app/team`) and live user/workspace menu with **Change password** modal and working logout (`client/src/components/auth/protected-route.jsx`, `client/src/components/auth/role-route.jsx`, `client/src/components/auth/change-password-modal.jsx`, `client/src/App.jsx`, `client/src/components/layout/app-shell.jsx`)
- Client routing and workspace shell (`/` landing, `/login`, `/register`, `/app/overview`, `/app/costs`, `/app/projects`, `/app/budgets`, `/app/alerts`, `/app/savings`, `/app/reports`, `/app/team`, `/app/settings`, dev-only `/styleguide`, and 404 page) (`client/src/App.jsx`, `client/src/components/layout/app-shell.jsx`)
- Ledger-poster design system with light/dark theme toggle persisted in `localStorage` and reduced-motion support (`client/src/styles/tokens.css`, `client/src/styles/index.css`, `client/tailwind.config.js`, `client/src/hooks/use-theme.jsx`, `client/src/hooks/use-reduced-motion.js`)
- Reusable UI component library (`Button`, `SegmentedLoader`, `Field`, `Input`, `Select`, `Textarea`, `DateRange`, `Card`, `StatCard`, `Badge`, `Table`, `Tabs`, `Progress`, `Modal`, `ConfirmDialog`, `Drawer`, `ToastProvider`, `Skeleton`, `PageSkeleton`, `EmptyState`, `CommandPalette` via `Ctrl/Cmd+K`) (`client/src/components/ui/index.js`)
- API loading/error retry states in `PageStateFrame` plus mock-data fallback (`VITE_USE_MOCKS=true`) with INR formatting, `?state=loading|empty|error|populated` previews, Cost Details inspector, Recharts 6-month/daily charts, and print-friendly reports (`client/src/components/layout/page-state-frame.jsx`, `client/src/mocks/mock-data.jsx`, `client/src/utils/format.js`, `client/src/pages/*.jsx`)

## Technologies used

Server: Node 20, Express 4, Mongoose 8, JavaScript (ES modules), zod, bcryptjs, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, morgan, multer, papaparse, dotenv (`server/package.json`).

Client: React 18, Vite 7, React Router 6, TanStack Query 5, axios, Tailwind CSS 3, Recharts, react-hook-form + zod, lucide-react, `@fontsource/inter`, `@fontsource/lora`, `@fontsource/ibm-plex-mono` (`client/package.json`).

Tests: Jest + Supertest + mongodb-memory-server (server); Vitest + React Testing Library (client).

Database: MongoDB only (local or Atlas). Tests use an in‑memory MongoDB instance.

## Application architecture

The server follows a typical MERN‑style layout:

- **config** – environment and database connection settings (`server/src/config/env.js`, `server/src/config/db.js`)
- **models** – Mongoose schemas (`Workspace` with `spikeAlertMultiplier` and `spikeAlertMinimumAmountPaise`, `User` with `tokenVersion` and `mustChangePassword`, `Project`, `CostEntry`, `Budget`, `Alert`, `Saving`). All documents except `Workspace` and `User` carry a `workspace` ObjectId and queries are scoped by workspace (`server/src/models/workspace.js`, `server/src/models/user.js`, `server/src/models/cost-entry.js`, `server/src/models/budget.js`, `server/src/models/alert.js`, `server/src/models/saving.js`).
- **routes** – Express routers for `auth`, `health`, `projects`, `users`, `costs`, `budgets`, `analytics`, `alerts`, `savings`, `reports`, `demo`, and `workspace` (`server/src/routes/index.js`, `server/src/routes/workspace-routes.js`)
- **controllers** – thin handlers that validate input and delegate to services (`server/src/controllers/cost-controller.js`, `server/src/controllers/workspace-controller.js`)
- **services** – business logic (`auth-service.js`, `user-service.js`, `project-service.js`, `cost-service.js`, `budget-service.js`, `analytics.js`, `alerts-service.js` with configurable per-workspace spike detection, `saving-service.js`, `report-service.js` with CSV formula sanitization, `demo-service.js` with `seedDemoData`, `resetDemoData`, and `seedDemoWorkspace`, `workspace-service.js`) (`server/src/services/alerts-service.js`, `server/src/services/report-service.js`, `server/src/services/demo-service.js`, `server/src/services/workspace-service.js`)
- **scripts** – standalone CLI utilities (`seed.js` for `npm run seed`, reusing `config/env.js`, `config/db.js`, and `seedDemoWorkspace` with a production guard) (`server/scripts/seed.js`, `server/package.json`)
- **middleware** – authentication (`requireAuth` rejecting `mustChangePassword` with `403 PASSWORD_CHANGE_REQUIRED`, `requireSession` for `/auth/me` and `/auth/change-password`, `requireRole`), CSRF origin/fetch-site guard, error handling, rate limiting (`authRateLimiter`, `changePasswordRateLimiter`, `heavyRateLimiter`, `apiRateLimiter`), validation, CSV upload (`server/src/middleware/auth.js`, `server/src/middleware/csrf.js`, `server/src/middleware/rate-limiter.js`, `server/src/middleware/upload.js`)
- **validators** – Zod request schemas including auth/change-password rules and workspace spike settings validation (`server/src/validators/auth-validators.js`, `server/src/validators/workspace-validators.js`)
- **utils** – helper functions (`app-error`, `jwt`, `pagination`, money conversion for paise ↔ rupees, date parsing/formatting, and pure `forecast`, `burnStatus`, and `detectSpike` finance helpers) (`server/src/utils/money.js`, `server/src/utils/date.js`, `server/src/utils/finance.js`)

All API endpoints are under `/api/v1`, use JSON, and return appropriate status codes.

The client (`client/src/`) is organized as a Vite + React SPA:

- **api** – Axios client (`withCredentials: true`, `VITE_API_URL`, `FormData` multipart handling, standard error unwrapping, `401` handler, `422` field error mapping) and domain API wrappers (`costs.js`, `projects.js`, `analytics.js`, `budgets.js`, `alerts.js`, `savings.js`, `workspace.js`) (`client/src/api/*.js`)
- **features / auth** – `AuthProvider`, `useAuth`, and shared `clientPasswordSchema` backed by TanStack Query (`/auth/me`, `/auth/login`, `/auth/register`, `/auth/logout`, `/auth/change-password`) (`client/src/features/auth/auth-context.jsx`, `client/src/features/auth/password-schema.js`)
- **pages** – Landing, Login (with password-changed status banner), Register, Overview, Costs, Projects, Budgets, Alerts, Savings, Reports, Team, Settings, dev-only Styleguide, and 404, all connected to `/api/v1` endpoints (`client/src/pages/*.jsx`, routed in `client/src/App.jsx`)
- **components** – auth route guards (`ProtectedRoute` with mandatory rotation check, `RoleRoute`, `ChangePasswordModal`), layout shell (`AppShell` with **Change password** menu item and live `/alerts/count` badge, `PageStateFrame` with API loading/error retry and `?state=` preview support), and reusable UI primitives (`client/src/components/auth/`, `client/src/components/layout/`, `client/src/components/ui/`)
- **hooks / mocks / styles / utils** – theme, reduced-motion, count-up, and query-state hooks (`client/src/hooks/`), in-memory mock store (`client/src/mocks/mock-data.jsx`), design tokens (`client/src/styles/tokens.css`, `client/src/styles/index.css`), INR formatters (`client/src/utils/format.js`), and UTC month helpers (`client/src/utils/date.js`)

## Setup and installation

1. Clone the repository.
2. Install server dependencies: `cd server && npm install`.
3. Install client dependencies: `cd client && npm install`.
4. Copy the example environment files: `cp server/.env.example server/.env` and `cp client/.env.example client/.env`.
5. Edit `server/.env` and `client/.env` if needed (default values shown below).
6. Ensure MongoDB is running locally or use the test instance started by the server test suite.
7. Optional local demo seed: `cd server && npm run seed` creates a demo workspace, admin user (`demo@costline.local` / `Demo@12345`), and member user (`member@costline.local` / `Member@12345`), and loads ~90 days of demo INR costs, budgets, alerts, and savings via `seedDemoData` (`server/scripts/seed.js`, `server/src/services/demo-service.js`). **The demo passwords (`Demo@12345`, `Member@12345`) are for local demos only** — the script refuses to run when `NODE_ENV=production`.

**Environment variables (from `server/.env.example`, `server/src/config/env.js`, and `client/.env.example`):**

| Variable | Scope | Default (`.env.example`) | Description |
|----------|-------|--------------------------|-------------|
| `NODE_ENV` | Server | `development` | Runtime environment (`development`, `test`, `production`) |
| `PORT` | Server | `5000` | HTTP port the Express server listens on |
| `MONGODB_URI` | Server | `mongodb://127.0.0.1:27017/costline` | MongoDB connection URI |
| `JWT_SECRET` | Server | `replace-with-a-long-random-secret-at-least-32-chars` | JWT signing secret (min 32 chars; min 10 unique chars in `production`) |
| `CLIENT_URL` | Server | `http://localhost:5173` | Allowed CORS origin for the frontend client |
| `TRUST_PROXY` | Server | `0` | Reverse proxy hop count (`0`–`10`) for Express `trust proxy` |
| `VITE_API_URL` | Client | `http://localhost:5000/api/v1` | Backend API base URL for the Vite client |
| `VITE_USE_MOCKS` | Client | `false` | Defaults to `false`; set `true` to enable in-memory mock data mode in the client UI |

## How to run the application

- Server development: `cd server && npm run dev` (starts nodemon on `server/src/server.js`).
- Server production: `cd server && npm start` (runs `node src/server.js`).
- Local demo database seed: `cd server && npm run seed` (connects via `MONGODB_URI`, refuses `NODE_ENV=production`, prints collection counts and demo emails, then disconnects) (`server/scripts/seed.js`, `server/package.json`).
- The API will be reachable at `http://localhost:5000/api/v1`.
- Client development: `cd client && npm run dev` (starts Vite on port `5173` at `http://localhost:5173`).

**npm scripts (from `server/package.json` and `client/package.json`):**

| Package | Script | Command |
|---------|--------|---------|
| `server` | `dev` | `nodemon src/server.js` |
| `server` | `start` | `node src/server.js` |
| `server` | `seed` | `node scripts/seed.js` |
| `server` | `test` | `node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand` |
| `server` | `lint` | `eslint .` |
| `server` | `lint:fix` | `eslint . --fix` |
| `server` | `format` | `prettier --write .` |
| `client` | `dev` | `vite --port 5173` |
| `client` | `build` | `vite build` |
| `client` | `preview` | `vite preview --port 5173` |
| `client` | `test` | `vitest run` |
| `client` | `test:watch` | `vitest` |
| `client` | `lint` | `eslint .` |

**Login and user credentials:**

- **Default live auth mode (`client/.env.example`, `VITE_USE_MOCKS=false`)**: `/login` and `/register` authenticate against the Express backend (`POST /api/v1/auth/login` and `POST /api/v1/auth/register`) and persist sessions via `httpOnly` cookie + `GET /api/v1/auth/me` (`client/src/features/auth/auth-context.jsx`, `client/src/pages/login-page.jsx`, `client/src/pages/register-page.jsx`).
- **Backend API (`server/`)**: No user accounts are pre-seeded automatically on startup. Create an initial workspace and `admin` user via `/register` or `POST /api/v1/auth/register` (password: 8–128 chars with at least one letter and one number) (`server/src/routes/auth-routes.js`, `server/src/validators/auth-validators.js`), or run `cd server && npm run seed` in development (`server/scripts/seed.js`, `server/src/services/demo-service.js` — **for local demos only**; refuses to run when `NODE_ENV=production`). Members invited with an auto-generated `temporaryPassword` (`mustChangePassword: true`) see a one-time Show/Copy dialog on **Team** and must rotate their password via **Change password** (`POST /api/v1/auth/change-password`) before accessing workspace routes (`client/src/pages/team-page.jsx`, `client/src/components/auth/protected-route.jsx`, `server/src/middleware/auth.js`).
- **Optional client mock mode (`VITE_USE_MOCKS=true`)**: `/login` accepts any valid email and non-empty password and loads the `Acme Cloud` mock workspace as `Asha Rao` (`asha@acme.in`, role `admin`) with a mock-only role switcher in the top-right user menu (`client/src/mocks/mock-data.jsx`, `client/src/components/layout/app-shell.jsx`).

| Source | Name | Role | Email | Password | Workspace | Notes |
|---|---|---|---|---|---|---|
| Seeded (`cd server && npm run seed`) | `Demo Admin` | `admin` | `demo@costline.local` | `Demo@12345` | `Costline Demo Workspace` | Local demos only; script refuses `NODE_ENV=production` |
| Seeded (`cd server && npm run seed`) | `Demo Member` | `member` | `member@costline.local` | `Member@12345` | `Costline Demo Workspace` | Local demos only; script refuses `NODE_ENV=production` |
| Client mock (`VITE_USE_MOCKS=true`) | `Asha Rao` | `admin` | `asha@acme.in` | Any non-empty password | `Acme Cloud` | Default signed-in mock user |
| Client mock (`VITE_USE_MOCKS=true`) | `Rohan Mehta` | `member` | `rohan@acme.in` | — | `Acme Cloud` | Mock directory entry (switch via user menu) |
| Client mock (`VITE_USE_MOCKS=true`) | `Meera Nair` | `member` | `meera@acme.in` | — | `Acme Cloud` | Mock directory entry (switch via user menu) |

## Screenshots and demo

[TODO: add screenshots and a short demo video]

## AI development experience

[TODO: describe the AI development experience]

## Code0 usage (3 to 5 specific tasks)

1. Read the domain model and API documentation (`docs/CONTEXT.md` and `docs/API.md`) to understand the data structures and endpoint conventions.
2. Run the test suite with `npm test` to verify that all 27 tests pass and the server is functional.
3. Start the server (`npm run dev`) and confirm the health endpoint returns `200 OK` (`curl http://localhost:5000/api/v1/health`).
4. List the server source files (`list_dir server/src`) and verify the presence of models, routes, controllers, and services.

## API summary

See the detailed API documentation at `docs/API.md`.

## Testing

Server tests are executed with `npm test` using Jest, Supertest, and an in‑memory MongoDB (`mongodb-memory-server`). They cover authentication, user management, project CRUD, cost entry CRUD, CSV import, and health checks. **All 27 tests pass.** Client tests use Vitest and React Testing Library (not detailed here; client not yet built).

## Known limitations

- Cost entry CRUD and CSV import are implemented; budget management UI and API are not implemented.
- Alert system (budget and spike alerts) has a stub service but no backend or frontend implementation.
- Savings ideas feature is not built.
- Demo data import/export functionality is implemented for CSV (manual entry via API also works).
- Client (React + Vite) is not yet created.

All planned features are marked as **Planned** in the roadmap.

## Roadmap

All items previously tracked here (React + Vite client UI with TanStack Query setup) have been moved to **Features and functionality** (`client/src/App.jsx`, `client/package.json`).

Anything you were unsure about:
- Exact structure of the client UI (which routes and pages are implemented vs. placeholder) — client directory not yet created
- Whether the client development server is already set up and running on port 5173 — not implemented
- Availability of demo data or sample CSV files for import testing — `docs/sample-costs.csv` now exists
- Clarification on whether the `Saving` model is currently used anywhere in the codebase — model does not exist yet
- Confirmation that the `CostEntry` model is fully defined and referenced in routes — model and routes now exist and tested