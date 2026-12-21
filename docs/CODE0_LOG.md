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
