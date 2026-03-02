# Reports & Updates — Requirements & Status

> Last audited: 2026-03-02

---

## Status Legend

| Symbol | Meaning |
|--------|---------|
| DONE | Fully implemented — stored procedure + API + UI |
| ENHANCE | Working, but could use specific improvements |
| PARTIAL | DB/API infrastructure exists, needs report UI or summary endpoint |
| TODO | Nothing exists, needs full implementation |

---

## Completed Reports

All Phase 1 & Phase 2 reports are implemented with dedicated stored procedures, API endpoints, and full UI components.

### 1.1 Staff Daily Summary — DONE
- **Component:** `StaffDailySummary.tsx`
- **API:** `GET /api/reports/staff-daily-summary`
- **DB:** `get_staff_daily_summary()` (migration 060)
- **Shows:** Customers, revenue, tips, avg ticket, payment breakdown (Cash/UPI/Online/Card), session types (walk-in/booking/phone), services breakdown table, collapsible session timeline
- **Filters:** Single-day navigation (prev/next)

### 2.1 Owner Daily Report — DONE
- **Component:** `OwnerDailyReport.tsx`
- **API:** `GET /api/reports/owner-daily-report`
- **DB:** `get_owner_daily_report()` (migration 062)
- **Shows:** Revenue, sessions, tips, avg ticket, payment breakdown bar, session types, per-staff breakdown (revenue, sessions, tips, top services, payment pills — collapsible), store breakdown table
- **Filters:** Single-day navigation, store filter

### 2.3 Staff Performance Report — DONE
- **Component:** `StaffPerformanceReport.tsx`
- **API:** `GET /api/reports/staff-performance`
- **DB:** `get_staff_performance_report()` (migration 065)
- **Shows:** Staff selector grid, summary cards (revenue, customers, avg ticket, tips), payment breakdown (Cash/UPI/Online/Card), services breakdown with progress bars, daily breakdown table, attendance summary (days present, avg hours, on-time/late counts), recent 20 sessions list
- **Filters:** Staff selector, date presets (Today/Yesterday/This Week/This Month/Custom), store filter
- **Note:** This also covers §1.2 (Staff Monthly Summary) — selecting "This Month" preset gives full monthly view with daily breakdown, services, and attendance.

### 2.6 Staff Advance Report — DONE
- **Component:** `StaffAdvanceReport.tsx`
- **API:** `GET /api/reports/staff-advances`
- **DB:** `get_staff_advance_report()` (migration 064)
- **Shows:** Total/approved/pending/rejected with counts, per-staff breakdown with progress bars, monthly trend table, store breakdown table, recent requests with status badges
- **Filters:** Date presets, store filter

### 2.8 Expenses Report — DONE
- **Component:** `ExpensesReport.tsx`
- **API:** `GET /api/reports/expenses`
- **DB:** `get_expenses_report()` (migration 063)
- **Shows:** Total expenses + count, category breakdown with percentages + progress bars, store breakdown table, daily trend table, recent transactions list
- **Filters:** Date presets, store filter

### 2.9 Payment / Sales Report — DONE
- **Component:** `PaymentReport.tsx`
- **API:** `GET /api/reports/payment-breakdown`
- **DB:** `get_payment_report()` (migration 061)
- **Shows:** Total revenue, sessions, tips, avg ticket, payment method breakdown (Cash/UPI/Online/Card with percentages + progress bars), service vs product split per method, daily trend table, store breakdown table
- **Filters:** Date presets, store filter

### 2.2 / 2.7 Analytics Dashboard (Monthly Summaries + Walk-in Analysis) — DONE
- **Component:** `components/reporting/AdvancedAnalyticsDashboard.tsx`
- **APIs:** `/api/analytics/kpis`, `/api/analytics/staff-comparison`, `/api/analytics/retention`, `/api/analytics/forecast`, `/api/analytics/services-trend`, `/api/analytics/peak-hours`
- **Shows:** KPI cards with period-over-period comparison (revenue, sessions, avg ticket, unique clients, new clients, tips), revenue forecast chart, staff performance bar chart (top 6), client retention doughnut (new vs returning with retention rate), service trends (top 8 with trend %), peak hours list (top 5 slots), staff leaderboard table
- **Filters:** Date range, store selection
- **Note:** This covers §2.2 (Owner Monthly/Daily Summary) and §2.7 (Walk-in Analysis). Peak hours = walk-in patterns. Retention = new vs returning. KPIs = walk-in count. Staff comparison = monthly staff ranking. All support date ranges.

