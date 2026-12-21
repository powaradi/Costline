# COSTLINE Antigravity Log

## TASK PW-2 — Self-Service Change Password (`POST /api/v1/auth/change-password`) · 2026-12-21

### Issue Found by User (Activity 5 Testing)
A member created with an auto-generated temporary password had no way to change their password inside the application — there was no `Change password` button, dialog/page, or backend endpoint.

### Root Cause
1. Backend (`server/src/routes/auth-routes.js`, `auth-controller.js`, `auth-service.js`, `auth-validators.js`) exposed only `/auth/register`, `/auth/login`, `/auth/logout`, and `/auth/me`, with no authenticated endpoint to verify a user's current password, rotate `passwordHash`, clear `mustChangePassword`, and revoke active tokens via `tokenVersion`.
2. Client (`client/src/components/layout/app-shell.jsx`, `client/src/features/auth/auth-context.jsx`) had only `Sign out` (and mock role toggle in mock mode) in the top-right account menu and no password-change modal.

### Files Changed
- `server/src/validators/auth-validators.js` — Added `changePasswordSchema` reusing `passwordSchema` and rejecting `newPassword === currentPassword` with `422`.
- `server/src/services/auth-service.js` — Added `changePassword(userId, ...)`: verifies `currentPassword` with `bcrypt.compare` (`400 INVALID_CURRENT_PASSWORD`, not `401`), hashes `newPassword` with `bcrypt.hash`, sets `mustChangePassword: false`, and increments `tokenVersion` atomically.
- `server/src/controllers/auth-controller.js` — Added `changePassword` returning `200`, setting `Cache-Control: no-store`, clearing the `token` cookie via `getClearCookieOptions()`, and returning `{ data: { message: 'Password changed. Please log in again.' } }`.
- `server/src/middleware/rate-limiter.js` & `server/src/routes/auth-routes.js` — Added dedicated `changePasswordRateLimiter` (10 req/min/IP) and registered `POST /api/v1/auth/change-password` behind `changePasswordRateLimiter`, `requireAuth`, and `validate(changePasswordSchema)`.
- `client/src/features/auth/password-schema.js` & `client/src/pages/register-page.jsx` — Extracted shared `clientPasswordSchema` and `PASSWORD_RULES_HINT` reused by registration and password change.
- `client/src/features/auth/auth-context.jsx` — Exposed `changePassword`, `clearAuthSession`, `resetChangePasswordState`, and `isChangingPassword`.
- `client/src/components/auth/change-password-modal.jsx` — Added `ChangePasswordModal` (Current, New, Confirm new password fields with Show/Hide toggles, password guidance, mismatch check, loading state, `400 INVALID_CURRENT_PASSWORD` field error without logout, clearing form/mutation state on close and unmount, and redirect to `/login` with toast + status banner `'Password changed. Please log in again.'`).
- `client/src/components/layout/app-shell.jsx` & `client/src/pages/login-page.jsx` — Added `Change password` menu item in the account dropdown for both `admin` and `member`, plus `/login` status banner for `location.state?.message`.
- `server/tests/auth.test.js` & `client/tests/auth.test.jsx` — Added backend and frontend test coverage for PW-2 (plus deterministic `findByLabelText` wait in `client/tests/c3-pages.test.jsx`).
- `docs/API.md` & `docs/ANTIGRAVITY_LOG.md` — Documented `POST /auth/change-password` and recorded this entry without modifying `docs/CODE0_LOG.md`.

### Security Notes
- Endpoint requires authentication (`requireAuth`) and operates strictly on `req.user.id` (never accepts a user ID in body or params).
- Returns `400 INVALID_CURRENT_PASSWORD` (not `401`) on a wrong current password so an authenticated user is not inadvertently logged out by the Axios `401` interceptor.
- Increments `tokenVersion` atomically on success, invalidating every issued JWT (including other active sessions/devices), clears the auth cookie, and sends `Cache-Control: no-store`.
- Protected by its own 10 req/min rate limiter (`changePasswordRateLimiter`), CSRF origin guard, and `morgan('dev')` does not log request or response bodies.
- Password values are never written to `localStorage`, `sessionStorage`, URL params, `console`, or persisted query cache, and `changePasswordMutation.reset()` + RHF `reset()` clear memory on close/unmount.

### Tests & Results
- **Before changes:**
  - Server (`cd server && npm test`): **12 suites, 61 tests passed** (0 failures).
  - Client (`cd client && npm test`): **4 files, 25 tests passed** (0 failures).
- **After changes:**
  - Server (`cd server && npm run lint && npm test`): ESLint `0` errors; **12 suites, 63 tests passed** (0 failures; added full `/auth/change-password` success/error/revocation/`mustChangePassword`/no-hash test and rate-limit test).
  - Client (`cd client && npm run lint && npm test && npm run build`): ESLint `0` errors; **4 files, 26 tests passed** (0 failures); Vite build succeeded (`dist/assets/index-gnFJFmFR.js 934.73 kB`).

### Remaining Limitations
- `mustChangePassword` is cleared on a successful password change, **but forced first-login password rotation and route restrictions while `mustChangePassword === true` are intentionally not built yet** (the Activity 5 finding on first-use enforcement remains open for future work).
- Self-service "forgot password" email reset is not implemented.
