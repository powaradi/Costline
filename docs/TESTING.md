# Costline Testing Guide

## 1. Automated Verification

Run the automated test suites and linters from the repository root:

```bash
# Backend (Jest + Supertest + mongodb-memory-server)
cd server
npm run lint
npm test
# With line coverage report:
node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand --coverage

# Frontend (Vitest + React Testing Library + ESLint)
cd ../client
npm run lint
npm test
npm run build
```

---

## 2. Manual End-to-End Test Script

**Prerequisites:**
- Local MongoDB is running and `server/.env` / `client/.env` are configured from `.env.example` (with `VITE_USE_MOCKS=false`).
- Backend running: `cd server && npm run dev` (`http://localhost:5000`)
- Frontend running: `cd client && npm run dev` (`http://localhost:5173`)

Follow these steps in order in a fresh browser session:

| Step | Flow | Action | Expected Result |
|---|---|---|---|
| 1 | **Register** | Open `http://localhost:5173/register`, enter Name, Email, Password (min 8 chars with letter + number, e.g. `Demo@12345`), and Workspace Name, then submit. | Redirects to `/app/overview`, shows workspace name in top bar, sets `token` `httpOnly` cookie. |
| 2 | **Log in & session persist** | Open top-right account menu → **Sign out**. On `/login`, sign in with the new credentials, then hard-refresh (`F5`). | Redirects back to `/app/overview` and stays authenticated after reload (`GET /api/v1/auth/me`). |
| 3 | **Create a project** | Go to **Projects** → click **New Project** → create `Core API` (`description: Production API`) → submit. | `Core API` card appears with `₹0.00` monthly spend. |
| 4 | **Add a cost** | Go to **Costs** → click **Add Cost** → choose `Core API`, `AWS`, `EC2`, `prod`, today's UTC date, amount `500.00` → click **Save Cost**. | Toast confirms creation; table row renders `₹500.00` and the footer total updates. |
| 5 | **Import a valid CSV** | In **Costs**, click **Import CSV**, check **Create missing projects automatically**, upload `docs/sample-costs.csv`, click **Run Dry Check**, then **Continue** → **Import 4 Valid Rows**. | Dry-run reports `totalRows: 4`, `valid: 4`, `invalid: 0`. Final import adds 4 rows and creates missing `Analytics` project. |
| 6 | **Import a CSV with errors** | Upload a CSV containing 1 valid row and 1 invalid row (e.g., negative amount `-10` or date `2099-01-01`), click **Run Dry Check**, then confirm import. | Step 2 shows the exact row number (`row >= 2`), failing field, and message. Step 3 imports only valid rows (`imported: 1`, `invalid: 1`). |
| 7 | **Set a budget** | Go to **Budgets**, select the current month, click **Edit Limit** on `Core API`, enter `2000`, and click **Save** (or press `Enter`). | Budget displays `₹2,000.00`, progress blocks update, and burn percentage matches current spend. |
| 8 | **Trigger 80% & 100% alerts** | In **Costs**, add entries for `Core API` in the current month bringing total spend to `₹1,650.00` (82.5%) and then `₹2,200.00` (110%). Go to **Alerts**. | Sidebar badge increments; `Alerts` shows a `budget_80` warning alert and a `budget_100` critical alert for `Core API`. |
| 9 | **Trigger a spike alert** | For `Analytics` (or `Core API`), add 7 baseline daily entries of `₹400.00` on the preceding 7 UTC days, then add a `₹3,000.00` entry on the next day (`> 2x` 7-day avg and `> ₹1,847.85`). Reload **Alerts**. | A critical `spike` alert appears showing the spike amount vs. the 7-day average. |
| 10 | **Acknowledge an alert** | Click **Acknowledge** on one open alert in **Overview** (*Needs Attention*) or **Alerts**. | Success toast appears, sidebar open-alert badge decrements by `1`, and the alert moves to the **Acknowledged** tab. |
| 11 | **Add a saving** | Go to **Savings** → click **Add Idea** → title `Rightsize NAT Gateway`, project `Core API`, amount `1500` → **Save Idea**. Move it via **Start Work** → **Mark Done**. | Card transitions `OPEN` → `IN PROGRESS` → `DONE`; the `ESTIMATED MONTHLY SAVINGS` total reflects `₹1,500.00` realized. |
| 12 | **Download the report** | Go to **Reports**, choose the current month, and click **Download CSV**. | Browser downloads `costline-report-YYYY-MM.csv` containing monthly summary rows, per-project budgets, and ledger entries. |
| 13 | **Check member role restrictions** | Go to **Team** → **Invite** a member (e.g. `member@acme.in` with temporary password `Member@12345`). **Sign out** and sign in as that member. Navigate to **Costs**, **Projects**, **Budgets**, **Settings**, and visit `/app/team` directly. | **Team** link is hidden in sidebar; `/app/team` shows `403 FORBIDDEN`. Member cannot see **New Project**, project delete/edit, **Edit Limit**, `Create missing projects` in CSV import, or **Save Changes** / **Demo Data** in **Settings**, but can add costs/savings and acknowledge alerts. |
| 14 | **Log out** | Open top-right account menu → click **Sign out**, then try visiting `/app/overview`. | Redirects to `/login` and `/app/overview` bounces back to `/login`. |
| 15 | **Toggle the theme** | Click the top-bar Sun/Moon button (or switch `Light` / `Dark` / `System` on **Settings**), then refresh the page. | `[data-theme]` toggles between `light` and `dark`, palette updates immediately without page reload, and persists across refresh. |
| 16 | **Check mobile layout** | Open browser DevTools responsive mode at `390x844` and `768x1024`, then inspect **Overview**, **Costs** (click a row to open Cost Details), **Budgets**, and **Alerts**. | At `390px`: left rail collapses into the bottom 5-tab bar + **More** drawer, table renders stacked mobile cards with labels, inspector opens as a bottom sheet, and there is no horizontal page overflow. |
