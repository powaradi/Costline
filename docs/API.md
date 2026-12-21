# Costline API Documentation (v1)

Base URL: `http://localhost:5000/api/v1`

## Conventions

- **Authentication**: JWT stored in an `httpOnly`, `sameSite=lax` cookie named `token` (7-day expiry).
- **Success Response**: `{ "data": ..., "meta": ... }` (`meta` included on paginated lists).
- **Error Response**: `{ "error": { "code": "...", "message": "...", "details": ... } }`.
- **Money Rule**: Amounts are accepted and returned in decimal rupees (up to 2 decimal places, non-negative) and stored internally as integer paise.
- **Dates**: All dates use strict `YYYY-MM-DD` UTC format. Cost entry dates cannot be later than tomorrow (evaluated in UTC).
- **Pagination**: `?page=1&limit=20` (default `page=1`, `limit=20`, max `limit=100`).
- **Rate Limiting**: `POST /auth/login` and `POST /auth/register` allow 10 requests per minute per IP (`429 RATE_LIMIT_EXCEEDED`).

---

## Health

### `GET /health`
Check server and database connectivity.

```bash
curl -i http://localhost:5000/api/v1/health
```

**Response (`200 OK`)**
```json
{
  "data": {
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-12-19T12:30:00.000Z"
  }
}
```

---

## Authentication

### `POST /auth/register`
Creates a new workspace (`currency: "INR"`) and its initial `admin` user, then sets the `token` cookie.
Password must be at least 8 characters and contain at least one letter and one number.

```bash
curl -i -c cookies.txt -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Asha Rao",
    "email": "asha@acme.in",
    "password": "Password1",
    "workspaceName": "Acme Cloud"
  }'
```

**Responses**: `201 Created`, `409 CONFLICT` (duplicate email), `422 VALIDATION_ERROR`, `429 RATE_LIMIT_EXCEEDED`.

---

### `POST /auth/login`
Authenticates a user and sets the `token` cookie.

```bash
curl -i -c cookies.txt -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "asha@acme.in",
    "password": "Password1"
  }'
```

**Responses**: `200 OK`, `401 INVALID_CREDENTIALS`, `422 VALIDATION_ERROR`, `429 RATE_LIMIT_EXCEEDED`.

---

### `POST /auth/logout`
Clears the `token` cookie.

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/v1/auth/logout
```

**Response**: `200 OK`.

---

### `GET /auth/me`
Returns the currently authenticated user and workspace details. Requires authentication.

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/auth/me
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`.

---

### `POST /auth/change-password`
Changes the password for the authenticated user (`req.user`). Requires authentication (`admin` or `member`) and uses the auth rate limiter (`10 requests / minute`).

- **Rules**: `newPassword` uses the same rules as registration (8–128 characters, at least one letter and one number) and must differ from `currentPassword`.
- **Behaviour**: Verifies `currentPassword` (returns `400 INVALID_CURRENT_PASSWORD` if wrong, not `401`), hashes `newPassword`, sets `mustChangePassword` to `false`, increments `tokenVersion` (revoking all active tokens for that user), sends `Cache-Control: no-store`, and clears the `token` cookie.

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/v1/auth/change-password \
  -H "Content-Type: application/json" \
  -d '{
    "currentPassword": "OldPassword1",
    "newPassword": "NewPassword2"
  }'
```

**Response (`200 OK`, header `Cache-Control: no-store`)**
```json
{
  "data": {
    "message": "Password changed. Please log in again."
  }
}
```

**Error Responses**: `400 INVALID_CURRENT_PASSWORD`, `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`, `429 RATE_LIMIT_EXCEEDED`.

---

## Users (Admin Only)

All `/users` endpoints require `role === "admin"` and are scoped to the caller's workspace.

### `GET /users`
List users in the current workspace (paginated).

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/users?page=1&limit=20"
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`.

---

### `POST /users`
Create a `member` user in the current workspace with a temporary password. If `password` is omitted, the server generates a random temporary password and returns `temporaryPassword` once in `data` with response header `Cache-Control: no-store`.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Dev Member",
    "email": "dev@acme.in"
  }'
```

**Response (`201 Created`, header `Cache-Control: no-store`)**
```json
{
  "data": {
    "user": {
      "id": "6610a1b2c3d4e5f600000002",
      "name": "Dev Member",
      "email": "dev@acme.in",
      "role": "member",
      "mustChangePassword": true,
      "workspace": "6610a1b2c3d4e5f600000001"
    },
    "temporaryPassword": "a1b2c3d4e5f6A1"
  }
}
```
*(When `password` is explicitly provided, `temporaryPassword` is omitted and `mustChangePassword` is `false`.)*

**Responses**: `201 Created`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT`, `422 VALIDATION_ERROR`.

