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
- Workspace {name, currency:'INR', spikeAlertMultiplier (Number 1..20, default 2), spikeAlertMinimumAmountPaise (integer >= 0, default 184785)}
- User {name, email (unique, lowercase), passwordHash, role:'admin'|'member', workspace}
- Project {workspace, name (unique per workspace), description}
- CostEntry {workspace, project (ref), provider:'AWS'|'GCP'|'Azure'|'Other', service:String, environment:'prod'|'staging'|'dev', date:Date (UTC day), amountPaise:Number (integer >= 0), notes, source:'manual'|'csv'|'demo'}; indexes {workspace,date} and {workspace,project,date}
- Budget {workspace, project, month:'YYYY-MM', amountPaise}; unique on (workspace, project, month)
- Alert {workspace, project, type:'budget_80'|'budget_100'|'spike', severity:'warning'|'critical', message, month:'YYYY-MM', day:Date?, status:'open'|'acknowledged', meta:Object}; unique on (workspace, project, type, month, day) so alerts are never duplicated
- Saving {workspace, project?, title, description, estimatedMonthlySavingPaise, status:'open'|'in_progress'|'done'}

MONEY RULE: store integer paise. The API accepts and returns decimal rupees (2 dp). Convert in ONE place only: utils/money.js.

AUTH AND ROLES: JWT in an httpOnly, sameSite=lax cookie (secure in production), 7-day expiry. Register creates a Workspace and makes the user its admin. Admin: manage users, projects, budgets, demo data. Member: create and edit cost entries and savings, acknowledge alerts, view everything.

API CONVENTIONS: base path /api/v1; JSON; success {data, meta?}; error {error:{code, message, details?}}; correct status codes (400, 401, 403, 404, 409, 422, 429, 500); pagination ?page&limit (default 1 and 20, max 100); dates as YYYY-MM-DD; all input validated with zod before it reaches a controller.

BUSINESS RULES: forecast = monthToDate / daysElapsed * daysInMonth. Budget alerts when a project's month spend reaches 80% and 100% of its budget. Spike = a project's total for one day is more than the workspace's spikeAlertMultiplier (default 2x) times the average of its previous 7 days AND more than its spikeAlertMinimumAmount (default ₹1,847.85 / 184785 paise, configurable in INR rupees). Alerts are created idempotently.

QUALITY RULES: thin controllers, logic in services; forecast, burn status and spike detection are pure functions so they can be unit tested; no secrets in code; .env.example kept current; kebab-case file names, camelCase code; conventional commit messages; no console.log in committed code; every endpoint has validation, error handling and at least one test.

WORKING RULES FOR YOU: work in small steps; after each step run lint and tests and fix failures; add no libraries beyond the list without asking; invent no endpoints or fields outside this spec; keep code simple enough for a student to explain, with short comments on non-obvious logic. At the end of each task print: files changed, how to run it, how to test it, and 3 things the student should be able to explain.

Server runs on port 5000. Client (Vite) runs on port 5173 and calls http://localhost:5000/api/v1.


UI NOTES ('ledger-poster workspace', defined in client/src/styles/tokens.css & client/tailwind.config.js)
- Visual rules: border-radius 0 everywhere, 2px borders (3px on primary/secondary/danger buttons and dialogs), hard offset shadows without blur (--shadow-hard 4px 4px 0, --shadow-hard-lg 6px 6px 0, reduced to 3px on <768px), flat colors, no gradients or glassmorphism.
- Semantic CSS & Tailwind tokens: bg, surface, surface-2, text, border, primary, accent, success, danger, on-primary, on-accent. Light mode uses paper #F1EBDD / ink #121826 / cobalt #2A4BD7 / marigold #F2B01E / pine #1F6F5B / rose #E5566D / cream #FBF7EC. Dark mode ([data-theme='dark']) uses night #0F1420 / surface #182033 / surface-2 #212B42 / text #F1EBDD / cobalt #7B93FF / pine #3FBF9B / rose #FF7F93 with shadows in primary.
- Fonts: Inter 900 (font-display, uppercase page titles and buttons), Lora (font-body, 16px base, italic captions), IBM Plex Mono (font-mono / .mono-num with tabular-nums).
- Reusable primitives in client/src/components/ui: Button, SegmentedLoader, Field, Input, Select, Textarea, DateRange, Card, StatCard, Badge, Table, Tabs, Progress, Modal, ConfirmDialog, Drawer, ToastProvider/useToast, Skeleton, PageSkeleton, EmptyState, CommandPalette.
- Layout & mocks: AppShell (client/src/components/layout/app-shell.jsx) provides the 72px->220px tool rail, 56px topbar, Ctrl/Cmd+K CommandPalette, 320px inspector (bottom sheet on mobile), and mobile bottom bar. PageStateFrame supports ?state=loading|empty|error|populated with client/src/mocks/mock-data.jsx when VITE_USE_MOCKS=true. Dev-only /styleguide previews all tokens and components.