### Bug Fixes — DONE
- **3.2 Staff Work Report Errors** — Fixed timezone-aware date filtering, split_payments, null safety in `commissionService.ts`
- **3.3 Shop Opening Issue** — Fixed ShopIncharge role permission, consistent permission logic, atomic store open operation

---

## Remaining Work

### 3.1 Galla Dashboard — ENHANCE
**Priority: HIGH** — Cash management is daily operations, not just reporting.

**Requirement:** Unified cash register view showing the full opening-to-closing flow in one screen.

**What Exists:**
- `FirstArrivalStoreOpen.tsx` — store opening with opening cash
- `StoreClosingConfirmation.tsx` — store closing flow
- `CashManagement.tsx` — expense/advance tracking (Overview, Advances, Expenses tabs)
- `StoreOpenDashboard.tsx` — multi-store open/close management
- APIs: `POST /api/store-operations/open`, `POST /api/store-operations/close`, `GET /api/store-operations/expected-balance/:storeId`, `GET /api/galla/daily`
- DB: `store_daily_operations`, `cash_ops`, `galla_daily_records`, `galla_entries`

**What's Missing:**
- [ ] Unified Galla view showing the full day's cash flow:
```
Opening Cash                              ₹1,000
(+) Today's Service Revenue (CASH only)  ₹12,500
(+) Today's Product Sales (CASH only)       ₹600
(+) Other Cash In                         ₹1,500
(-) Store Expenses                          ₹600
(-) Staff Salary Advance                    ₹500
(-) Cash to Bank / Deposits               ₹9,000
= Expected Closing Cash                  ₹5,500
= Actual Closing Cash                    ₹5,400
= Difference                               -₹100
```
- [ ] Historical galla view (select any past date)
- [ ] Discrepancy tracking over time

---

### 2.4 Product Sales Report — PARTIAL
**Priority: MEDIUM**

**Requirement:** Owner sees product sales — which products sold, quantities, revenue, by store and date range.

**What Exists:**
- DB: `product_sales` + `product_sale_items` tables
- API: `GET /api/product-sales?businessId=...&storeId=...&startDate=...&endDate=...` — raw sale records
- API: `POST /api/product-sales` — create a sale

**What's Needed:**
- [ ] Stored procedure `get_product_sales_report()` — aggregated summary (top products, revenue by category, store breakdown, daily trend)
- [ ] API: `GET /api/reports/product-sales`
- [ ] `ProductSalesReport.tsx` — Report UI following existing report pattern (date presets + store filter)

---

### 2.5 Product Purchase Report — TODO
**Priority: LOW** — DB tables exist but no API or UI at all.

**Requirement:** Owner tracks purchases — what was bought, from whom, quantities, costs, for restocking.

**What Exists:**
- DB: `purchase_orders`, `purchase_order_items`, `stock_movements` tables (schema only, no data flow)

**What's Needed:**
- [ ] Purchase Order CRUD API (`/api/purchase-orders`)
- [ ] Stored procedure `get_purchase_report()` — monthly purchases by product/supplier
- [ ] API: `GET /api/reports/purchases`
- [ ] Purchase Order management UI
- [ ] Purchase Report UI

---

### 2.10 P&L Report (Profit & Loss) — TODO
**Priority: LOW** — Requires recurring cost tracking that doesn't exist yet.

**Requirement:** Revenue minus all costs for a given period.

**What Exists:**
- Revenue: `service_history` + `product_sales`
- Expenses: `cash_ops` (store expenses)
- Advances: `cash_requests`

**What's Needed:**
- [ ] Recurring cost tracking (staff salaries, rent, utilities — needs new DB table or recurring expense support in `cash_ops`)
- [ ] Stored procedure `get_pnl_report()` — Revenue vs Costs calculation
- [ ] API: `GET /api/reports/pnl`
- [ ] `PnLReport.tsx` — Revenue/Costs/Profit breakdown with monthly comparison

