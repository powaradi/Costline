# COSTLINE assessment log

## Activity 3 — Bug Hunter · Step 1 · 2026-12-21

**Reviewer** — Codex within Code0, working as Bug Hunter. Working tree on
`test/qa-fixes`, baseline `87755b9`. T1 was prior Antigravity work per the
user. No existing fixes or tests are credited to this review.

**Objective and prompt used** — “Use the Bug Hunter agent to perform an independent review of the COSTLINE application after the T1 testing phase.”
The user requested existing tests first, then money, CSV, dates, budgets,
forecasts, alerts, deletion, HTTP errors, validation, exceptions, workspace
isolation and client/API consistency. “Do not modify application code yet.”
Record evidence and smallest proposed fixes only.

### Baseline and initial observations

Codex inspected the existing server and client test cases, including
`server/tests/{money,finance,costs,projects,b3-features,route-failures,workspace-settings}.test.js`
and `client/tests/{costs-projects,c3-pages}.test.jsx`. They cover ordinary
conversions, leap February, rounded burn thresholds, CSV dry runs, deletion
with costs, workspace boundaries, repeated alert evaluation and mocked UI flows.
Test presence alone gives no execution result.

| Before changes, from repository root | Actual result |
|---|---|
| `npm.cmd --prefix server test` | Exit 1 before assertions. Jest could not write its temporary haste map (EPERM). |
| `npm.cmd --prefix client test` | Exit 1 before assertions. Vite could not write its temporary config (EPERM). |
| Client retry with `--configLoader runner --no-cache` | Four temporary directory errors (EPERM), no tests executed. |
| Direct Node execution in server, Node v24.19.0 | 11 synchronous cases passed, 45 assertions across finance and money. Imported the installed Jest expect package, called describe and it callbacks synchronously and imported both unchanged test files. No Jest runner or database involved. |

The elevated process launcher failed during setup. Supertest could not connect
to local loopback (EACCES). Full Jest, Vitest, live HTTP and MongoDB checks
remain **Pending Verification**. These environment errors are separate from
application findings. Direct checks below ran in memory without persistent writes.

### Confirmed observations by Codex

Severity reflects potential impact. Service checks with simulated data confirm
the stated code path only. HTTP and database reproductions remain pending.
Server paths below are relative to `server/src/`.

#### A3-01 · High · Missing project breaks an entire alert page

- **Where and why** — `services/project-service.js:68–83` checks only for costs.
  `services/cost-service.js:186–191` deletes a cost without removing its alerts.
  `services/alerts-service.js:22–25,239–250` populates the project and calls
  `toString()` on null in `formatAlert`.
- **Reproduce** — In an isolated Node process, stub the Alert.find query chain
  through populate, sort, skip, limit and lean to return one alert with valid
  _id and workspace and `project: null`. Set countDocuments to resolve 1.
  Call `listAlerts(workspaceId,{page:1,limit:20})`. For a database check,
  trigger a budget alert, delete all project costs, delete the project and list alerts.
- **Expected / actual** — The page should remain readable. The stubbed call threw
  `TypeError: Cannot read properties of null (reading 'toString')` at line 25.
- **Smallest proposed fix** — Return null for a missing project, as
  `services/saving-service.js:12–17` does. Check consumers and acknowledgement
  with a missing project. Preserve alert history.

#### A3-02 · Medium · Deleted project budget remains in overview

- **Where and why** — `services/project-service.js:68–83` leaves budgets behind.
  `services/budget-service.js:34–56` lists by surviving project, while
  `services/analytics.js:68–87,112–123` sums budgets by workspace and month alone.
- **Reproduce** — Create Core with a January 2024 budget of ₹100 and no costs.
  Delete Core. Compare January budgets with the analytics summary. Codex simulated
  this with Project.deleteOne removing the only project from an in-memory list,
  CostEntry.exists returning null, empty cost aggregates and a retained budget
  of 10000 paise in Budget.find and Budget.aggregate.
- **Expected / actual** — Both views should agree. After `deleteProject`,
  `listBudgetsForMonth` returned [] and `getSummary` returned totalBudget 100.
- **Smallest proposed fix** — Block deletion with 409 while a workspace-scoped
  budget exists. Explain how to remove it first. Existing orphans need separate review.

#### A3-03 · Medium · Unterminated CSV field accepted

- **Where and why** — `services/cost-service.js:214–234,242–290`,
  `importCosts` uses parsed data and headers but ignores Papa Parse quote errors.
- **Reproduce** — Stub Project.find().lean() to resolve []. Call importCosts
  with a valid workspace ID, a UTF-8 buffer containing the two lines below
  without a trailing newline, dryRun true and createMissingProjects true.

  ```csv
  date,provider,service,project,environment,amount,notes
  2024-01-01,AWS,EC2,Core,prod,10,"abc
  ```

- **Expected / actual** — Report the unterminated field. Papa Parse reported
  MissingQuotes on an isolated quoted-field check. The service returned
  totalRows 1, valid 1, invalid 0, imported 0, errors [] for both the malformed
  input and the control with the closing quote. An open quote can absorb later rows.
- **Smallest proposed fix** — Reject structural quote errors before processing
  rows in both modes. Retain existing per-row handling for recoverable errors.

#### A3-04 · Medium · Oversized JSON becomes an internal error

- **Where and why** — `app.js:28` limits JSON to 1 MB.
  `middleware/error-handler.js:123` falls through to 500 for entity.too.large.
- **Reproduce** — Feed express.json with limit '1mb' a Node Readable containing
  JSON.stringify({x:'a'.repeat(1048576)}) as a Buffer, application/json and
  its actual byte length. Pass the callback error to errorHandler with a
  response stub recording status and JSON.
- **Expected / actual** — Parser supplied 413 entity.too.large. Handler returned
  500 INTERNAL_ERROR. This was a middleware check, without a network request.
- **Smallest proposed fix** — Handle that specific parser error as 413 with
  the standard error envelope before the fallback.

#### A3-05 · Low · Accepted month selects another century

- **Where and why** — `validators/analytics-validators.js:4–13,30–32` accepts
  four-digit years. `utils/date.js:73–75,84,95` uses Date.UTC, which maps years
  0 through 99 to 1900 through 1999.
- **Reproduce** — Pass {month:'0099-02'} to summaryQuerySchema.parse, then
  pass the returned month to parseMonthRange. Repeat with '2024-02'.
- **Expected / actual** — Preserve the year or reject it. The first start was
  1999-02-01 UTC, the control was 2024-02-01 UTC.
- **Smallest proposed fix** — Reject unsupported years consistently in month
  validators before date arithmetic, or use explicit UTC full-year setters if supported.

#### A3-06 · Low · Large manual amount loses one paisa

- **Where and why** — `client/src/pages/costs-page.jsx:62–67,465–467`
  converts decimal text to Number before submission. The API accepts text
  via `validators/cost-validators.js:72–90` and `utils/money.js` rupeesToPaise.
- **Reproduce** — Run amountSchema.safeParse on the string '90071992547409.91'
  and then on Number of the same string, matching the form transform.
