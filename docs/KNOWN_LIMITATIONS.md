# Known Limitations

This document records the current intentional boundaries, architectural constraints, and known gaps in Costline based on the implemented codebase.

## Product & Cloud Integrations
- **No live cloud provider billing sync:** Costline does not connect to AWS Cost & Usage Reports (CUR), GCP BigQuery Billing Export, Azure Cost Management APIs, or cloud IAM roles. All cost records must be added manually, imported via `.csv`, or seeded via demo data.
- **Single currency (`INR` only):** Workspaces are locked to `currency: 'INR'` in `server/src/models/workspace.js`, storing integer paise and formatting rupees via `en-IN`. Multi-currency workspaces and FX conversion are not supported.
- **No email, Slack, or webhook notifications:** Budget (`80%`, `100%`) and daily spike alerts are created in MongoDB during write/budget/seed evaluations and surfaced only inside the web UI (`/app/alerts` and `/app/overview`).

## Authentication, Security & Deployment
- **Password recovery and delivery.** Email recovery remains unavailable. Admins must share generated passwords securely out of band. A5-01 now requires flagged members to change their password before workspace access. Full post-change integration verification remains pending.
- **A5-02 — Deployment.** Rate limits are process-local. Multi-instance enforcement and proxy trust need deployment-specific verification.
- **A5-03 — Session documentation.** CONTEXT.md describes seven days while the JWT and cookie use one day. The intended policy needs confirmation.
- **Same-site HTTPS required in production:** Auth cookies use `httpOnly`, `sameSite: 'lax'`, `secure: NODE_ENV === 'production'` (`server/src/utils/jwt.js`), and state-changing `/api/v1` requests run through `csrfOriginGuard` (`server/src/middleware/csrf.js`), which rejects `sec-fetch-site: cross-site`. Production deployments must serve client and API on the same site (same domain or sibling subdomains under a shared eTLD+1 with HTTPS). Hosting them on separate third-party domains (cross-site) requires changing cookie/CSRF strategy.
- **Single-instance in-memory rate limiting:** `express-rate-limit` uses its default in-memory store (`server/src/middleware/rate-limiter.js`), so rate-limit counters are not shared across multiple horizontal server replicas.

## Data Processing, Reporting & Settings
- **CSV import size & synchronous parsing:** CSV imports are buffered in memory (`multer.memoryStorage`) and capped at **2 MB** and **5,000 rows** (`server/src/middleware/upload.js`, `server/src/services/cost-service.js`). Larger billing exports must be split before upload.
- **Reports page preview cap:** `ReportsPage` displays up to **100** ledger rows in its on-screen preview table (matching the server's `limit` cap of `100` in `server/src/utils/pagination.js`) and notes the truncation when `meta.total > 100`. Clicking **Download CSV** streams all matching entries for the month via `GET /api/v1/reports/monthly.csv`.
- **Workspace name is read-only in Settings UI after registration:** `PATCH /api/v1/workspace/settings` updates `spikeAlertMultiplier` and `spikeAlertMinimumAmount` (`server/src/validators/workspace-validators.js`); renaming a workspace is disabled in live API mode (`client/src/pages/settings-page.jsx`).
- **UTC calendar boundaries:** Cost dates, month selectors (`YYYY-MM`), `getMonthBoundsUtc`, analytics windows, and `tomorrow` date ceilings operate in **UTC** rather than local browser timezones.
- **Workspace settings update does not retroactively re-evaluate alerts:** Updating spike thresholds via `PATCH /api/v1/workspace/settings` applies on future cost/budget writes or `POST /demo/seed`, rather than re-running `alertsService.evaluate` immediately.

## Build & Tooling
- **Large client bundle warning:** Vite builds a single production JS bundle (`~924 kB`) without route-level dynamic `import()` code splitting.
- **Automated client tests use mocked API responses:** Vitest suites (`client/tests/*.test.jsx`) run in JSdom with `apiClient` spies and do not spin up a live browser or Express server; full stack flows rely on `server/tests/*.test.js` (`mongodb-memory-server`) and the manual QA checklist in `docs/TESTING.md`.
- **Dependency advisories.** The [Activity 5 audit reports](./TESTING.md#saved-npm-audit-results) include critical production server findings through Mongoose and the MongoDB driver. Applicability and major-version compatibility remain open. No forced upgrades were applied.
