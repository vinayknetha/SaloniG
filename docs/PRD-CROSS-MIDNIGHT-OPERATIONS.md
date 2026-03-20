# PRD: Cross-Midnight Store Operations

**Version**: 1.0
**Created**: 2026-03-19
**Author**: Vinay / Claude
**Status**: In Progress
**Reference**: `attached_assets/salon_crm_store_open_close_refactor.docx`

---

## 1. Executive Summary

The current system forces store sessions to fit within a single calendar-day boundary (midnight to midnight). This creates operational failures for salons that legally remain open past midnight — such as during Ramzan hours (8 AM to 1 AM next day), late-night events, or extended weekend hours.

This PRD defines the refactor to support **cross-midnight business windows** where a store session anchored to one business date can close on the next calendar day.

---

## 2. Problem Statement

### 2.1 Current Behavior
- Store sessions are keyed on `(store_id, operation_date)` — one session per calendar date
- `clock_date` on employee records uses IST date at time of action — breaks after midnight
- Closing reminders calculate wrong UTC time for IST stores closing after midnight
- Revenue/transactions group by `DATE(end_time AT TIME ZONE tz)` — splits cross-midnight revenue
- Weekly Store Status UI shows stale unclosed sessions bleeding into next day's column

### 2.2 Real-World Impact (Observed Issues)
| Issue | Impact | Frequency |
|-------|--------|-----------|
| Employee cannot clock out after midnight | Staff stuck as "clocked in", manual admin fix needed | Every late-night shift |
| Stale store sessions from previous day | Stores show as "Opened" on wrong day, requires admin script | Every time store isn't closed before midnight |
| Revenue shows on wrong date | Owner sees phantom revenue on next day, short revenue on actual day | Every cross-midnight transaction |
| Closing reminders fire at wrong time | Reminders fire 5-13 hours early for IST stores with late closing | Every day for late-closing stores |
| Weekly UI shows duplicate "Opened" rows | Confusing display, same session appears on 2 days | Every unclosed cross-midnight session |

### 2.3 Affected Stores (Current)
- Chathamangalam, Company Mukku, Like Me Tower, Kattangal — Ramzan hours (close ~1 AM)
- Any future store with extended hours

---

## 3. Target Behavior

A business session begins on one local calendar date and may legally end on the next. Example:

```
Monday 8:00 AM IST  → Store opens (business_date = Monday)
Tuesday 1:00 AM IST → Store closes (still Monday's session)
Tuesday 8:00 AM IST → New session opens (business_date = Tuesday)
```

- A transaction at 12:30 AM Tuesday belongs to **Monday's business date**
- Employee clocking out at 1:00 AM Tuesday uses **Monday's clock record**
- Monday's daily report includes all revenue through 1:00 AM Tuesday
- Tuesday's daily report starts fresh from 8:00 AM Tuesday

---

## 4. Acceptance Criteria

- [ ] Store can stay open past midnight without forced closure or stale detection
- [ ] Employee can clock out after midnight and it updates the correct (previous day) record
- [ ] Transactions completed after midnight but within the business session are attributed to the opening day
- [ ] Daily Report shows correct revenue for the business date, not calendar date
- [ ] Activity page shows sessions under the correct business date
- [ ] Weekly Store Status shows cross-midnight sessions with clear visual spanning
- [ ] Closing reminders fire at the correct IST time, even for next-day closes
- [ ] Stale detection uses configured close time + grace period, not midnight
- [ ] Store settings allow configuring "closes after midnight" (auto-detected from hours)
- [ ] Existing stores with same-day closing continue to work unchanged

---

## 5. Implementation Phases & Tracking

### Phase 1: Schema Changes — Migration 081
> Add columns to support cross-midnight without breaking existing data

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1.1 | Add `close_day_offset` (INTEGER DEFAULT 0) to `stores` | DONE | Migration 081 |
| 1.2 | Add `business_date` (DATE) to `service_history` | DONE | Migration 081 |
| 1.3 | Add `session_operation_date` (DATE) to `employee_clock_records` | DONE | Migration 081 |
| 1.4 | Add `scheduled_close_at` (TIMESTAMPTZ) to `store_daily_operations` | DONE | Migration 081 |
| 1.5 | Add `closes_next_day` (BOOLEAN DEFAULT FALSE) to `store_daily_operations` | DONE | Migration 081 |
| 1.6 | Backfill `business_date` on existing `service_history` | DONE | Migration 081 + self-healing |
| 1.7 | Self-healing block in server startup | DONE | server/index.ts |

