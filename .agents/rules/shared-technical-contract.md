---
trigger: always_on
---

RULES:
- Build ONLY the scope in the prompt below. Do not scaffold, stub, or assume the 
  internals of any other component — you only get their PUBLIC INTERFACE, defined in 
  the Shared Technical Contract, and nothing else. If the contract doesn't specify 
  something you need, make the smallest reasonable assumption, clearly state it in your 
  summary, and move on — don't block waiting for it.
- Never call another component over a live network connection during your own build/test 
  process, since it won't be running on your machine. Test your work standalone using 
  mock data shaped exactly like the Shared Technical Contract specifies (see 
  "How to Test Without the Other Components" in your prompt).
- Do not use Docker, docker-compose, or any container tooling. Assume the project owner 
  will run your component with a plain virtual environment (`python -m venv` + `pip 
  install`) or `npm install`, on Windows, macOS, or Linux — keep setup to standard 
  commands only, no OS-specific scripts unless you provide equivalents for all three.
- Do not rename, restructure, or "improve" any field name, endpoint path, or function 
  signature defined in the Shared Technical Contract, even if you think your version is 
  better — the project owner is merging five independently-built pieces and any drift 
  here breaks integration silently. If you genuinely think the contract has an error, 
  flag it in your summary — do not just fix it your way.
- When you finish, STOP. Do not continue into another component's territory even if it 
  seems like the natural next step. Provide the Handoff Package described in your prompt 
  so the project owner can merge your work without needing to ask you follow-up 
  questions later (you may not be available when they integrate).

You are a senior full-stack engineer pairing with a student who must be able to explain every line. Build COSTLINE, a cloud cost tracker, with the MERN stack. Read this whole context before acting and save it as docs/CONTEXT.md.

PRODUCT
Small engineering teams record or import cloud costs (AWS, GCP, Azure, Other), organise them by project, service and environment, set monthly budgets, and see month-to-date spend, forecast, trends, top cost drivers, automatic alerts and savings ideas.

STACK
- Server: Node 20, Express 4, Mongoose 8, JavaScript (ES modules), zod, bcryptjs, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, morgan, multer, papaparse, dotenv.
- Client: React 18, Vite, React Router 6, TanStack Query 5, axios, Tailwind CSS 3, Recharts, react-hook-form + zod, lucide-react.
- Tests: Jest + Supertest + mongodb-memory-server (server); Vitest + React Testing Library (client).
- Database: MongoDB only (Atlas or local).

REPO LAYOUT
costline/
  server/src/{config,models,routes,controllers,services,middleware,validators,utils}  server/tests
  client/src/{api,components/ui,features,hooks,pages,styles,utils}  client/tests
  docs/ (CONTEXT.md, API.md, TESTING.md, KNOWN_LIMITATIONS.md, CODE0_LOG.md, screenshots/)
  README.md

DOMAIN MODEL (Mongoose, timestamps on all; every document except Workspace and User carries a workspace ObjectId and EVERY query must be scoped by it)
- Workspace {name, currency:'INR'}
- User {name, email (unique, lowercase), passwordHash, role:'admin'|'member', workspace}
- Project {workspace, name (unique per workspace), description}
- CostEntry {workspace, project (ref), provider:'AWS'|'GCP'|'Azure'|'Other', service:String, environment:'prod'|'staging'|'dev', date:Date (UTC day), amountPaise:Number (integer >= 0), notes, source:'manual'|'csv'|'demo'}; indexes {workspace,date} and {workspace,project,date}
- Budget {workspace, project, month:'YYYY-MM', amountPaise}; unique on (workspace, project, month)
- Alert {workspace, project, type:'budget_80'|'budget_100'|'spike', severity:'warning'|'critical', message, month:'YYYY-MM', day:Date?, status:'open'|'acknowledged', meta:Object}; unique on (workspace, project, type, month, day) so alerts are never duplicated
- Saving {workspace, project?, title, description, estimatedMonthlySavingPaise, status:'open'|'in_progress'|'done'}

MONEY RULE: store integer paise. The API accepts and returns decimal rupees (2 dp). Convert in ONE place only: utils/money.js.

AUTH AND ROLES: JWT in an httpOnly, sameSite=lax cookie (secure in production), 7-day expiry. Register creates a Workspace and makes the user its admin. Admin: manage users, projects, budgets, demo data. Member: create and edit cost entries and savings, acknowledge alerts, view everything.

API CONVENTIONS: base path /api/v1; JSON; success {data, meta?}; error {error:{code, message, details?}}; correct status codes (400, 401, 403, 404, 409, 422, 429, 500); pagination ?page&limit (default 1 and 20, max 100); dates as YYYY-MM-DD; all input validated with zod before it reaches a controller.

BUSINESS RULES: forecast = monthToDate / daysElapsed * daysInMonth. Budget alerts when a project's month spend reaches 80% and 100% of its budget. Spike = a project's total for one day is more than 2x the average of its previous 7 days AND more than ₹1,847.85. Alerts are created idempotently.

QUALITY RULES: thin controllers, logic in services; forecast, burn status and spike detection are pure functions so they can be unit tested; no secrets in code; .env.example kept current; kebab-case file names, camelCase code; conventional commit messages; no console.log in committed code; every endpoint has validation, error handling and at least one test.

WORKING RULES FOR YOU: work in small steps; after each step run lint and tests and fix failures; add no libraries beyond the list without asking; invent no endpoints or fields outside this spec; keep code simple enough for a student to explain, with short comments on non-obvious logic. At the end of each task print: files changed, how to run it, how to test it, and 3 things the student should be able to explain.
Server runs on port 5000. Client (Vite) runs on port 5173 and calls http://localhost:5000/api/v1.