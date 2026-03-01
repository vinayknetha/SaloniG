# Reports & Updates — Requirements & Status

> Last audited: 2026-03-01

---

## Status Legend

| Symbol | Meaning |
|--------|---------|
| DONE | Fully implemented — API + UI working |
| PARTIAL | Some infrastructure exists (API or DB), needs report UI or summary endpoint |
| TODO | Nothing exists, needs full implementation |

---

## 1. Staff Reports

### 1.1 Daily Work / Sale Summary
**Status: PARTIAL**

**Requirement:** Staff sees their daily stats — customer count, services done, revenue earned, tips, payment breakdown.

**What Exists:**
- `HistoryView.tsx` — shows session history filtered by date
- `ShiftSummaryModal.tsx` — end-of-shift popup with totals
- `EarningsDashboard.tsx` — personal earnings view
- API: `GET /api/service-history?date=YYYY-MM-DD` — raw session list
- API: `GET /api/commissions/staff/:staffId/earnings` — earnings with daily period
- DB: `service_history` table has all session data (client, amount, tip, payment method)

**What's Missing:**
- [ ] Dedicated "My Daily Summary" card/section on staff dashboard showing:
  - Total customers served
  - Total revenue (services + products)
  - Tips earned
  - Cash vs UPI/Online breakdown
  - Services performed (list with counts)

---

### 1.2 Monthly Work / Sale Summary
**Status: PARTIAL**

**Requirement:** Staff sees their monthly totals — customer count, total revenue, comparison with previous month.

**What Exists:**
- `EarningsDashboard.tsx` — monthly earnings view
- API: `GET /api/commissions/staff/:staffId/earnings?period=monthly`
- API: `GET /api/analytics/staff/:staffId?startDate=...&endDate=...`

**What's Missing:**
- [ ] Monthly summary view with:
  - Total customers for the month
  - Total revenue (services + products)
  - Daily average
  - Best/worst day
  - Month-over-month comparison

---

## 2. Owner Reports

### 2.1 Daily Work / Sale Summary (All Staffs & Stores)
**Status: PARTIAL**

**Requirement:** Owner sees today's business overview — all stores combined and per-store breakdown with staff-level detail.

**What Exists:**
- `OwnerPanel.tsx` — dashboard with today's stats (sessions, revenue, cash/UPI/online, drawer balance)
- API: `GET /api/dashboard/today-summary` — returns sessions, revenue, payment split, store drawer balances, clocked-in staff, open stores
- DB: `service_history`, `store_daily_operations`, `cash_ops`

**What's Missing:**
- [ ] Staff-by-staff breakdown in daily summary (who earned what today)
- [ ] Per-store revenue breakdown (not just drawer balance)
- [ ] Formal daily report view (vs just dashboard cards)

---

### 2.2 Monthly & Daily Sale Summary (All Staffs & Stores)
**Status: PARTIAL**

**Requirement:** Owner sees sales trends — daily and monthly summaries across all stores with date range selection.

**What Exists:**
- `AdvancedAnalyticsDashboard.tsx` — analytics with date range filters
- API: `GET /api/analytics/kpis?storeIds=...&startDate=...&endDate=...` — total revenue, sessions, tips, unique clients, walk-ins
- API: `GET /api/analytics/staff-comparison` — ranked staff performance

**What's Missing:**
- [ ] Store-by-store monthly comparison table
- [ ] Daily sales trend chart (revenue per day for the month)
- [ ] Downloadable/printable report format

---

### 2.3 Individual Staff Sales / Work Details
**Status: PARTIAL**

**Requirement:** Owner drills into a specific staff member's performance — daily and monthly breakdown of services, revenue, customers.

**What Exists:**
- API: `GET /api/analytics/staff/:staffId` — sessions, revenue, tips, avg ticket, unique clients, active days
- API: `GET /api/analytics/staff-comparison` — ranked list of all staff
- API: `GET /api/commissions/staff/:staffId/earnings-by-store` — per-store breakdown