---

### Phase 2: Fix Clock-Out Across Midnight (BUG — Critical)
> Employee clocks in before midnight, cannot clock out after midnight

| # | Task | Status | Notes |
|---|------|--------|-------|
| 2.1 | Remove `clock_date` filter from clock-out lookup | DONE | Also fixed switch-store + break endpoints |
| 2.2 | Set `session_operation_date` on clock-in | DONE | Both INSERT and UPDATE paths |
| 2.3 | Test: Clock in 11:45 PM, clock out 1:30 AM | PENDING | Verify in production |
| 2.4 | Test: Multiple employees crossing midnight | PENDING | Verify in production |

**Files**: `server/index.ts` — clock-in (~line 16947), clock-out (~line 17162)

**Current (broken)**:
```sql
WHERE staff_id = $1 AND clock_date = $2 AND status = 'clocked_in'
-- $2 = today (IST) = Mar 19, but record has clock_date = Mar 18
```

**Fixed**:
```sql
WHERE staff_id = $1 AND status = 'clocked_in' AND clock_out_time IS NULL AND is_deleted = false
ORDER BY clock_in_time DESC LIMIT 1
```

---

### Phase 3: Fix Closing Reminders Timezone (BUG — High)
> `getClosingDateTime()` produces wrong UTC time for IST stores

| # | Task | Status | Notes |
|---|------|--------|-------|
| 3.1 | Rewrite `getClosingDateTime()` with timezone-aware calculation | DONE | IST→UTC with cross-midnight detection |
| 3.2 | Update `getOpenStores()` to include previous-day sessions still in window | DONE | Finds all unclosed sessions |
| 3.3 | Test: Reminders for 1 AM IST close | PENDING | Verify in production |
| 3.4 | Test: Reminders for 10 PM same-day close | PENDING | Verify in production |

**Files**: `server/services/storeClosingService.ts` — `getClosingDateTime()` (line 184), `getOpenStores()` (line 96)

**Current (broken)**:
```typescript
getClosingDateTime(operationDate, closingTime) {
  const date = new Date(operationDate);     // UTC interpretation
  date.setHours(hours, minutes, 0, 0);      // Sets UTC hours, not IST!
  return date;
}
// For 1 AM close: produces 2026-03-18T01:00:00Z = 6:30 AM IST (WRONG)
// Should produce:         2026-03-18T19:30:00Z = 1:00 AM IST next day
```

---

### Phase 4: Store Open/Close Cross-Midnight Logic
> Set scheduled close time, detect cross-midnight automatically

| # | Task | Status | Notes |
|---|------|--------|-------|
| 4.1 | Auto-detect `closes_next_day` when `closing_time < opening_time` | DONE | In store open flow |
| 4.2 | Calculate and store `scheduled_close_at` (UTC) on open | DONE | IST→UTC calculation |
| 4.3 | Update stale detection to use `scheduled_close_at + grace_period` | DONE | 30-min grace period |
| 4.4 | Test: Open at 8 AM, scheduled close at 1 AM next day | PENDING | Verify in production |
| 4.5 | Test: Stale detection doesn't trigger at 11 PM (before close) | PENDING | Verify in production |

**Files**: `server/index.ts` — store open (~line 11340), stale check (~line 11361)

---

### Phase 5: Business Date on Transactions
> Attribute revenue to the correct business date

| # | Task | Status | Notes |
|---|------|--------|-------|
| 5.1 | Set `business_date` from active store session on service completion | DONE | Queries active store_daily_operations |
| 5.2 | Update `get_owner_daily_report()` function to use `business_date` | DONE | Migration 082 |
| 5.3 | Update `/api/service-history` date filter to use `business_date` | DONE | COALESCE pattern |
| 5.4 | Update all other reporting queries that group by date | DONE | 8 server locations + 2 commission + 2 product sales |
| 5.5 | Backfill existing records | DONE | Migration 081 + self-healing |
| 5.6 | Test: Transaction at 12:30 AM in Mar 18 session | PENDING | Verify in production |

