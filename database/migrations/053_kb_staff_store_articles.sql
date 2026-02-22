-- Migration 053: Add Knowledge Base articles for Staff & Store Management
-- Adds folders: Clock In & Clock Out, Store Open & Close, Break Management & Location Tracking
-- Adds 5 detailed articles covering all edge cases

-- New folders under Staff & Store Management category
INSERT INTO kb_folders (category_id, name, slug, description, sort_order) VALUES
  ((SELECT category_id FROM kb_categories WHERE slug = 'staff-store-management'), 'Clock In & Clock Out', 'clock-in-clock-out', 'How staff clock in and out of their shifts', 1),
  ((SELECT category_id FROM kb_categories WHERE slug = 'staff-store-management'), 'Store Open & Close', 'store-open-close', 'How to open and close your store each day', 2),
  ((SELECT category_id FROM kb_categories WHERE slug = 'staff-store-management'), 'Break Management & Location Tracking', 'break-management-location-tracking', 'Taking breaks and how geofence tracking works', 3)
ON CONFLICT (slug) DO NOTHING;

-- Articles
INSERT INTO kb_articles (folder_id, title, slug, content, excerpt, status, tags, published_at) VALUES

-- Article 1: Clock In
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'clock-in-clock-out'),
  'How to Clock In to Your Shift',
  'how-to-clock-in',
  '## How to Clock In to Your Shift

Clocking in records the start of your work day. Every staff member must clock in before they can start serving customers.

### Who Can Clock In

All staff members (Owner, Manager, Barber/Stylist) can clock in at any store they are assigned to.

### Before You Clock In

1. **Arrive at the store** physically
2. **Turn on Location Services** (GPS) on your phone
3. **Open the SalonMate app** in your browser or phone
4. **Make sure the store is open** — you cannot clock in if the store has not been opened for the day

### Step-by-Step: Clocking In

1. Open the SalonMate app
2. If the store is open, you will see the shift screen with a **"Start Shift"** or **"Clock In"** button
3. Tap **"Clock In"**
4. The app will request your location — **allow** the permission if prompted
5. Your GPS coordinates are recorded and your shift begins
6. You will see a confirmation: **"Shift Started"**
7. The shift timer begins counting your work hours

### What Happens Behind the Scenes

- Your clock-in time is recorded with GPS coordinates
- A location tracking session begins (periodic location updates)
- Your status changes to **"Clocked In"**
- You appear as active on the manager''s dashboard and Live Map

### After Clocking In: Your Dashboard

Once clocked in, your dashboard shows:

| Element | What It Shows |
|---------|---------------|
| **Shift Timer** | Total time since clock-in |
| **Break Timer** | Total break time taken |
| **Status** | Clocked In / On Break |
| **Location** | Distance from store (e.g., "Inside Store (0m)") |

### Quick Actions Available After Clock-In

- **Start Service** — Begin a new customer session
- **Take Break** — Start your break
- **Clock Out** — End your shift

### Common Clock-In Errors and Solutions

| Error Message | Cause | What To Do |
|---------------|-------|------------|
| "Store is closed" | The store has not been opened for the day | Wait for a Manager or Owner to open the store, or open it yourself if you have permission |
| "You are Xm away from the store" | You are outside the geofence boundary | Move closer to the store. The geofence is typically 100 metres from the store centre |
| "Location not available" | GPS is turned off or unavailable | Go to your phone Settings and enable Location Services / GPS |
| "Permission denied" | The browser or app does not have location access | Allow location permission for SalonMate in your browser or phone settings |
| "Already clocked in" | You already have an active shift today | You are already working. Check your dashboard for shift status |

### Edge Cases

**What if the store is not open yet?**
You cannot clock in until the store is opened. If you are the first person to arrive and have permission to open the store, you will see the **Store Open** screen first. You can optionally check "Clock in automatically after opening" to save a step.