- **Expected / actual** — Both should preserve 9007199254740991 paise or reject
  the amount. Text preserved it. Number became 90071992547409.9 and yielded
  9007199254740990 paise. Browser submission was not exercised.
- **Smallest proposed fix** — Keep validated decimal text through submission.
  Check display and edit round trips at the supported maximum.

### Suspected issues requiring a business rule decision

#### A3-07 · Medium · Alerts may fire before exact spend thresholds

- **Where and why** — `utils/finance.js:23–30` rounds before classification.
  `services/alerts-service.js:98–122` uses that rounded value for both triggers.
- **Reproduce / actual** — burnStatus(79999,100000) returned 80 and warning.
  burnStatus(99999,100000) returned 100 and over. Both are one paisa short.
- **Expected** — Under exact thresholds neither next alert is due. However,
  `server/tests/finance.test.js:34–35` expressly expects rounded statuses.
  Alert persistence was not tested.
- **Smallest proposed fix** — If exact triggers are required, compare paise
  directly for alerts and retain rounding for display. Reconcile status expectations.

#### A3-08 · Low · Forecast half-paisa rounding

- **Where and why** — `services/analytics.js:102–121` passes rupees to
  `utils/finance.js:12`. Binary floating-point arithmetic precedes toFixed(2).
- **Reproduce / actual** — forecast(0.03,2,31) returned ₹0.46 for an exact ₹0.465.
- **Expected** — ₹0.47 under decimal half-up rounding. The tie rule is unspecified.
- **Smallest proposed fix** — If half-up is required, round the integer paise
  ratio once before converting the result to rupees.

### Initial review outcome before personal verification

Codex also checked the workspace filters in cost lookup, CSV project lookup,
project deletion, analytics and alert listing, the unique alert index in
`models/alert.js:65` and duplicate handling in `services/alerts-service.js:37–47`.
No cross-workspace disclosure or duplicate alert was demonstrated in these
paths. Concurrency and live workspace tests remain **Pending Verification**.
The cost form and server both check calendar validity and the UTC tomorrow ceiling.

- **Changes implemented** — Codex created this log only. No source or test edits.
- **After-change tests** — No fixes applied. Post-fix verification is pending.
- **User's personal verification** — Pending Verification for every finding.
- **Interview points** — Explain why a populated reference can become null,
  how a parser can return data alongside errors, and why rounded display values
  can disagree with exact monetary thresholds. Distinguish a stubbed service
  reproduction from a persisted database or browser result.
- **Final outcome** — Activity 3 Step 1 review recorded. Six findings reproduced
  at the indicated levels and two rounding questions left open. No fixes attempted.

### Personal verification update — 2026-12-21

Codex within Code0 recorded the user's website and terminal results below.
The earlier baseline and simulations describe the initial review. The user
personally reproduced A3-01 through A3-03. All three fixes are pending.
Personal verification of A3-04 through A3-08 remains **Pending Verification**.

