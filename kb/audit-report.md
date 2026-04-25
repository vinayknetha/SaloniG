# Full Audit Report — SaloniG

**Date**: 2026-03-23
**Scope**: Full (Backend + Frontend + Database + Testing/DevOps)

## Overall Health Score: 4/10

The application has solid business domain coverage and a working deployment pipeline, but critical security gaps (no authentication middleware), a monolithic backend (21,337 lines in one file), effectively worthless API tests (all mocked), and numerous timezone bugs make this codebase high-risk for production use.

---

## Critical Issues (P0)

| # | Category | Issue | File | Lines |
|---|----------|-------|------|-------|
| 1 | Security | **No authentication middleware on ANY route** — userId trusted from request body/query. Every endpoint is publicly accessible. | `server/index.ts` | All routes |
| 2 | Security | SuperAdmin impersonation accepts `superAdminUserId` from request body — any caller can impersonate | `server/index.ts` | 4394, 4542 |
| 3 | Security | All `/api/superadmin/*` and `/api/tenants/*` routes completely unprotected | `server/index.ts` | Multiple |
| 4 | Security | Passwords, reset tokens, temp passwords logged to console in plaintext | `server/index.ts` | 1203, 1826, 2000, 2313 |
| 5 | Security | SQL injection via template literal interpolation in expenses hierarchy | `server/index.ts` | 6963–7028 |
| 6 | Security | Debug endpoint `/api/test-db` exposes internal error details, unauthenticated | `server/index.ts` | 977–981 |
| 7 | Database | Retention analytics queries reference non-existent columns (`completed_at`, `session_id`) — runtime crash | `server/index.ts` | ~16778 |
| 8 | Database | Duplicate migration numbers (009, 033, 052) — one of each pair may be skipped | `database/migrations/` | — |
| 9 | Architecture | Connection leak risk in `POST /api/staff` — manual `client.release()` before `BEGIN` without `try/finally` | `server/index.ts` | 9820–9857 |

---

## High Issues (P1)

| # | Category | Issue | File | Lines |
|---|----------|-------|------|-------|
| 10 | Security | IDOR — profile read/write/password-change accept `userId` from client | `server/index.ts` | 1563, 1630, 1726 |
| 11 | Security | `authLimiter` defined but never applied — login brute-force unthrottled | `server/middleware/rateLimiter.ts` | 46–58 |
| 12 | Security | No account lockout after failed login attempts | `server/services/authService.ts` | 132–137 |
| 13 | Security | Invitation tokens stored plaintext in DB (unlike hashed reset tokens) | `server/services/authService.ts` | 584 |
| 14 | Security | TLS cert verification disabled for Neon DB (`rejectUnauthorized: false`) | `server/index.ts` | 266 |
| 15 | Security | CORS allows all origins when `NODE_ENV !== 'production'` | `server/middleware/corsConfig.ts` | 33–35 |
| 16 | Timezone | `new Date().toISOString().split('T')[0]` used as business date in ~15 places — breaks near midnight IST | `server/index.ts` | 13249, 11928, 18654, 18700 |
| 17 | Timezone | Break start/end filter by UTC `clock_date` — misses overnight shifts (fixed in legacy endpoint but not new ones) | `server/index.ts` | 18654, 18700 |
| 18 | Business Logic | Loyalty points earn/redeem not atomic — race condition loses points on concurrent requests | `server/index.ts` | 20419–20529 |
| 19 | Business Logic | Race condition on concurrent store open — check-then-insert without transaction | `server/index.ts` | 4199–4214 |
| 20 | Architecture | `server/index.ts` is 21,337 lines with 394 routes — unmaintainable monolith | `server/index.ts` | — |
| 21 | Architecture | 541 raw `res.json()` calls bypass standardized response helpers | `server/index.ts` | — |
| 22 | Architecture | `asyncHandler` defined but never used — inconsistent error handling | `server/middleware/errorHandler.ts` | 117 |
| 23 | Performance | N+1 queries in expenses hierarchy (1 query per category) | `server/index.ts` | 6980–7006 |
| 24 | Performance | N+1 queries in campaign send (1 INSERT per recipient) | `server/index.ts` | 3882–3895 |
| 25 | Database | Missing composite index `(store_id, business_date)` on `service_history` — most queried pattern | migrations/ | — |
| 26 | Database | Pool configured with no `max`, `idleTimeout`, or `connectionTimeout` | `server/index.ts` | 264–268 |
| 27 | Database | `uq_staff_clock_date` constraint replacement is conditional — may leave table unconstrained | `036_multi_store_work.sql` | — |
| 28 | Database | No data retention for `audit_logs`, `notification_logs`, `employee_location_tracking` — unbounded growth | migrations/ | — |
| 29 | Frontend | Stale closure bug in `StoreOpenDashboard.tsx` — `fetchWeeklyOperations` uses captured stale values | `StoreOpenDashboard.tsx` | 467–471 |
| 30 | Frontend | `HistoryView.tsx` — `localHistory` array prop in useEffect deps causes infinite refetch loop | `HistoryView.tsx` | 91 |
| 31 | Frontend | `alert()` / `window.confirm()` used in 7+ components instead of toast system | Multiple | — |
| 32 | Frontend | No `htmlFor`/`id` pairing on form inputs — screen readers cannot associate labels | `StaffManagement.tsx`, `StoreManagement.tsx` | — |
| 33 | Testing | API tests (22 files) mock `global.fetch` — test mock behavior, not actual server logic | `tests/api/` | All |
| 34 | Testing | No test step in CI pipeline — tests never gate merges | `.github/workflows/ci-cd.yml` | — |
| 35 | DevOps | `GEMINI_API_KEY` embedded in client bundle via Vite `define` — visible to anyone | `vite.config.ts` | — |
| 36 | DevOps | DB migrations auto-run on every push to main — no staging gate or approval | `deploy-backend.yml` | — |