**What's Missing:**
- [ ] Dedicated "Staff Performance Report" UI component
- [ ] Day-by-day breakdown table for a selected staff member
- [ ] Services performed breakdown (which services, how many of each)
- [ ] Attendance/punctuality data (clock-in times, late arrivals)

---

### 2.4 Product / Cosmetics Sales Report
**Status: PARTIAL**

**Requirement:** Owner sees product sales — which products sold, quantities, revenue, by store and date range.

**What Exists:**
- DB: `product_sales` table — individual sale records with customer info, payment method
- DB: `product_sale_items` table — line items per sale (product, qty, price)
- API: `GET /api/product-sales?businessId=...&storeId=...&startDate=...&endDate=...`
- API: `POST /api/product-sales` — create a product sale

**What's Missing:**
- [ ] Product sales summary API (total qty sold per product, revenue per category)
- [ ] Product Sales Report UI component with:
  - Top selling products
  - Sales by category
  - Sales by store
  - Date range filtering
  - Revenue from products vs services comparison

---

### 2.5 Product / Cosmetics Purchase Report
**Status: TODO**

**Requirement:** Owner tracks purchases — what was bought, from whom, quantities, costs, for restocking inventory.

**What Exists:**
- DB: `purchase_orders` table — PO master (supplier, status, total)
- DB: `purchase_order_items` table — line items (product, qty, unit cost)
- DB: `stock_movements` table — audit trail of all stock changes

**What's Missing:**
- [ ] Purchase Order CRUD API endpoints (`/api/purchase-orders`)
- [ ] Purchase Report API (monthly purchases by product/supplier)
- [ ] Purchase Order management UI
- [ ] Purchase Report UI component

---

### 2.6 Staff Advance Monthly Report
**Status: PARTIAL**

**Requirement:** Owner sees monthly summary of salary advances given to each staff member — pending, approved, total amounts.

**What Exists:**
- DB: `cash_requests` table — advance requests with status tracking
- DB: `employee_advances` table — detailed advance tracking (type, repayment, monthly deduction)
- API: `GET /api/cash-requests?status=...&storeId=...` — list cash requests
- `CashManagement.tsx` — has advances tab for approval

**What's Missing:**
- [ ] Monthly advance summary API (total given per staff per month)
- [ ] Staff Advance Report UI with:
  - Per-staff monthly total
  - Outstanding balance per staff
  - Approval history
  - Month-over-month trend

---

### 2.7 Customer Walk-in Analysis
**Status: PARTIAL**

**Requirement:** Owner understands walk-in patterns — peak hours, busiest days, walk-in vs appointment ratio, new vs returning.

**What Exists:**
- DB: `service_history.session_type` — tracks 'WALK_IN' vs 'APPOINTMENT'
- API: `GET /api/analytics/kpis` — includes `walkInSessions` count
- API: `GET /api/analytics/peak-hours` — peak hour analysis
- API: `GET /api/analytics/retention` — customer retention data

**What's Missing:**
- [ ] Dedicated Walk-in Analysis report with:
  - Walk-in vs appointment ratio (daily/monthly)
  - Peak walk-in hours/days
  - New vs returning customer split
  - Walk-in conversion trends
  - Store-by-store comparison

---

### 2.8 Expenses Report
**Status: PARTIAL**

**Requirement:** Owner sees all store expenses — categorized, by store, by date range, with totals.

**What Exists:**
- DB: `cash_ops` table — tracks expenses with type='expense', category, amount, date
- API: `GET /api/cash-ops?storeId=...&date=...` — list cash operations
- `CashManagement.tsx` — daily expense entry and viewing

**What's Missing:**
- [ ] Expenses summary API (totals by category, by store, by month)
- [ ] Expenses Report UI with:
  - Category-wise breakdown (rent, electricity, supplies, etc.)
  - Store-by-store comparison
  - Monthly trend
  - Date range filter

---

### 2.9 Cash and Online / UPI Sales Report
**Status: PARTIAL**

**Requirement:** Owner sees payment method breakdown — cash vs UPI vs online, by store, by date range.

