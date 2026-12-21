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

### Activity 3 baseline

Before fixes, the user ran `cd server` followed by `npm test` in VS Code
PowerShell. Jest passed **12/12 suites and 55/55 tests** in **22.315 seconds**
with 0 failures and 0 snapshots. This local run establishes the backend
baseline after Code0's earlier environment restrictions. Client Vitest
execution remains **Pending Verification**.

Passing suites relative to `server/`:

- `tests/b3-features.test.js`
- `tests/seed.test.js`
- `tests/costs.test.js`
- `tests/workspace-settings.test.js`
- `tests/security.test.js`
- `tests/route-failures.test.js`
- `tests/auth.test.js`
- `tests/users.test.js`
- `tests/projects.test.js`
- `tests/health.test.js`
- `tests/finance.test.js`
- `tests/money.test.js`

### Activity 3 manual checks before fixes

The user personally reproduced all three failures on the website. Use separate
disposable workspaces for deletion checks. The [investigation log](./CODE0_LOG.md)
records Code0's earlier code inspection and simulations separately.

#### A3-01 — Open alerts after project deletion

1. Create a temporary project, set a monthly budget and add a cost above it.
   Confirm budget alerts appear before deleting anything.
2. Delete the cost, then delete its project. Reopen Alerts with Network open.
3. Refresh and compare open alerts, count and acknowledged requests.

**Expected:** Alert listing remains usable with historical alerts.
**Observed:** Open listing repeatedly returned HTTP 500. Count and acknowledged
requests returned HTTP 304. Exact backend exception pending confirmation.

[alerts before deletion](./screenshots/activity3/a3-01-alerts-before-deletion.png) · [before fix](./screenshots/activity3/a3-01-before-fix.png) · [network error](./screenshots/activity3/a3-01-network-error.png) · [error response](./screenshots/activity3/a3-01-error-response.png)

#### A3-02 — December 2026 overview total

1. In `QA-A3-02` verify Overview starts at ₹0. Create `TEMP-BUDGET-TEST`.
2. Set its December 2026 budget to ₹1,000 and confirm the total on Overview.
3. Delete the project without deleting the budget. Refresh Overview and inspect
   `GET /api/v1/analytics/summary?month=2026-12` in Network.

**Expected:** The total returns to ₹0.
**Observed:** ₹1,000 remained. The response included `totalBudget: 1000`
and `topProject: null`. Database-level cause pending confirmation.

[initial overview](./screenshots/activity3/a3-02-initial-overview.png) · [budget before deletion](./screenshots/activity3/a3-02-budget-before-deletion.png) · [budget after deletion](./screenshots/activity3/a3-02-budget-after-deletion.png) · [api response](./screenshots/activity3/a3-02-api-response.png)

#### A3-03 — CSV Dry Check

1. Open Costs → Import CSV. Use an existing Core project or enable automatic
   project creation as admin. Run Dry Check on the control file.
2. Repeat with the malformed file using the same settings. Do not confirm
   either import. The user performed dry checks only.

| Input | Expected | Observed total | Valid | Invalid | Error |
|---|---|---:|---:|---:|---|
| [Control](./test-data/a3-03-control.csv) | Accept | 1 | 1 | 0 | None |
| [Missing closing quote](./test-data/a3-03-malformed.csv) | Reject file or flag row | 1 | 1 | 0 | None |

[control](./screenshots/activity3/a3-03-control.png) · [before fix](./screenshots/activity3/a3-03-before-fix.png)

### Regression coverage gaps and post-fix verification

The passing backend suite did not catch these failures. All fixes and the
following checks remain **Pending Verification**.

- A3-01 — Exercise a deleted project with historical alerts and assert that
  open alerts remain readable. Check the backend error before fixing.
- A3-02 — Check stored budget references after deletion and compare the
  project budget list with the same month's analytics total.
- A3-03 — Compare the paired files and assert that the malformed record
  cannot pass validation and that dry checks write nothing.
- Confirm each regression test exposes the original failure, then rerun it
  after the fix. Repeat the manual checks and record fresh backend and
  frontend suite results separately.

