# PRD: Fix Billing Tool

**Version**: 1.0
**Created**: 2026-03-22
**Status**: Planning

---

## 1. Problem

Employees sometimes bill with wrong payment method (CASH instead of UPI), wrong amount, or wrong services. Currently requires admin to run DB scripts to fix. Need a self-serve tool for owners/managers.

**Common issues reported:**
- Wrong payment method (CASH billed as UPI or vice versa)
- Wrong amount (discount not applied, wrong service price)
- Wrong services listed
- Wrong employee assigned
- Need to void/cancel a completed bill

---

## 2. Solution: Fix Billing Tool

A Quick Action for owners and managers to search, view, and edit completed bills from the same day or past dates.

---

## 3. User Flow

```
Owner Dashboard → Quick Actions → [Fix Billing]
                                      │
                                      ▼
                              ┌─────────────────┐
                              │  Fix Billing     │
                              │                  │
                              │  Date: [Today ▾] │
                              │  Store: [All ▾]  │
                              │  Search: [____]  │
                              ├──────────────────┤
                              │  Athira · ₹400   │
                              │  7:27 PM · CASH  │
                              │  Nishitha · Q1   │
                              │           [Edit] │
                              ├──────────────────┤
                              │  Renu · ₹350     │
                              │  6:15 PM · UPI   │
                              │  Gousiya · Q2    │
                              │           [Edit] │
                              └──────────────────┘
                                      │ click Edit
                                      ▼
                              ┌─────────────────┐
                              │  Edit Bill       │
                              │                  │
                              │  Client: Athira  │
                              │  Employee: Nishi │
                              │  Amount: [₹400]  │
                              │                  │
                              │  Payment Method: │
                              │  ○ CASH          │
                              │  ● UPI           │
                              │  ○ CARD          │
                              │  ○ ONLINE        │
                              │                  │
                              │  Split Payment:  │
                              │  UPI:  [₹400]    │
                              │  CASH: [₹0]      │
                              │                  │
                              │  Reason: [___]   │
                              │                  │
                              │  [Cancel] [Save] │
                              └──────────────────┘
```

---

## 4. Features

### 4.1 Search & Filter
- **Date picker**: Today, Yesterday, or specific date (up to 30 days back)
- **Store filter**: All stores or specific store
- **Search**: By client name, phone, employee name
- List all completed sessions for the selected date

### 4.2 Editable Fields
| Field | Editable | Notes |
|-------|----------|-------|
| Payment method | ✅ | CASH, UPI, CARD, ONLINE, CREDIT |
| Split payments | ✅ | Adjust amounts per method |
| Total amount | ✅ | Recalculate from services or manual override |
| Tip amount | ✅ | |
| Services list | ❌ (v1) | Future: add/remove services |
| Employee | ❌ (v1) | Future: reassign to different employee |
| Client name | ✅ | Fix typos |
| Void/Cancel bill | ✅ | Mark as cancelled with reason |

### 4.3 Audit Trail
- Every edit logged with: who changed, what changed, old value, new value, reason, timestamp
- Uses existing `bill_audit_log` table

### 4.4 Permissions
- **Owner**: Can edit any bill, any store, current business day only
- **Manager**: No access
- **Staff**: No access

> **Current business day** = the active store session's `operation_date`. If a store opened on Mar 22 and is still open at 1 AM Mar 23 (cross-midnight), the business day is still Mar 22.

---

## 5. Implementation Phases

### Phase 1: Backend API
| # | Task | Status | Notes |
|---|------|--------|-------|
| 1.1 | `GET /api/billing/search` — search completed sessions | TODO | Filter by date, store, search term |
| 1.2 | `PUT /api/billing/:id` — update bill details | TODO | Payment method, amount, split, tip, client name |
| 1.3 | `POST /api/billing/:id/void` — void/cancel a bill | TODO | With reason, marks as cancelled |
| 1.4 | Audit logging for all changes | TODO | Use bill_audit_log table |

### Phase 2: UI Component
| # | Task | Status | Notes |
|---|------|--------|-------|
| 2.1 | `BillingFixer.tsx` — main component | TODO | Date picker + store filter + search + list |
| 2.2 | Bill card with Edit button | TODO | Shows client, amount, payment, employee, time |
| 2.3 | Edit modal with payment method selector | TODO | Radio buttons for payment, split inputs |
| 2.4 | Reason field (required for edits) | TODO | "Wrong payment method", "Discount not applied" |
| 2.5 | Void/Cancel confirmation dialog | TODO | With reason |
| 2.6 | Success toast with change summary | TODO | "Updated: CASH → UPI" |
| 2.7 | Add to Owner Quick Actions | TODO | "Fix Billing" tile |
| 2.8 | Add to Manager Quick Actions | TODO | Same day only |

### Phase 3: Enhancements (Future)
| # | Task | Status | Notes |
|---|------|--------|-------|
| 3.1 | Edit services list (add/remove) | FUTURE | Complex — affects amount |
| 3.2 | Reassign employee | FUTURE | |
| 3.3 | Bulk edit (select multiple) | FUTURE | Change payment method for multiple |
| 3.4 | Change history view per bill | FUTURE | Show all past edits |

---

## 6. API Design

### `GET /api/billing/search`
```
?businessId=X&date=2026-03-22&storeId=Y&search=Athira

Response:
{
  bills: [
    {
      id: "sess_123",
      clientName: "Athira",
      clientPhone: "9876543210",
      employeeName: "Nishitha",
      storeName: "LIKE ME QUEENS 1",
      storeId: "uuid",
      totalAmount: 400,
      tipAmount: 0,
      paymentMethod: "CASH",
      splitPayments: { CASH: 400, UPI: 0, ... },
      services: [{ name: "Hair Wash", price: 350 }, { name: "Eyebrow", price: 50 }],
      endTime: "2026-03-22T19:27:00Z",
      businessDate: "2026-03-22"
    }
  ]
}
```

### `PUT /api/billing/:id`
```
Body:
{
  paymentMethod: "UPI",
  splitPayments: { UPI: 400 },
  totalAmount: 400,        // optional, only if changed
  tipAmount: 0,            // optional
  clientName: "Athira",    // optional
  reason: "Wrong payment method — was UPI not CASH",
  editedBy: "staff-uuid"
}

Response:
{ success: true, changes: ["paymentMethod: CASH → UPI", "splitPayments updated"] }
```

---

## 7. Estimated Effort

| Phase | Effort |
|-------|--------|
| Phase 1: Backend | LOW |
| Phase 2: UI | MEDIUM |
| Phase 3: Future | LOW |

**Total**: ~100-150K tokens

---

## 8. Changelog

| Date | Change | By |
|------|--------|-----|
| 2026-03-22 | Initial PRD | Claude |