---

### 2.11 Credit Sales Report — TODO
**Priority: LOW** — Requires new DB schema for credit tracking.

**Requirement:** Track customers with outstanding balances (received service but haven't fully paid).

**What Exists:**
- Nothing specific for credit tracking

**What's Needed:**
- [ ] DB: Credit tracking fields/table (amount_due, amount_paid, balance, due_date)
- [ ] Credit Sales API endpoints
- [ ] `CreditSalesReport.tsx` — Outstanding balances, aging analysis, collection history

---

### 4.1 Client Directory & CRM — PARTIAL
**Priority: HIGH** — Rich client data exists but no owner-facing client list page.

**Requirement:** Owner accesses a "Clients" page from the dashboard to browse, search, filter, and sort all customers. View demographics, visit stats, loyalty status, and drill into individual profiles.

**What Exists (extensive infrastructure):**
- DB: `client_profiles` — name, phone, email, gender, DOB, place, VIP status, total_visits, total_spent, avg_ticket, first/last visit dates, days_since_last_visit, loyalty_points, lifetime_points, preferred_staff, registration_source, tags
- DB: `client_tags` + `client_tag_assignments` — segmentation tags (VIP, Regular, New, At Risk, etc.)
- DB: `loyalty_transactions` — full earn/redeem/expire history
- DB: `client_visit_history` — per-visit records with staff, services, spend
- DB: `service_history` — discount fields (discount_percentage, discount_amount_checkout, discount_reason)
- API: `GET /api/clients?search=&status=&isVip=&businessId=&limit=&offset=` — paginated client list (search by name/phone/email)
- API: `GET /api/clients/:phone` — full profile detail
- API: `GET /api/clients/:phone/history` — visit history with pagination
- API: `GET /api/clients/:phone/tags` — assigned tags
- API: `GET /api/loyalty/:phone/balance` — points balance
- API: `GET /api/loyalty/:phone/history` — loyalty transaction log
- Components: `ClientProfilePage.tsx` (detail page with 5 tabs — only accessible via direct URL `/client/:phone`, not from owner panel)
- Components: `ClientSearch.tsx` (phone/name search — only used in walk-in flow)

**What's Needed:**
- [ ] `ClientDirectory.tsx` — New owner-facing component accessible from OwnerPanel quick action card
- [ ] OwnerPanel: "Clients" quick action card (teal/cyan theme, `Users` icon)
- [ ] App.tsx: `'clientDirectory'` ViewMode + routing

**ClientDirectory.tsx Design:**

**Header:** Back arrow + "Clients" title + total client count badge

**Search Bar:** Full-width search input — searches name, phone, email (debounced, calls `GET /api/clients`)

**Filter Bar (horizontal scrollable pills):**
- Status: All / Active / Inactive / VIP
- Gender: All / Male / Female
- Age Group: All / Under 18 / 18-25 / 26-35 / 36-50 / 50+
- Visit Frequency: All / New (1 visit) / Regular (2-10) / Loyal (10+) / Lapsed (>60 days)
- Tags: Dynamic pills from `client_tags` (VIP, At Risk, Color Client, etc.)
- Store: All Stores / specific store (by primary_store_id)

**Sort Options (dropdown):**
- Last Visit (default, newest first)
- Total Spent (highest first)
- Total Visits (most first)
- Name (A-Z)
- Loyalty Points (highest first)
- Days Since Last Visit (most days first — at-risk clients)

**Client List (cards, not table — mobile-friendly):**
Each card shows:
- Left: Avatar circle (initials + gender color) + VIP badge
- Center: Name, phone (masked middle digits), place
- Right column 1: Total visits + Last visit date
- Right column 2: Total spent + Avg ticket
- Bottom row: Tag pills (VIP, Regular, etc.) + Loyalty points badge
- Tap → opens inline detail / navigates to ClientProfilePage

**Client Detail Panel (on tap — slide-in or inline expand):**
- Profile header: Name, phone, email, gender, DOB (age), place, registration source, member since
- Stats row: Visits | Spent | Avg Ticket | Points | Days Since Last Visit
- Quick tabs:
  - **Visits**: Recent session list (date, staff, services, amount, tip, payment method, discount applied)
  - **Loyalty**: Points balance, lifetime earned, recent transactions (earn/redeem)
  - **Preferences**: Preferred staff, style prefs, communication pref, marketing opt-in
  - **Notes/Tags**: Pinned notes, tags with add/remove

**Summary Stats (top of page, above search):**
- Total Clients count
- Active (visited in last 30 days)
- New This Month
- VIP count
- Avg Visits/Client

**Empty/Loading States:**
- Loading: Skeleton cards
- No results: "No clients match your filters"
- No clients: "No registered clients yet"

**API Enhancement Needed:**
- [ ] Enhance `GET /api/clients` to support additional filters: `gender`, `minAge`, `maxAge`, `minVisits`, `maxVisits`, `lapsedDays`, `tagId`, `primaryStoreId`, `sortBy`, `sortOrder`
- [ ] Add `GET /api/clients/summary-stats?businessId=` — returns total, active, new this month, VIP count, avg visits (lightweight dashboard stats)

---

## Implementation Priority (Remaining)

| # | Item | Effort | Notes |
|---|------|--------|-------|
| 1 | **Client Directory** (4.1) | Medium | All DB + most APIs exist, need enhanced filters + UI |
| 2 | **Galla Dashboard** (3.1) | Medium | High daily-ops value, all infrastructure exists |
| 3 | **Product Sales Report** (2.4) | Medium | DB + raw API exist, need aggregation + UI |
| 4 | **Product Purchase Report** (2.5) | Large | Need full CRUD + report from scratch |
| 5 | **P&L Report** (2.10) | Large | Needs recurring cost tracking first |
| 6 | **Credit Sales** (2.11) | Large | Needs new DB schema + full build |

---

## Component & API Reference

### Report Components
| Component | OwnerPanel Card | ViewMode | Accent Color |
|-----------|----------------|----------|--------------|
| `PaymentReport.tsx` | Sales Report | `paymentReport` | Blue |
| `OwnerDailyReport.tsx` | Daily Report | `ownerDailyReport` | Emerald |
| `ExpensesReport.tsx` | Expenses | `expensesReport` | Rose |
| `StaffAdvanceReport.tsx` | Staff Advances | `staffAdvanceReport` | Amber |
| `StaffPerformanceReport.tsx` | Staff Performance | `staffPerformanceReport` | Violet |
| `StaffDailySummary.tsx` | (staff dashboard) | `staffDailySummary` | Teal |
| `AdvancedAnalyticsDashboard.tsx` | (analytics tab) | — | Purple |
| `EarningsDashboard.tsx` | (staff earnings) | — | — |
| `ClientDirectory.tsx` | Clients | `clientDirectory` | Teal (planned) |

### Report API Endpoints
| Endpoint | Stored Procedure | Migration |
|----------|-----------------|-----------|
| `GET /api/reports/staff-daily-summary` | `get_staff_daily_summary()` | 060 |
| `GET /api/reports/payment-breakdown` | `get_payment_report()` | 061 |
| `GET /api/reports/owner-daily-report` | `get_owner_daily_report()` | 062 |
| `GET /api/reports/expenses` | `get_expenses_report()` | 063 |
| `GET /api/reports/staff-advances` | `get_staff_advance_report()` | 064 |
| `GET /api/reports/staff-performance` | `get_staff_performance_report()` | 065 |

### Analytics API Endpoints (no stored procedures — inline SQL)
| Endpoint | Returns |
|----------|---------|
| `GET /api/dashboard/today-summary` | Today's revenue, payments, store drawers, clocked-in staff |
| `GET /api/analytics/kpis` | Revenue, sessions, clients, walk-ins (date range + comparison) |
| `GET /api/analytics/staff-comparison` | Ranked staff performance |
| `GET /api/analytics/staff/:staffId` | Individual staff deep dive |
| `GET /api/analytics/peak-hours` | 7x24 heatmap + top 5 peak slots |
| `GET /api/analytics/retention` | New vs returning, retention rate, churn |
| `GET /api/analytics/services-trend` | Service trends with direction indicators |
| `GET /api/analytics/forecast` | Linear regression revenue forecast |