### Activity 3 Step 2

On 2026-12-21 the user ran these CSV dry checks in `QA-A3-S2`.

| Evidence | Total | Valid | Invalid | Observed validation |
|---|---:|---:|---:|---|
| [Test 1](./screenshots/activity3/csv-invalid-11-rows.png) | 11 | 0 | 11 | Dates, amounts, provider, environment, required service and project |
| [Test 2](./screenshots/activity3/csv-invalid-12-rows.png) | 12 | 0 | 12 | Also reported that project `web-app` does not exist in the workspace |

These results do not verify a fix for A3-03. Codex added three missing
regression tests to the existing backend suites. The following are assertions,
not observed Jest results.

| Case | Suite | Expected behaviour |
|---|---|---|
| A3-01 | `b3-features.test.js` | Seed an open budget alert, delete its project, then expect HTTP 200 and the original alert ID in the open list. |
| A3-02 | `b3-features.test.js` | Confirm ₹1,000 in the December 2026 summary, delete the project and expect ₹0 for the same month. |
| A3-03 | `costs.test.js` | With Core API already present, accept the quoted control. Removing just the closing quote should invalidate the row or reject the file with HTTP 400 or 422. |

The user's original 12 suites and 55 tests passed. The updated source contains
12 suites and 58 tests. Both edited files passed Node syntax checks. Codex ran
`npm.cmd --prefix server test` but Jest could not write its temporary cache
(EPERM). The elevated retry could not start. Current pass/fail totals and
pre-fix failures remain **Pending Verification**.

From the repository root, run the three cases first, then the full baseline comparison.

```powershell
cd server
npm test -- --testNamePattern="A3-0[123]"
npm test
```

### Activity 3 Step 3

Codex implemented the three fixes on 2026-12-21. Run the two commands above
from `server` for the targeted cases and then all 12 suites. The original
user baseline passed 55 tests. The current 58 tests include the same three
Step 2 cases with stronger assertions. Server lint passed. Targeted Jest
before and after edits and full Jest after edits stopped before assertions
(EPERM writing the cache, elevated launcher unavailable). No Jest outcome
is available for the new cases. See the [service checks](./CODE0_LOG.md#root-causes-changes-and-direct-checks).

**Personal post-fix results — Pending Verification for all three.** Use the
updated backend with mock mode off and disposable workspaces. Save fresh
Network responses and screenshots separately from the pre-fix evidence.

1. **A3-01.** In the original test workspace, reopen Alerts and hard-refresh
   with Network open and browser caching disabled. Alternatively, create a
   temporary project, set a ₹100 budget and add a ₹110 cost in the same month.
   Confirm alerts, delete the cost and then the project. Expect the open list
   to return 200 with the historical alert and a null project. Acknowledge it
   and check the acknowledged list. A different workspace must not see it.
2. **A3-02.** Recheck December 2026 in QA-A3-02. If unchanged since Step 1,
   the old orphan should contribute ₹0. In a fresh workspace give two projects
   ₹1,000 and ₹250 budgets in the same month. Delete only the first project
   with no costs. Refresh Budgets and Overview and check the matching
   analytics summary. Expect ₹1,250 before and ₹250 after. The regression
   also checks cleanup and inserts a legacy orphan alongside a valid budget.
3. **A3-03.** In Costs → Import CSV use an existing Core project or enable
   automatic project creation. Dry-check the [control](./test-data/a3-03-control.csv)
   and [malformed file](./test-data/a3-03-malformed.csv) separately. Expect
   one valid row for the control and HTTP 400 with `INVALID_CSV_QUOTES`
   for the malformed file. Confirm neither dry run changes the ledger.
   The regression also sends the malformed file in import mode and checks
   that zero costs were inserted.

### Activity 3 local results

On 21 December 2026 the user ran these commands in VS Code PowerShell outside
Code0. These results supersede the earlier pending automated checks. Code0's
pre-fix EPERM prevented a failing regression run. The user reproduced the bugs
manually before fixes, so a full automated red-green cycle was not established.

| Local command | Suites or files | Tests | Time |
|---|---|---|---|
| server · `npm test -- --testNamePattern="A3-0[123]"` | 2 passed, 10 skipped of 12 | 3 passed, 55 skipped of 58 | 10.787 s |
| server · `npm test` | 12/12 passed | 58/58 passed, 0 skipped | 26.952 s |
| client · `npm test` (Vitest 3.2.7) | 4/4 passed | 24/24 passed | 7.54 s |

Zero failures in all runs and zero snapshots in both Jest runs. The filter
explains all targeted skips. Backend `npm run lint` passed cleanly.
The baseline had 12 suites, 55 backend passes and zero failures. Frontend
and lint baselines were not established. All 55 original tests and the three
new cases passed. Counting the filtered cases once gives **82 unique passes**.
Frontend tests used mocked APIs in jsdom. Live website evidence is separate.

| Backend suite | Passed | Frontend file | Passed |
|---|---:|---|---:|
| b3-features.test.js | 7 | ui.test.jsx | 5 |
| workspace-settings.test.js | 3 | auth.test.jsx | 6 |
| seed.test.js | 4 | costs-projects.test.jsx | 7 |
| users.test.js | 5 | c3-pages.test.jsx | 6 |
| security.test.js | 5 | | |
| costs.test.js | 7 | | |
| auth.test.js | 8 | | |
| projects.test.js | 3 | | |
| route-failures.test.js | 3 | | |
| health.test.js | 2 | | |
| money.test.js | 3 | | |
| finance.test.js | 8 | | |
| **Total** | **58** | **Total** | **24** |

**Non-fatal diagnostics.** Node warned about experimental VM Modules.
React Router reported future flags `v7_startTransition` and
`v7_relativeSplatPath`. Recharts reported zero width and height in Overview.
CSV and report tests emitted jsdom's “Not implemented: navigation (except
hash changes)” message. Limited jsdom layout and navigation support may
explain the latter two observations. These explanations were not independently
verified against source. No diagnostics were suppressed.