---

### `DELETE /users/:id`
Delete a user in the current workspace. Cannot delete yourself or the last admin.

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/users/6610a1b2c3d4e5f600000002
```

**Responses**: `200 OK`, `400 CANNOT_DELETE_SELF` / `LAST_ADMIN`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

## Projects

All `/projects` endpoints require authentication and are strictly scoped by `req.user.workspace`. Creating, updating, and deleting projects require `role === "admin"`.

### `GET /projects`
List projects in the current workspace (paginated). Accessible to `admin` and `member`.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/projects?page=1&limit=20"
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`.

---

### `POST /projects`
Create a project in the current workspace. Requires `admin`. Project names must be unique per workspace.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/projects \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Core API",
    "description": "Primary production services"
  }'
```

**Responses**: `201 Created`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT`, `422 VALIDATION_ERROR`.

---

### `GET /projects/:id`
Get a single project by ID within the current workspace. Returns `404` if the project belongs to another workspace. Accessible to `admin` and `member`.

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/projects/6610a1b2c3d4e5f600000010
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

### `PUT /projects/:id`
Update a project's `name` and/or `description`. Requires `admin`. Returns `404` if the project belongs to another workspace.

```bash
curl -i -b cookies.txt -X PUT http://localhost:5000/api/v1/projects/6610a1b2c3d4e5f600000010 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Core API v2",
    "description": "Updated backend services"
  }'
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `422 VALIDATION_ERROR`.

---

### `DELETE /projects/:id`
Delete a project in the current workspace. Requires `admin`. Returns `409 PROJECT_HAS_COSTS` if the project has any cost entries.

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/projects/6610a1b2c3d4e5f600000010
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 PROJECT_HAS_COSTS`, `422 VALIDATION_ERROR`.

---

## Cost Entries

All `/costs` endpoints require authentication (`admin` or `member`) and are strictly scoped to the caller's workspace.

### `GET /costs`
List cost entries with filtering, sorting, and pagination. `meta.totalAmount` returns the sum in decimal rupees across the **entire filtered set** (not just the current page).

Query parameters: `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`), `project` (ObjectId), `provider` (`AWS|GCP|Azure|Other`), `service`, `environment` (`prod|staging|dev`), `q` (text match on `service` or `notes`), `sort` (`date`, `-date`, `amount`, `-amount`; default `-date`), `page`, `limit`.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/costs?provider=AWS&environment=prod&sort=-date&page=1&limit=20"
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `422 VALIDATION_ERROR`.

---

### `POST /costs`
Create a manual cost entry. The referenced `project` must belong to the caller's workspace, `date` cannot be later than tomorrow (UTC), and `amount` is non-negative decimal rupees with at most 2 decimal places.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/costs \
  -H "Content-Type: application/json" \
  -d '{
    "project": "6610a1b2c3d4e5f600000010",
    "provider": "AWS",
    "service": "EC2",
    "environment": "prod",
    "date": "2026-12-01",
    "amount": 1847.85,
    "notes": "Web cluster instances"
  }'
```

**Responses**: `201 Created`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (project not in workspace), `422 VALIDATION_ERROR`.

---

### `GET /costs/:id`
Get a single cost entry in the current workspace.

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/costs/6610a1b2c3d4e5f600000020
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

### `PUT /costs/:id`
Update a cost entry in the current workspace.

```bash
curl -i -b cookies.txt -X PUT http://localhost:5000/api/v1/costs/6610a1b2c3d4e5f600000020 \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 925.50,
    "notes": "Resized instance type"
  }'
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

### `DELETE /costs/:id`
Delete a cost entry in the current workspace.

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/costs/6610a1b2c3d4e5f600000020
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

### `GET /costs/import/template`
Download a sample CSV file with the required headers (`date,provider,service,project,environment,amount,notes`).

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/costs/import/template
```

**Response**: `200 OK` (`text/csv`).

---

### `POST /costs/import`
Bulk-import cost entries from a `.csv` file uploaded in multipart field `file` (max 2 MB, max 5000 rows).

- **Required headers**: `date`, `provider`, `service`, `project`, `environment`, `amount` (optional: `notes`). Missing headers return `400 INVALID_CSV_HEADERS` listing the missing headers.
- **Query flags**:
  - `dryRun=true|false` (default `false`): validates every row without writing any projects or cost entries.
  - `createMissingProjects=true|false` (default `false`): automatically creates missing workspace projects (`admin` only; `403 FORBIDDEN` for `member`).
- **Partial import behaviour**: Every row is validated with the same Zod rules as manual entry (with case-insensitive `provider` and `environment` normalization). Row numbers start at `2` (since row `1` is the CSV header). During a real import (`dryRun=false`), valid rows are inserted with `insertMany({ ordered: false })` and invalid rows are skipped and returned in `errors`.

```bash
curl -i -b cookies.txt -X POST "http://localhost:5000/api/v1/costs/import?dryRun=false&createMissingProjects=true" \
  -F "file=@docs/sample-costs.csv"