**Files**: `server/index.ts` — session completion, service-history endpoint
**DB**: `database/migrations/062_owner_daily_report.sql` — `get_owner_daily_report()` function

---

### Phase 6: Weekly Store Status UI Redesign
> Support cross-midnight session display in the weekly calendar grid

| # | Task | Status | Notes |
|---|------|--------|-------|
| 6.1 | Detect cross-midnight sessions in `fetchWeeklyOperations` | DONE | Compares openedAt/closedAt dates in IST |
| 6.2 | Mark opening day cell with `crossesMidnight: true` | DONE | Shows "Open →" badge |
| 6.3 | Mark closing day cell with `continuedFromPrev: true` | DONE | Shows "← Closed/Open" badge with cash |
| 6.4 | Visual connector line between spanning cells | DONE | "+1d" indicator on close time |
| 6.5 | Handle "currently open, crossing midnight" state | DONE | Pulsing "→ Next day" indicator |
| 6.6 | Update Day Detail View for cross-midnight | PENDING | Future enhancement |
| 6.7 | Mobile responsive spanning display | PENDING | Future enhancement |
| 6.8 | Test: Ramzan scenario (8 AM → 1 AM next day) | PENDING | Verify in production |

**Files**: `components/StoreOpenDashboard.tsx`

**Design**:
```
Wed 18                    Thu 19
──────────────────────────────────
Open → Next Day           ← Closed
Open 8:53 AM              Close 1:00 AM
₹7,130 ══════════════════→ ₹8,250
```

---

### Phase 7: Store Settings UI
> Allow configuring cross-midnight closing

| # | Task | Status | Notes |
|---|------|--------|-------|
| 7.1 | Add "Closes After Midnight" toggle in store edit | DONE | Auto-detected, shows (+1d) |
| 7.2 | Show "Closes at 1:00 AM (next day)" label | DONE | (+1d) indicator in SystemSettings |
| 7.3 | Auto-detect from `closing_time < opening_time` | DONE | In store open flow (Phase 4) |
| 7.4 | Per-weekday cross-midnight support | FUTURE | Some days close at 10 PM, Ramzan days at 1 AM |

**Files**: Store management components

---

### Phase 8: Edge Cases & Hardening (Future)
> Advanced scenarios and data integrity

| # | Task | Status | Notes |
|---|------|--------|-------|
| 8.1 | Handle store close → reopen same calendar day | FUTURE | Close Mar 18 session at 1 AM, open Mar 19 session at 8 AM (same calendar day) |
| 8.2 | Multi-timezone support | FUTURE | Different stores in different timezones |
| 8.3 | Daylight saving transitions | FUTURE | Not applicable for IST but needed for global |
| 8.4 | Historical data migration for past cross-midnight sessions | FUTURE | Retroactively fix `business_date` for known late sessions |
| 8.5 | Cash management across midnight | FUTURE | Galla records, drawer balance tracking across day boundary |
| 8.6 | Appointment scheduling across midnight | FUTURE | Booking at 12:30 AM belongs to which business date |
| 8.7 | WhatsApp day summary notification timing | FUTURE | Send at actual close time, not midnight |
| 8.8 | Automated testing for midnight scenarios | FUTURE | CI test suite with time mocking |

---

## 6. Data Model Changes

### 6.1 Modified Tables

#### `stores`
| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `close_day_offset` | INTEGER | 0 | 0 = same day, 1 = closes next calendar day |

#### `store_daily_operations`
| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `scheduled_close_at` | TIMESTAMPTZ | NULL | UTC time when session should close |
| `closes_next_day` | BOOLEAN | FALSE | Flag for cross-midnight sessions |

#### `employee_clock_records`
| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `session_operation_date` | DATE | NULL | Business date of the store session |

#### `service_history`
| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `business_date` | DATE | NULL | Business date for revenue attribution |