#### Regression results and personal website evidence

| Targeted test | Result | Expected and observed browser behaviour |
|---|---|---|
| A3-01 · List historical open alerts after project deletion | Passed, 281 ms | Expected readable alerts. [Previous 500](./screenshots/activity3/a3-01-network-error.png) cleared for the captured request. Two open became one open and one acknowledged. [Open alerts](./screenshots/activity3/after-fix/a3-01-after-fix.png) / [HTTP 200](./screenshots/activity3/after-fix/a3-01-network-success.png) / [Acknowledged](./screenshots/activity3/after-fix/a3-01-acknowledged.png) |
| A3-02 · Exclude deleted project budget from monthly summary | Passed, 239 ms | Expected only live budgets. [Previous INR 1,000](./screenshots/activity3/a3-02-api-response.png) became INR 0 with `totalBudget: 0`. The two-project total fell from INR 1,250 to INR 250. [Overview](./screenshots/activity3/after-fix/a3-02-after-fix.png) / [Summary JSON](./screenshots/activity3/after-fix/a3-02-api-after-fix.png) / [INR 1,250](./screenshots/activity3/after-fix/a3-02-before-cleanup.png) / [INR 250](./screenshots/activity3/after-fix/a3-02-after-cleanup.png) |
| A3-03 · Reject unterminated quoted notes during dry run | Passed, 123 ms | Expected only the control to pass. Control showed 1 total, 1 valid, 0 invalid. [Previously accepted malformed CSV](./screenshots/activity3/a3-03-before-fix.png) now showed “Quoted field unterminated” and HTTP 400 with `dryRun=true`. [Control](./screenshots/activity3/after-fix/a3-03-control-after-fix.png) / [Malformed file](./screenshots/activity3/after-fix/a3-03-malformed-after-fix.png) / [HTTP 400](./screenshots/activity3/after-fix/a3-03-api-after-fix.png) |