```

**Response (`200 OK`)**
```json
{
  "data": {
    "totalRows": 4,
    "valid": 4,
    "invalid": 0,
    "imported": 4,
    "errors": []
  }
}
```

**Error Responses**: `400 MISSING_FILE` / `INVALID_FILE_TYPE` / `FILE_TOO_LARGE` / `INVALID_CSV_HEADERS` / `TOO_MANY_ROWS`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR`.

---

## Budgets

### `GET /budgets`
List all workspace projects for a month (`?month=YYYY-MM`, default current UTC month) with budget, spent, `burnPercent`, and `status` (`ok` `< 80`, `warning` `80..99.99`, `over` `>= 100`).

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/budgets?month=2026-12"
```

**Response (`200 OK`)**
```json
{
  "data": [
    {
      "id": "6610a1b2c3d4e5f600000030",
      "project": { "id": "6610a1b2c3d4e5f600000010", "name": "web-app", "description": "" },
      "month": "2026-12",
      "budget": 25000,
      "spent": 22500,
      "burnPercent": 90,
      "status": "warning"
    }
  ]
}
```

### `PUT /budgets`
Upsert a monthly budget for a workspace project (Admin only). Re-evaluates budget alerts.

```bash
curl -i -b cookies.txt -X PUT http://localhost:5000/api/v1/budgets \
  -H "Content-Type: application/json" \
  -d '{ "project": "6610a1b2c3d4e5f600000010", "month": "2026-12", "amount": 25000 }'
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

### `DELETE /budgets/:id`
Delete a budget in the current workspace (Admin only).

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/budgets/6610a1b2c3d4e5f600000030
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `422 VALIDATION_ERROR`.

---

## Analytics

### `GET /analytics/summary`
Returns month-to-date spend, same-period previous month spend, percentage change, forecast, total budget, burn percentage, and top project (`?month=YYYY-MM`).

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/analytics/summary?month=2026-12"
```

**Response (`200 OK`)**
```json
{
  "data": {
    "month": "2026-12",
    "monthToDate": 45200.5,
    "previousMonthSamePeriod": 38900.0,
    "changePercent": 16.2,
    "forecast": 73748.18,
    "totalBudget": 60000,
    "burnPercent": 75.33,
    "topProject": { "id": "6610a1b2c3d4e5f600000010", "name": "web-app", "amount": 22500 }
  }
}
```

### `GET /analytics/trend`
Returns monthly totals for the last `months` months (`?months=6&month=YYYY-MM`, zero-filled) and daily totals for the selected month.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/analytics/trend?months=6&month=2026-12"
```

**Response (`200 OK`)**
```json
{
  "data": {
    "monthly": [{ "month": "2026-07", "totalAmount": 0 }, { "month": "2026-12", "totalAmount": 45200.5 }],
    "daily": [{ "date": "2026-12-01", "totalAmount": 1450.5 }]
  }
}
```

### `GET /analytics/breakdown`
Returns spend breakdown grouped by `by=provider|service|project|environment` with optional `?from=YYYY-MM-DD&to=YYYY-MM-DD`.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/analytics/breakdown?by=provider&from=2026-12-01&to=2026-12-31"
```

**Response (`200 OK`)**
```json
{
  "data": [
    { "key": "AWS", "label": "AWS", "totalAmount": 30000, "percent": 66.37 },
    { "key": "GCP", "label": "GCP", "totalAmount": 15200.5, "percent": 33.63 }
  ]
}
```

### `GET /analytics/top-drivers`
Returns top `(provider, service, project)` combinations for `?month=YYYY-MM&limit=5` with previous month comparison.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/analytics/top-drivers?month=2026-12&limit=5"
```

**Response (`200 OK`)**
```json
{
  "data": [
    {
      "provider": "AWS",
      "service": "EC2",
      "project": { "id": "6610a1b2c3d4e5f600000010", "name": "web-app" },
      "totalAmount": 18500,
      "previousAmount": 16000,
      "changePercent": 15.63
    }
  ]
}
```

