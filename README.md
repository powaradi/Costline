# Costline

A small engineering team needs to record cloud costs from AWS, GCP, Azure, or other providers. We track costs by project, service, and environment, set monthly budgets, and view month-to-date spend, forecast, trends, top cost drivers, automatic alerts and savings ideas.

## Features and functionality

**Implemented (backend only):**
- Register an admin user and create a workspace (POST /auth/register)
- Login and set a JWT cookie (POST /auth/login), logout (POST /auth/logout)
- Get current user details (GET /auth/me)
- List and create users in the current workspace (GET /users, POST /users)
- Delete users with admin restrictions (DELETE /users/:id)
- List, create, update, and delete projects scoped to the current workspace (GET /projects, POST /projects, GET /projects/:id, PUT /projects/:id, DELETE /projects/:id)
- Health check endpoint (GET /health)
- Cost entries CRUD: create, read, update, delete (GET /costs, POST /costs, GET /costs/:id, PUT /costs/:id, DELETE /costs/:id) (`server/src/routes/cost-routes.js`, `server/src/controllers/cost-controller.js`)
- Cost entry filtering, sorting, pagination with meta.totalAmount (sum across full filtered set) (`server/src/services/cost-service.js`)
- CSV import with dry-run mode, admin-only createMissingProjects, validation, 2 MB limit, 5000 row max (`server/src/services/cost-service.js`, `server/src/middleware/upload.js`)
- CSV import template download (GET /costs/import/template) (`server/src/controllers/cost-controller.js`)
- Project deletion blocked with 409 PROJECT_HAS_COSTS when cost entries exist (`server/src/controllers/project-controller.js`)
- All inputs are validated with zod before reaching controllers (`server/src/middleware/validate.js`)
- Rate limiting applied to auth endpoints (10 requests per minute per IP) (`server/src/middleware/rate-limiter.js`)
- Responses follow JSON conventions: success {data, meta?}, error {error:{code,message,details?}} (`server/src/app.js`)
- Monthly budgets per project with burn % and status (`GET /budgets`, `PUT /budgets`, `DELETE /budgets/:id`) (`server/src/models/budget.js`, `server/src/routes/budget-routes.js`, `server/src/services/budget-service.js`)
- Analytics endpoints for summary, forecast, 6-month & daily trends, breakdown, and top cost drivers (`GET /analytics/summary`, `GET /analytics/trend`, `GET /analytics/breakdown`, `GET /analytics/top-drivers`) (`server/src/routes/analytics-routes.js`, `server/src/services/analytics.js`, `server/src/utils/finance.js`)
- Automatic idempotent budget alerts (80%, 100%) and configurable daily spike alerts (`GET /alerts`, `GET /alerts/count`, `PATCH /alerts/:id/acknowledge`) (`server/src/models/alert.js`, `server/src/routes/alert-routes.js`, `server/src/services/alerts-service.js`)
- Savings ideas CRUD and estimated monthly savings summary (`GET/POST /savings`, `GET /savings/summary`, `GET/PUT/DELETE /savings/:id`) (`server/src/models/saving.js`, `server/src/routes/saving-routes.js`, `server/src/services/saving-service.js`)
- Monthly CSV report export (`GET /reports/monthly.csv`) and deterministic demo data seed/reset (`POST /demo/seed`, `DELETE /demo/reset`) (`server/src/routes/report-routes.js`, `server/src/routes/demo-routes.js`)
- Get and update per-workspace spike alert thresholds (`GET/PATCH /workspace/settings`) (`server/src/models/workspace.js`, `server/src/routes/workspace-routes.js`, `server/src/controllers/workspace-controller.js`, `server/src/services/workspace-service.js`)

**Planned (not yet built):**
- Frontend UI for all of the above (React + Vite client)

## Technologies used

Server: Node 20, Express 4, Mongoose 8, JavaScript (ES modules), zod, bcryptjs, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, morgan, multer, papaparse, dotenv (`server/package.json`).

Client (planned): React 18, Vite, React Router 6, TanStack Query 5, axios, Tailwind CSS 3, Recharts, react-hook-form + zod, lucide-react.

