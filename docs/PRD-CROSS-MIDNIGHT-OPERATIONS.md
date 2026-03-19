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
| 1.1 | Add `close_day_offset` (INTEGER DEFAULT 0) to `stores` | TODO | 0 = same day, 1 = next day |
| 1.2 | Add `business_date` (DATE) to `service_history` | TODO | For correct revenue attribution |
| 1.3 | Add `session_operation_date` (DATE) to `employee_clock_records` | TODO | Links clock record to store session |
| 1.4 | Add `scheduled_close_at` (TIMESTAMPTZ) to `store_daily_operations` | TODO | UTC time when session should close |
| 1.5 | Add `closes_next_day` (BOOLEAN DEFAULT FALSE) to `store_daily_operations` | TODO | Flag for cross-midnight sessions |
| 1.6 | Backfill `business_date` on existing `service_history` | TODO | `SET business_date = DATE(end_time AT TIME ZONE 'Asia/Kolkata')` |
| 1.7 | Self-healing block in server startup | TODO | Auto-create columns if missing |

---

### Phase 2: Fix Clock-Out Across Midnight (BUG — Critical)
> Employee clocks in before midnight, cannot clock out after midnight

| # | Task | Status | Notes |
|---|------|--------|-------|
| 2.1 | Remove `clock_date` filter from clock-out lookup | TODO | Use `staff_id + status='clocked_in' + clock_out_time IS NULL` |
| 2.2 | Set `session_operation_date` on clock-in | TODO | From active store session's `operation_date` |
| 2.3 | Test: Clock in 11:45 PM, clock out 1:30 AM | TODO | Verify record found and updated |
| 2.4 | Test: Multiple employees crossing midnight | TODO | Each finds their own record |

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
| 3.1 | Rewrite `getClosingDateTime()` with timezone-aware calculation | TODO | Use store timezone + close_day_offset |
| 3.2 | Update `getOpenStores()` to include previous-day sessions still in window | TODO | `OR (closes_next_day AND operation_date = yesterday)` |
| 3.3 | Test: Reminders for 1 AM IST close | TODO | Should fire at 12:45 AM IST, not 6:15 AM IST |
| 3.4 | Test: Reminders for 10 PM same-day close | TODO | Should still work as before |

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
| 4.1 | Auto-detect `closes_next_day` when `closing_time < opening_time` | TODO | In store open flow |
| 4.2 | Calculate and store `scheduled_close_at` (UTC) on open | TODO | `operation_date + closing_time + offset` in store TZ |
| 4.3 | Update stale detection to use `scheduled_close_at + grace_period` | TODO | Instead of `operation_date < today` |
| 4.4 | Test: Open at 8 AM, scheduled close at 1 AM next day | TODO | `scheduled_close_at = Mar 19 01:00 IST = Mar 18 19:30 UTC` |
| 4.5 | Test: Stale detection doesn't trigger at 11 PM (before close) | TODO | Only stale after 1 AM + 2h grace |

**Files**: `server/index.ts` — store open (~line 11340), stale check (~line 11361)

---

### Phase 5: Business Date on Transactions
> Attribute revenue to the correct business date

| # | Task | Status | Notes |
|---|------|--------|-------|
| 5.1 | Set `business_date` from active store session on service completion | TODO | Query active `store_daily_operations.operation_date` |
| 5.2 | Update `get_owner_daily_report()` function to use `business_date` | TODO | `COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE...))` |
| 5.3 | Update `/api/service-history` date filter to use `business_date` | TODO | Same COALESCE pattern |
| 5.4 | Update all other reporting queries that group by date | TODO | Sales report, expenses, staff advance |
| 5.5 | Backfill existing records | TODO | Migration sets `business_date` from `end_time` |
| 5.6 | Test: Transaction at 12:30 AM in Mar 18 session | TODO | Shows in Mar 18 report, not Mar 19 |

**Files**: `server/index.ts` — session completion, service-history endpoint
**DB**: `database/migrations/062_owner_daily_report.sql` — `get_owner_daily_report()` function

