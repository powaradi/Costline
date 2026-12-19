# Costline API Documentation (v1)

Base URL: `http://localhost:5000/api/v1`

## Conventions

- **Authentication**: JWT stored in an `httpOnly`, `sameSite=lax` cookie named `token` (7-day expiry).
- **Success Response**: `{ "data": ..., "meta": ... }` (`meta` included on paginated lists).
- **Error Response**: `{ "error": { "code": "...", "message": "...", "details": ... } }`.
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
Create a `member` user in the current workspace with a temporary password. If `password` is omitted, the server generates a random temporary password and returns `temporaryPassword` in `data`.

```bash
curl -i -b cookies.txt -X POST http://localhost:5000/api/v1/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Dev Member",
    "email": "dev@acme.in",
    "password": "TempPass1"
  }'
```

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
Delete a project in the current workspace. Requires `admin`. Checks `projectHasCosts` before deleting (returns `409 PROJECT_HAS_COSTS` once cost entries are implemented in B2).

```bash
curl -i -b cookies.txt -X DELETE http://localhost:5000/api/v1/projects/6610a1b2c3d4e5f600000010
```

**Responses**: `200 OK`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 PROJECT_HAS_COSTS`, `422 VALIDATION_ERROR`.
