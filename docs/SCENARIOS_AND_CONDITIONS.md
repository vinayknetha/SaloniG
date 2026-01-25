# 📋 SalonMate - Complete Scenarios & Conditions Reference

## All Business Rules, Conditions, and Edge Cases

---

# Table of Contents

1. [Store Operations Conditions](#store-operations-conditions)
2. [Clock In/Out Conditions](#clock-inout-conditions)
3. [Session/Service Conditions](#sessionservice-conditions)
4. [Cash Management Conditions](#cash-management-conditions)
5. [Location Tracking Conditions](#location-tracking-conditions)
6. [Appointment Conditions](#appointment-conditions)
7. [Permission Matrix](#permission-matrix)
8. [Error Scenarios](#error-scenarios)

---

# Store Operations Conditions

## Opening a Store

### Prerequisites
| Condition | Requirement |
|-----------|-------------|
| User Role | Owner, Manager, or Employee with `canOpenStore` permission |
| Location | Must be within store geofence |
| Store Status | Must be currently closed |
| Opening Cash | Must enter a valid amount (can be 0) |
| Acknowledgment | Must accept responsibility checkbox |

### First-to-Arrive Store Opening

**Scenario:** Multiple employees authorized to open

1. First authorized employee arrives
2. Opens app and attempts to open store
3. If within geofence → can open
4. Records who opened and when
5. Other employees can then clock in normally

**Edge Cases:**
- If two employees try simultaneously → First submission wins
- If opener loses connection during process → Transaction rolls back

---

## Closing a Store

### Prerequisites
| Condition | Requirement |
|-----------|-------------|
| User Role | Owner, Manager, or Employee with `canCloseStore` permission |
| Location | Must be within store geofence |
| Store Status | Must be currently open |
| Active Sessions | Must be 0 (all completed or transferred) |
| Staff Status | All staff will be auto-clocked out |
| Cash Count | Must enter actual closing amount |
| Variance | If exists, must provide explanation |
| Acknowledgment | Must accept responsibility checkbox |

### Auto-Clock Out on Close

When store closes:
1. System identifies all clocked-in employees
2. Auto-generates clock-out for each
3. Records reason: "Store closed"
4. Shift summaries generated

**Edge Case: Employee with Active Session**
- Cannot close store
- Must complete or transfer session first
- Error message: "Cannot close store. [Employee] has an active session."

---

## Store Status States

| Status | Can Clock In | Can Start Service | Can Book |
|--------|--------------|-------------------|----------|
| Open | ✅ | ✅ | ✅ |
| Closed | ❌ | ❌ | ✅ (future) |
| Not Yet Opened | ❌ (except opener) | ❌ | ✅ (future) |

---

# Clock In/Out Conditions

## Clock In

### Requirements
| Condition | Validation |
|-----------|------------|
| Store Status | Must be OPEN |
| Location | Within geofence (default 100m + 20m buffer) |
| Location Services | Must be enabled and permitted |
| Existing Shift | Must not already be clocked in |
| Employment Status | Must be Active or Probation |
| Store Assignment | Must be assigned to this store |

### Clock In Outcomes

```
User attempts clock in
    │
    ├─► Store closed? → Error: "Store is closed"
    │
    ├─► Outside geofence? → Error: "You are Xm away from store"
    │
    ├─► Already clocked in? → Error: "Already on shift"
    │
    ├─► Not assigned? → Error: "Not assigned to this store"
    │
    └─► All pass? → SUCCESS: Shift created
```

---

## Clock Out

### Requirements
| Condition | Validation |
|-----------|------------|
| Current Shift | Must have active shift |
| Active Session | Must have NO active session |
| Location | Within geofence (preferred) |

### Clock Out with Active Session

**Cannot clock out if:**
- You have a customer session in progress
- Session has unpaid balance

**Resolution:**
1. Complete the session and process payment
2. OR Transfer session to another staff member
3. Then clock out

---

## Break Management

### Starting Break
| Condition | Validation |
|-----------|------------|
| Shift Status | Must be clocked in |
| Current Break | Must not already be on break |
| Active Session | Should complete session first (warning) |

### Ending Break
| Condition | Validation |
|-----------|------------|
| Break Status | Must be on break |
| Location | Should be within geofence (warning if outside) |

### Break Triggered by Geofence Exit

**Flow:**
1. System detects exit from geofence
2. 30-second countdown starts
3. User options:
   - "Yes, Take Break" → Starts break, no anomaly
   - "Continue Working" → Acknowledges, no anomaly
   - No response → Records anomaly
4. If break selected → Tracks break time
5. When user returns to geofence → Can end break

---

# Session/Service Conditions

## Starting a Session

### Requirements
| Condition | Validation |
|-----------|------------|
| User Status | Must be clocked in |
| Break Status | Must NOT be on break |
| Store Status | Must be OPEN |
| Customer Info | Phone number required |
| Services | At least one service must be selected |

### Customer Phone Lookup
```
Phone entered
    │
    ├─► Found in system? → Load customer profile
    │   └─► Show "Welcome back, [Name]!"
    │
    └─► Not found? → Create new customer
        └─► Require name entry
```

---

## Completing a Session

### Requirements
| Condition | Validation |
|-----------|------------|
| Session Status | Must be active/in-progress |
| Services | At least one service rendered |
| Payment | Full payment required |
| Amount | Must match or exceed service total |

### Payment Validation

```
Payment amount entered
    │
    ├─► Less than total? → Error: "Insufficient payment"
    │
    ├─► Split payment? → Cash + Digital must = Total
    │
    └─► Matches/exceeds? → 
        ├─► Cash payment → Added to drawer
        ├─► Digital payment → Marked as digital
        └─► Tip → Recorded separately
```

### Session Transfer

**When Needed:**
- Original staff must leave
- Customer prefers different staff
- Emergency/incident

**Process:**
1. Original staff selects "Transfer Session"
2. Selects receiving staff member
3. Receiving staff must accept
4. Session transfers with all history
5. Commission split may apply

---

# Cash Management Conditions

## Cash In

### Valid Cash In Categories
- Service Payment (cash)
- Opening Balance
- Deposit/Bank Transfer
- Found Cash
- Other (requires note)

### Validation
| Condition | Requirement |
|-----------|-------------|
| Amount | Must be positive number |
| Category | Must be selected |
| Description | Required for "Other" |
| User | Must have cash access permission |

---

## Cash Out

### Valid Cash Out Categories
- Utility Bills
- Supplies/Inventory
- Petty Cash
- Repairs/Maintenance
- Cash Advance (processed separately)
- Bank Deposit
- Other (requires note)

### Validation
| Condition | Requirement |
|-----------|-------------|
| Amount | Must be positive, cannot exceed balance |
| Category | Must be selected |
| Description | Required |
| Receipt | Recommended for amounts > ₹500 |
| Approval | May require manager approval for large amounts |

---

## Cash Advance Requests

### Request Conditions
| Condition | Validation |
|-----------|------------|
| Employee Status | Must be active employee |
| Advance Limit | Cannot exceed personal limit |
| Outstanding | Current advances reduce available limit |
| Store Balance | Store must have sufficient cash |

### Approval Conditions
| Condition | Validation |
|-----------|------------|
| Approver Role | Must be Owner, Manager, or have `canApproveAdvances` |
| Store | Must be same store or owner (all stores) |
| Cash Available | Store must have cash to disburse |

### Advance Calculation
```
Available Limit = Max Limit - Outstanding Advances
Request <= Available Limit → Can submit
Request > Available Limit → Error: "Exceeds available limit"
```

---

## Cash Variance Rules

### On Store Close
```
Expected = Opening + Cash In - Cash Out - Advances
Actual = Counted cash
Variance = Actual - Expected
```

### Variance Handling

| Variance | System Behavior |
|----------|----------------|
| ₹0 | No action required |
| ₹1 - ₹50 | Optional note |
| ₹51 - ₹100 | Note recommended |
| > ₹100 | Explanation required, flagged for review |
| > ₹500 | Escalated to owner notification |

---

# Location Tracking Conditions

## Tracking Eligibility

### When Tracking Active
| Condition | Tracking |
|-----------|----------|
| Clocked in + Inside geofence | ✅ Active |
| Clocked in + Outside geofence | ✅ Active + Alerts |
| On break + Outside geofence | ✅ Active (no alerts) |
| Clocked out | ❌ Not tracking |
| Before shift (pre-shift window) | ⚠️ Optional tracking |

### Geofence Parameters
- **Default Radius:** 100 meters
- **Buffer Zone:** 20 meters (grace area)
- **Total Range:** Radius + Buffer = 120 meters
- **Configurable:** Per-store setting

---

## Anomaly Recording

### Anomaly Triggers
| Event | Anomaly Type | Severity |
|-------|--------------|----------|
| Left geofence, no response | Geofence Exit | Medium |
| Outside > 30 minutes | Extended Absence | High |
| Outside > 2 hours | Unauthorized Absence | Critical |
| Clock-in outside geofence | Clock Anomaly | Medium |
| Pattern of repeated exits | Behavioral Pattern | Medium |

### Anomaly Data Recorded
- Employee ID
- Timestamp
- Location coordinates
- Distance from store
- Duration outside
- Response given (if any)
- Reviewer notes (when reviewed)

---

# Appointment Conditions

## Booking Creation

### Requirements
| Condition | Validation |
|-----------|------------|
| Store Status | Store must exist and be active |
| Date/Time | Must be within operating hours |
| Date/Time | Must be in future |
| Staff | If selected, must be available |
| Services | At least one service required |
| Duration | Calculated from services |
| Overlap | Cannot overlap existing bookings (for same staff) |

### Availability Calculation
```
Slot Available = 
    Store Open at that time
    AND Staff working (or any staff if no preference)
    AND No conflicting appointments
    AND Buffer time (if configured)
```

---

## Appointment Statuses

| Status | Description | Can Transition To |
|--------|-------------|-------------------|
| Booked | Confirmed appointment | Checked-In, No-Show, Cancelled |
| Checked-In | Customer arrived | In-Progress, No-Show |
| In-Progress | Service started | Completed |
| Completed | Service finished | (Final) |
| No-Show | Customer didn't arrive | (Final) |
| Cancelled | Cancelled by customer/staff | (Final) |

### Status Transition Rules

```
Booked → Checked-In: Customer arrives
Booked → No-Show: 15+ mins past, no arrival
Booked → Cancelled: Before appointment time
Checked-In → In-Progress: Service starts
Checked-In → No-Show: Customer leaves before service
In-Progress → Completed: Service + payment done
```

---

## Cancellation Rules

### Customer Cancellation
| Timing | Policy |
|--------|--------|
| > 24 hours | Free cancellation |
| 2-24 hours | May incur fee (configurable) |
| < 2 hours | Fee or marked as late cancel |
| After time | Marked as No-Show |

### Staff Cancellation
- Must provide reason
- Customer notified automatically
- Option to reschedule offered

---

# Permission Matrix

## Role Capabilities

| Feature | Owner | Manager | Shop Incharge | Accountant | Barber |
|---------|-------|---------|---------------|------------|--------|
| **Store Operations** |
| Open Store | ✅ | ✅ | ⚙️ | ❌ | ⚙️ |
| Close Store | ✅ | ✅ | ⚙️ | ❌ | ⚙️ |
| Add Store | ✅ | ❌ | ❌ | ❌ | ❌ |
| Edit Store | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Staff Management** |
| Add Staff | ✅ | ❌ | ❌ | ❌ | ❌ |
| Edit Staff | ✅ | ❌ | ❌ | ❌ | ❌ |
| View All Staff | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Cash Management** |
| View Cash | ✅ | ✅ | ✅ | ✅ | ❌ |
| Cash In/Out | ✅ | ✅ | ✅ | ✅ | ❌ |
| Approve Advances | ✅ | ✅ | ⚙️ | ❌ | ❌ |
| Request Advance | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Services** |
| Start Session | ✅ | ✅ | ✅ | ❌ | ✅ |
| View All Sessions | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Tracking** |
| View Live Locations | ✅ | ✅ | ❌ | ❌ | ❌ |
| View Anomalies | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Reports** |
| Business Reports | ✅ | ❌ | ❌ | ❌ | ❌ |
| Store Reports | ✅ | ✅ | ✅ | ✅ | ❌ |
| Personal Reports | ✅ | ✅ | ✅ | ✅ | ✅ |

**Legend:** ✅ = Always | ⚙️ = If permission granted | ❌ = Never

---

## Individual Permissions

### Per-Employee Settings

```typescript
permissions: {
  canOpenStore: boolean,     // Can be first to open
  canCloseStore: boolean,    // Can perform closing
  canApproveAdvances: boolean, // Can approve cash advances
  canViewOpeningCash: boolean, // Can see opening balance
  canViewAllStores: boolean,   // Multi-store visibility
  canConfirmClosing: boolean   // Can sign off on closing
}
```

---

# Error Scenarios

## Common Error Messages

### Authentication Errors
| Error | Cause | Resolution |
|-------|-------|------------|
| "Invalid credentials" | Wrong username/password | Check and retry |
| "Account locked" | Too many failed attempts | Wait 15 min or contact admin |
| "Session expired" | Token expired | Login again |
| "Unauthorized" | Missing permission | Contact manager |

### Store Operation Errors
| Error | Cause | Resolution |
|-------|-------|------------|
| "Store is closed" | Attempting action on closed store | Wait for store to open |
| "Store already open" | Trying to open already-open store | Refresh and proceed |
| "Cannot close - active sessions" | Sessions in progress | Complete all sessions |
| "Outside geofence" | Too far from store | Move closer |

### Clock In/Out Errors
| Error | Cause | Resolution |
|-------|-------|------------|
| "Already clocked in" | Duplicate clock-in attempt | Already on shift |
| "Not clocked in" | Trying to clock out without shift | N/A |
| "Active session" | Clock out with open session | Complete session first |
| "Location unavailable" | GPS not working | Enable location services |

### Session Errors
| Error | Cause | Resolution |
|-------|-------|------------|
| "Not clocked in" | Starting session without shift | Clock in first |
| "On break" | Starting session during break | End break first |
| "Payment insufficient" | Amount < total | Collect full payment |

### Cash Errors
| Error | Cause | Resolution |
|-------|-------|------------|
| "Insufficient balance" | Cash out > available | Reduce amount |
| "Exceeds advance limit" | Request > available limit | Request smaller amount |
| "Variance too high" | Large unexplained variance | Provide explanation |

---

## Edge Case Handling

### Internet Disconnection

**During Clock In:**
- Operation queued
- Retried when connection restored
- Timestamp preserved

**During Session:**
- Session auto-saves periodically
- Can continue offline
- Syncs when reconnected

**During Payment:**
- Cannot complete until connected
- Prevents duplicate charges

### Device/Browser Crash

**Session Recovery:**
- Sessions auto-save every 30 seconds
- On reload, active session restored
- No data loss for saved transactions

### Concurrent Operations

**Two Staff Same Customer:**
- First to submit wins
- Second gets error
- Prevents duplicates

**Store Close During Shift:**
- Active staff auto-clocked out
- Shift summary generated
- No session loss

---

# Kiosk Operations Conditions

## Customer Registration (Kiosk)

### Prerequisites
| Condition | Requirement |
|-----------|-------------|
| Store Status | Must be OPEN |
| Kiosk Mode | Kiosk must be active for this store |
| Phone Number | Valid 10-digit Indian mobile number |
| Name | Required for new customers |

### Registration Flow
```
Customer enters phone number
    │
    ├─► Store closed? → Error: "Store is currently closed. Please try again during business hours."
    │
    ├─► Phone exists? → Return existing customer code
    │   └─► Show "Welcome back!"
    │
    └─► New phone? → Create customer record
        ├─► Generate unique customer code (e.g., CM001)
        └─► Return code for check-in
```

### Customer Code Format
- Prefix: "CM" (Customer)
- Number: Sequential per store (001, 002, etc.)
- Example: CM001, CM042, CM156

---

## Queue Check-In (Kiosk)

### Prerequisites
| Condition | Requirement |
|-----------|-------------|
| Store Status | Must be OPEN |
| Customer Code | Must be valid existing code |
| Queue Position | Added to end of queue |

### Check-In Outcomes
```
Customer enters code
    │
    ├─► Store closed? → Error: "Store is currently closed."
    │
    ├─► Invalid code? → Error: "Customer not found"
    │
    ├─► Already in queue? → Error: "Already checked in"
    │
    └─► Valid? →
        ├─► Add to queue
        ├─► Generate appointment number (e.g., T001)
        └─► Show position in queue
```

### Queue Number Format
- Prefix: "T" (Token)
- Number: Sequential per day (resets daily)
- Example: T001, T015, T042

---

# Multi-Store Employee Conditions

## Store Assignment

### Assignment Types
| Type | Description | Tracking |
|------|-------------|----------|
| Primary Store | Main work location | Always tracked here |
| Secondary Store(s) | Additional assignments | Tracked when clocked in |
| Temporary | One-time assignment | Time-limited |

### Multi-Store Clock In

**Scenario: Employee assigned to multiple stores**

```
Employee opens app
    │
    ├─► Within Store A geofence? → Can clock into Store A
    │
    ├─► Within Store B geofence? → Can clock into Store B
    │
    └─► Outside all geofences? → Error: "Not within any assigned store"
```

### Store Switching Mid-Day

**Conditions:**
| Condition | Requirement |
|-----------|-------------|
| Current Shift | Must clock out from current store |
| Active Sessions | Must complete all sessions |
| New Store | Must be within geofence of new store |
| Store Status | New store must be OPEN |

**Process:**
1. Complete all sessions at current store
2. Clock out from current store
3. Travel to new store
4. Clock in at new store (within geofence)
5. Shift summary generated for first store

---

# Shift Summary Conditions

## Automatic Generation

### Triggers
| Event | Summary Generated |
|-------|-------------------|
| Manual Clock Out | ✅ Immediate |
| Store Close (auto clock out) | ✅ Immediate |
| Day End (unclosed shift) | ✅ Via scheduled job |
| Store Switch | ✅ For previous store |

### Summary Contents
```
Shift Summary includes:
├─► Clock In Time
├─► Clock Out Time
├─► Total Hours (minus breaks)
├─► Break Time (total)
├─► Services Completed
│   ├─► Count
│   ├─► Total Revenue
│   └─► Per-service breakdown
├─► Tips Received
├─► Commission Earned
├─► Cash Handled
└─► Location Anomalies (count)
```

### Earnings Calculation
```
Daily Earnings =
    Base Hourly × Hours Worked
    + Commission (% of services)
    + Tips
    - Deductions (if any)
```

---

# Product Sales Conditions

## Adding Products to Session

### Prerequisites
| Condition | Requirement |
|-----------|-------------|
| Active Session | Must have customer session open |
| Product Stock | Must have available inventory |
| User Role | Must be able to perform services |

### Stock Validation
```
Staff adds product
    │
    ├─► Out of stock? → Error: "Product out of stock"
    │
    ├─► Low stock (≤5)? → Warning: "Low stock - X remaining"
    │
    └─► Available? → Add to session
        └─► Reserve stock (deducted on payment)
```

## Inventory Adjustment

### Adjustment Types
| Type | When Used | Requires |
|------|-----------|----------|
| Sale | Sold to customer | Session payment |
| Damage | Product damaged | Manager approval |
| Expired | Past expiry date | Manager approval |
| Theft | Stock missing | Manager approval + Note |
| Correction | Count error | Manager approval |
| Received | New stock arrival | Purchase record |

### Stock Alerts
| Level | Condition | Action |
|-------|-----------|--------|
| Normal | Stock > 10 | None |
| Low | Stock ≤ 10 | Yellow indicator |
| Critical | Stock ≤ 5 | Red indicator + Alert |
| Out | Stock = 0 | Cannot sell |

---

# Client Management Conditions

## Client Lookup

### Search Methods
| Method | Format | Example |
|--------|--------|---------|
| Phone | 10-digit | 9876543210 |
| Customer Code | CMxxx | CM042 |
| Name | Partial match | "Raj" matches "Rajesh" |

### Client Profile Data
```
Client Record includes:
├─► Personal Info
│   ├─► Name
│   ├─► Phone (unique identifier)
│   └─► Email (optional)
├─► Preferences
│   ├─► Preferred Staff
│   ├─► Preferred Services
│   ├─► Communication Preference
│   └─► Special Notes
├─► History
│   ├─► Visit Count
│   ├─► Total Spend
│   ├─► Last Visit Date
│   └─► Service History
└─► Loyalty
    ├─► Points Earned
    ├─► Points Redeemed
    └─► Tier Status
```

## Loyalty Points

### Earning Rules
| Action | Points |
|--------|--------|
| Service (per ₹100) | 1 point |
| Product Purchase (per ₹100) | 1 point |
| Referral (new customer) | 50 points |
| Birthday Visit | 2x points |

### Redemption Rules
| Points | Value |
|--------|-------|
| 100 points | ₹50 discount |
| 200 points | ₹120 discount |
| 500 points | Free basic service |

---

# Online Booking Conditions

## Public Booking Page

### Store Display Conditions
| Condition | Shown |
|-----------|-------|
| Active store | ✅ |
| Inactive store | ❌ |
| Store with no services | ❌ |
| Store outside search radius | ❌ |

### Booking Creation

**Prerequisites:**
| Field | Required | Validation |
|-------|----------|------------|
| Store | Yes | Must be active |
| Date | Yes | Today or future |
| Time | Yes | Within store hours |
| Service(s) | Yes | At least one |
| Staff | No | If selected, must be available |
| Customer Name | Yes | Minimum 2 characters |
| Phone | Yes | Valid 10-digit |
| Email | No | Valid format if provided |

### Time Slot Availability
```
Slot is available if:
├─► Store is open at that time
├─► Staff is working (or any staff available)
├─► No conflicting appointments
├─► Enough time before closing
└─► Not in the past
```

### Booking Confirmation
```
After successful booking:
├─► Appointment record created
├─► Confirmation shown (with appointment number)
├─► SMS sent (if enabled)
├─► Email sent (if provided)
└─► Calendar entry created (internal)
```

---

# Notification Conditions

## When Notifications Are Sent

### Store Operations
| Event | Recipients | Channel |
|-------|------------|---------|
| Store Opened | Manager, Owner | Push |
| Store Closed | Owner | Push |
| Store Not Opened (late) | Owner | Push + SMS |
| Store Not Closed (late) | Owner | Push + SMS |

### Staff Events
| Event | Recipients | Channel |
|-------|------------|---------|
| Clock In | Manager (optional) | Push |
| Clock Out | Manager (optional) | Push |
| Outside Geofence | Manager | Push |
| Extended Absence | Manager, Owner | Push |
| Cash Advance Request | Approvers | Push |
| Advance Approved/Rejected | Requester | Push |

### Appointments
| Event | Recipients | Channel |
|-------|------------|---------|
| New Booking | Staff, Manager | Push |
| Booking Cancelled | Staff | Push |
| Upcoming Appointment (1hr) | Staff | Push |
| Customer Checked In | Staff | Push |

### Customer Notifications
| Event | Recipients | Channel |
|-------|------------|---------|
| Booking Confirmed | Customer | SMS |
| Reminder (24hr before) | Customer | SMS |
| Reminder (2hr before) | Customer | SMS |
| Service Complete | Customer | SMS (feedback) |

---

# Security Conditions

## Password Requirements

### Validation Rules
| Rule | Requirement |
|------|-------------|
| Minimum Length | 8 characters |
| Uppercase | At least 1 |
| Lowercase | At least 1 |
| Number | At least 1 |
| Special Character | Optional but recommended |

### Password Change
| Condition | Action |
|-----------|--------|
| Current password wrong | Error: "Incorrect current password" |
| New = Current | Error: "Must be different from current" |
| Doesn't meet requirements | Error: Specific requirement failed |
| Valid | Success: Password updated |

## Passcode (Quick Login)

### Setup Conditions
| Condition | Requirement |
|-----------|-------------|
| User Status | Must be logged in |
| Format | Exactly 4 digits |
| Device | Trusted device registered |

### Passcode Login
```
User enters passcode
    │
    ├─► Device not trusted? → Redirect to password login
    │
    ├─► Wrong passcode (1-2 times)? → Error: "Incorrect passcode"
    │
    ├─► Wrong passcode (3+ times)? → Lock + "Too many attempts"
    │
    └─► Correct? → Login success
```

## Trusted Devices

### Trust Conditions
| Condition | Action |
|-----------|--------|
| First login on device | Asked to trust |
| Passcode setup | Device auto-trusted |
| User removes trust | Requires password next time |
| 90 days inactive | Trust expires |

---

# Reports Conditions

## Report Access by Role

| Report Type | Owner | Manager | Employee |
|-------------|-------|---------|----------|
| Business Overview | ✅ | ❌ | ❌ |
| All Stores Summary | ✅ | ❌ | ❌ |
| Single Store Details | ✅ | ✅ (own store) | ❌ |
| Staff Performance | ✅ | ✅ (own team) | ❌ |
| Personal Earnings | ✅ | ✅ | ✅ (self only) |
| Cash Reports | ✅ | ✅ | ❌ |
| Anomaly Reports | ✅ | ✅ | ❌ |

## Report Date Ranges

| Period | Description |
|--------|-------------|
| Today | Current day only |
| Yesterday | Previous day |
| This Week | Monday to current day |
| Last Week | Previous Monday-Sunday |
| This Month | 1st to current day |
| Last Month | Previous month full |
| Custom Range | User-selected dates |

### Data Freshness
| Report | Update Frequency |
|--------|------------------|
| Live Dashboard | Real-time |
| Daily Summary | End of day |
| Weekly Reports | Monday 2 AM |
| Monthly Reports | 1st of month 3 AM |

---

# Theme & Display Conditions

## Theme Persistence

### Storage
| Location | Scope |
|----------|-------|
| localStorage | Per browser |
| Key | 'salonmate-theme' |
| Values | 'dark' or 'light' |
| Default | 'dark' |

### Theme Application
```
On page load:
├─► Check localStorage
│   ├─► 'light' found? → Apply .light-theme class
│   └─► 'dark' or missing? → Keep default (dark)
│
On toggle:
├─► Toggle class on document.documentElement
└─► Save preference to localStorage
```

### Theme Components
| Feature | Supports Theme |
|---------|----------------|
| Main App | ✅ |
| Login Page | ✅ |
| Public Landing | ✅ |
| Kiosk Mode | ✅ |
| Modals | ✅ |
| PDF Exports | ❌ (always light) |

---

# Concurrent Operation Handling

## Race Condition Scenarios

### Scenario: Two Staff Clock Into Same Store Simultaneously
```
Staff A clicks clock in    Staff B clicks clock in
        │                          │
        ▼                          ▼
    Check store open          Check store open
        │                          │
        ▼                          ▼
    Both pass                 Both pass
        │                          │
        ▼                          ▼
    Insert shift              Insert shift
        │                          │
        ▼                          ▼
    SUCCESS                   SUCCESS

Result: Both clocked in (correct behavior)
```

### Scenario: Two Staff Complete Same Session
```
Staff A clicks complete    Staff B clicks complete
        │                          │
        ▼                          ▼
    Check session active      Check session active
        │                          │
        ▼                          ▼
    Both see active          Both see active
        │                          │
        ▼                          ▼
    Update status            Update status
        │                          │
        ▼                          ▼
    SUCCESS                   ERROR (status changed)

Result: First to submit wins, second gets error
```

### Scenario: Store Close While Employee Processing Payment
```
Manager closes store    Employee completing session
        │                          │
        ▼                          │
    Check no active sessions      │
        │                          │
        ▼                          ▼
    ERROR: Active session     Payment processed
                                   │
                                   ▼
                              Session complete
                                   │
                                   ▼
                              Manager can now close

Result: Store close blocked until session complete
```

---

# Data Validation Summary

## Phone Number Validation (India)
```javascript
Valid: /^[6-9]\d{9}$/
- Starts with 6, 7, 8, or 9
- Exactly 10 digits
- Examples: 9876543210, 7012345678
```

## Email Validation
```javascript
Valid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
- Has @ symbol
- Has domain
- No spaces
```

## Currency/Amount Validation
```javascript
Valid:
- Positive number
- Up to 2 decimal places
- Examples: 100, 99.50, 1500.00
Invalid:
- Negative numbers
- More than 2 decimals
- Non-numeric
```

## Date/Time Validation
```javascript
Date: YYYY-MM-DD (e.g., 2026-01-25)
Time: HH:MM or HH:MM:SS (e.g., 14:30, 14:30:00)
```

---

# System Limits

## Operational Limits
| Item | Limit | Reason |
|------|-------|--------|
| Stores per Owner | 50 | Performance |
| Staff per Store | 100 | UI/Performance |
| Services per Session | 20 | Practical limit |
| Products per Session | 50 | Practical limit |
| Queue Size | 200 | UI/Performance |
| Appointments per Day | 500 | Per store |

## Input Limits
| Field | Max Length |
|-------|------------|
| Name | 100 chars |
| Phone | 10 digits |
| Email | 255 chars |
| Notes | 1000 chars |
| Description | 500 chars |
| Address | 500 chars |

## Session/Timeout Limits
| Item | Duration |
|------|----------|
| Login Session | 7 days |
| Passcode Lock | 15 minutes |
| Geofence Prompt | 30 seconds |
| Auto-save Interval | 30 seconds |
| Location Update | 30 seconds |

---

*Scenarios & Conditions Reference v2.0 - Updated with comprehensive business rules*