**What Exists:**
- API: `GET /api/dashboard/today-summary` — today's cash/UPI/online breakdown with per-store drawer
- DB: `service_history.payment_method` + `split_payments` JSON — tracks all payment methods

**What's Missing:**
- [ ] Payment breakdown API for any date range (not just today)
- [ ] Payment Method Report UI with:
  - Daily/monthly cash vs UPI vs online vs card
  - Store-by-store payment breakdown
  - Trend chart over time
  - Split payment analysis

---

### 2.10 P&L Report (Profit & Loss)
**Status: TODO**

**Requirement:** Owner sees profit & loss — revenue minus all costs (staff salary, expenses, purchases, rent) for a given period.

**What Exists:**
- Revenue data via `service_history` + `product_sales`
- Expense data via `cash_ops`
- Staff advance data via `cash_requests`

**What's Missing:**
- [ ] P&L calculation API endpoint
- [ ] Cost tracking (staff salaries, rent, utilities — need recurring expense support)
- [ ] P&L Report UI with:
  - Revenue: Services + Products + Other Income
  - Costs: Staff Salaries + Store Expenses + Product Purchases + Advances
  - Gross Profit, Net Profit, Margins
  - Monthly comparison
  - Store-by-store P&L

---

### 2.11 Credit Sales Report
**Status: TODO**

**Requirement:** Owner tracks credit/outstanding sales — customers who received services but haven't fully paid.

**What Exists:**
- Nothing specific for credit tracking

**What's Missing:**
- [ ] Credit sales tracking in `service_history` (partial payment / credit flag)
- [ ] DB: credit tracking table or field (amount_due, amount_paid, balance)
- [ ] Credit Sales API endpoints
- [ ] Credit Sales Report UI with:
  - Outstanding balances by customer
  - Aging analysis (how old is each credit)
  - Total credit exposure
  - Collection history

---

## 3. Updates & Bug Fixes

### 3.1 Cash / Galla Management
**Status: PARTIAL**

**Requirement:** Complete cash register flow per store per day, showing the full picture from opening to closing.

**What Exists:**
- `FirstArrivalStoreOpen.tsx` — store opening with opening cash entry
- `StoreOpenDashboard.tsx` — multi-store open/close management
- `StoreClosingConfirmation.tsx` — store closing flow
- `CashManagement.tsx` — expense and advance tracking
- API: `POST /api/store-operations/open` — open store with opening cash
- API: `POST /api/store-operations/close` — close store
- API: `GET /api/store-operations/expected-balance/:storeId` — expected closing balance
- API: `GET /api/galla/daily` — daily galla record
- DB: `store_daily_operations` (opening_cash, actual_closing_balance)
- DB: `cash_ops` (all cash in/out by type)
- DB: `galla_daily_records`, `galla_entries`

**What's Missing:**
- [ ] Unified Galla dashboard showing the full flow in one view:

```
Opening Cash                              ₹1,000

(+) Today's Work / Service (CASH only)   ₹12,500
(+) Today's Product Sales (CASH only)       ₹600
(+) Other Cash In                         ₹1,500

(-) Store Expenses                          ₹600
(-) Staff Salary Advance                    ₹500
(-) Cash to Bank / Deposits               ₹9,000

= Expected Closing Cash                  ₹5,500
= Actual Closing Cash                    ₹5,400
= Difference                               -₹100
```

- [ ] Real-time galla balance (live update as transactions happen)
- [ ] Discrepancy tracking (expected vs actual closing)
- [ ] Historical galla view (select any past date)

---

### 3.2 Staff Work Report Showing Errors
**Status: NEEDS INVESTIGATION**

**Requirement:** Fix calculation or display errors in staff work reports.

**Possible Locations:**
- `HistoryView.tsx` — session aggregation logic
- `EarningsDashboard.tsx` — earnings calculation
- `ShiftSummaryModal.tsx` — shift-end totals
- `/api/commissions/staff/:staffId/earnings` — server-side calculation

**Action Items:**
- [ ] Identify the specific errors (which report, what numbers are wrong)
- [ ] Compare API response vs UI display for mismatches
- [ ] Check timezone handling in date filtering (common source of off-by-one errors)
- [ ] Verify commission calculation logic