**What if I am assigned to multiple stores?**
You clock in at whichever store you are starting your day at. During your shift, you can switch stores using the **Switch Store** feature without clocking out first.

**What if I clocked out earlier and want to start a new shift?**
You can clock in again on the same day. The system will create a new shift record for you.

**What if my GPS is inaccurate?**
The system records your GPS accuracy in metres. If you are clearly at the store but GPS shows you far away, try stepping outside briefly for a better signal, then try again.

**What if geofence is disabled for the store?**
If the owner has disabled geofence checking in settings, location verification is skipped and you can clock in from anywhere. A blue info message will confirm "Location Check Disabled".',
  'Learn how to clock in to start your shift, including location requirements and troubleshooting common errors.',
  'published',
  ARRAY['clock-in', 'shift', 'start-shift', 'location', 'geofence'],
  CURRENT_TIMESTAMP
),

-- Article 2: Clock Out
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'clock-in-clock-out'),
  'How to Clock Out and End Your Shift',
  'how-to-clock-out',
  '## How to Clock Out and End Your Shift

Clocking out records the end of your work day and calculates your total hours worked.

### Who Can Clock Out

Any staff member who is currently clocked in can clock out. Managers and Owners can also **force clock out** all staff when closing the store.

### Before You Clock Out

1. **Complete all active services** — you cannot clock out while serving a customer
2. **Process all pending payments** — make sure all sessions are finalised
3. **Be at the store** (within the geofence) for location verification

### Step-by-Step: Clocking Out

1. Tap the **"Clock Out"** button on your dashboard
2. The app verifies your location
3. Your **Shift Summary** is displayed:
   - Total work time
   - Break time taken
   - Number of services completed
   - Revenue generated
   - Tips earned
4. Review the summary and tap **"Done"**
5. Your shift is now complete

### What Gets Recorded

| Field | Description |
|-------|-------------|
| **Clock-Out Time** | Exact time you clocked out |
| **GPS Location** | Your coordinates at clock-out |
| **Actual Hours** | Total hours worked (shift time minus break time) |
| **Break Hours** | Total time spent on breaks |
| **Method** | How you clocked out (app, manual, auto, force) |

### Common Clock-Out Errors and Solutions

| Error Message | Cause | What To Do |
|---------------|-------|------------|
| "Active session in progress" | You have an unfinished customer service | Complete or transfer your active service first, then try again |
| "Outside geofence" | You are not at the store | Return to the store (within the geofence boundary) and try again |
| "Already clocked out" | You have already ended your shift today | No action needed — your shift is already recorded |

### Edge Cases

**What if I forget to clock out?**
The system has an automatic safety net. If you remain "clocked in" for more than **48 hours** without clocking out, the system will automatically clock you out. In this case:
- Your clock-out time is set to **12 hours** after your clock-in time
- The clock-out method is recorded as **"auto"**
- A note is added: "Auto clock-out: shift exceeded 48 hours without clock-out"
- Your manager will be able to see this and correct your hours if needed

**What if the store is being closed and I am still clocked in?**
When a Manager or Owner closes the store, the system checks for clocked-in staff. They have two options:
1. **Ask you to clock out manually** — they will see a list of staff still clocked in
2. **Force clock out all staff** — the system automatically clocks out everyone with the note "Force logged out by [Manager Name] during store close"

**What if I need to leave early?**
Simply clock out using the normal process. Your actual hours will reflect the shorter shift.

**What if my location is not working at clock-out?**
If geofence is enabled and your GPS is not working, try enabling location services in your phone settings. If the problem persists, ask your manager to assist.

### Clock-Out Methods Explained

| Method | Meaning |
|--------|---------|
| **app** | You clocked out normally through the app |
| **manual** | A manager manually recorded your clock-out |
| **auto** | System auto-clocked you out after 48 hours |
| **force_logout** | Manager force-logged you out during store close |',
  'Learn how to clock out, review your shift summary, and handle edge cases like forgotten clock-outs.',
  'published',
  ARRAY['clock-out', 'shift', 'end-shift', 'shift-summary', 'force-logout'],
  CURRENT_TIMESTAMP
),