**Pending Verification** for personal sign-off on each case, the browser
response fields for A3-01 and A3-03 (headers only), the remaining project's
identity, physical cleanup in QA-A3-02 and whether a manual import occurred.
The displayed budget verifies analytics only. Project deletion and cleanup
are separate operations. The passing Jest cases cover test-database cleanup
and malformed import mode. See the [investigation and fixes](./CODE0_LOG.md#activity-3-post-fix-verification).

---

### Activity 4 alert tests

**21 December 2026.** The three new Jest cases in
[b3-features.test.js](../server/tests/b3-features.test.js) use the existing
isolated MongoMemoryServer setup. No development database is required.

| Case | Expected result | User's final local execution |
|---|---|---|
| A4-01 | At 80% create a warning, at 100% add a critical alert. One-paisa neighbours and February rollover leave the correct January alerts. | Passed |
| A4-02 | February 1 at twice the preceding seven-day average produces no spike. One more paisa on the same day produces exactly one. | Passed |
| A4-03 | Evaluating A creates three alerts only in A. Evaluating B creates its own three and preserves A's IDs. | Passed |

From the repository root in PowerShell, run the targeted tests and the full suite.

```powershell
cd server
npm test -- --testNamePattern="A4-0[123]"
npm test
npm run lint
```

Codex ran the equivalent commands using `npm.cmd --prefix server`. Both Jest
runs exited 1 before assertions with EPERM on the temporary haste map.
Elevated retries failed to launch. Syntax and lint passed. The prior 58/58
backend result predates these tests. The expected inventory is 61 tests in
12 suites. Verification was pending at Step 2 and completed locally in Step 3.

#### Original Step 2 mutation proposal for A4-01

1. First confirm A4-01 passes unchanged. Use an isolated test checkout with
   no running application and save the original line. From the repository
   root inspect `git diff -- server/src/services/alerts-service.js`.
2. In `evaluateBudgetAlerts` in [alerts-service.js](../server/src/services/alerts-service.js),
   temporarily replace only `if (burnPercent >= 80) {` with
   `if (burnPercent > 80) {`. Do not change the utility or expectations.
3. From the root run `npm.cmd --prefix server test -- --testNamePattern="A4-01"`.
   At exactly 80% the expected count is one and the mutation should produce
   zero. A setup or permission error does not demonstrate detection.
4. Immediately restore the original `>= 80` line even if execution fails.
   Compare the file diff with the initial diff, preserving any unrelated edits.
   Rerun A4-01 unchanged and the complete backend suite. Record actual
   results separately. No mutation was applied during Step 2.

### Activity 4 final verification

**Complete on 21 December 2026.** The user ran the following automated checks
in VS Code PowerShell. The targeted server command was
`npm test -- --testNamePattern="A4-"`. Full runs used `npm test` in
`server` or `client`. Server lint used `npm run lint`. The initial
`cd server` error occurred inside the server directory and did not affect
subsequent runs. Frontend tests used mocked APIs in jsdom.

| User-reported execution | Suites or files | Tests | Duration |
|---|---|---|---:|
| Initial targeted | 1 passed, 11 skipped | 3 passed, 58 skipped | 10.632 s |
| Initial backend | 12/12 passed | 61/61 passed | 26.383 s |
| Initial frontend | 4/4 passed | 24/24 passed | 8.52 s |
| Intentional mutation, targeted | 1 failed, 11 skipped | 1 failed, 2 passed, 58 skipped | 10.497 s |
| Restored targeted | 1 passed, 11 skipped | 3 passed, 58 skipped | 9.963 s |
| Restored backend | 12/12 passed | 61/61 passed | 23.611 s |
| Final frontend | 4/4 passed | 24/24 passed | 7.38 s |

All Jest runs had zero snapshots. The name filter explains the skips.
Both lint runs completed without reported errors. React Router future flags,
zero-dimension chart warnings and jsdom navigation messages recurred from
Activity 3 without failing frontend tests.

The user changed `burnPercent >= 80` to `burnPercent > 80` in
`evaluateBudgetAlerts`. Only A4-01 failed at exactly 80% spend.
`expect(alerts).toHaveLength(expected.length)` at
`tests/b3-features.test.js:479:22` expected one alert and received an empty
array. The user restored `>= 80`. Codex verified the source against
`0c262d8` and confirmed that existing tests were preserved. This single
intentional failure is excluded from final failures.

| Metric | Activity 3 baseline | Activity 4 final |
|---|---:|---:|
| Backend suites | 12 | 12 |
| Backend tests passed | 58 | 61 |
| Frontend files | 4 | 4 |
| Frontend tests passed | 24 | 24 |
| Unique automated tests passed | 82 | 85 |
| New Activity 4 tests | 0 | 3 |
| Final failed tests | 0 | 0 |
| Backend lint | Passed | Passed |
| Intentional mutation detected | Not performed | Yes |

#### Terminal and editor evidence

The PNG captures below show their own timings. Different durations represent
separate runs. The initial and restored timings without exact screenshot
matches are recorded from the user's report. Repeat runs add no unique tests.

- [Temporary comparison](./screenshots/activity4/a4-mutation-code-change.png) and [A4-01 failure, 10.497 s](./screenshots/activity4/a4-mutation-test-failure.png)
- [Targeted pass, 10.793 s](./screenshots/activity4/a4-targeted-tests-pass.png) and [restored targeted pass, 10.204 s](./screenshots/activity4/a4-restored-tests-pass.png)
- [Backend pass, 20.98 s](./screenshots/activity4/a4-backend-tests-pass.png) and [additional backend pass, 22.151 s](./screenshots/activity4/a4-final-backend-tests.png)
- [Frontend pass, 7.38 s](./screenshots/activity4/a4-frontend-tests-pass.png) and [backend lint](./screenshots/activity4/a4-lint-pass.png)

See the [Activity 4 log](./CODE0_LOG.md#activity-4---test-writer--step-3---final-verification)
for the coverage review and implementation. Existing rounding remains unchanged.
Concurrent evaluation, A3-07 and A3-08 remain outside these results.

## Activity 5 security evidence

| Stage | Recorded result |
|---|---|
| User baseline before A5-01 | [Backend](./screenshots/activity5/a5-backend-baseline.png) 61/61 across 12 suites in 21.543 s. [Security subset](./screenshots/activity5/a5-security-tests-pass.png) 5/5 in 2.488 s, already included. |
| Code0 isolated API checks | Stubbed models, 2/3 before enforcement (Settings returned 200 instead of 403), 3/3 after. Two separate lifecycle checks passed after harness correction. No MongoDB integration claim. |
| Code0 frontend and lint | Cache-free Vitest 28/28 across four files in 11.02 s. In-memory Vite build and both lint checks passed. |
| Pending verification | EPERM blocked post-change Jest before assertions. Confirm the security regression and full backend suite, then verify direct navigation, refresh, failed rotation, successful re-login and previous-session rejection in two browser profiles. |

### Saved npm audit results

The local screenshots supply results unavailable from Code0's failed registry
requests. Production rows use `--omit=dev` and overlap the full reports.

| Report | Moderate | High | Critical | Total |
|---|---:|---:|---:|---:|
| [Server full](./screenshots/activity5/a5-backend-audit.png) | 20 | 1 | 4 | 25 |
| [Server production](./screenshots/activity5/a5-backend-production-audit.png) | 0 | 1 | 2 | 3 |
| [Client full](./screenshots/activity5/a5-frontend-audit.png) | 2 | 2 | 2 | 6 |
| [Client production](./screenshots/activity5/a5-frontend-production-audit.png) | 1 | 2 | 0 | 3 |

Production reports identify Mongoose and its MongoDB driver on the server,
React Router DOM and React Router on the client, and Zod on both. Full
reports also include development tooling such as Nodemon, MongoDB Memory
Server and Vitest. Counts reflect npm dependency findings. Reachability in
COSTLINE remains unverified. npm flagged proposed Mongoose 9, Zod 4,
React Router DOM 7 and Vitest 5 upgrades as breaking. No upgrades applied.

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
