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
- All inputs are validated with zod before reaching controllers
- Rate limiting applied to auth endpoints (10 requests per minute per IP)
- Responses follow JSON conventions: success {data, meta?}, error {error:{code,message,details?}}

**Planned (not yet built):**
- Record and import cost entries (CostEntry model, routes, import/export)
- Monthly budgets per project (Budget model and routes)
- Budget alerts (80% and 100%) and spike detection (Alert model)
- Savings ideas tracking (Saving model)
- Frontend UI for all of the above (React + Vite client)
- Forecast, burn status, and trend calculations

## Technologies used

Server: Node 20, Express 4, Mongoose 8, JavaScript (ES modules), zod, bcryptjs, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, morgan, multer, papaparse, dotenv.

Client (planned): React 18, Vite, React Router 6, TanStack Query 5, axios, Tailwind CSS 3, Recharts, react-hook-form + zod, lucide-react.

Tests: Jest + Supertest + mongodb-memory-server (server); Vitest + React Testing Library (client).

Database: MongoDB only (local or Atlas). Tests use an in‑memory MongoDB instance.

## Application architecture

The server follows a typical MERN‑style layout:

- **config** – environment and database connection settings
- **models** – Mongoose schemas (currently: Workspace, User, Project; planned: CostEntry, Budget, Alert, Saving). All documents carry a workspace ObjectId and queries are scoped by workspace.
- **routes** – Express routers for auth, health, projects, users
- **controllers** – thin handlers that validate input and delegate to services
- **services** – business logic (planned: forecast, spike detection, etc.) kept pure for testability
- **middleware** – authentication, error handling, rate limiting, validation
- **utils** – helper functions (currently: app-error, jwt, pagination; planned: money conversion for paise ↔ rupees)

All API endpoints are under `/api/v1`, use JSON, and return appropriate status codes.

## Setup and installation

1. Clone the repository.
2. Install dependencies: `npm install` in the root.
3. Copy the example environment file: `cp server/.env.example server/.env`.
4. Edit `server/.env` if needed (default values shown below).
5. Ensure MongoDB is running locally or use the test instance started by the test suite.

**Default `.env` values (from `server/.env.example`):**
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/costline
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
CLIENT_URL=http://localhost:5173
```

## How to run the application

- Development: `npm run dev` (starts nodemon on `server/src/server.js`).
- Production: `npm start` (runs `node src/server.js`).
- The API will be reachable at `http://localhost:5000/api/v1`.
- The client development server runs on port 5173 and should be started separately (not implemented yet).

## Screenshots and demo

[TODO: add screenshots and a short demo video]

## AI development experience

[TODO: describe the AI development experience]

## Code0 usage (3 to 5 specific tasks)

1. Read the domain model and API documentation (`docs/CONTEXT.md` and `docs/API.md`) to understand the data structures and endpoint conventions.
2. Run the test suite with `npm test` to verify that all 18 tests pass and the server is functional.
3. Start the server (`npm run dev`) and confirm the health endpoint returns `200 OK` (`curl http://localhost:5000/api/v1/health`).
4. List the server source files (`list_dir server/src`) and verify the presence of models, routes, controllers, and services.

## API summary

See the detailed API documentation at `docs/API.md`.

## Testing

Server tests are executed with `npm test` using Jest, Supertest, and an in‑memory MongoDB (`mongodb-memory-server`). They cover authentication, user management, project CRUD, and health checks. All 18 tests pass. Client tests use Vitest and React Testing Library (not detailed here; client not yet built).

## Known limitations

- Only backend API for auth, users, and projects is implemented; no cost entries, budgets, alerts, or savings yet.
- No user interface for entering cost entries (backend routes and models for CostEntry not implemented).
- Budget management UI and API are not implemented.
- Alert system (budget and spike alerts) has no backend or frontend implementation.
- Savings ideas feature is not built.
- Demo data import/export functionality is not implemented.
- Client (React + Vite) is not yet created.

All planned features are marked as **Planned** in the roadmap.

## Roadmap

- Implement CostEntry model, routes, and import/export – Planned.
- Add Budget model and CRUD API – Planned.
- Develop Alert model with budget_80, budget_100, and spike detection – Planned.
- Build Saving model and API – Planned.
- Implement forecast, burn status, and trend calculations – Planned.
- Build full client UI with React components and TanStack Query – Planned.
- Integrate demo data import/export (CSV, manual entry) – Planned.

Anything you were unsure about:
- Exact structure of the client UI (which routes and pages are implemented vs. placeholder) — client directory not yet created
- Whether the client development server is already set up and running on port 5173 — not implemented
- Availability of demo data or sample CSV files for import testing — not implemented
- Clarification on whether the `Saving` model is currently used anywhere in the codebase — model does not exist yet
- Confirmation that the `CostEntry` model is fully defined and referenced in routes — model and routes do not exist yet