-- Article 3: Store Open
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'store-open-close'),
  'How to Open Your Store for the Day',
  'how-to-open-store',
  '## How to Open Your Store for the Day

Opening the store is the first step each day. It records who opened, the starting cash in the drawer, and enables staff to clock in.

### Who Can Open the Store

| Role | Can Open? |
|------|-----------|
| **Owner** | Yes (always) |
| **Manager** | Yes (always) |
| **Barber/Stylist** | Only if the **canOpenStore** permission is enabled for them |

By default, all staff can open the store unless the permission has been explicitly turned off by the Owner.

### Before Opening the Store

1. **Arrive at the store** physically
2. **Turn on Location Services** (GPS) on your phone
3. **Count the cash** in the drawer

### Step-by-Step: Opening the Store

1. Open SalonMate — if the store is closed, you will see the **Store Open** screen
2. The app verifies your location (if geofence is enabled)
   - You will see a green checkmark: **"You''re at [Store Name]!"**
   - If geofence is disabled, you will see a blue info message instead
3. Enter the **Opening Cash** amount (the physical cash in the drawer)
4. Optionally add **Notes** (e.g., "Starting the day with extra float")
5. Check the **Responsibility checkbox** — you must accept responsibility for the opening balance
6. Tap **"Open Store"**
7. The store status changes to **Open** and staff can now clock in

### Opening Cash: How It Works

There are two ways the opening cash gets set:

**Option A: Auto Carry-Forward (First Arrival)**
When you are the first person to arrive:
- The system automatically fills in yesterday''s closing cash as today''s opening amount
- This field is **locked by default** — only the Owner can unlock and edit it
- A blue info box shows: "Auto-filled from yesterday''s closing cash"
- If this is the very first time (no previous closing cash), you will see: "First time setup — Enter the cash in the drawer"

**Option B: Pre-Set Starting Cash (Manager/Owner)**
A Manager or Owner can pre-set the starting cash before anyone opens the store:
1. Go to the **Store Operations** page
2. Click **"Set Starting Cash"**
3. Enter the amount
4. The amount is saved and will pre-fill when someone opens the store

### What Gets Recorded When You Open

| Field | Description |
|-------|-------------|
| **Opened At** | Exact date and time |
| **Opened By** | Your name |
| **Opening Cash** | Amount of cash in the drawer |
| **Notes** | Any notes you added |
| **Responsibility** | That you accepted responsibility for the opening balance |

### Auto Clock-In After Opening

When opening the store as the first arrival, you will see a checkbox: **"Clock in automatically after opening"**. If checked, you will be clocked in immediately after the store is opened — saving you an extra step.

### Common Errors and Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "Store already opened today" | Someone else already opened the store | No action needed — the store is already open. You can proceed to clock in |
| "You are outside the store area" | You are not within the geofence | Move closer to the store and try again |
| "Location not available" | GPS is off or not working | Enable location services in your phone settings |
| "Permission denied" | Your account does not have the canOpenStore permission | Contact your Manager or Owner to either open the store or grant you permission |

### Edge Cases

**What if the store was not closed yesterday?**
If the previous day''s store was never closed (e.g., everyone forgot), the system will show that the store is still "open" from the previous day. A Manager or Owner should close the previous day''s operation first before opening a new day.

**What if the system auto-closed the store?**
If no one closed the store, the system automatically closes it **2 hours after the scheduled closing time** (configurable). In this case:
- The close is marked as **auto-closed**
- No one takes responsibility for the closing balance
- A notification is sent to the Owner

**Can I change the opening cash after opening?**
The opening cash is generally locked after the store is opened. Contact the Owner if a correction is needed.

**What if two people try to open at the same time?**
Only one open operation is allowed per store per day. The first person''s request succeeds, and the second person will see "Store already opened today."