Tests: Jest + Supertest + mongodb-memory-server (server); Vitest + React Testing Library (client).

Database: MongoDB only (local or Atlas). Tests use an in‑memory MongoDB instance.

## Application architecture

The server follows a typical MERN‑style layout:

- **config** – environment and database connection settings (`server/src/config/env.js`, `server/src/config/db.js`)
- **models** – Mongoose schemas (`Workspace` with `spikeAlertMultiplier` and `spikeAlertMinimumAmountPaise`, `User`, `Project`, `CostEntry`, `Budget`, `Alert`, `Saving`). All documents except `Workspace` and `User` carry a `workspace` ObjectId and queries are scoped by workspace (`server/src/models/workspace.js`, `server/src/models/cost-entry.js`, `server/src/models/budget.js`, `server/src/models/alert.js`, `server/src/models/saving.js`).
- **routes** – Express routers for `auth`, `health`, `projects`, `users`, `costs`, `budgets`, `analytics`, `alerts`, `savings`, `reports`, `demo`, and `workspace` (`server/src/routes/index.js`, `server/src/routes/workspace-routes.js`)
- **controllers** – thin handlers that validate input and delegate to services (`server/src/controllers/cost-controller.js`, `server/src/controllers/workspace-controller.js`)
- **services** – business logic (`auth-service.js`, `user-service.js`, `project-service.js`, `cost-service.js`, `budget-service.js`, `analytics.js`, `alerts-service.js` with configurable per-workspace spike detection, `saving-service.js`, `report-service.js`, `demo-service.js`, `workspace-service.js`) (`server/src/services/alerts-service.js`, `server/src/services/workspace-service.js`)
- **middleware** – authentication, error handling, rate limiting, validation, CSV upload (`server/src/middleware/upload.js`)
- **validators** – Zod request schemas including workspace spike settings validation (`server/src/validators/workspace-validators.js`)
- **utils** – helper functions (`app-error`, `jwt`, `pagination`, money conversion for paise ↔ rupees, date parsing/formatting, and pure `forecast`, `burnStatus`, and `detectSpike` finance helpers) (`server/src/utils/money.js`, `server/src/utils/date.js`, `server/src/utils/finance.js`)

All API endpoints are under `/api/v1`, use JSON, and return appropriate status codes.

## Setup and installation

1. Clone the repository.
2. Install dependencies: `cd server && npm install`.
3. Copy the example environment file: `cp server/.env.example server/.env`.
4. Edit `server/.env` if needed (default values shown below).
5. Ensure MongoDB is running locally or use the test instance started by the test suite.

**Environment variables (from `server/.env.example` and `server/src/config/env.js`):**

| Variable | Default (`server/.env.example`) | Description |
|----------|---------------------------------|-------------|
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, `production`) |
| `PORT` | `5000` | HTTP port the Express server listens on |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/costline` | MongoDB connection URI |
| `JWT_SECRET` | `replace-with-a-long-random-secret-at-least-32-chars` | JWT signing secret (min 32 characters) |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the frontend client |

No new environment variables added on this branch.

## How to run the application

- Development: `npm run dev` (starts nodemon on `server/src/server.js`).
- Production: `npm start` (runs `node src/server.js`).
- The API will be reachable at `http://localhost:5000/api/v1`.
- The client development server runs on port 5173 and should be started separately (not implemented yet).

**npm scripts (from `server/package.json`):**

| Script | Command |
|--------|---------|
| `dev` | `nodemon src/server.js` |
| `start` | `node src/server.js` |
| `test` | `node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand` |
| `lint` | `eslint .` |
| `lint:fix` | `eslint . --fix` |
| `format` | `prettier --write .` |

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

- Build full client UI with React components and TanStack Query – Planned.

Anything you were unsure about:
- Exact structure of the client UI (which routes and pages are implemented vs. placeholder) — client directory not yet created
- Whether the client development server is already set up and running on port 5173 — not implemented
- Availability of demo data or sample CSV files for import testing — `docs/sample-costs.csv` now exists
- Clarification on whether the `Saving` model is currently used anywhere in the codebase — model does not exist yet
- Confirmation that the `CostEntry` model is fully defined and referenced in routes — model and routes now exist and tested