---

## Medium Issues (P2)

| # | Category | Issue | File |
|---|----------|-------|------|
| 37 | Security | Global 10MB JSON body limit on all endpoints | `server/index.ts:159` |
| 38 | Security | No Zod validation on product/vendor/receipt routes | `server/index.ts:19133+` |
| 39 | Security | `MAX_LIMIT=1000` on paginated endpoints — data exfiltration assist | `server/utils/pagination.ts:18` |
| 40 | Timezone | Loyalty reminder cron uses `CURRENT_DATE` (UTC) for IST business date | `loyaltyReminderService.ts:78` |
| 41 | Timezone | Loyalty cron fires at 10 AM UTC (3:30 PM IST) — likely unintended | `server/index.ts:21321` |
| 42 | Business Logic | `redemption_value = 0` causes divide-by-zero → unlimited point redemption | `server/index.ts:20522` |
| 43 | Business Logic | `points_per_rupee` used without null check → `NaN` written to DB | `server/index.ts:20412` |
| 44 | Business Logic | Auto-close sets `closed_at = opened_at + 12h` — arbitrary, skews records | `storeClosingService.ts:493` |
| 45 | Business Logic | No concurrency guard on per-minute crons — duplicate notifications possible | `server/index.ts:21286` |
| 46 | Database | `COALESCE(business_date, ...)` in WHERE clauses breaks index sargability | Report functions |
| 47 | Database | No CHECK constraints on monetary columns — negatives allowed | Multiple tables |
| 48 | Database | `service_history.id` is VARCHAR(100) not UUID — inconsistent with all other tables | `001_base_schema.sql` |
| 49 | Database | `cash_requests.request_date` is BIGINT not TIMESTAMP — breaks date consistency | `001_base_schema.sql` |
| 50 | Database | Startup self-healing DDL runs outside migration system, no transaction | `server/index.ts:275–450` |
| 51 | Frontend | Monolithic components: StaffManagement (2,797 lines), CashManagement (2,732 lines) | Multiple |
| 52 | Frontend | 161 `any` type usages across 48 files | Multiple |
| 53 | Frontend | Silent error swallowing in multiple catch blocks | `ActiveSessionView.tsx`, `CashManagement.tsx` |
| 54 | Frontend | Missing `useCallback` on handlers passed to memoized components | `ServicesCatalog.tsx` |
| 55 | Frontend | Duplicated local interface definitions that drift from `types.ts` | `StoreManagement.tsx`, `HistoryView.tsx` |
| 56 | DevOps | `strict: true` not enabled in `tsconfig.json` — no `strictNullChecks` | `tsconfig.json` |
| 57 | DevOps | 77 `tmp_*.cjs` debug scripts cluttering project root, not in `.gitignore` | Project root |
| 58 | DevOps | No structured logging — 482 raw `console.log/error` calls in server | `server/index.ts` |
| 59 | DevOps | `xlsx` package (v0.18.5, 2022) has known security advisories | `package.json` |

---

## What's Working Well

- **Service layer architecture** — `CommissionService`, `StoreClosingService`, `NotificationService`, `AuthService` etc. are well-structured with proper dependency injection via constructor
- **Response helpers** (`sendSuccess`, `sendBadRequest`, `sendInternalError`) are well-typed with generics — the design is right, just underadopted
- **Validation middleware** with Zod schemas applied on many write routes
- **TimezoneService** — centralized and correct where used; the pg type parser override is proper
- **Transaction patterns** where used are correct: `BEGIN → COMMIT → ROLLBACK` in `try/catch/finally`
- **Rate limiting infrastructure** exists and is applied to write routes
- **E2E tests** (Playwright) — 4 real browser test suites that exercise actual production behavior
- **Multi-environment deployment** — proper matrix strategy for QA and dev with separate credentials
- **Dockerfile** uses proper multi-stage build