**What if geofence is disabled?**
If the Owner has turned off geofence in store settings, location verification is skipped entirely. You can open the store from anywhere. A blue message confirms: "Location Check Disabled."

### Who Can See Cash Amounts?

Cash amounts (opening cash, closing cash, expected balance) are only visible to:
- **Owner**
- **Admin**
- **Manager**
- Staff with the designation of **Manager**, **Incharge**, or **Head**

Regular Barbers/Stylists do not see cash amounts in the UI.',
  'Step-by-step guide to opening your store each day, including cash handling, permissions, and troubleshooting.',
  'published',
  ARRAY['store-open', 'opening-cash', 'first-arrival', 'daily-operations'],
  CURRENT_TIMESTAMP
),

-- Article 4: Store Close
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'store-open-close'),
  'How to Close Your Store at End of Day',
  'how-to-close-store',
  '## How to Close Your Store at End of Day

Closing the store wraps up the day''s operations, records the final cash balance, and ensures all staff have clocked out.

### Who Can Close the Store

| Role | Can Close? |
|------|-----------|
| **Owner** | Yes (always) |
| **Manager** | Yes (always) |
| **Barber/Stylist** | Only if the **canCloseStore** permission is enabled for them |

By default, all staff can close the store unless the permission has been explicitly turned off.

### Before Closing the Store

1. Make sure **all staff have clocked out**
2. Make sure **all active services are completed**
3. **Count the physical cash** in the drawer
4. Be at the store (within geofence)

### Step-by-Step: Closing the Store

1. Go to the **Store Operations** page
2. Click **"Close Store"**
3. The system shows you the **Expected Cash Balance** (automatically calculated)
4. Enter the **Actual Cash Counted** — the physical cash you counted in the drawer
5. The system displays the **Cash Variance**:
   - **Green (Surplus)** — You have more cash than expected
   - **Red (Shortage)** — You have less cash than expected
   - **No variance** — The amounts match perfectly
6. If there is a variance, you **must add notes** explaining the difference
7. Check the **Responsibility checkbox** — you must accept responsibility for the closing balance
8. Click **"Close Store"**
9. The store status changes to **Closed**

### Expected Cash Balance: How It Is Calculated

The system automatically calculates what should be in the drawer:

```
Expected Balance = Opening Cash
                 + Cash Received from Services (today)
                 - Approved Cash Advances (today)
                 - Cash Expenses (today)
```

You can see the full breakdown:

| Component | Description |
|-----------|-------------|
| **Opening Cash** | What the store started with today |
| **Today''s Cash Sales** | Total cash received from completed sessions |
| **Total Advances** | Sum of all approved cash advances given to staff |
| **Total Expenses** | Sum of all cash-out operations (expenses, deposits, petty cash) |
| **Expected Balance** | The calculated amount that should be in the drawer |

### What Gets Recorded When You Close

| Field | Description |
|-------|-------------|
| **Closed At** | Exact date and time |
| **Closed By** | Your name |
| **Actual Closing Balance** | The cash you physically counted |
| **Expected Closing Balance** | The system-calculated amount |
| **Cash Variance** | Difference between actual and expected |
| **Notes** | Your notes (required if there is a variance) |
| **Responsibility** | That you accepted responsibility for the closing balance |

### Handling Clocked-In Staff

Before the store can close, all staff must be clocked out. When you try to close:

1. **If staff are still clocked in**, the system shows a warning with a list of names and their clock-in times
2. You have two options:
   - **Ask them to clock out** — tell each person to clock out through the app
   - **Force Logout All** — tap the "Force Logout All" button to automatically clock out everyone

When force-logging out staff:
- Each person''s clock record is updated with the current time
- The clock-out method is recorded as **"force_logout"**
- A note is added: "Force logged out by [Your Name] during store close"
- Their tracking sessions are ended

This includes **multi-store employees** who may have clocked in at a different store but are currently working at yours.