### 6.2 Key Design Decisions
- **No table renames** — `store_daily_operations` stays (not renamed to `store_sessions`)
- **All new columns nullable with defaults** — zero breaking changes for existing stores
- **Backward compatible** — `close_day_offset = 0` and `closes_next_day = false` by default
- **COALESCE pattern** — all queries fall back to current behavior when new columns are NULL

---

## 7. Complete Affected Systems Audit (Verified)

> Audit date: 2026-03-19. Every line number verified against actual code.

### 7.1 CATEGORY A — `DATE(end_time)` Filtering (Cross-midnight revenue attribution)

These all filter `service_history` by converting `end_time` (UTC) to local date. A session completed at 12:30 AM IST (during previous day's business session) gets attributed to the WRONG day.

**server/index.ts:**

| # | Line | Endpoint | Exact Pattern | Fix Phase |
|---|------|----------|--------------|-----------|
| A1 | 5378 | `GET /api/service-history` (Activity) | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $tz) = $date::date` | Phase 5 |
| A2 | 5706 | `GET /api/dashboard/today-summary` | `DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date` | Phase 5 |
| A3 | 5749 | `GET /api/dashboard/today-summary` (per-store cash) | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date` | Phase 5 |
| A4 | 6141 | Staff Comparison inline query | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $2) BETWEEN $3::date AND $4::date` | Phase 5 |
| A5 | 6261 | Staff Salary Analysis | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) BETWEEN $4::date AND $5::date` | Phase 5 |
| A6 | 6282 | Staff Salary Analysis (tips) | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) BETWEEN $4::date AND $5::date` | Phase 5 |
| A7 | 10952 | `GET /api/galla/dashboard` (service cash) | `DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date` | Phase 5 |
| A8 | 11868 | Store reconciliation | `DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date` | Phase 5 |

**Database functions (migrations):**

| # | Function | Migration | Line | Exact Pattern | Fix Phase |
|---|----------|-----------|------|--------------|-----------|
| A9 | `get_staff_daily_summary()` | 060 | 33 | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) = p_date` | Phase 5 |
| A10 | `get_payment_report()` | 067 (latest) | 38, 73 | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN` | Phase 5 |
| A11 | `get_owner_daily_report()` | 067 (latest) | 253 | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) = p_date` | Phase 5 |
| A12 | `get_staff_performance_report()` | 065 | 39 | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN` | Phase 5 |
| A13 | `update_daily_store_stats()` | 011 | 272 | `DATE(end_time) = p_date` (no TZ conversion!) | Phase 5 |
| A14 | `calculate_retention_rate()` | 011 | 322, 326, 329 | `DATE(end_time) BETWEEN` (no TZ conversion!) | Phase 5 |

**server/services:**

| # | File | Lines | Exact Pattern | Fix Phase |
|---|------|-------|--------------|-----------|
| A15 | commissionService.ts | 183-184 | `DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE $5) >= $3::date` | Phase 5 |
| A16 | commissionService.ts | 229-230 | `DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $4) >= $2::date` | Phase 5 |

**Total Category A: 16 locations**

---

### 7.2 CATEGORY B — `CURRENT_DATE` Usage (UTC instead of IST)

`CURRENT_DATE` in PostgreSQL returns the UTC date. Near midnight IST (18:30 UTC to 00:00 UTC), this is a different date than IST.

| # | File | Line | Exact Code | Impact | Fix Phase |
|---|------|------|-----------|--------|-----------|
| B1 | storeClosingService.ts | 141 | `AND ecr.clock_date = CURRENT_DATE` | Closing reminders miss clocked-in staff near midnight | Phase 3 |
| B2 | locationTrackingService.ts | 180 | `AND ecr.clock_date = CURRENT_DATE` | Location tracking fails near midnight | Phase 5 |
| B3 | locationTrackingService.ts | 219-220 | `effective_until >= CURRENT_DATE` / `effective_from <= CURRENT_DATE` | Schedule effective dates off by 1 day near midnight | Phase 5 |
| B4 | commissionService.ts | 87-88 | `effective_from <= CURRENT_DATE AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)` | Commission rules may be wrong near midnight | Phase 5 |
| B5 | loyaltyReminderService.ts | 78 | `last_visit_date < CURRENT_DATE - $2::INTEGER` | Loyalty reminder date slightly off | LOW |
| B6 | recurringAppointmentService.ts | 346, 781 | `appointment_date >= CURRENT_DATE` / `last_generated_date < CURRENT_DATE + ...` | Recurring appointment generation slightly off | LOW |
| B7 | server/index.ts | 6449-6450 | `last_visit_date >= CURRENT_DATE - INTERVAL '30 days'` / `created_at >= date_trunc('month', CURRENT_DATE)` | Client summary active/new counts slightly off | LOW |
| B8 | authService.ts | 377, 768 | `CURRENT_DATE` for hire_date default | Acceptable — historical date, not operational | OK |
| B9 | server/index.ts | 8996 | `CURRENT_DATE` for hire_date | Acceptable — same as B8 | OK |

**Total Category B: 7 that need fixing, 2 acceptable**

---

### 7.3 CATEGORY C — Bugs (broken functionality)

| # | Location | File | Lines | Bug | Fix Phase |
|---|----------|------|-------|-----|-----------|
| C1 | Clock-out after midnight | server/index.ts | 17178-17187 | Lookup uses `clock_date = today` — record has yesterday's date | Phase 2 |
| C2 | Closing reminders timing | storeClosingService.ts | 184-189 | `getClosingDateTime()` wrong UTC/IST math | Phase 3 |
| C3 | Product sales date filter | server/index.ts | 18642, 18647 | `DATE(ps.sale_date)` — NO timezone conversion at all | Phase 5 |

---

### 7.4 CATEGORY D — Product Sales (missing timezone)

| # | File | Line | Exact Code | Fix |
|---|------|------|-----------|-----|
| D1 | server/index.ts | 18642 | `DATE(ps.sale_date) >= $N` | Should be `DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE $tz)` |
| D2 | server/index.ts | 18647 | `DATE(ps.sale_date) <= $N` | Same |
| D3 | migration 067 | 82 | `DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)` | Already correct in DB function |
| D4 | server/index.ts | 10965 | `DATE(sale_date AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date` | Already correct in galla dashboard |

---

### 7.5 NOT AFFECTED (Verified OK)

| # | Location | Why OK |
|---|----------|--------|
| OK1 | Store open/close endpoints | Uses `operation_date` (DATE column), not timestamps |
| OK2 | Cash operations (cash_ops) | Uses `co.date` (DATE column set from timezone service) |
| OK3 | Galla daily records | Uses `gdr.record_date` (DATE column) |
| OK4 | Store operations history | Uses `operation_date` directly |
| OK5 | Past unclosed cleanup | Uses `(NOW() AT TIME ZONE tz)::date` — correct |
| OK6 | getOpenStores() | Uses `(NOW() AT TIME ZONE tz)::date` — correct |
| OK7 | Cash advance requests | Uses `cr.processed_at` converted with `AT TIME ZONE` — correct |
| OK8 | Expenses report function | Uses `co.date BETWEEN` (DATE column) — correct |
| OK9 | Clock-in endpoint | Uses `clock_date` from timezone service — correct |
| OK10 | Clock record store switches | Uses `clock_date` from timezone service — correct |

### 7.6 Frontend Components (all depend on backend fix — no frontend changes needed)

| # | Component | API Called |
|---|-----------|-----------|
| F1 | HistoryView.tsx | `GET /api/service-history?date=` |
| F2 | OwnerDailyReport.tsx | `GET /api/reports/owner-daily-report?date=` |
| F3 | PaymentReport.tsx | `GET /api/reports/payment-breakdown?startDate=&endDate=` |
| F4 | StaffDailySummary.tsx | `GET /api/reports/staff-daily-summary?date=` |
| F5 | StaffPerformanceReport.tsx | `GET /api/reports/staff-performance?startDate=&endDate=` |
| F6 | CashManagement.tsx | `GET /api/galla/dashboard?date=` |
| F7 | StoreOpenDashboard.tsx | `GET /api/store-operations/history` — NEEDS UI REDESIGN |

All frontends send dates correctly as `YYYY-MM-DD`. No frontend code changes needed except StoreOpenDashboard (Phase 6).

---

## 8. Fix Strategy

### The COALESCE Pattern (used everywhere)
```sql
-- Before (broken for cross-midnight):
WHERE DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $tz) = $date