---

### 3.3 Shop Opening Issue — Staffs Unable to Open Store
**Status: NEEDS INVESTIGATION**

**Requirement:** Staff members should be able to open the store but are blocked.

**What Exists:**
- `FirstArrivalStoreOpen.tsx` — checks `canOpenStore` permission flag
- `StoreOpenDashboard.tsx` — also checks `canOpenStore`
- DB: `staff.can_open_store` boolean field (migration 026)
- Geofence validation on store open

**Likely Causes:**
- [ ] `can_open_store` flag not set to `true` for the staff member
- [ ] Geofence validation failing (GPS accuracy, store coordinates not set)
- [ ] Store already marked as opened for the day
- [ ] Role-based permission blocking (only managers/owners allowed?)

**Action Items:**
- [ ] Check `can_open_store` values for affected staff in DB
- [ ] Review geofence radius and store coordinate settings
- [ ] Add better error messages showing WHY opening failed
- [ ] Consider adding an override option for owners

---

## 4. Priority & Implementation Order

### Phase 1 — Quick Wins (Bug Fixes + Existing Infrastructure)
1. **Fix Shop Opening Issue** (3.3) — likely a permission flag fix
2. **Fix Staff Work Report Errors** (3.2) — needs investigation first
3. **Staff Daily Summary** (1.1) — most data already available via APIs
4. **Cash/UPI Sales Report** (2.9) — extend today-summary to support date ranges

### Phase 2 — Reports Using Existing Data
5. **Owner Daily Summary with Staff Breakdown** (2.1) — extend today-summary
6. **Expenses Report** (2.8) — aggregate existing cash_ops data
7. **Staff Advance Report** (2.6) — aggregate existing cash_requests
8. **Individual Staff Details** (2.3) — build UI for existing analytics APIs
9. **Monthly Summaries** (1.2, 2.2) — build on existing analytics/kpis endpoint

### Phase 3 — Galla Management
10. **Galla Dashboard** (3.1) — unify existing store operations into one view

### Phase 4 — New Features
11. **Product Sales Report** (2.4) — build summary API + UI
12. **Customer Walk-in Analysis** (2.7) — build dedicated report
13. **Product Purchase Report** (2.5) — build API endpoints + UI
14. **Credit Sales** (2.11) — needs DB changes + full implementation
15. **P&L Report** (2.10) — needs cost tracking + calculation engine

---

## 5. Existing Infrastructure Summary

### Database Tables Available
| Table | Used For |
|-------|----------|
| `service_history` | All session/service records |
| `product_sales` + `product_sale_items` | Product sale transactions |
| `cash_ops` | Expenses and cash movements |
| `cash_requests` | Staff advance requests |
| `employee_advances` | Detailed advance tracking |
| `store_daily_operations` | Store open/close with cash |
| `galla_daily_records` + `galla_entries` | Cash register records |
| `purchase_orders` + `purchase_order_items` | Purchase orders (no API yet) |
| `stock_movements` | Inventory audit trail |
| `employee_clock_records` | Attendance data |

### Existing Analytics APIs
| Endpoint | Returns |
|----------|---------|
| `GET /api/dashboard/today-summary` | Today's revenue, payments, store drawers |
| `GET /api/analytics/kpis` | Revenue, sessions, clients, walk-ins (date range) |
| `GET /api/analytics/staff-comparison` | Ranked staff performance |
| `GET /api/analytics/staff/:staffId` | Individual staff deep dive |
| `GET /api/analytics/peak-hours` | Peak hour analysis |
| `GET /api/analytics/retention` | Customer retention metrics |
| `GET /api/analytics/services-trend` | Service trends over time |
| `GET /api/analytics/forecast` | Revenue forecast |
| `GET /api/commissions/staff/:id/earnings` | Staff earnings (daily/monthly) |
| `GET /api/product-sales` | Product sale records |
| `GET /api/cash-ops` | Cash operations list |
| `GET /api/cash-requests` | Advance request list |
