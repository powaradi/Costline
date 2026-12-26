# COSTLINE

![Node.js](https://img.shields.io/badge/Node.js-20%2B%20(tested%20on%20v24.19.0)-339933?style=flat-square&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Tests](https://img.shields.io/badge/Server%20Tests-64%2F64%20Passed-1F6F5B?style=flat-square)
![Client Tests](https://img.shields.io/badge/Client%20Tests-28%2F28%20Passed-1F6F5B?style=flat-square)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**COSTLINE** is a full-stack MERN cloud cost tracking, budgeting, and FinOps ledger built for small engineering teams operating in **INR (`₹`)**.

---

## Table of Contents

1. [Project Description](#1-project-name-and-description)
2. [Features and Functionality](#2-features-and-functionality)
3. [Technologies Used](#3-technologies-used)
4. [Application Architecture](#4-application-architecture)
5. [Setup and Installation](#5-setup-and-installation)
6. [How to Run the Application](#6-how-to-run-the-application)
7. [Screenshots and Demonstration](#7-screenshots-and-demonstration)
8. [AI Development Experience](#8-ai-development-experience)
9. [Code0 Development Activities (Activities 3–5)](#9-code0-development-activities)
- [Testing and Verification](#testing-and-verification)
- [Known Limitations](#known-limitations)
- [API Documentation](#api-documentation)
- [Roadmap](#roadmap)

---

## 1. Project Name and Description

### The Practical Problem

Small engineering teams running workloads across AWS, GCP, Azure, and third-party GPU or SaaS providers often discover cost overruns only when monthly invoices arrive. Enterprise FinOps suites require complex cloud IAM setups and multi-team overhead, while ad-hoc spreadsheets fail to provide workspace isolation, monthly forecasting, threshold alerts, or consistent monetary precision.

### What COSTLINE Solves

COSTLINE provides a shared workspace ledger where engineering teams can:

- **Record and import cloud charges** manually or via bulk `.csv` upload (with dry-run validation before committing rows).
- **Organize spend consistently** by cloud `provider`, `service`, `project`, and `environment` (`prod`, `staging`, `dev`).
- **Track budgets and project burn** in real time against monthly project caps in Indian Rupees (`₹` / `INR`), backed by exact integer-paise storage.
- **Forecast month-end spend** and inspect 6-month history, daily burn trajectories, spend breakdowns, and top month-over-month cost drivers.
- **Receive automatic alerts** when a project crosses `80%` (`warning`) or `100%` (`critical`) of its monthly budget, or triggers a configurable daily spend spike.
- **Manage cost-saving opportunities** from idea (`open`) through execution (`in_progress`) to realized monthly savings (`done`).

---

## 2. Features and Functionality

### Core Platform Capabilities

| Area | Implemented Capabilities | Key Source Files |
|---|---|---|
| **Authentication & RBAC** | Workspace registration (`admin` + `INR` workspace creation), cookie-based JWT auth (`httpOnly`, `sameSite=lax`, `HS256`), `admin` / `member` role guards, self-service password change (`POST /api/v1/auth/change-password`), mandatory first-login temporary password rotation (`mustChangePassword` -> `403 PASSWORD_CHANGE_REQUIRED`), and server-side revocation via `tokenVersion`. | [`server/src/middleware/auth.js`](server/src/middleware/auth.js), [`server/src/services/auth-service.js`](server/src/services/auth-service.js), [`server/src/utils/jwt.js`](server/src/utils/jwt.js) |
| **Team Management** | Admin-only team directory (`GET /api/v1/users`), member creation (`POST /api/v1/users`) with either a custom password or an auto-generated one-time `temporaryPassword` (served with `Cache-Control: no-store` and a Show/Copy modal), and member deletion guarding against deleting yourself or the last admin. | [`server/src/controllers/user-controller.js`](server/src/controllers/user-controller.js), [`server/src/services/user-service.js`](server/src/services/user-service.js), [`client/src/pages/team-page.jsx`](client/src/pages/team-page.jsx) |
| **Projects** | Workspace-scoped project CRUD (`GET`/`POST`/`PUT`/`DELETE /api/v1/projects`), monthly spend tracking per project, deletion block (`409 PROJECT_HAS_COSTS`) when ledger entries exist, and cleanup of associated project budgets upon valid deletion. | [`server/src/services/project-service.js`](server/src/services/project-service.js), [`client/src/pages/projects-page.jsx`](client/src/pages/projects-page.jsx) |
| **Cost Ledger & CSV Import** | Filterable (`from`, `to`, `project`, `provider`, `service`, `environment`, text `q`), sortable, and paginated cost entries (`meta.totalAmount` aggregated across the full filtered set), Add/Edit drawer, and a 3-step CSV import wizard (`GET /costs/import/template`, `dryRun=true` row-error validation, `dryRun=false` commit with `insertMany({ ordered: false })`, 2 MB / 5,000-row cap, admin-only `createMissingProjects`, malformed quote rejection `400 INVALID_CSV_QUOTES`). | [`server/src/services/cost-service.js`](server/src/services/cost-service.js), [`server/src/middleware/upload.js`](server/src/middleware/upload.js), [`client/src/pages/costs-page.jsx`](client/src/pages/costs-page.jsx) |
| **Budgets & Analytics** | Per-project monthly budgets (`GET`/`PUT`/`DELETE /api/v1/budgets`), burn classification (`ok` `< 80%`, `warning` `80%–99.99%`, `over` `>= 100%`), month-to-date summary excluding deleted-project orphan budgets, end-of-month linear `forecast`, 6-month & daily UTC spend trends, dimension breakdown (`provider`, `service`, `project`, `environment`), and top month-over-month cost drivers. | [`server/src/services/budget-service.js`](server/src/services/budget-service.js), [`server/src/services/analytics.js`](server/src/services/analytics.js), [`server/src/utils/finance.js`](server/src/utils/finance.js), [`client/src/pages/overview-page.jsx`](client/src/pages/overview-page.jsx), [`client/src/pages/budgets-page.jsx`](client/src/pages/budgets-page.jsx) |
| **Alerts & Spike Rules** | Idempotent alert evaluation triggered after cost creates, updates, imports, budget updates, and demo seeds (`budget_80`, `budget_100`, and configurable `spike`), live sidebar badge (`GET /api/v1/alerts/count`), alert acknowledgement (`PATCH /api/v1/alerts/:id/acknowledge`), retention of historical alerts when projects are deleted (`project: null`), and workspace spike configuration (`GET`/`PATCH /api/v1/workspace/settings`). | [`server/src/services/alerts-service.js`](server/src/services/alerts-service.js), [`server/src/services/workspace-service.js`](server/src/services/workspace-service.js), [`client/src/pages/alerts-page.jsx`](client/src/pages/alerts-page.jsx), [`client/src/pages/settings-page.jsx`](client/src/pages/settings-page.jsx) |
| **Savings & Monthly Reports** | Savings workflow board (`open`, `in_progress`, `done`) with estimated monthly INR savings summary (`GET /api/v1/savings/summary`) and streamed monthly CSV report downloads (`GET /api/v1/reports/monthly.csv`) with CSV formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r` prefixing) and print-friendly layout. | [`server/src/services/saving-service.js`](server/src/services/saving-service.js), [`server/src/services/report-service.js`](server/src/services/report-service.js), [`client/src/pages/savings-page.jsx`](client/src/pages/savings-page.jsx), [`client/src/pages/reports-page.jsx`](client/src/pages/reports-page.jsx) |
| **Demo Data & UI System** | Deterministic ~90-day INR demo dataset seeding & selective `source: 'demo'` reset (`POST /api/v1/demo/seed`, `DELETE /api/v1/demo/reset`, and CLI `npm run seed`), plus a **ledger-poster workspace** React UI with instant Light/Dark themes, `Ctrl`/`Cmd+K` Command Palette, reduced-motion support, and optional `VITE_USE_MOCKS=true` preview mode. | [`server/src/services/demo-service.js`](server/src/services/demo-service.js), [`server/scripts/seed.js`](server/scripts/seed.js), [`client/src/styles/tokens.css`](client/src/styles/tokens.css), [`client/src/components/layout/app-shell.jsx`](client/src/components/layout/app-shell.jsx) |

### Monetary & Security Implementation Details

- **INR & Integer Paise Precision:** Every monetary input and response in the REST API uses decimal INR rupees (non-negative, up to 2 decimal places). Conversion between rupees and integer paise (`amountPaise`, `estimatedMonthlySavingPaise`, `spikeAlertMinimumAmountPaise`) happens exclusively in [`server/src/utils/money.js`](server/src/utils/money.js), preventing floating-point drift in aggregations and UI display (`en-IN` via [`client/src/utils/format.js`](client/src/utils/format.js)).
- **Implemented Defense-in-Depth Controls:**
  - `helmet()` security headers and `app.disable('x-powered-by')` ([`server/src/app.js`](server/src/app.js))
  - Strict CORS (`origin: env.CLIENT_URL`, `credentials: true`) paired with `csrfOriginGuard` rejecting cross-site/cross-origin state-changing requests ([`server/src/middleware/csrf.js`](server/src/middleware/csrf.js))
  - Process-local Express rate limiters: `authRateLimiter` (10 req/min on `/auth/login`, `/auth/register`), `changePasswordRateLimiter` (10 req/min on `/auth/change-password`), `heavyRateLimiter` (30 req/min on CSV import, demo seed/reset, monthly export, user creation), and `apiRateLimiter` (120 req/min across `/api/v1`) ([`server/src/middleware/rate-limiter.js`](server/src/middleware/rate-limiter.js))
  - Zod schema validation middleware before every controller ([`server/src/middleware/validate.js`](server/src/middleware/validate.js))
  - Standardized error envelope `{ error: { code, message, details? } }` mapping `AppError`, `ZodError`, Mongoose validation/duplicate-key (`11000`), JWT, `multer`, and JSON payload limit errors cleanly without leaking stack traces in production ([`server/src/middleware/error-handler.js`](server/src/middleware/error-handler.js))

---

## 3. Technologies Used

| Layer | Technologies & Packages |
|---|---|
| **Backend Runtime & API** | Node.js 20+ (ES Modules; verified locally on `v24.19.0`), Express `^4.21.2`, Mongoose `^8.9.5`, Zod `^3.24.2`, dotenv `^16.4.7` (`server/package.json`) |
| **Backend Security & Parsing** | `bcryptjs ^2.4.3`, `jsonwebtoken ^9.0.2`, `cookie-parser ^1.4.7`, `helmet ^8.0.0`, `cors ^2.8.5`, `express-rate-limit ^7.5.0`, `morgan ^1.10.0`, `multer ^2.5.0`, `papaparse ^5.7.2` |
| **Frontend Application** | React `^18.3.1`, Vite `^7.3.8`, React Router DOM `^6.28.1`, TanStack Query `^5.62.7`, Axios `^1.7.9`, React Hook Form `^7.54.2`, `@hookform/resolvers ^3.9.1`, Zod `^3.24.2` (`client/package.json`) |
| **UI, Charts & Typography** | Tailwind CSS `^3.4.17`, Recharts `^2.15.0`, Lucide React `^0.468.0`, `@fontsource/inter`, `@fontsource/lora`, `@fontsource/ibm-plex-mono` |
| **Testing & Code Quality** | Server: Jest `^29.7.0`, Supertest `^7.0.0`, `mongodb-memory-server ^10.1.4`, ESLint `^9.17.0`, Prettier `^3.4.2`, Nodemon `^3.1.9` <br> Client: Vitest `^3.0.5`, React Testing Library `^16.2.0`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, ESLint `^9.17.0` |
| **Database** | MongoDB (local instance or Atlas; in-memory MongoDB for automated backend tests) |

---

## 4. Application Architecture

### MERN Request & Data Flow

1. **Client (`client/src/`)**: A React 18 + Vite SPA wrapped in `QueryClientProvider`, `ThemeProvider`, `ToastProvider`, and `AuthProvider`. `ProtectedRoute` hydrates the active session via `GET /api/v1/auth/me` and intercepts `mustChangePassword: true` by displaying the non-dismissible `ChangePasswordModal` before mounting `/app/*` workspace views. `RoleRoute` enforces admin-only client routes such as `/app/team`.
2. **Transport (`client/src/api/client.js`)**: Axios sends requests to `VITE_API_URL` (`http://localhost:5000/api/v1`) with `withCredentials: true`, unwraps `{ error: { code, message, details } }` into structured errors for form field mapping (`422`), and clears client session state on `401`.
3. **Express Middleware Pipeline (`server/src/app.js`)**: Requests pass sequentially through `helmet`, `cors` (restricted to `CLIENT_URL` with credentials), `cookieParser`, `express.json({ limit: '1mb' })`, conditional `morgan('dev')`, `apiRateLimiter`, and `csrfOriginGuard`.
4. **Routing, Auth & Validation (`server/src/routes/`, `middleware/`, `validators/`)**: Modular routers validate params, query strings, and bodies via Zod (`validate(schema)`), check JWT + `tokenVersion` + `mustChangePassword` via `requireAuth` (or `requireSession` for `/auth/me` and `/auth/change-password`), and enforce roles via `requireRole('admin')`.
5. **Controllers, Services & Utilities (`server/src/controllers/`, `services/`, `utils/`)**: Thin controllers delegate to workspace-scoped services (`workspace` `ObjectId` filter on every multi-tenant query). Pure helpers (`utils/money.js` for paise ↔ rupees, `utils/date.js` for strict UTC boundaries, `utils/finance.js` for `forecast`, `burnStatus`, and `detectSpike`) execute deterministic business logic and feed MongoDB aggregation pipelines.
6. **Persistence (`server/src/models/`)**: Seven Mongoose schemas (`Workspace`, `User`, `Project`, `CostEntry`, `Budget`, `Alert`, `Saving`) with compound indexes (`{ workspace, date }`, `{ workspace, project, date }`) and uniqueness constraints (including `(workspace, project, type, month, day)` on `Alert` for idempotency).

### Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["React + Vite Client (:5173)"]
    UI["Pages & Ledger-Poster UI"]
    AuthCtx["AuthContext & Route Guards"]
    RQ["TanStack Query + Axios (withCredentials)"]
    UI --> AuthCtx --> RQ
  end

  subgraph Server["Express API Server (:5000 /api/v1)"]
    MW["Helmet -> CORS -> CookieParser -> JSON 1MB -> RateLimit -> CSRF Origin Guard"]
    Guard["requireSession / requireAuth + requireRole + Zod validate()"]
    Ctrl["Thin Controllers (12 resource modules)"]
    Svc["Workspace-Scoped Services + Pure utils/money & utils/finance"]
    MW --> Guard --> Ctrl --> Svc
  end

  subgraph DB["MongoDB"]
    Models["Workspace | User | Project | CostEntry | Budget | Alert | Saving"]
  end

  RQ -- "JSON / Multipart CSV + HttpOnly JWT Cookie" --> MW
  Svc -- "Mongoose Queries & Aggregations (integer paise, UTC dates)" --> Models
```

> **Session Policy Note (A5-03):** [`server/src/utils/jwt.js`](server/src/utils/jwt.js) currently issues `HS256` JWTs and `token` cookies with a **1-day** (`1d` / `24h`) lifetime, whereas [`docs/CONTEXT.md`](docs/CONTEXT.md) mentions 7 days. See [Known Limitations](#known-limitations).

---

## 5. Setup and Installation

### Prerequisites

- **Node.js:** `20+` (verified locally with Node.js `v24.19.0`)
- **npm:** `10+`
- **MongoDB:** Local MongoDB Server running on `127.0.0.1:27017` (or a MongoDB Atlas URI in `MONGODB_URI`)

### Step-by-Step Setup (Windows PowerShell from Repository Root)

1. **Install backend and frontend dependencies:**

   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```

2. **Create environment configuration files from examples:**

   ```powershell
   Copy-Item server\.env.example server\.env
   Copy-Item client\.env.example client\.env
   ```

   Edit `server\.env` and set a strong `JWT_SECRET` (at least 32 characters, and at least 10 unique characters when `NODE_ENV=production`) and your `MONGODB_URI` if different from local default.

3. **Optional — Seed local demo workspace & accounts (`NODE_ENV` must not be `production`):**

   ```powershell
   npm --prefix server run seed
   ```

   This executes [`server/scripts/seed.js`](server/scripts/seed.js), connects via `server/.env`, idempotently creates the `Costline Demo Workspace` with `demo@costline.local` (`admin`) and `member@costline.local` (`member`), seeds 3 projects (`web-app`, `data-pipeline`, `ml-experiments`), ~90 days of `source: 'demo'` INR ledger entries, monthly budgets, 3 savings ideas, and triggers `alertsService.evaluate(workspaceId)`.

### Environment Variables

| Variable | Package | Default (`.env.example`) | Description | Source |
|---|---|---|---|---|
| `NODE_ENV` | Server | `development` | Environment (`development`, `test`, `production`) | [`server/.env.example`](server/.env.example) |
| `PORT` | Server | `5000` | Express server HTTP listening port (`1`–`65535`) | [`server/.env.example`](server/.env.example) |
| `MONGODB_URI` | Server | `mongodb://127.0.0.1:27017/costline` | MongoDB connection URI (required) | [`server/.env.example`](server/.env.example) |
| `JWT_SECRET` | Server | `replace-with-a-long-random-secret-at-least-32-chars` | JWT HS256 signing key (min 32 chars; >=10 unique chars in production) | [`server/.env.example`](server/.env.example) |
| `CLIENT_URL` | Server | `http://localhost:5173` | Allowed CORS & CSRF origin for the client SPA | [`server/.env.example`](server/.env.example) |
| `TRUST_PROXY` | Server | `0` | Reverse proxy hops (`0`–`10`) passed to Express `trust proxy` | [`server/.env.example`](server/.env.example) |
| `VITE_API_URL` | Client | `http://localhost:5000/api/v1` | Base API URL used by Axios | [`client/.env.example`](client/.env.example) |
| `VITE_USE_MOCKS` | Client | `false` | Defaults to `false` (live API). Set `true` for standalone mock preview mode | [`client/.env.example`](client/.env.example) |

### Available npm Scripts

| Package | Script | Command | Purpose | Source |
|---|---|---|---|---|
| `server` | `dev` | `nodemon src/server.js` | Start API server with hot reload | [`server/package.json`](server/package.json) |
| `server` | `start` | `node src/server.js` | Start API server directly | [`server/package.json`](server/package.json) |
| `server` | `seed` | `node scripts/seed.js` | Idempotently seed local demo workspace (blocks in `production`) | [`server/package.json`](server/package.json) |
| `server` | `test` | `node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand` | Run Jest + Supertest + `mongodb-memory-server` test suites | [`server/package.json`](server/package.json) |
| `server` | `lint` | `eslint .` | Lint server JS sources and tests | [`server/package.json`](server/package.json) |
| `server` | `lint:fix` | `eslint . --fix` | Auto-fix server ESLint issues | [`server/package.json`](server/package.json) |
| `server` | `format` | `prettier --write .` | Format server source files | [`server/package.json`](server/package.json) |
| `client` | `dev` | `vite --port 5173` | Start Vite dev server on `http://localhost:5173` | [`client/package.json`](client/package.json) |
| `client` | `build` | `vite build` | Build production static bundle into `client/dist/` | [`client/package.json`](client/package.json) |
| `client` | `preview` | `vite preview --port 5173` | Preview built client bundle locally | [`client/package.json`](client/package.json) |
| `client` | `test` | `vitest run` | Run Vitest + React Testing Library suite | [`client/package.json`](client/package.json) |
| `client` | `test:watch` | `vitest` | Run Vitest in watch mode | [`client/package.json`](client/package.json) |
| `client` | `lint` | `eslint .` | Lint React client files | [`client/package.json`](client/package.json) |

### Local Demo Credentials

> **Security Notice:** Seeded demo passwords (`Demo@12345`, `Member@12345`) are strictly for **local development and demo evaluation only**. `server/scripts/seed.js` refuses to run when `NODE_ENV=production`. For your own workspace, register an `admin` account directly at `/register` (`http://localhost:5173/register`).

| Mode / Source | Role | Name | Email | Password | Workspace | Reference |
|---|---|---|---|---|---|---|
| Seeded CLI (`npm --prefix server run seed`) | `admin` | `Demo Admin` | `demo@costline.local` | `Demo@12345` | `Costline Demo Workspace` | [`server/scripts/seed.js`](server/scripts/seed.js) |
| Seeded CLI (`npm --prefix server run seed`) | `member` | `Demo Member` | `member@costline.local` | `Member@12345` | `Costline Demo Workspace` | [`server/scripts/seed.js`](server/scripts/seed.js) |
| Client Mock Mode (`VITE_USE_MOCKS=true`) | `admin` | `Asha Rao` | `asha@acme.in` | Any non-empty string | `Acme Cloud` | [`client/src/mocks/mock-data.jsx`](client/src/mocks/mock-data.jsx) |
| Client Mock Mode (`VITE_USE_MOCKS=true`) | `member` | `Rohan Mehta` / `Meera Nair` | `rohan@acme.in` / `meera@acme.in` | *(Switchable via top-right user menu in mock mode)* | `Acme Cloud` | [`client/src/mocks/mock-data.jsx`](client/src/mocks/mock-data.jsx) |

---

## 6. How to Run the Application

Run the backend and frontend from the repository root in two PowerShell terminals:

**Terminal 1 — Backend API (`http://localhost:5000/api/v1`):**

```powershell
# Optional: seed local demo workspace first (requires MongoDB running)
npm --prefix server run seed

# Start backend in development mode
npm --prefix server run dev
```

Verify server health in PowerShell:

```powershell
Invoke-RestMethod -Uri "http://localhost:5000/api/v1/health"
```

**Terminal 2 — Frontend Client (`http://localhost:5173`):**

```powershell
npm --prefix client run dev
```

Open `http://localhost:5173` in your browser. In development (`import.meta.env.DEV`), a `/styleguide` route is also available to inspect all light/dark design tokens and UI primitive states.

**Run Linters, Tests, and Production Build (from repository root):**

```powershell
npm --prefix server run lint
npm --prefix server test
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
```

---

## 7. Screenshots and Demonstration

All screenshots below were captured from the live running COSTLINE application (`http://localhost:5173` connected to `http://localhost:5000/api/v1` using seeded INR demo data). No real secrets, passwords, cookies, or tokens appear in any screenshot.

### Landing & Authentication

| Landing Page | Sign-In Screen |
|---|---|
| ![Landing Page](docs/screenshots/demo/landing.png) | ![Login Screen](docs/screenshots/demo/login.png) |
| *Public landing page (`/`) presenting the ledger-poster identity, INR value summary, and navigation to `/login` and `/register`.* | *Split-layout authentication view (`/login`) validating work email and password rules before setting an `httpOnly` session cookie.* |

### Overview Dashboard (Light & Dark Themes)

| Overview — Light Theme | Overview — Dark Theme |
|---|---|
| ![Overview Dashboard Light](docs/screenshots/demo/overview-light.png) | ![Overview Dashboard Dark](docs/screenshots/demo/overview-dark.png) |
| *`/app/overview` in Light mode (`#F1EBDD` paper / `#2A4BD7` cobalt): month-to-date INR KPI cards (`₹34,800.97`), linear end-of-month forecast, 86.8% budget burn, 6-month bar chart, daily pace line, breakdown tabs, and open Needs Attention alerts.* | *`/app/overview` switched via the top-bar theme toggle to Dark mode (`#0F1420` canvas / `#7B93FF` primary) with `localStorage` persistence.* |

### Cost Ledger, Manual Entry & Bulk CSV Import

![Cost Ledger](docs/screenshots/demo/costs.png)
*Filtered and paginated ledger (`/app/costs`) displaying provider/environment badges, sorting, and `meta.totalAmount` (`₹1,12,759.52`) aggregated across all matching entries.*

| Add Cost Drawer | CSV Import Wizard (Step 1 of 3) |
|---|---|
| ![Add Cost Drawer](docs/screenshots/demo/costs-add-drawer.png) | ![CSV Import Wizard](docs/screenshots/demo/csv-import.png) |
| *Slide-over drawer for manual cloud charge creation with project, provider, environment, INR decimal input, and UTC date validation.* | *3-step bulk CSV import modal (`01 UPLOAD` -> `02 DRY RUN` -> `03 CONFIRM`) supporting template download, 2 MB / 5,000-row limits, and admin-only project auto-creation.* |

### Projects & Monthly Budgets

| Projects Overview | Budgets & Monthly Burn |
|---|---|
| ![Projects Page](docs/screenshots/demo/projects.png) | ![Budgets Page](docs/screenshots/demo/budgets.png) |
| *`/app/projects` showing project-level December spend, monthly cap progress segments, scope summaries, and recent ledger activity.* | *`/app/budgets` displaying per-project burn bars (`ok`, `near`/`warning`, `over`), admin inline **Edit Limit** controls, and workspace totals (`₹34,800.97 / ₹40,097.71`).* |

### Alerts Queue & Savings Board

| Alerts Queue | Savings Opportunities Board |
|---|---|
| ![Alerts Page](docs/screenshots/demo/alerts.png) | ![Savings Board](docs/screenshots/demo/savings.png) |
| *`/app/alerts` showing open critical/warning alerts (`budget_80`, `budget_100`, and daily `spike` vs. 7-day average), type filter, workspace rule badge, and one-click **Acknowledge**.* | *`/app/savings` organizing optimization ideas across **Open**, **In Progress**, and **Done** columns with total and realized monthly INR savings (`₹9,300.00` total, `₹1,950.00` realized).* |

### Monthly Reports, Team Access & Workspace Settings

![Monthly Reports Preview](docs/screenshots/demo/reports.png)
*`/app/reports` displaying month selection, cloud spend summary, per-project budget breakdown, ledger preview table, print layout button, and streamed CSV export (`GET /api/v1/reports/monthly.csv`).*

| Team Management (Admin Only) | Workspace Settings & Demo Controls |
|---|---|
| ![Team Management](docs/screenshots/demo/team.png) | ![Workspace Settings](docs/screenshots/demo/settings.png) |
| *`/app/team` (protected by `RoleRoute` + admin backend guards) for viewing workspace members, inviting users, and reviewing role permissions.* | *`/app/settings` allowing theme selection (`Light`, `Dark`, `System`), admin updates to INR spike multiplier (`1–20x`) and minimum floor (`₹1,847.85`), and Load/Reset demo controls.* |

### QA & Security Testing Evidence (Separate from App Showcase)

Verification artifacts and terminal/browser audit captures from Activities 3–5 are stored separately under [`docs/TESTING.md`](docs/TESTING.md) and [`docs/screenshots/`](docs/screenshots/):
- Activity 3 bug reproductions & post-fix verification: [`docs/screenshots/activity3/`](docs/screenshots/activity3/)
- Activity 4 alert regression & mutation-testing runs: [`docs/screenshots/activity4/`](docs/screenshots/activity4/)
- Activity 5 security & dependency audit screenshots: [`docs/TESTING.md#activity-5-security-evidence`](docs/TESTING.md#activity-5-security-evidence)

---

## 8. AI Development Experience

Building COSTLINE combined two distinct AI tools alongside direct manual verification and debugging:

### Division of Responsibilities

- **Antigravity (Feature Scaffolding, Full-Stack Integration & Auth Workflows):** Used for building the core Express REST API modules (`auth`, `users`, `projects`, `costs`, `budgets`, `analytics`, `alerts`, `savings`, `reports`, `demo`, `workspace`), implementing the React **ledger-poster** design system (`UI-1`), wiring all pages from mock data to the live API (`C1`–`C3`), creating `scripts/seed.js`, fixing empty-workspace dialog visibility bugs (where zero projects or zero costs hid or blocked creation drawers), and building `PW-1` (one-time temporary password display with `Cache-Control: no-store`) and `PW-2` (`POST /api/v1/auth/change-password` + `ChangePasswordModal` + `tokenVersion` revocation).
- **Code0 / Codex Agent (QA Auditing, Regression Testing & Security Enforcement):** Used in structured review stages documented in [`docs/CODE0_LOG.md`](docs/CODE0_LOG.md) for **Activity 3 (Bug Hunter)**, **Activity 4 (Test Writer)**, and **Activity 5 (Security Reviewer & `A5-01` enforcement)**.
- **My Independent Work & Verification:** I personally executed browser end-to-end flows against running local MongoDB, Express, and Vite servers with Chrome DevTools open, captured UI/Network evidence, reproduced reported bugs in disposable workspaces before accepting fixes, executed local PowerShell `npm test` / `vitest` / `npm audit` suites whenever Code0's sandbox hit `EPERM` or offline registry restrictions, ran the controlled mutation check on `alerts-service.js` (`>= 80` → `> 80`) to prove test sensitivity, and stepped in to complete and verify documentation directly when Code0 failed to save final `README.md` updates.

### Challenges Encountered & How AI Limitations Were Handled

1. **Tooling & Sandbox Limits in Code0:** Code0's environment failed with `EPERM` when Jest wrote its temporary haste map and could not reach the npm registry for `npm audit`, so all final full-suite Jest runs, client builds, and audit checks had to be executed locally in VS Code PowerShell and saved into [`docs/test-results/`](docs/test-results/).
2. **Catching Subtle Runtime & Integration Gaps:**
   - Automated mock unit tests originally passed while real user flows broke in two edge cases: deleting a project caused `/alerts` to throw `500` when formatting `project: null` (`A3-01`), and deleted project budgets inflated `/analytics/summary` (`A3-02`). Manual browser reproduction with DevTools Network inspection pinpointed both issues.
   - Freshly registered workspaces with zero projects failed to open drawers or blocked adding costs silently until isolated empty-state React tests were added first and fixed.
   - During Activity 5 manual testing, having a `mustChangePassword` field and a voluntary change-password endpoint (`PW-2`) was not enough on its own: an invited member could still navigate directly to `/app/overview` and `/app/settings`. Testing that path directly surfaced the `A5-01` gap and led to enforcing `403 PASSWORD_CHANGE_REQUIRED` in `requireAuth` and blocking workspace mounting in `ProtectedRoute`.
   - Code0's early Bug Hunter draft flagged 8 findings; I separated verified bugs (`A3-01`–`A3-03`) from non-bugs / lower-priority design trade-offs (`A3-04`–`A3-08`) before applying minimal fixes.

---

## 9. Code0 Development Activities

[`docs/CODE0_LOG.md`](docs/CODE0_LOG.md) begins with **Activity 3** (earlier design and feature build steps were completed before Code0 logging began). The three recorded Code0 activities are summarized below with exact completion statuses.

### Activity 3 — Bug Hunter (`A3-01`, `A3-02`, `A3-03`)

- **Objective:** Audit `server/src` for cross-workspace scoping leaks, status-code/validation gaps, money/date bugs, and unhandled failures; verify reproductions; implement minimal fixes for confirmed bugs with regression tests.
- **Code0 Agent / Mode:** Bug Hunter (`Codex within Code0`), executed across Steps 1–3 on `2026-12-21`.
- **Prompt / Task Assigned:** Review `server/src` against `docs/CONTEXT.md` without guessing; distinguish confirmed bugs from suspected business-rule issues; add missing regression tests for confirmed bugs; fix only confirmed defects `A3-01`, `A3-02`, and `A3-03`.
- **Code0 Contribution:** Identified eight observations (`A3-01`–`A3-08`), isolated root causes via stubbed Node checks for `A3-01` (`formatAlert` calling `.toString()` on `null` after project deletion), `A3-02` (`getSummary` summing orphaned budgets of deleted projects), and `A3-03` (`importCosts` ignoring Papa Parse `MissingQuotes` errors), updated [`alerts-service.js`](server/src/services/alerts-service.js), [`project-service.js`](server/src/services/project-service.js), [`analytics.js`](server/src/services/analytics.js), and [`cost-service.js`](server/src/services/cost-service.js), and added regression tests in [`server/tests/b3-features.test.js`](server/tests/b3-features.test.js) and [`server/tests/costs.test.js`](server/tests/costs.test.js).
- **My Independent Verification:** Manually reproduced all three bugs in the live browser + Network tab (`500` on `/alerts`, stale `totalBudget` in `/analytics/summary`, and accepted unclosed CSV quote in dry-run), ran the full local backend Jest baseline (`12/12` suites, `55/55` tests before -> `58/58` after fixes), and verified post-fix browser flows.
- **Actual Outcome & Status:** **Complete.** All three fixes (`A3-01`–`A3-03`) and regression tests are in place and passing (note: secondary items `A3-04`–`A3-08` remain logged as non-blocking observations).
- **Evidence:** [`docs/CODE0_LOG.md#activity-3--bug-hunter--step-1--2026-12-21`](docs/CODE0_LOG.md#activity-3--bug-hunter--step-1--2026-12-21), [`docs/TESTING.md#activity-3-baseline`](docs/TESTING.md#activity-3-baseline), [`docs/screenshots/activity3/`](docs/screenshots/activity3/)

### Activity 4 — Test Writer (Persisted Alert Evaluation Coverage)

- **Objective:** Evaluate test coverage on `alertsService.evaluate` (`budget_80`, `budget_100`, `spike`), close integration gaps against MongoDB without weakening existing assertions, and prove boundary detection via a controlled mutation check.
- **Code0 Agent / Mode:** Test Writer (`Codex within Code0`), executed across Steps 1–3 on `2026-12-21`.
- **Prompt / Task Assigned:** Inspect alert service logic and existing tests, document gaps, add targeted integration tests (`A4-01`–`A4-03`) in `b3-features.test.js`, and guide a reversible boundary mutation test on `evaluateBudgetAlerts`.
- **Code0 Contribution:** Audited `alerts-service.js` and `b3-features.test.js` and implemented three database-backed tests: `A4-01` (inclusive `80%` / `100%` boundaries + UTC month reset), `A4-02` (combining same-day entries and strict `> 2x` 7-day average spike check across month boundaries), and `A4-03` (strict multi-workspace alert isolation).
- **My Independent Verification:** Executed targeted and full local Jest + Vitest runs (`61/61` backend, `24/24` frontend, `85` unique tests), manually mutated `burnPercent >= 80` to `burnPercent > 80`, confirmed `A4-01` failed (`1 failed, 2 passed`) while `A4-02`/`A4-03` stayed green, and verified clean restoration back to `61/61` + ESLint pass.
- **Actual Outcome & Status:** **Complete.** Coverage improved to `85` passing automated tests across backend and frontend at Activity 4 closeout, with verified boundary mutation detection.
- **Evidence:** [`docs/CODE0_LOG.md#activity-4---test-writer--step-1---existing-alert-coverage`](docs/CODE0_LOG.md#activity-4---test-writer--step-1---existing-alert-coverage), [`docs/TESTING.md#activity-4-final-verification`](docs/TESTING.md#activity-4-final-verification), [`docs/screenshots/activity4/`](docs/screenshots/activity4/)

### Activity 5 — Security Reviewer & `A5-01` Enforcement

- **Objective:** Perform a defensive security review of authentication, authorization, workspace scoping, CSV safety, CSRF, rate limits, and npm dependencies; remediate high-priority access gaps (`A5-01`) where members holding `mustChangePassword: true` could access workspace endpoints/pages.
- **Code0 Agent / Mode:** Security Reviewer (`Codex within Code0`), executed on `2026-12-21` (Review Step 1 + `A5-01` remediation).
- **Prompt / Task Assigned:** Inspect `server/` and `client/` security controls against `docs/CONTEXT.md`, rate findings without bypassing security boundaries, and later enforce first-login rotation across API middleware and `ProtectedRoute` on top of Antigravity's `PW-1` & `PW-2` password flows.
- **Code0 Contribution:** Produced structured review findings (`A5-01` forced rotation missing, `A5-02` process-local rate limiters/`TRUST_PROXY`, `A5-03` `1d` JWT/cookie vs. `7d` spec mismatch); split `requireAuth` (`403 PASSWORD_CHANGE_REQUIRED`) from `requireSession` in [`server/src/middleware/auth.js`](server/src/middleware/auth.js), gated [`client/src/components/auth/protected-route.jsx`](client/src/components/auth/protected-route.jsx) and [`change-password-modal.jsx`](client/src/components/auth/change-password-modal.jsx) so restricted sessions cannot mount workspace pages or dismiss the modal, and added regression tests in [`server/tests/security.test.js`](server/tests/security.test.js) and [`client/tests/auth.test.jsx`](client/tests/auth.test.jsx).
- **My Independent Verification:** Reproduced the pre-fix `mustChangePassword: true` workspace bypass in browser DevTools, ran local `npm audit` reports (`server` and `client`, full and `--omit=dev`), and executed final post-fix verification suites saved to [`docs/test-results/`](docs/test-results/) confirming `64/64` backend tests (including `6/6` in `tests/security.test.js`), `28/28` client tests, and passing Vite production build (`5.39s`).
- **Actual Outcome & Status:** **Partially Complete.** `A5-01` code enforcement and automated regression tests (`server-tests.txt`, `client-tests.txt`, `client-build.txt`) are verified passing. **Remaining open items:** two-profile live browser end-to-end verification of `A5-01` post-fix, `A5-02` deployment verification under multi-instance/proxy setups, `A5-03` alignment between `1d` code and `7d` docs, and dependency advisory remediation.
- **Evidence:** [`docs/CODE0_LOG.md#activity-5---security-reviewer--step-1---defensive-review`](docs/CODE0_LOG.md#activity-5---security-reviewer--step-1---defensive-review), [`docs/TESTING.md#activity-5-security-evidence`](docs/TESTING.md#activity-5-security-evidence), [`docs/test-results/server-tests.txt`](docs/test-results/server-tests.txt), [`docs/test-results/client-tests.txt`](docs/test-results/client-tests.txt)

---

## Testing and Verification

Final post-Activity-5 test and build outputs were recorded locally and saved under [`docs/test-results/`](docs/test-results/):

| Check / Suite | Scope | Passed | Failed | Notes & Evidence |
|---|---|---:|---:|---|
| **Backend Suites** | Jest + Supertest + `mongodb-memory-server` (`npm --prefix server test`) | **12 / 12 suites** | **0** | Saved in [`docs/test-results/server-tests.txt`](docs/test-results/server-tests.txt) (`23.238 s`, 0 snapshots) |
| **Backend Individual Tests** | All unit, integration, seed, failure, and security cases | **64 / 64 tests** | **0** | Includes `A3-01`–`A3-03`, `A4-01`–`A4-03`, `PW-1`, `PW-2`, `A5-01` |
| **Security Regression Suite** *(subset of Backend above)* | [`server/tests/security.test.js`](server/tests/security.test.js) | **6 / 6 tests** | **0** | Verifies `A5-01` blocking, `tokenVersion` revocation, CSRF guard, CSV injection neutralization, binary upload guard, and heavy rate limits |
| **Frontend Test Files** | Vitest + React Testing Library (`npm --prefix client test`, mocked APIs in `jsdom`) | **4 / 4 files** | **0** | Saved in [`docs/test-results/client-tests.txt`](docs/test-results/client-tests.txt) (`11.06 s`) |
| **Frontend Individual Tests** | [`ui.test.jsx`](client/tests/ui.test.jsx) (5), [`costs-projects.test.jsx`](client/tests/costs-projects.test.jsx) (7), [`auth.test.jsx`](client/tests/auth.test.jsx) (9), [`c3-pages.test.jsx`](client/tests/c3-pages.test.jsx) (7) | **28 / 28 tests** | **0** | Covers design system primitives, URL-synced costs/CSV wizard, auth guards + `A5-01` gate, `ChangePasswordModal`, `TemporaryPasswordModal`, Overview/Budgets/Savings/Reports/Team/Settings |
| **Client Production Build** | Vite (`npm --prefix client run build`) | **Passed** | **0** | `2,175` modules built in `5.39 s`; `dist/assets/index-CUlp6XJK.js` (`935.03 kB`, gzip `270.95 kB`) in [`docs/test-results/client-build.txt`](docs/test-results/client-build.txt) |
| **Saved npm Audits** | Local `npm audit` captures (Activity 5, pre-fix/baseline packages) | — | — | Server full: 25 (20 mod, 1 high, 4 crit); Server prod: 3 (1 high, 2 crit); Client full: 6 (2 mod, 2 high, 2 crit); Client prod: 3 (1 mod, 2 high). Recorded in [`docs/TESTING.md#saved-npm-audit-results`](docs/TESTING.md#saved-npm-audit-results) |

> **Verification Note:** Automated frontend tests run against `apiClient` mocks in `jsdom` rather than a live browser + Express stack; see the 16-step manual end-to-end checklist in [`docs/TESTING.md#2-manual-end-to-end-test-script`](docs/TESTING.md#2-manual-end-to-end-test-script).

---

## Known Limitations

COSTLINE is intentionally scoped for small engineering teams and local/assessment evaluation. Honest current limitations (detailed further in [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md)) include:

- **No Live Cloud Billing Sync:** Does not connect to AWS Cost & Usage Reports (CUR), GCP BigQuery Billing Export, or Azure Cost Management APIs; entries come from manual input, `.csv` import, or demo seeding.
- **Single Currency (`INR` Only):** Workspaces enforce `currency: 'INR'` with integer-paise storage and `en-IN` formatting; multi-currency conversion is not supported.
- **No Out-of-Band Email, Slack, or Password Recovery:** Alerts (`80%`, `100%`, daily spike) appear only in the web UI, admins must deliver auto-generated temporary member passwords out-of-band, and there is no forgot-password email flow.
- **Incomplete Security & Deployment Checks (Activity 5):**
  - **A5-01 live browser check:** Automated tests verify `A5-01`, but two-profile manual browser verification of mandatory first-login rotation and cross-session revocation after enforcement remains pending.
  - **A5-02 multi-instance limits & proxy trust:** `express-rate-limit` uses in-memory stores (`server/src/middleware/rate-limiter.js`), which do not synchronize across multiple server replicas; production `TRUST_PROXY` (`0`–`10`) must be verified against the actual reverse-proxy topology.
  - **A5-03 JWT/cookie TTL mismatch:** Code sets `1d` (`server/src/utils/jwt.js`), while `docs/CONTEXT.md` specifies 7 days.
  - **Same-site HTTPS requirement:** `httpOnly` + `sameSite: 'lax'` cookies combined with `csrfOriginGuard` (`sec-fetch-site: cross-site` rejection) assume client and API share the same site in production.
  - **Open npm dependency advisories:** [`docs/TESTING.md`](docs/TESTING.md#saved-npm-audit-results) documents critical/high advisories in transitive packages (`mongoose`/MongoDB driver on server; `react-router`/`react-router-dom` and `zod` on client) where suggested upgrades are breaking major versions; exploitability/reachability in COSTLINE has not been verified and no upgrades were forced.
- **Import, Preview & UTC Boundaries:** CSV imports are buffered in memory (`multer.memoryStorage`) up to **2 MB** and **5,000 rows**; the **Reports** UI previews up to **100** rows (full set available via CSV download); workspace name is read-only in live Settings after registration; changing spike settings applies to future cost/budget/demo evaluations rather than retroactively; and all date/month windows use **UTC**.
- **Single Client JS Bundle:** `vite build` produces a single ~`935 kB` main chunk without route-level `React.lazy` splitting.

---

## API Documentation

- Full endpoint reference, auth cookie rules, error codes, and `curl` examples: [`docs/API.md`](docs/API.md)
- Sample valid CSV file matching the import wizard headers: [`docs/sample-costs.csv`](docs/sample-costs.csv)
- Core product specification & UI token guide: [`docs/CONTEXT.md`](docs/CONTEXT.md)
- Test guide, manual E2E QA script, and Activity 5 audit table: [`docs/TESTING.md`](docs/TESTING.md)

---

## Roadmap

Genuine future improvements remaining beyond the current codebase:

1. **Automated Cloud Billing Connectors:** Scheduled ingestion adapters for AWS CUR, GCP BigQuery Billing Export, and Azure Cost Management.
2. **Outbound Notifications & Password Reset:** Email/Slack webhook dispatch for budget/spike alerts, plus tokenized forgot-password reset and automated member invite delivery.
3. **Production Security & Dependency Hardening:**
   - Decide and align JWT/cookie lifetime policy (`1d` vs `7d`, resolving `A5-03`) across `server/src/utils/jwt.js` and `docs/CONTEXT.md`.
   - Add an external rate-limit store (e.g., Redis) for horizontal multi-instance deployments (`A5-02`) and test breaking-major dependency upgrades in an isolated branch.
4. **Bundle Optimization & Multi-Currency:** Introduce route-level code splitting (`React.lazy` / manual chunks) to eliminate the Vite `>500 kB` chunk warning, and add configurable workspace currency/FX support.
5. **Workspace Profile Editing & Immediate Re-evaluation:** Allow admins to update workspace name and optionally trigger alert re-evaluation after spike rule changes.

---

## License

This project is licensed under the MIT License.
See the [LICENSE](LICENSE) file for details.

Copyright (c) 2026 Aditya Powar.