---

### Phase 6: Weekly Store Status UI Redesign
> Support cross-midnight session display in the weekly calendar grid

| # | Task | Status | Notes |
|---|------|--------|-------|
| 6.1 | Detect cross-midnight sessions in `fetchWeeklyOperations` | TODO | `closedAt` date != `openedAt` date |
| 6.2 | Mark opening day cell with `closesNextDay: true` | TODO | Show "Open → Next Day" badge |
| 6.3 | Mark closing day cell with `continuedFromPrevDay: true` | TODO | Show "← Closed" badge |
| 6.4 | Visual connector line between spanning cells | TODO | CSS border/gradient connecting the two days |
| 6.5 | Handle "currently open, crossing midnight" state | TODO | Pulsing "← Still open" on next day |
| 6.6 | Update Day Detail View for cross-midnight | TODO | Show business date, full duration, next-day indicator |
| 6.7 | Mobile responsive spanning display | TODO | Single card showing full session span |
| 6.8 | Test: Ramzan scenario (8 AM → 1 AM next day) | TODO | Correct display across both day columns |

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
| 7.1 | Add "Closes After Midnight" toggle in store edit | FUTURE | Auto-detected from hours |
| 7.2 | Show "Closes at 1:00 AM (next day)" label | FUTURE | Clear UX indicator |
| 7.3 | Auto-detect from `closing_time < opening_time` | FUTURE | Set `close_day_offset = 1` automatically |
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

## 7. Affected Systems Summary

| System | Impact | Fix Phase |
|--------|--------|-----------|
| Employee clock-in/out | Clock-out fails after midnight | Phase 2 |
| Store closing reminders | Fire at wrong time for late closes | Phase 3 |
| Store open/close flow | No scheduled close awareness | Phase 4 |
| Daily Report | Revenue on wrong date | Phase 5 |
| Activity page | Sessions on wrong date | Phase 5 |
| Sales Report | Revenue grouping wrong | Phase 5 |
| Weekly Store Status UI | Stale display, no spanning | Phase 6 |
| Store settings | No cross-midnight config | Phase 7 |
| Cash management / Galla | Drawer tracking across midnight | Phase 8 |
| Appointments | Booking date attribution | Phase 8 |
| WhatsApp notifications | Day summary timing | Phase 8 |

---

## 8. Risk Assessment

| Phase | Risk | Mitigation |
|-------|------|------------|
| Phase 1 (Schema) | LOW | All new columns with defaults, backfill is safe |
| Phase 2 (Clock-out fix) | LOW | Only changes lookup query, no data model change |
| Phase 3 (Reminders fix) | LOW | Isolated to storeClosingService |
| Phase 4 (Store open/close) | MEDIUM | Touches critical open flow — needs careful testing |
| Phase 5 (Business date) | MEDIUM | Changes revenue grouping — verify with owner before deploy |
| Phase 6 (UI redesign) | MEDIUM | Complex UI logic for spanning display |
| Phase 7-8 (Future) | LOW | Additive, no existing behavior changed |

---

## 9. Implementation Priority

```
CRITICAL (do first — blocking daily operations)
├── Phase 2: Clock-out midnight fix
│
HIGH (do next — incorrect data/UX)
├── Phase 1: Schema migration
├── Phase 3: Closing reminders fix
├── Phase 4: Store open scheduled close
│
MEDIUM (important but not blocking)
├── Phase 5: Business date on transactions
├── Phase 6: Weekly UI redesign
│
FUTURE (plan but don't implement yet)
├── Phase 7: Store settings UI
└── Phase 8: Edge cases & hardening
```

---

## 10. Changelog

| Date | Change | By |
|------|--------|-----|
| 2026-03-19 | Initial PRD created from refactor doc + codebase analysis | Claude |
| | Identified 2 critical bugs (clock-out, reminders) | |
| | Mapped all affected systems (7 core + 4 future) | |
| | Designed 8-phase implementation plan | |