### Automatic Store Closing

If no one closes the store on time, the system has a safety net:

**Step 1: Staff Reminder (15 minutes before closing time)**
- SMS sent to all clocked-in staff
- "Store closing reminder" notification

**Step 2: Owner Reminders (every 15 minutes after closing time)**
- SMS sent to the business Owner
- Shows how many minutes past closing time
- Repeats every 15 minutes until the store is closed

**Step 3: Auto-Close (2 hours after closing time, configurable)**
- The system automatically closes the store
- Marked as **"auto-closed"**
- Closing responsibility is set to **false** (no one accepted responsibility)
- A note is added: "Auto-closed by system — store was not closed on time"
- Notification sent to Owner

### Common Errors and Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "Cannot close a store that has not been opened" | The store was never opened today | Open the store first, or check if it is already closed |
| "Cannot close store. The following staff are still clocked in: ..." | Staff have not clocked out | Ask them to clock out, or use the Force Logout All button |
| "You must accept responsibility for the close out balance" | You did not check the responsibility checkbox | Check the checkbox to confirm you accept responsibility for the closing balance |
| "Notes required" | There is a cash variance but no explanation | Add a note explaining the surplus or shortage |

### Edge Cases

**What if the store was opened yesterday and never closed?**
The system handles overnight operations. When you close, it will find the most recent open operation (even from a previous day) and close it. The close timestamp will be today even though the open was yesterday.

**What if the actual cash does not match the expected balance?**
This is called a **cash variance**. You must:
1. Re-count the physical cash to make sure your count is correct
2. Check for any unrecorded expenses or advances
3. Enter the actual amount and add detailed notes explaining the difference
4. The system allows you to proceed with the close even with a variance, as long as notes are provided

**What if I am the last person and I am still clocked in?**
You can force-logout yourself as part of the store close process. Alternatively, clock out first, then close the store.

**What if the system auto-closed and I want to record the correct closing cash?**
Contact the Owner. Auto-closes do not record a closing cash amount and the responsibility flag is set to false. The Owner may need to make corrections in the system.

**What about multi-store employees?**
When closing, the system checks for employees who are currently working at your store, even if they originally clocked in at a different store. They must also be clocked out or force-logged out before you can close.

### Daily Operations Calendar

The Store Operations page includes a **weekly calendar view** showing:
- Which days the store was opened and closed
- Who opened and closed each day
- Opening and closing times
- Cash amounts (visible to Managers and Owners only)
- Whether any day was auto-closed

Click any day to see its full details.',
  'Complete guide to closing your store, counting cash, handling variances, and managing staff clock-outs.',
  'published',
  ARRAY['store-close', 'closing-cash', 'cash-variance', 'force-logout', 'auto-close'],
  CURRENT_TIMESTAMP
),

-- Article 5: Break Management & Location Tracking
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'break-management-location-tracking'),
  'Break Management and Location Tracking',
  'break-management-and-location-tracking',
  '## Break Management and Location Tracking

SalonMate tracks your location during your shift and manages your break time. This guide explains how breaks work and what happens with geofence tracking.

---

### Taking a Break

#### Before Starting a Break
- **Finish any active service** — you cannot go on break while serving a customer
- **Start your break in the app before leaving** the store area

#### Step-by-Step: Starting a Break

1. Tap **"Take Break"** on your dashboard
2. Your break timer starts
3. Your status changes to **"On Break"**
4. You can now leave the store area (geofence) without triggering alerts

#### During Your Break
- Your break time is being recorded
- You can leave the geofence area freely
- You do **not** need to respond to any location prompts
- The break timer is visible on your dashboard

#### Step-by-Step: Ending a Break

1. Return to the store (inside the geofence)
2. Tap **"Resume Work"**
3. Your status returns to **"Clocked In"**
4. The break duration is added to your total break time

#### Break Best Practices