---

## Quick Wins (<90min each)

1. [ ] Remove sensitive `console.log` statements (tokens, passwords) — 4 lines to delete
2. [ ] Apply `authLimiter` to login/forgot-password/passcode routes — 3 line changes
3. [ ] Remove or auth-gate `/api/test-db` endpoint — 1 line change
4. [ ] Add `tmp_*.cjs`, `tmp_*.json`, `tmp_*.txt`, `nul` to `.gitignore`
5. [ ] Fix `points_per_rupee` null check — add `|| 0` fallback
6. [ ] Fix `redemption_value` divide-by-zero guard
7. [ ] Replace UTC `new Date().toISOString().split('T')[0]` with `timezoneService.getBusinessDateAndNow()` in break start/end endpoints
8. [ ] Add `npm test -- --run` and `tsc --noEmit` to CI pipeline
9. [ ] Fix `HistoryView.tsx` infinite refetch — remove `localHistory` from useEffect deps or stabilize with `useMemo`
10. [ ] Replace `alert()`/`window.confirm()` with toast system in 7 files

---

## Epics (1 week+)

1. [ ] **Implement JWT Authentication** — Add bearer token middleware, derive `userId`/`businessId` from JWT claims, apply to all routes. Fixes P0-1 through P0-4 and P1-10.
2. [ ] **Split `server/index.ts` into domain routers** — Extract 394 routes into `routes/auth.ts`, `routes/staff.ts`, `routes/store-operations.ts`, etc. Move SQL into service classes.
3. [ ] **Rewrite API tests with `supertest`** — Replace all 22 mock-based test files with real integration tests against Express app instance (supertest is already a dev dependency).
4. [ ] **Frontend component decomposition** — Split StaffManagement, CashManagement, ActiveSessionView, StoreOpenDashboard into focused sub-components.
5. [ ] **Database optimization** — Add composite indexes, CHECK constraints, data retention policies, fix migration numbering.
6. [ ] **Enable TypeScript strict mode** — Turn on `strictNullChecks` incrementally, eliminate `any` usages.

---

## Feature Improvement Recommendations

### 1. Atomic Loyalty Points (Current: Race-prone read-modify-write)
**Current**: SELECT points → compute in JS → UPDATE with new value. Two concurrent requests lose points.
**Better**: Use `UPDATE client_profiles SET loyalty_points = loyalty_points + $1` for atomic increment. Use `SELECT FOR UPDATE` for redemptions. Wrap in a transaction.

### 2. Real-time Store Status (Current: Polling)
**Current**: Multiple components poll every 30s–2min independently (NotificationBell, StoreClosingBanner, StoreStatusWidget).
**Better**: Consolidate into a single WebSocket/SSE connection per client. Push store status changes server-side. Eliminates 3+ independent polling loops.

### 3. Bulk Operations for Campaigns (Current: N+1 inserts)
**Current**: One INSERT per recipient in a for-loop.
**Better**: Use `INSERT INTO ... SELECT` or `UNNEST` for bulk operations. For 1000 recipients, this is 1 query vs 1000.

### 4. Structured Error Responses (Current: Mixed formats)
**Current**: Some routes return `{ success, data }`, others return `{ error }`, others return bare arrays.
**Better**: Enforce `sendSuccess`/`sendBadRequest`/`sendInternalError` via an ESLint rule banning raw `res.json()`. This makes frontend error handling consistent and predictable.

### 5. Offline-First Cash Management
**Current**: Cash operations require connectivity. If network drops during store close, data can be lost.
**Better**: Implement optimistic local storage for cash entries with background sync. The galla/cash flow is the most critical business operation and should tolerate brief disconnections.

### 6. Migration Safety Gate
**Current**: Every push to main auto-runs migrations against the live database.
**Better**: Add a migration diff preview step in CI. Require manual approval for destructive migrations (DROP, DELETE, ALTER TYPE). Run migrations against a shadow DB first.

---

## Compliance Summary

| Area | P0 | P1 | P2 | Total |
|------|----|----|-----|-------|
| Security | 6 | 6 | 3 | 15 |
| Business Logic / Timezone | 0 | 4 | 5 | 9 |
| Architecture | 1 | 3 | 1 | 5 |
| Database | 2 | 4 | 5 | 11 |
| Frontend | 0 | 4 | 5 | 9 |
| Testing / DevOps | 0 | 3 | 4 | 7 |
| **Total** | **9** | **24** | **23** | **56** |