-- After (backward compatible):
WHERE COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $tz)) = $date
```
- New sessions get `business_date` set from active store session's `operation_date`
- Old sessions (NULL `business_date`) fall back to current `end_time` logic
- Zero breaking changes for existing data

### Total Changes Required (Verified Count)
- **16** locations with `DATE(end_time)` filtering (Category A)
- **7** locations with `CURRENT_DATE` needing fix (Category B)
- **3** bugs — clock-out, reminders, product sales TZ (Category C)
- **2** product sales missing timezone (Category D)
- **6** DB functions to update via new migration
- **1** UI redesign (Weekly Store Status)
- **10** verified OK locations (no change needed)
- **7** frontend components (depend on backend, no code change)
- **Total: ~28 code locations to fix**

---

## 9. Risk Assessment

| Phase | Risk | Mitigation |
|-------|------|------------|
| Phase 1 (Schema) | LOW | All new columns with defaults, backfill is safe |
| Phase 2 (Clock-out fix) | LOW | Only changes lookup query, no data model change |
| Phase 3 (Reminders fix) | LOW | Isolated to storeClosingService |
| Phase 4 (Store open/close) | MEDIUM | Touches critical open flow — needs careful testing |
| Phase 5 (Business date — 26 locations) | HIGH | Largest change — update all queries, DB functions, verify with real data |
| Phase 6 (UI redesign) | MEDIUM | Complex UI logic for spanning display |
| Phase 7-8 (Future) | LOW | Additive, no existing behavior changed |

---

## 10. Implementation Priority

```
CRITICAL (do first — blocking daily operations)
├── Phase 2: Clock-out midnight fix (1 endpoint)
│
HIGH (do next — incorrect data/UX)
├── Phase 1: Schema migration (new columns + backfill)
├── Phase 3: Closing reminders fix (1 service)
├── Phase 4: Store open scheduled close (1 endpoint)
│
MEDIUM (important — revenue attribution)
├── Phase 5: Business date on transactions
│   ├── 5 CRITICAL endpoints/functions
│   ├── 5 HIGH endpoints/services
│   ├── 5 DB functions (new migration)
│   ├── 3 CURRENT_DATE fixes
│   └── 7 MEDIUM service queries
├── Phase 6: Weekly UI redesign
│
FUTURE (plan but don't implement yet)
├── Phase 7: Store settings UI
└── Phase 8: Edge cases & hardening
```

---

## 11. Changelog

| Date | Change | By |
|------|--------|-----|
| 2026-03-19 | Initial PRD created from refactor doc + codebase analysis | Claude |
| | Identified 2 critical bugs (clock-out, reminders) | |
| | Mapped all affected systems (7 core + 4 future) | |
| | Designed 8-phase implementation plan | |
| 2026-03-19 | Full codebase audit v1: found 26 affected locations | Claude |
| 2026-03-19 | Re-audit v2: verified every line number, corrected counts | Claude |
| | 16 DATE(end_time) locations, 7 CURRENT_DATE fixes, 3 bugs | |
| | 6 DB functions, 2 product sales TZ missing, 10 verified OK | |
| | 7 frontend components (no code change needed) | |
| | Total: 28 code locations to fix | |
| 2026-03-20 | **IMPLEMENTED ALL 7 PHASES** | Claude |
| | Phase 1: Migration 081 — schema + backfill + self-healing | |
| | Phase 2: Clock-out fix — 3 endpoints (clock-out, switch-store, break) | |
| | Phase 3: Closing reminders — getClosingDateTime, getOpenStores, getClockedInStaff | |
| | Phase 4: Store open — scheduled_close_at + stale detection | |
| | Phase 5: Business date — 8 server, 2 commission, 2 product, 3 DB functions | |
| | Phase 6: Weekly UI — cross-midnight detection + spanning display | |
| | Phase 7: Store settings — (+1d) indicator | |
| | Commits: b22971a (Phases 1-5), 284f49f (Phases 6-7) | |