| Do | Don''t |
|----|--------|
| Start your break **before** leaving the store | Leave without starting a break first |
| Return to the store before resuming | Resume work while still outside the geofence |
| Keep breaks to a reasonable length | Take excessively long breaks without informing your manager |

### How Break Time Is Calculated

Your total break time is deducted from your shift duration:

```
Actual Work Hours = (Clock-Out Time - Clock-In Time) - Total Break Hours
```

For example:
- Clocked in at 9:00 AM, clocked out at 6:00 PM = 9 hours total
- Took 1 hour of breaks = **8 hours** of actual work recorded

---

### Location Tracking (Geofence)

#### What Is the Geofence?

The geofence is an invisible boundary around your store, typically **100 metres** from the store centre. While you are clocked in, the system periodically checks whether you are inside this boundary.

#### What Happens If You Leave the Geofence

If you leave the geofence area while clocked in (and **not** on break):

1. **The system detects you have left** the store area
2. **A 30-second countdown prompt appears** on your screen:

   "You appear to be outside the store. Are you taking a break?"

   Two options:
   - **"Yes, Take Break"** — starts your break automatically
   - **"Continue Working"** — dismisses the prompt (you stay clocked in)

   If you don''t respond within 30 seconds, it is recorded as an **anomaly**.

3. **After dismissing**, there is a **5-minute cooldown** before the prompt can appear again

#### How to Respond to the Geofence Prompt

| Your Situation | What to Tap |
|----------------|-------------|
| Actually taking a break or going to lunch | **"Yes, Take Break"** |
| Just stepped outside briefly (e.g., parking, delivery) | **"Continue Working"** |
| Running an errand for the store | **"Continue Working"** and notify your manager |
| GPS glitch (you are actually inside) | **"Continue Working"** |

#### If You Don''t Respond

- It is recorded as a **tracking anomaly**
- Your manager can see it in the anomaly log
- The anomaly includes your GPS coordinates and distance from the store
- You can explain the situation to your manager later

#### Anomaly Severity Levels

| Distance from Store | Severity |
|---------------------|----------|
| 100m - 200m | **Low** |
| 200m - 500m | **Medium** |
| Over 500m | **High** |

#### What Managers See

Managers can view the **Tracking Anomalies** report for their store, which shows:
- Staff name and time of anomaly
- Distance from store
- Whether a break was offered and the employee''s response
- GPS coordinates
- Severity level (low, medium, high)

Managers can then review each anomaly and mark it as:
- **Excused** — valid reason, no action needed
- **Documented** — noted for records
- **Warning Issued** — formal warning
- **Disciplinary Action** — serious violation

---

### Edge Cases

**What if my GPS is inaccurate and shows me outside when I am inside?**
GPS can sometimes be off by 20-50 metres, especially indoors. The geofence has a **20-metre buffer** built in (so a 100m geofence actually allows up to 120m). If you get a false alert, just tap "Continue Working."

**What if geofence is disabled for my store?**
If the Owner has turned off geofence in settings, location tracking prompts will not appear. You will not receive any geofence exit alerts. A blue message confirms: "Location Check Disabled."

**What if I switch stores during my shift?**
When you switch stores, the geofence check happens against the **new store''s location**. You must be within the target store''s geofence to complete the switch. Your tracking session is transferred to the new store.

**What if my phone battery dies while clocked in?**
Location updates will stop. When you come back online, tracking resumes. If you clock out on a different device, your clock-out will still be recorded. If you forget entirely, the auto clock-out system will handle it after 48 hours.

**Can I see my own location history?**
Location logs are available to Managers and Owners for oversight purposes. Staff can see their own shift details (clock times, break times) but not the raw GPS logs.',
  'Learn how breaks work, what geofence tracking does, and how to handle location prompts during your shift.',
  'published',
  ARRAY['breaks', 'geofence', 'location-tracking', 'anomaly', 'gps'],
  CURRENT_TIMESTAMP
)
ON CONFLICT (slug) DO NOTHING;
