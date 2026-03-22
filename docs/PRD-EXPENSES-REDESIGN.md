# PRD: Expenses Report Redesign — Hierarchy View

**Version**: 1.0
**Created**: 2026-03-22
**Status**: Planning

---

## 1. Current State

### What Exists
- `ExpensesReport.tsx` (430 lines) — flat list view
- 9 default categories with sub-categories in DB
- Category breakdown as bar charts
- Store breakdown table
- Daily trend table
- Recent transactions list (last 20)

### What's Missing
- No hierarchy/drill-down view
- No sub-category breakdown
- No miller column navigation
- Can't drill from Category → Sub-Category → Individual Expenses
- No visual spending distribution

---

## 2. Redesign Goals

1. **Keep existing list view** as a toggle option
2. **Add hierarchy (Miller diagram) view** as the primary view
3. **Three-column drill-down**: Category → Sub-Category → Transactions
4. **Responsive**: Stacks on mobile, side-by-side on desktop

---

## 3. Miller Diagram Design

### Desktop Layout (3 columns)
```
┌──────────────────┬──────────────────┬──────────────────────────┐
│ Categories       │ Sub-Categories   │ Transactions             │
├──────────────────┼──────────────────┼──────────────────────────┤
│ ⚡ Utilities     │ 💡 Electricity   │ Mar 21 - ₹450            │
│   ₹3,200 (28%)  │   ₹1,800        │   Tower · Rihan          │
│                  │ 💧 Water         │ Mar 20 - ₹350            │
│ 📦 Supplies     │   ₹600          │   Chatham · Imran        │
│   ₹2,100 (18%) →│ 🌐 Internet     │ Mar 19 - ₹600            │
│                  │   ₹500          │   Queens · Nawab          │
│ 🍕 Food & Bev   │ ⛽ Gas            │                          │
│   ₹1,800 (16%)  │   ₹300          │ [Empty: Select sub-cat]  │
│                  │                  │                          │
│ 🔧 Maintenance  │ [Select a        │                          │
│   ₹950 (8%)     │  category]       │                          │
│                  │                  │                          │
│ 🏠 Rent          │                  │                          │
│   ₹5,000 (44%)  │                  │                          │
│                  │                  │                          │
│ 🚗 Transport    │                  │                          │
│   ₹400 (3%)     │                  │                          │
│                  │                  │                          │
│ 💝 Donations    │                  │                          │
│   ₹200 (2%)     │                  │                          │
│                  │                  │                          │
│ 💰 Salaries     │                  │                          │
│   ₹0 (0%)       │                  │                          │
├──────────────────┴──────────────────┴──────────────────────────┤
│ Total: ₹11,650 · 34 transactions · This Month                 │
└────────────────────────────────────────────────────────────────┘
```

### Mobile Layout (stacked, breadcrumb navigation)
```
┌─────────────────────────────────┐
│ Expenses > Utilities > Electric │  ← breadcrumb
├─────────────────────────────────┤
│ Mar 21 - ₹450                   │
│   Like Me Tower · Rihan         │
│   "Electricity bill March"      │
│                                  │
│ Mar 20 - ₹350                   │
│   Chathamangalam · Imran        │
│   "EB payment"                  │
│                                  │
│ Mar 19 - ₹600                   │
│   Queens 1 · Nawab              │
│   "Current bill"                │
└─────────────────────────────────┘
```

---

## 4. Implementation Phases

### Phase 1: Backend — Sub-category breakdown API
> Extend the expenses report to return sub-category data

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1.1 | Update `get_expenses_report()` to include sub-category breakdown | TODO | Group by category → sub-category |
| 1.2 | Add endpoint: `GET /api/reports/expenses/by-category/:categoryId` | TODO | Returns sub-categories + transactions |
| 1.3 | Add endpoint: `GET /api/reports/expenses/transactions` | TODO | Filter by category, sub-category, date range |
| 1.4 | Add `categoryId` filter to expenses report endpoint | TODO | Filter by specific expense category |
| 1.5 | Use `business_date` (from store session) for date filtering | TODO | Cross-midnight aware — expenses at 1 AM show under previous business day |

### Phase 2: UI — View Toggle + Miller Diagram
> Add hierarchy view alongside existing list view