---

## Alerts

### `GET /alerts`
List workspace alerts with optional `?status=open|acknowledged&type=budget_80|budget_100|spike&page=1&limit=20`.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/alerts?status=open"
```

### `GET /alerts/count`
Returns the number of `open` alerts in the workspace.

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/alerts/count
```

**Response (`200 OK`)**
```json
{ "data": { "count": 3 } }
```

### `PATCH /alerts/:id/acknowledge`
Marks an alert as `acknowledged`. Accessible to both `admin` and `member`.

```bash
curl -i -b cookies.txt -X PATCH http://localhost:5000/api/v1/alerts/6610a1b2c3d4e5f600000040/acknowledge
```

---

## Savings

### `GET /savings/summary`
Returns total estimated monthly savings grouped by status (`open`, `inProgress`, `done`, `total`).

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/savings/summary
```

**Response (`200 OK`)**
```json
{
  "data": { "open": 4250, "inProgress": 3100, "done": 1950, "total": 9300 }
}
```

### `GET /savings` | `POST /savings` | `GET /savings/:id` | `PUT /savings/:id` | `DELETE /savings/:id`
CRUD endpoints for workspace savings ideas (`status`: `open | in_progress | done`, optional `project`). Accessible to `admin` and `member`.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/savings \
  -H "Content-Type: application/json" \
  -d '{ "title": "Rightsize RDS", "estimatedMonthlySaving": 1200.50, "status": "open" }'
```

---

## Reports

### `GET /reports/monthly.csv`
Streams a downloadable CSV containing the monthly summary, per-project budget summary, and all cost entries for `?month=YYYY-MM`.

```bash
curl -i -b cookies.txt "http://localhost:5000/api/v1/reports/monthly.csv?month=2026-12"
```

---

## Demo Data (Admin Only)

### `POST /demo/seed`
Seeds 3 deterministic projects (`web-app`, `data-pipeline`, `ml-experiments`), ~90 days of `source: 'demo'` cost entries (including a spike 10 days ago), current-month budgets, 3 savings ideas, and runs `alertsService.evaluate`.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/demo/seed
```

**Response (`201 Created`)**
```json
{
  "data": {
    "projects": ["web-app", "data-pipeline", "ml-experiments"],
    "entriesCreated": 271,
    "budgetsCreated": 3,
    "savingsCreated": 3,
    "openAlerts": 4
  }
}
```

### `DELETE /demo/reset`
Removes only `source: 'demo'` records while preserving all manual/CSV entries, projects, budgets, alerts, and savings.

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/demo/reset
```

### CLI Seed Script (`npm run seed`)
From `server/`, run `npm run seed` (`node scripts/seed.js`) to connect with `MONGODB_URI` from `server/.env`, idempotently create a demo workspace plus local demo accounts (`demo@costline.local` / `Demo@12345` as `admin`, and `member@costline.local` / `Member@12345` as `member`), and run the same `seedDemoData` service function used by `POST /demo/seed`.

- **Local demos only**: Demo passwords (`Demo@12345`, `Member@12345`) are strictly for local development/demos. The script refuses to run when `NODE_ENV=production`.
- **Idempotent**: Re-running clears and recreates only `source: 'demo'` records for the demo workspace without duplicating users or deleting manual records.

---

## Workspace Settings

### `GET /workspace/settings`
Returns the current workspace's configurable spike alert thresholds (in decimal INR rupees for `spikeAlertMinimumAmount`). Accessible to any logged-in user (`admin` or `member`).

```bash
curl -i -b cookies.txt http://localhost:5000/api/v1/workspace/settings
```

**Response (`200 OK`)**
```json
{
  "data": {
    "spikeAlertMultiplier": 2,
    "spikeAlertMinimumAmount": 1847.85
  }
}
```

### `PATCH /workspace/settings`
Updates the current workspace's spike alert rule (`Admin` only; `member` receives `403 FORBIDDEN`). Both fields are optional, at least one is required, and an omitted field keeps its stored value:
- `spikeAlertMultiplier`: number between `1` and `20` (decimals allowed)
- `spikeAlertMinimumAmount`: number `>= 0` in INR rupees (max 2 decimal places; stored internally as integer paise)

```bash
curl -i -b cookies.txt -X PATCH http://localhost:5000/api/v1/workspace/settings \
  -H "Content-Type: application/json" \
  -d '{ "spikeAlertMultiplier": 2.5, "spikeAlertMinimumAmount": 1000 }'
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `422 VALIDATION_ERROR`.