**Backend baseline before fixes.** The user ran `cd server` then `npm test`
in VS Code PowerShell. Jest passed 12/12 suites and 55/55 tests with 0 failures
and 0 snapshots in 22.315 seconds. This establishes the full backend baseline
despite the earlier Code0 runner restrictions. See the [test record](./TESTING.md#activity-3-baseline)
for suite names. The green run missed all three scenarios. Frontend automation,
targeted regression tests and post-fix checks remain **Pending Verification**.

#### A3-01 · High · Personally reproduced

In a temporary workspace the user generated budget alerts, deleted the cost
and then its project, reopened Alerts and refreshed with Network open.
Historical alerts should remain readable. Open alert requests repeatedly
returned HTTP 500 Internal Server Error. Count and acknowledged alert requests
returned HTTP 304. This matches the predicted listing failure. The null
reference exception above came from Code0's simulation. Confirming the exact
server exception requires backend logs or a regression test.

Evidence — [alerts before deletion](./screenshots/activity3/a3-01-alerts-before-deletion.png) · [before fix](./screenshots/activity3/a3-01-before-fix.png) · [network error](./screenshots/activity3/a3-01-network-error.png) · [error response](./screenshots/activity3/a3-01-error-response.png)

#### A3-02 · Medium · Personally reproduced

In `QA-A3-02` the user recorded ₹0, created `TEMP-BUDGET-TEST`, set its
December 2026 budget to ₹1,000 and confirmed ₹1,000 on Overview. They deleted
the project without removing its budget and refreshed. The expected total was
₹0. Overview still showed ₹1,000. The December summary returned
`totalBudget: 1000` and `topProject: null`. The incorrect value was present
in the backend response. The retained-budget explanation from Code0's
simulation still needs database-level verification.

Evidence — [initial overview](./screenshots/activity3/a3-02-initial-overview.png) · [budget before deletion](./screenshots/activity3/a3-02-budget-before-deletion.png) · [budget after deletion](./screenshots/activity3/a3-02-budget-after-deletion.png) · [api response](./screenshots/activity3/a3-02-api-response.png)

#### A3-03 · Medium · Personally reproduced

The user ran CSV Import → Dry Check separately on `a3-03-control.csv` and
`a3-03-malformed.csv`. Only the control should pass. Both showed 1 total,
1 valid, 0 invalid and no validation error. The missing closing quote should
invalidate the record or reject the file. The user stopped before confirming
either import. No records were inserted. This matches Code0's dry-run result.

Evidence — [control](./screenshots/activity3/a3-03-control.png) · [before fix](./screenshots/activity3/a3-03-before-fix.png)

**Interview points.** Explain why HTTP 500 establishes a failure but cannot
identify the exception, how the summary response locates the incorrect total
upstream of rendering, and how changing one quote isolates the CSV defect.
A passing suite only covers the scenarios and assertions it exercises.

## Activity 3 — Bug Hunter · Step 2 · 2026-12-21

**Request.** Check for existing fixes and regression tests for A3-01 through
A3-03, add only missing tests for unresolved bugs, and compare with the baseline.

**User verification.** Codex within Code0 inspected the two QA-A3-S2 dry-run
screenshots. The [11-row check](./screenshots/activity3/csv-invalid-11-rows.png)
showed 0 valid and 11 invalid rows for invalid dates, amounts, providers,
environments and missing service or project names. The
[12-row check](./screenshots/activity3/csv-invalid-12-rows.png) showed 0 valid
and 12 invalid rows, including a missing workspace project named `web-app`.
These checks establish field validation. Neither isolates an unclosed quote.

**Investigation and changes.** Before editing, Codex compared the working tree
with `87755b9`. Commit `2eb7bf5` changed client files only. The backend was
unchanged and none of the three regression cases was covered. The original
formatAlert, budget aggregation and CSV parser paths remain in place.
Codex added two tests in `server/tests/b3-features.test.js` and one in
`server/tests/costs.test.js`. See [test details](./TESTING.md#activity-3-step-2).
No application fixes were found for these cases or implemented here.

**Verification.** The user's baseline passed 12 suites and 55 tests. Source
now contains 58 tests in 12 suites. Both modified files passed `node --check`.
Jest exited before assertions with EPERM writing its temporary haste map.
The elevated retry failed during launcher setup. No pre-fix Jest failure
was demonstrated. Execution and post-fix verification remain **Pending Verification**.

**Interview point.** A parser can produce valid-looking fields despite a quote
error. Holding the row constant and removing only its final quote tests that
distinction without introducing a missing project or invalid amount.

## Activity 3 — Bug Hunter · Step 3 · 2026-12-21

**Request and scope.** The user asked Codex within Code0 to fix only A3-01,
A3-02 and A3-03, verify the regressions and document manual checks. The
personal website observations above are pre-fix evidence only.

### Root causes, changes and direct checks

Paths below are relative to `server/src/services/`. Codex used direct Node
calls with in-memory model stubs before and after editing. These checks
exercise service code without a running database or HTTP server.

- **A3-01.** In `alerts-service.js`, a missing populated project reached
  `formatAlert` and its fallback called toString on null. Both `listAlerts`
  and `acknowledgeAlert` threw in the pre-fix check. Both now return the alert
  with `project: null`. Population matches the requesting workspace, and
  alert history is retained. The original website exception was not logged here.
- **A3-02.** In `project-service.js`, `deleteProject` removed only the project.
  In `analytics.js`, `getSummary` summed budgets by workspace and month
  without checking project existence. The stub recorded no budget cleanup
  before and a deleteMany call scoped to both workspace and project after.
  Successful project deletion now triggers removal of its budgets across
  months. Summaries join to existing projects in the same workspace, so
  older orphans are excluded without a bulk purge. The two writes are separate.
  A cleanup failure can leave an orphan. MongoDB execution remains pending.
- **A3-03.** In `cost-service.js`, `importCosts` consumed parsed rows without
  checking Papa Parse quote errors. The unterminated notes field counted as
  valid before. Afterward both dry run and import raised an AppError with
  status 400 and code `INVALID_CSV_QUOTES` before writes. Quoted commas,
  multiline notes and the closed control remained valid in dry runs.
  An extra column remained a row-level error.

### Step 3 verification

Codex extended the three Step 2 cases in `server/tests/b3-features.test.js`
and `server/tests/costs.test.js` for acknowledgement, cleanup, a legacy
orphan alongside a live budget and rejection in both CSV modes.
Server lint passed. The targeted Jest run before and after editing and the
full run after editing exited 1 before assertions because writing the Jest
haste map returned EPERM. Elevated retries failed at launch. The user's
original 12 suites and 55 passing tests remain the last complete baseline.
No pass/fail count is available for the 58 current tests.

**Outcome.** Three fixes implemented. Automated integration results and
[personal post-fix checks](./TESTING.md#activity-3-step-3) are **Pending Verification**.
For interviews, distinguish preserving alert history from removing obsolete
budget limits, and explain why malformed quotes can invalidate later rows.

## Activity 3 post-fix verification

**21 December 2026 | test/qa-fixes.** Codex within Code0 recorded the user's
local PowerShell results and reviewed the browser screenshots. The earlier
pending entries describe the evidence available at each step. Code0 first
traced the source and simulated service calls. The user reproduced the three
defects on the website before Code0 implemented the Step 3 fixes.

### Local automated results reported by the user

All three targeted regressions passed in 10.787 s. The filter skipped 10 of
12 suites and 55 of 58 tests as expected. Full Jest passed 58/58 across
12 suites in 26.952 s, up from 55/55 across 12 suites. Backend lint passed
without warnings or errors. Vitest 3.2.7 passed 24/24 across four files in
7.54 s using mocked APIs. **82 unique tests passed** with zero failures.
The targeted cases are included in Jest. See the [suite counts and diagnostics](./TESTING.md#activity-3-local-results).

Code0's earlier EPERM prevented pre-fix regression execution. The user's
post-fix runs had no such restriction. Manual reproduction followed by
automated passes does not demonstrate a complete automated red-green cycle.

### Browser evidence and interview points

The following observations are visible in the user's screenshots. Explicit
personal sign-off for each case remains **Pending Verification**.

- **A3-01 | Passed in 281 ms.** The user previously saw [HTTP 500](./screenshots/activity3/a3-01-network-error.png).
  In QA-A3-01 the expected readable list returned HTTP 200 with two open
  alerts visible. The critical TEMP-ALERT-TEST alert appears under Acknowledged
  with one open and one acknowledged. The 500 was resolved for this request.
  The browser response's project value remains **Pending Verification**.
  A deleted reference can populate as null. The fix preserves history and
  scopes population by workspace. Jest checked null on listing and acknowledgement.

  [Open alerts](./screenshots/activity3/after-fix/a3-01-after-fix.png) / [HTTP 200](./screenshots/activity3/after-fix/a3-01-network-success.png) / [Acknowledged](./screenshots/activity3/after-fix/a3-01-acknowledged.png)

- **A3-02 | Passed in 239 ms.** QA-A3-02 started at INR 0, rose to INR 1,000
  and [incorrectly stayed there after deletion](./screenshots/activity3/a3-02-budget-after-deletion.png).
  December Overview now shows the expected INR 0 and the summary shows
  `totalBudget: 0`. The two-project screenshots show INR 1,250 then INR 250.
  The remaining amount matches expectations. The surviving project's identity
  and physical document cleanup in this workspace remain **Pending Verification**.
  The old sum included orphan budgets. The fix scopes cleanup and counts only
  live workspace projects. Jest checked cleanup and a legacy orphan alongside
  a live budget. Deletion and cleanup remain separate writes.

  [Overview](./screenshots/activity3/after-fix/a3-02-after-fix.png) / [Summary JSON](./screenshots/activity3/after-fix/a3-02-api-after-fix.png) / [INR 1,250](./screenshots/activity3/after-fix/a3-02-before-cleanup.png) / [INR 250](./screenshots/activity3/after-fix/a3-02-after-cleanup.png)

- **A3-03 | Passed in 123 ms.** Both files previously passed, including the
  [malformed input](./screenshots/activity3/a3-03-before-fix.png). As expected,
  the control now shows 1 total, 1 valid and 0 invalid. The malformed dry check
  shows “Quoted field unterminated” and HTTP 400. The browser JSON error code
  and whether the user performed an actual import remain **Pending Verification**.
  Papa Parse can return rows alongside quote errors. Rejecting these errors
  before writes protects later rows. Jest checked `INVALID_CSV_QUOTES` in both
  modes and zero inserted costs.

  [Control](./screenshots/activity3/after-fix/a3-03-control-after-fix.png) / [Malformed file](./screenshots/activity3/after-fix/a3-03-malformed-after-fix.png) / [HTTP 400](./screenshots/activity3/after-fix/a3-03-api-after-fix.png)

## Activity 4 - Test Writer | Step 1 - Existing alert coverage

**21 December 2026 | Codex within Code0, Test Writer | test/qa-fixes at 0c262d8**

**Request.** Independently review alert coverage after Activity 3 and propose
small, non-duplicate tests. This was a static review of the working tree.
No tests were added, changed or run. The user's verified baseline remains
58 backend tests in 12 suites, 24 frontend tests in four files, backend lint
passed and A3-01 through A3-03 passed. T1 and Activity 3 are prior work.

### What the service does

The [requirements](./CONTEXT.md) define monthly project thresholds, strict
spike comparisons and idempotent creation. In [alerts-service.js](../server/src/services/alerts-service.js),
`evaluate(workspaceId)` runs both evaluators. Budget evaluation groups spend
by project and UTC month and compares the two-decimal percentage from
[`burnStatus`](../server/src/utils/finance.js). The two checks are independent.
Spike evaluation sums each project's UTC day, looks back seven calendar days
with missing days worth zero and calls `detectSpike`. The daily total must
exceed both the minimum and the multiplier times the average.

The [alert index](../server/src/models/alert.js) makes workspace, project,
type, month and day unique. Monthly alerts use a null day. The test database
initializes the index in `server/tests/db-helper.js`. `createAlertIdempotent`
ignores duplicate key error 11000 and rethrows other errors. Cost creation,
editing, confirmed imports and budget upserts trigger evaluation. This matters
when a test needs to observe the first evaluation in isolation.

### Existing tests and assertions

References below separate pure calculations, direct service calls with
MongoDB, and Supertest requests. A single test can exercise multiple layers.

| Ref | Existing test | What its assertions establish |
|---|---|---|
| F1 | [finance.test.js](../server/tests/finance.test.js) - `classifies ok (<80), warning (80..99.99), and over (>=100)` | Utility. Against 1000, 799 is OK, 800 and 995 warn, 1000 and 1250 are over. 799.96 rounds to 80 and 999.99 to 100 before classification. |
| F2 | Same file - `handles zero budget cleanly` | Utility. Zero spend against zero is OK. Positive spend against zero returns 100 and over. |
| F3 | Same file - `handles zero previous average without NaN and enforces default 184785 paise floor` | Utility. With no history, 50000 and 184785 paise return false, 184786 returns true. |
| F4 | Same file - `requires day total to exceed both 2x the previous 7-day average and 184785 paise by default` | Utility. For 700000 previous paise, 200000 fails and 200001 succeeds. A day above the relative threshold but below the floor fails. |
| F5 | Same file - `supports custom multiplier and minimum amount including 0` | Utility. Covers multipliers 3 and 1.5, a positive day with zero minimum and zero history, and no spike for zero spend. |
| B1 | [b3-features.test.js](../server/tests/b3-features.test.js) - `evaluates budget & cross-month spike alerts idempotently and supports acknowledge & count` | API setup, direct service and DB checks. Seven January days at INR 500, February 1 at INR 2500 and February budget INR 2000. Two explicit evaluations leave three documents and three open alerts. The filtered API returns one spike. B cannot acknowledge A's alert (404). A member acknowledges it and reevaluation leaves two open. |
| B2 | Same file - `manages budgets with admin-only writes, burn statuses, and workspace isolation` | Budget API returns 85% warning and 120% over. B's list excludes A's project. These are budget responses, not alert assertions. |
| B3 | Same file - `seeds deterministic demo data producing >= 3 alerts and resets ONLY demo data` | API. Manual spend 125 against 100. At least three open alerts after seed and a budget_100 survives reset. |
| B4 | Same file - `A3-01 lists historical open alerts after their project is deleted` | API. A directly inserted budget_80 remains readable and acknowledgeable with a null project. Creation by evaluation is outside this test. |
| W1 | [workspace-settings.test.js](../server/tests/workspace-settings.test.js) - `supports GET/PATCH workspace settings with role checks, validation (422), partial updates, and workspace isolation` | API. Changing A's settings leaves B at 2 and INR 1847.85. Member writes return 403 and invalid settings 422. |
| W2 | Same file - `falls back to defaults in evaluateSpikeAlerts when workspace fields are missing in DB` | API writes plus direct evaluation after unsetting settings. One spike has dayTotal 2500, threshold 1847.85 and multiplier 2. |
| W3 | Same file - `uses overridden settings to create or prevent spike alerts, and honors minimum 0` | API and service. A has no spike at 4x for 2500 versus 1000 average, then one at 1.5x after explicit evaluation. B's first INR 50 day produces one spike with threshold 0 and multiplier 2. |

The [client test](../client/tests/c3-pages.test.jsx) `acknowledges an open alert on AlertsPage and refreshes open badge count`
uses mocked API responses. It covers UI behaviour only. The seed test
`creates demo workspace, admin + member logins, demo collections, and alerts`
in [seed.test.js](../server/tests/seed.test.js) checks at least three alerts,
which does not establish exact threshold or alert identity.

### Coverage decisions

| Scenario | Status and reason | Additional coverage |
|---|---|---|
| Evaluate twice | **Exists** for sequential replay (B1). The three-document count and spike filter catch ordinary duplication. The comment naming the two budget alerts is not a type assertion. | Skip another count-only test. Check exact budget types in proposal 1. |
| 80% warning | **Partial**. F1 covers equality. B2 checks 85% status. B1 crosses both thresholds at once and B4 seeds its alert. | Proposal 1 must show warning only at 80%. |
| 100% exceeded | **Partial**. F1 covers equality. B1 and B3 use 125%. Neither proves creation at exactly 100%. | Proposal 1 must retain the warning and add one critical alert. |
| Immediately below and above | **Partial**. F1 explicitly covers rounding up from below. Persisted alerts one paisa either side are missing. F4 already checks relative spike equality and one paisa above. | Use a small budget so one paisa changes the displayed percentage. Preserve F1 and leave A3-07 unchanged. |
| UTC month boundary | **Partial**. B1 crosses January to February, but 2500 would also spike if January were dropped. No assertion checks the prior average or independent monthly budget buckets. | Proposals 1 and 2 distinguish reset of monthly spend from continuity of spike history. |
| Zero previous average | **Exists** at utility level (F3, F5) and via a first-day cost with minimum zero (W3). Default floor equality at service level is indirect. | No duplicate zero-history test needed. F3 already pins the default cutoff. |
| Configurable thresholds | **Exists** across utility, API and service (F5, W1-W3). Includes fallback, explicit zero and a fractional multiplier. | No repeat of settings CRUD or multiplier switching. |
| Workspace isolation during evaluation | **Partial**. B1, B2 and W1-W3 cover access and separate settings. No test makes both workspaces eligible before evaluating only one. | Proposal 3 checks the actual writes in both workspaces. |
| Multiple same-day entries | **Missing** for a combined daily total crossing the strict spike threshold. B1 uses one entry per day. | Proposal 2 checks aggregation and stored metadata. |
| Other edges | **Missing** for concurrent replay and zero-budget alert creation. Sequential B1 does not prove concurrent safety. F2 classifies burn but the service skips non-positive budgets. | A later concurrency check could expect one document per unique key. Defer zero-budget notification expectations until policy is explicit. |

### Recommended tests for Step 2 only

Use the existing Jest, Supertest and MongoDB setup in
`server/tests/b3-features.test.js`. Each proposal starts with an independent
workspace and fixed past dates. Amounts below are INR at the API boundary.

1. **Create each monthly budget alert at its rounded threshold.** Set a
   January 2024 budget of 100. Post 79.99, then increments of 0.01, 0.01,
   19.98, 0.01 and 0.01. Read the project's budget alerts after each write.
   Expect none at 79.99, only one warning budget_80 at 80.00, 80.01 and
   99.99, then one warning and one critical budget_100 at 100.00 and 100.01.
   With a February budget of 100, a February 1 cost of 0.01 must create no
   February alert. January's pair must remain. This checks UTC month grouping
   without changing rounding or relying on a total count alone.
2. **Carry the seven-day average across a month and combine same-day costs.**
   Seed January 25-31, 2024 at 1000 each. February 1 spend of 2000 exceeds
   the default floor but equals twice the average, so expect no spike.
   Add 0.01 on February 1. Expect one critical spike for that project and day,
   month 2024-02, dayTotal 2000.01 and previous7DayAverage 1000.
   Ignoring January would fire early. Evaluating entries separately would miss it.
3. **Evaluate only the requested workspace.** Use existing workspace helpers
   and insert costs and budgets directly into the test database to avoid
   automatic evaluation. Give each workspace a distinct project, one cost
   of 250000 paise on February 1, 2024 and a 200000-paise February budget.
   With default settings and no history, evaluate A only. Expect exactly
   budget_80, budget_100 and spike for A's project and no alerts in B.
   Then evaluate B. Expect the same three types for B's project with A's
   original IDs and count unchanged. This proves B really was eligible.

**Outcome.** Review and recommendations only. No Activity 4 test results or
new business rules. The key interview distinction is that a correct computed
percentage, a persisted alert and an API response prove different behaviours.

## Activity 4 - Test Writer | Step 2 - Alert regression tests

**21 December 2026 | Codex within Code0 | test/qa-fixes**

The user requested the three missing integration cases from Step 1 without
changing production behaviour. Added them to [b3-features.test.js](../server/tests/b3-features.test.js)
using the existing Jest hooks, MongoMemoryServer and fresh workspaces.
No live development data was used. The original tests, including Activity 3,
are unchanged. All three exercise [alerts-service.js](../server/src/services/alerts-service.js)
through its public evaluation path.

### A4-01 raises budget alerts at 80% and 100% and resets spend at the UTC month boundary

- **Gap and target.** Utility classifications and API budget statuses did
  not establish when `evaluateBudgetAlerts` persists each alert. Budget and
  cost requests trigger `evaluate` through the existing write paths.
- **Setup.** Set INR 100 budgets for January and February 2024. January 31
  costs of 79.99, 0.01, 0.01, 19.98, 0.01 and 0.01 move spend one paisa
  below, onto and above both thresholds. Add 0.01 on February 1.
- **Assertions.** Require HTTP 200 for budgets and 201 for costs. After each
  cost, check exact document count and membership by type, severity and month.
  Expect no alert at 79.99, only budget_80 warning at 80, 80.01 and 99.99,
  then that warning plus budget_100 critical at 100 and 100.01. Only the
  January pair should remain after the February cost.
- **Value.** Catches exclusive comparisons, premature alerts, duplicates,
  incorrect severity and spend leaking into February. Existing rounding stays intact.

### A4-02 combines same-day costs and applies the strict seven-day spike threshold across months

- **Gap and target.** The earlier spike would still fire with January missing.
  Exercise `evaluateSpikeAlerts` and [detectSpike](../server/src/utils/finance.js)
  with a case where retaining January changes the answer.
- **Setup and assertions.** Require HTTP 201 for each cost. Post INR 1000
  daily on January 25-31, 2024. At INR 2000 on February 1 expect zero spike
  documents. Add INR 0.01 that day and require exactly one critical spike
  for that project at UTC midnight, month 2024-02, dayTotal 2000.01 and
  previous7DayAverage 1000.
- **Value.** The default floor is already exceeded. Dropping January or
  accepting equality fires early. Checking entries separately misses the spike.

### A4-03 evaluates only the requested workspace when both qualify for alerts

- **Gap and target.** Access-control checks could pass even if `evaluate`
  wrote alerts outside the requested workspace. Exercise both evaluators directly.
- **Setup.** Insert one February budget of 200000 paise and one February 1,
  2024 cost of 250000 paise per workspace on distinct projects. Direct model
  writes avoid premature API evaluation. Both qualify at 125% with no history.
- **Assertions.** Evaluate A. Require exactly budget_100, budget_80 and spike,
  each referencing A's project, and zero documents in B. Evaluate B, check its
  types and project, then compare A's type-sorted ID list with its original.
- **Value.** Catches cross-workspace creation, incorrect project attribution,
  missing or duplicate types and replacement of A's alerts. Evaluating B
  positively confirms that its initial empty result was meaningful.

### Execution and outcome

Node syntax checking and backend ESLint passed. A separate Node check of
the cost validator and finance utilities produced 79.99, 80, 80.01, 99.99,
100 and 100.01 percent, spike false then true, and 125% with spike true
for the isolation fixture. This checked inputs and arithmetic only.

Both targeted and full Jest commands exited 1 before assertions. Writing
the temporary haste map failed with EPERM. Elevated retries failed during
launcher setup. The verified baseline remains 58 backend tests across 12
suites. Source now has 61 tests in those suites. All three new cases and
the complete run remain **Pending Verification**. See [local commands and
the proposed A4-01 mutation](./TESTING.md#activity-4-alert-tests). No mutation
was performed.

## Activity 4 - Test Writer | Step 3 - Final verification

**21 December 2026 | test/qa-fixes | Complete.** The user's successful local
PowerShell runs resolve Step 2's pending automated checks. Codex within Code0
reviewed the evidence and repository during this documentation step without
rerunning tests or repeating the mutation.

### Contribution and verified behaviour

Test Writer compared existing utility, service and API assertions to identify
gaps in persisted alert behaviour. Only the three integration cases added to
[b3-features.test.js](../server/tests/b3-features.test.js#L452) count as new.
Earlier Antigravity and Activity 3 tests remain baseline coverage. Code0's
Step 2 validator and arithmetic checks did not exercise persistence. Its Jest
runs stopped at EPERM before assertions.

| Test | User's initial and restored results | What the assertions establish |
|---|---|---|
| A4-01 | Passed both | With INR 100 budgets, the exact counts and January alert types and severities match at 79.99, 80, 80.01, 99.99, 100 and 100.01. February 1 spend of 0.01 leaves only the January pair. |
| A4-02 | Passed both | Seven January days at INR 1000 give no spike at 2000 on February 1. Adding 0.01 that day produces one critical spike with the expected UTC day, month, daily total and prior average. |
| A4-03 | Passed both | Both workspaces qualify with 250000 paise spent against 200000. Evaluating A produces both budget types and a spike for its project while B stays empty. Evaluating B produces its own three and preserves A's alert IDs. |

### User's controlled mutation

The user [changed the 80% comparison](./screenshots/activity4/a4-mutation-code-change.png)
in `evaluateBudgetAlerts` from `if (burnPercent >= 80) {` to
`if (burnPercent > 80) {` and ran `npm test -- --testNamePattern="A4-"`.
At exactly 80%, A4-01 [failed as intended](./screenshots/activity4/a4-mutation-test-failure.png).
`expect(alerts).toHaveLength(expected.length)` at
`tests/b3-features.test.js:479:22` expected 1 and received 0 with `[]`.
A4-02 and A4-03 passed. The user restored the inclusive condition and all
three passed again. This demonstrates detection of one specific mutation.
It provides no overall mutation coverage percentage.

### Final results and repository checks

The initial local full runs passed 61 backend tests in 26.383 s and 24
frontend tests in 8.52 s. After restoration the user reported 61/61 in
23.611 s and 24/24 in 7.38 s. Backend lint passed both times. The final
total rose from 82 to **85 unique passing tests**, with zero final failures.
All three Activity 3 regressions remained green. See the [execution record
and eight screenshots](./TESTING.md#activity-4-final-verification) for
filtered results, additional runs and non-fatal diagnostics.

Codex confirmed `if (burnPercent >= 80) {` at
[alerts-service.js line 107](../server/src/services/alerts-service.js#L107).
The service matches Activity 3 commit `0c262d8`. No temporary mutation remains.
The test diff adds only the CostEntry import and a new describe block
(90 lines added, none removed). No existing assertions were weakened.
Git's whitespace check passed. Git also reported a Windows line-ending warning.

**Interview points.** Testing equality exposes a strict-versus-inclusive
comparison that above-threshold examples miss. The January history makes the
February equality check meaningful. Evaluating B after checking it is empty
proves it was eligible. The isolation test runs sequentially. Concurrent
evaluation remains unverified. Existing rounding is preserved and A3-07,
A3-08 and other unresolved findings retain their previous status.

## Activity 5 - Security Reviewer | Step 1 - Defensive review

**21 December 2026 | Codex within Code0 | test/qa-fixes at a64f743**

**Request and method.** Review COSTLINE's security controls, existing tests,
configuration and dependencies, then document evidence and safe local checks.
Read the working tree against CONTEXT, TESTING, KNOWN_LIMITATIONS, README
and prior activity records. The tree was clean at entry. This was a static
control review with attempts to run existing tests and package audits.
No active vulnerability discovery, bypass attempts, destructive tests,
live database access, production inspection or private environment reads.
No application or test changes. All personal Activity 5 checks remain
**Pending Verification**.

**Prior evidence.** The user's Activity 4 baseline remains 61 backend tests
in 12 suites and 24 frontend tests in four files, 85 unique passes. Server
lint passed. A4-01 detected the intentional threshold change. The restored
inclusive comparison remains at server/src/services/alerts-service.js:107.
These results and the controls below predate Activity 5.

### Existing controls verified in source

Server paths below are relative to server/src unless otherwise indicated.
Static verification establishes implementation, not runtime effectiveness.

- **Authentication.** validators/auth-validators.js:3-20 checks email and
  password shapes and normalizes email. services/auth-service.js:31-101
  creates a workspace admin, hashes with bcrypt cost 10, compares on login
  and increments tokenVersion for revocation. controllers/auth-controller.js:9-38
  sets a cookie and returns the user. Logout attempts revocation and clears
  the cookie even for invalid or expired tokens. utils/jwt.js:5-35 specifies
  HS256 signing and verification, HttpOnly, SameSite Lax, path / and Secure
  in production. middleware/auth.js:6-39 reloads identity, role and workspace
  from the database, excludes the hash and checks tokenVersion. Missing
  identity or version mismatch gives 401. middleware/error-handler.js:92-103
  handles JWT verification and expiry errors as 401.
- **Authorization.** routes/*-routes.js requires authentication for projects,
  costs, budgets, alerts, savings, analytics, reports, users, demo and workspace
  settings. Admin guards cover project and budget writes, users, demo and
  settings changes. Members can manage costs and savings and acknowledge
  alerts. controllers/cost-controller.js:30-46 checks admin rights for
  automatic project creation. client/src/App.jsx:47-58 and RoleRoute govern
  navigation. Backend role checks remain the enforcement point.
- **Object access.** Checked project, cost, saving and user lookups and
  mutations against workspace filters, budget project membership and deletion
  (services/budget-service.js:82-101), alert listing and acknowledgement
  (services/alerts-service.js:233-269), and report and analytics filters
  (services/report-service.js:69-89 and analytics.js:42-103,139-246).
  Summary aggregation also checks the joined project's workspace. User
  creation assigns member role and the authenticated workspace server-side.
  Cross-workspace behaviour is not certified for every endpoint combination.
- **Input and output.** middleware/validate.js:1-6 replaces input with Zod
  parse results. validators/common-validators.js:3-5 constrains IDs to 24 hex
  characters. Typed schemas and explicit field selection limit unexpected
  objects, arrays and assignment of role or workspace. Cost search escapes
  regex text (services/cost-service.js:22,77-85). Reviewed React rendering
  and scanned client/src for raw HTML and eval calls. No unsafe rendering
  was established in this review. This is not a blanket injection guarantee.
- **CSV.** middleware/upload.js:5-31 accepts a single in-memory CSV with a
  2 MiB cap, extension and MIME checks. services/cost-service.js:193-355
  checks null bytes, row limits (5000), required headers, quote errors and
  field validation. The Activity 3 quote guard remains before writes.
  Project lookup, creation and inserted costs use the active workspace.
  Dry runs skip writes. Recoverable invalid rows can coexist with valid ones.
  Project creation, unordered insertion and alert evaluation are separate
  operations. Error recovery after partial persistence is unverified.
  services/report-service.js:9-16,50-89 prefixes selected leading spreadsheet
  formula characters in exported text. File metadata alone cannot prove content.
- **HTTP.** app.js:15-37 disables X-Powered-By, uses Helmet, credentialed CORS
  with the configured client origin, a 1 MiB JSON limit and development-only
  Morgan. middleware/csrf.js:15-40 skips safe methods, blocks cross-site
  fetch metadata and checks supplied Origin or fallback Referer. CORS and
  request authorization serve different purposes. middleware/error-handler.js:105-126
  returns 400 for malformed JSON and a generic production fallback. Unexpected
  errors can write stacks to stderr outside tests. Check log access and
  redaction before deployment. Oversized JSON handling remains the earlier
  A3-04 observation, not a new Activity 5 discovery.

### Observations in priority order

No new confirmed vulnerability or authentication bypass is claimed. The
ratings below prioritize defensive work. No suspected exploit is presented
as demonstrated. Personal verification and deployment applicability are pending.

#### A5-01 | Medium | Account lifecycle | Configuration or hardening recommendation

- **Evidence and precondition.** An admin creates a member without supplying
  a password. services/user-service.js:23-25,45-67 (createMember) generates
  one, hashes it, sets mustChangePassword and returns the temporary value
  to the creator. client/src/pages/team-page.jsx:131-132 displays it.
  middleware/auth.js:6-27 checks session identity and version. The existing
  limitation in KNOWN_LIMITATIONS.md describes the unenforced change flag.
- **Expected and actual.** A first-use rotation policy would retire the
  shared credential before normal access. The current flag records intent.
  A mandatory rotation flow and password-change invalidation were not
  demonstrated. Anyone entrusted with the initial value may retain knowledge
  of the member credential. High confidence in the documented limitation.
- **Proposal.** If mandatory rotation is adopted, enforce it server-side,
  allow only the necessary account actions, replace the hash and increment
  tokenVersion on successful change. Keep delivery private. security.test.js:133
  checks the generated flag and throttling. Add isolated tests for restricted
  first use, successful rotation and invalidation of old sessions. See task 1.

#### A5-02 | Low | Deployment and rate limiting | Configuration or hardening recommendation

- **Evidence and precondition.** middleware/rate-limiter.js:8-41
  (createJsonRateLimiter) sets per-minute limits of 10 for authentication,
  30 for heavy operations and 120 for API traffic. The default store is
  process-local. config/env.js:11 and app.js:16-18 set numeric proxy trust
  (default 0). This matters behind proxies or with multiple replicas.
- **Expected and actual.** A deployment-wide quota needs consistent client
  attribution and shared counters. The current per-process configuration
  does not establish either in a multi-instance deployment. Production
  topology is unknown. High confidence in configuration, conditional impact.
- **Proposal.** Verify trusted hops against the actual topology and use a
  shared limiter store if multiple instances need a common quota. Existing
  auth and security tests check 429 in one process. For safe local verification
  run the existing test suites below. A future isolated two-instance fixture
  should assert shared accounting and independent client quotas. No load test.

#### A5-03 | Informational | Session policy | Configuration or hardening recommendation

- **Evidence and precondition.** For a newly issued session, CONTEXT.md:30
  describes seven days. utils/jwt.js:5-28 (signAuthToken and getAuthCookieOptions)
  sets both JWT and cookie lifetime to one day. The two implementation values
  agree. High confidence in the documentation mismatch.
- **Expected and actual.** Documentation should match the intended expiry.
  Earlier sign-in prompts may surprise users. No extended access was shown.
  Compare those constants locally or use task 2 without copying cookie values.
- **Proposal.** Confirm intended lifetime and align documentation without
  lengthening sessions by default. auth.test.js covers HttpOnly and logout.
  Add fixed-clock expiry, invalid signature, production cookie attributes and
  matching cookie lifetime checks.

### Existing test evidence and gaps

All names below refer to existing tests inspected in source. Prior passes
come from Activity 4. No new execution pass is attributed to this step.

| Tests | Current coverage | Useful additional assertions |
|---|---|---|
| server/tests/security.test.js:18,46,76,105,133 | Logout replay 401, origin rejection 403 and allowed origin 201, CSV export neutralization, binary and octet-stream rejection 400, generated-password flag and heavy limiter 429 | Revocation storage failure handling, production flags, first-use policy and redacted error logging |
| auth.test.js, users.test.js, projects.test.js | Validation, login, logout, absent session, login throttling, role denials, foreign records and self-deletion protection | Expiry and multi-session invalidation, server-controlled role and workspace despite extra input |
| costs.test.js, b3-features.test.js, workspace-settings.test.js | Cost isolation, CSV dry run, file limits, malformed quotes in both modes, admin-only creation, budgets, savings, alerts, demo and settings isolation | Two workspaces with matching project names, report exclusion, import recovery after storage failure |
| route-failures.test.js:37,56,119 | Protected routes, 401 envelope, invalid parameters 422, malformed JSON 400 and unknown project 404 | Oversized JSON status, unexpected object and array types, production error redaction |
| client/tests/auth.test.jsx, costs-projects.test.jsx, c3-pages.test.jsx | Mocked role navigation, session clearing, member controls and settings restrictions | Browser cookie and server authorization checks remain separate from mocked UI assertions |

### Repository and dependencies

Git ignore checks matched both local .env paths. Tracked paths and accessible
Git history for environment, PEM and key filenames showed only the two
example environment files. A filename-only marker search located configuration,
documentation, JWT and test setup references. config/env.js:9-18 validates
minimum secret length and production character diversity. Real entropy,
rotation and deployed values remain unverified. Demo fixtures and test
identities are separate from production credentials. server/scripts/seed.js:6-7
refuses production mode. No production credential was confirmed. This limited
path and marker review cannot certify all historical blobs or screenshots.

Both manifests and version-3 lockfiles were inspected. Direct runtime examples
include Express 4.22.3, Mongoose 8.24.15, Multer 2.5.0 and Papa Parse 5.7.2
on the server, Axios 1.22.0 and React Router DOM 6.30.6 on the client.
Zod 3.25.76 is direct in both. Jest, MongoMemoryServer and Vitest are dev
dependencies. Lockfiles flag install scripts for fsevents in both trees,
mongodb-memory-server on the server and esbuild on the client. A script flag
is not an advisory. Historical audit notes in KNOWN_LIMITATIONS.md do not
establish current exposure.

| Command from repository root | Actual Activity 5 result |
|---|---|
| `npm.cmd --prefix server audit --json --ignore-scripts` | Exit 1. Audit request failed, no advisory report. |
| `npm.cmd --prefix client audit --json --ignore-scripts` | Exit 1. Audit request failed, no advisory report. |
| `npm.cmd --prefix server test -- --runTestsByPath tests/security.test.js` | Exit 1 before assertions. Jest temporary haste-map write denied (EPERM). |
| `npm.cmd --prefix server test` | Exit 1 before assertions. Same EPERM. |

Both audit attempts also reported inability to write npm logs. All four
elevated retries failed at process setup. Rerun the four commands above
locally in PowerShell. For each application, severity counts, affected
packages, direct or transitive path, dev or runtime scope, affected feature
use, patch availability and breaking changes are **Pending Verification**.
Check each returned advisory against its locked path and actual usage before
recommending a version. No packages were installed, upgraded or fixed.

### Safe personal verification tasks

Use only disposable accounts in an isolated local test database with mock
mode off. Use separate browser profiles for admin and member. Open DevTools
with F12, select Network and Fetch/XHR. Never capture cookie values, request
bodies, credentials, temporary messages, personal addresses or raw headers.
Suggested names below are for future captures only. No screenshots claimed.

1. **Temporary account policy.** As a disposable admin open
   `http://localhost:5173/app/team`, choose Invite, use a disposable member
   and leave the optional password blank. Keep delivery private. Sign in as
   that member at `/login` in the other profile. Observe whether a change
   screen precedes normal access. A mandatory policy would require rotation.
   The documented limitation predicts ordinary access. Capture only the page
   heading after dismissing sensitive messages as `a5-member-first-use.png`.
   Sign out and discard the test profiles and isolated fixture after task 3.
2. **Session lifecycle.** At `http://localhost:5173/login` sign in with
   a disposable account. In Application > Cookies hide the Value column
   before inspecting HttpOnly, SameSite and expiry. Expect Lax, HttpOnly and
   about one day. Secure is production-only. Sign out, reopen `/app/overview`
   and expect the login page. Capture only the redirected page as
   `a5-signed-out.png`. Clear localhost site data in the test profile.
3. **Member permissions.** As the disposable member open
   `http://localhost:5173/app/team`. Expect the forbidden view. Check the
   Network list without opening payloads. A UI guard can block navigation
   before an API request. Capture the cropped view as `a5-member-team.png`.
   Verify the backend separately with `npm.cmd --prefix server test -- --runTestsByPath tests/users.test.js`.
   Sign out and discard only the temporary profiles and test fixture.

### Interview points and outcome

Explain why authentication, role checks and workspace filters are distinct,
how cookie clearing differs from server-side revocation, why CSV row validation
and spreadsheet output escaping address different concerns, and why a locked
package or failed audit does not establish exploitability or safety.
Overall risk remains provisional pending dependency reports, fresh test
execution and personal checks. No fixes or later activities were started.

## Activity 5 - A5-01 mandatory first-use password rotation

**21 December 2026 | test/qa-fixes | Codex within Code0**

**Request.** Enforce the existing first-use flag on protected APIs and in the
workspace UI. This update supersedes only the earlier A5-01 enforcement status.

### Evidence and attribution

- The user observed a generated-password member receiving
  `mustChangePassword: true` at login and still reaching Overview and
  Workspace Settings. The user reported 61 passing backend tests across 12
  suites, including a five-test security suite.
- Antigravity added the one-time generated-password display and copy, show
  and hide controls in d65be63. Commit 17664dc added the voluntary change
  dialog and endpoint, current-password validation, replacement hash, flag
  clearing, tokenVersion increment, cookie clearing and fresh login. The
  [Antigravity record](./ANTIGRAVITY_LOG.md) reports 63 server and 26 client
  passes after those additions. These are separate historical results.
- Root cause at 17664dc: session authentication checked identity and token
  version without enforcing the database flag. ProtectedRoute mounted the
  workspace for any authenticated user. The flag in the response alone could
  not restrict access.

### Code0 changes

- `server/src/middleware/auth.js` and `server/src/routes/auth-routes.js`:
  requireAuth blocks pending rotation with 403 and standard
  `error.code = PASSWORD_CHANGE_REQUIRED`. Only authenticated session
  inspection and password change use requireSession. Logout still works.
  Public endpoints are unchanged. Both guards verify the token and reload
  the user. Existing workspace and role restrictions remain in force.
- `client/src/components/auth/protected-route.jsx` renders the existing
  ChangePasswordModal instead of mounting the workspace shell or child routes
  while rotation is pending, including on session hydration.
  `client/src/components/auth/change-password-modal.jsx` adds the mandatory
  explanation and Sign out action. `client/src/components/ui/modal.jsx`
  omits the close button when no close handler is supplied. Escape and
  backdrop interactions cannot dismiss the mandatory dialog. Voluntary
  use retains its existing close controls. Success reuses Antigravity's
  sign-in-again flow. No invitation UI or credential storage changes.
- `server/tests/security.test.js` adds one generated-member lifecycle case
  covering all protected route groups, logout, failed changes, rotation,
  login and restored member permissions. Existing auth tests cover reuse
  and multiple sessions. `client/tests/auth.test.jsx` adds two mocked
  direct-route tests for the gate, Escape, sign-out, errors and successful
  return to login.

### Actual verification

Before implementation, Codex ran three temporary Node regression checks
through the real Express app with signed test sessions, in-memory HTTP
objects and stubbed model reads. The flagged settings request returned
200 instead of the asserted 403. Session inspection and normal settings
access passed. After implementation the same checks passed 3/3, including
the error code. These checks used no live database.

Two further in-memory checks passed 2/2 after correcting cookie extraction
in the temporary harness (its first attempt returned 401). They exercised
all ten protected router groups, wrong, weak and reused passwords, retained
flag on failure, successful rotation, rejection of both previous sessions
and the old password, new login, settings access, member role denial and
logout while restricted. These checks used the actual auth code with
simulated persistence. They are separate from the committed-suite inventory.

| Execution by Codex | Result |
|---|---|
| Before change, server Jest filter A5-01 | EPERM writing temporary haste map before assertions |
| After change, security + auth Jest suites and full backend | Same EPERM. Elevated attempts failed at launcher setup. 64 backend cases in source including six security cases. Results pending |
| Standard client test and build commands | EPERM creating Vite temporary config. Elevated attempts failed at launch |
| `npm.cmd --prefix client test -- --configLoader runner --pool=threads --no-cache` | 4 files, 28/28 passed, final run 11.02 s. Includes the existing invitation and voluntary change cases. Router, chart and jsdom diagnostics were non-fatal |
| Vite production build via JS API with configLoader runner and build.write false | Passed in memory, 2175 modules transformed and 81 outputs. No dist files written |
| Server and client ESLint, Git whitespace check | Passed |

### Local verification still required

From the repository root in PowerShell, use the isolated test infrastructure.

```powershell
npm.cmd --prefix server test -- --runTestsByPath tests/security.test.js tests/auth.test.js
npm.cmd --prefix server test
npm.cmd --prefix client test
npm.cmd --prefix client run build
```

**Personal post-fix verification: Pending Verification.** On a disposable
local workspace with mock mode off, invite a member without entering a
password. Privately transfer the generated value. Sign in in two separate
browser profiles. Open /app/overview and /app/settings directly, refresh,
press Escape and click outside. Expect only the required dialog. Check
that /api/v1/auth/me returns the flag and a credentialed GET to
/api/v1/workspace/settings returns 403 PASSWORD_CHANGE_REQUIRED. Try a
wrong current password, then a weak replacement. Neither should unlock
the workspace. Set a valid different password. Expect login, 401 on a
fresh session check in the second profile, and rejection of the temporary
password. Sign in with the new password. Expect the flag false, Overview
and Settings available and Team still restricted. Check Sign out from the
required dialog separately. Never capture passwords, cookies or tokens.

**Interview point.** A valid session can have restricted permissions.
Enforcing the persisted flag on every workspace request protects direct
API access. Gating the UI keeps restricted pages from mounting. Session
versioning prevents pre-change sessions from gaining access after rotation.
Only A5-01 was implemented. A5-02 and A5-03 remain unchanged.

### Activity 5 closeout — 21 December 2026

**A5-01 implemented, verification partial.** The user reproduced access to
Overview and Workspace Settings while the temporary-password flag was true.
Antigravity provided the one-time password display, copy/show/hide controls,
voluntary change dialog and password-change endpoint with session revocation.
Code0 added enforcement and regression coverage (one backend and two frontend
tests). Restricted sessions receive HTTP 403 `PASSWORD_CHANGE_REQUIRED` on
workspace APIs. Session inspection, password change and logout remain available.
The route guard shows the mandatory dialog before mounting workspace pages.

Code0's stubbed checks and frontend suite passed after enforcement. The saved
61-test backend and five-test security runs predate this change. Full post-fix
Jest and end-to-end browser verification remain pending. See the
[test and audit evidence](./TESTING.md#activity-5-security-evidence).

**Open limitations.** A5-02 requires deployment-specific checks of process-local
rate limits and proxy trust. A5-03 remains a seven-day documentation claim
against a one-day JWT and cookie lifetime. Saved local npm reports supplement
the blocked Code0 audits above. Production dependency trees show two critical
and one high server finding, plus two high and one moderate client finding.
Application exposure remains unverified. No dependency changes or forced
upgrades were made during closeout.