| # | Task | Status | Notes |
|---|------|--------|-------|
| 2.1 | Add view toggle: List / Hierarchy | TODO | Top-right toggle buttons |
| 2.0 | Add Category filter dropdown | TODO | All Categories or specific, persists across views |
| 2.2 | Column 1: Categories with amounts and percentages | TODO | Sorted by amount DESC |
| 2.3 | Column 2: Sub-categories (appears on category click) | TODO | With individual amounts |
| 2.4 | Column 3: Transactions (appears on sub-category click) | TODO | Date, amount, store, recorded by, description |
| 2.5 | Selected state highlighting | TODO | Active category/sub-cat highlighted |
| 2.6 | Category icons from DB | TODO | Map icon names to Lucide components |
| 2.7 | Percentage bars in Category column | TODO | Visual width based on % of total |
| 2.8 | Mobile: breadcrumb navigation | TODO | Stacked columns with back button |
| 2.9 | Empty states for each column | TODO | "Select a category", "No transactions" |

### Phase 3: Enhancements
> Additional features for the hierarchy view

| # | Task | Status | Notes |
|---|------|--------|-------|
| 3.1 | "Uncategorized" group for expenses without category | TODO | Show at bottom |
| 3.2 | Inline add expense from hierarchy view | FUTURE | Quick-add within a sub-category |
| 3.3 | Export/download expenses by category | FUTURE | CSV export |
| 3.4 | Comparison with previous period | FUTURE | "↑ 15% vs last month" |

---

## 5. Data Flow

```
GET /api/reports/expenses?businessId=X&startDate=Y&endDate=Z&storeId=S

Response adds:
{
  categoryBreakdown: [
    {
      categoryId: "uuid",
      category: "Utilities",
      icon: "Zap",
      amount: 3200,
      count: 8,
      percentage: 28,
      subCategories: [
        { subCategoryId: "uuid", name: "Electricity", amount: 1800, count: 4 },
        { subCategoryId: "uuid", name: "Water", amount: 600, count: 2 },
        { subCategoryId: "uuid", name: "Internet", amount: 500, count: 1 },
        { subCategoryId: "uuid", name: "Gas", amount: 300, count: 1 },
      ]
    },
    ...
  ],
  // existing fields preserved
}

GET /api/reports/expenses/transactions?businessId=X&categoryId=C&subCategoryId=S&startDate=Y&endDate=Z

Response:
{
  transactions: [
    {
      id: 1,
      date: "2026-03-21",
      amount: 450,
      category: "Utilities",
      subCategory: "Electricity",
      description: "EB bill March",
      storeName: "Like Me Tower",
      recordedBy: "Rihan",
    },
    ...
  ]
}
```

---

## 6. UI Components

### Filter Bar
```
[📋 List] [🗂️ Hierarchy]    Date: [This Month ▾]    Store: [All ▾]    Category: [All ▾]
```

**Filters:**
- **Date**: Today, Yesterday, This Week, This Month, Custom range — uses `business_date` (not calendar date) for cross-midnight accuracy
- **Store**: All Stores or specific store
- **Category**: All Categories or specific category (filters all 3 columns)
- Filters persist across view toggle (list ↔ hierarchy)

### Category Card (Column 1)
```
┌────────────────────────┐
│ ⚡ Utilities           │
│ ████████████░░░ 28%    │
│ ₹3,200 · 8 expenses   │
└────────────────────────┘
```

### Sub-Category Item (Column 2)
```
┌────────────────────────┐
│ 💡 Electricity         │
│ ₹1,800 · 4 expenses → │
└────────────────────────┘
```

### Transaction Item (Column 3)
```
┌─────────────────────────────┐
│ 21 Mar · ₹450               │
│ Like Me Tower · Rihan       │
│ "Electricity bill March"    │
└─────────────────────────────┘
```

---

## 7. Estimated Effort

| Phase | Effort | Priority |
|-------|--------|----------|
| Phase 1: Backend API | LOW | 1st |
| Phase 2: Hierarchy UI | MEDIUM | 2nd |
| Phase 3: Enhancements | LOW | 3rd |

**Total**: ~100-150K tokens

---

## 8. Changelog

| Date | Change | By |
|------|--------|-----|
| 2026-03-22 | Initial PRD — Miller diagram design for expenses | Claude |
