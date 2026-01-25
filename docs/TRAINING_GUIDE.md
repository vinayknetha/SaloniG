# SalonMate Training Guide

## Complete Role-Based Training Documentation

**Version:** 1.0  
**Last Updated:** January 2026

---

# Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Owner Guide](#owner-guide)
4. [Manager Guide](#manager-guide)
5. [Employee (Barber/Stylist) Guide](#employee-guide)
6. [Common Features](#common-features)
7. [Troubleshooting](#troubleshooting)

---

# Introduction

## What is SalonMate?

SalonMate is a comprehensive salon and barber shop management system designed to streamline daily operations, track employee performance, manage appointments, and provide real-time business insights.

## System Requirements

- Modern web browser (Chrome, Firefox, Safari, Edge)
- Stable internet connection
- Location services enabled (for clock-in/out and tracking features)
- Mobile device or computer

## Accessing the Application

1. Open your web browser
2. Navigate to your SalonMate URL (provided by your administrator)
3. Enter your login credentials (email/username and password)

---

# Getting Started

## Login Screen

When you open SalonMate, you'll see the login screen with options to:

1. **Login** - Enter your username/email and password
2. **Forgot Password** - Reset your password via email
3. **Sign Up** - Register a new business (for new owners)
4. **Book Online** - Customer-facing booking portal
5. **Kiosk Mode** - In-store customer self-service

### First-Time Login

1. Enter the credentials provided by your manager/owner
2. You may be prompted to set up a passcode for quick login
3. Allow location permissions when prompted (required for clock-in)

### Quick Passcode Login

If you've set up a 4-digit passcode:
1. The app will recognize your device
2. Enter your passcode for quick access
3. Use "Login with Password" if passcode fails

---

# Owner Guide

## Overview

As an Owner, you have complete access to all features across all stores in your business. You can:
- Manage multiple stores
- Add and manage staff
- View all financial reports
- Configure business settings
- Track employee locations
- Approve cash advances
- Access all dashboards

## Dashboard

### Main Dashboard Elements

1. **Header Bar**
   - Store status indicator
   - Theme toggle (light/dark)
   - Profile menu
   - Notifications

2. **Navigation Menu** (Click your profile icon)
   - Dashboard
   - My Profile
   - Staff Management
   - Store Management
   - Appointments
   - Cash Management
   - Services Catalog
   - Live Tracking
   - Settings
   - Logout

---

## Store Management

### Accessing Store Management
Menu → Store Management

### Adding a New Store

1. Click **"+ Add Store"**
2. Fill in required information:
   - **Store Name** - Unique identifier for the location
   - **Address** - Full physical address
   - **Phone** - Store contact number
   - **Opening Time** - Store opening hour
   - **Closing Time** - Store closing hour
   - **Geofence Radius** - Distance in meters for location tracking (default: 100m)
   - **Store Coordinates** - Latitude/Longitude for map features

3. Click **"Create Store"**

### Editing Store Details

1. Find the store in the list
2. Click the **Edit** icon
3. Update any fields
4. Save changes

### Store Status Indicators

- 🟢 **Open** - Store is currently operating
- 🔴 **Closed** - Store is closed for the day
- ⚪ **Not Yet Opened** - Waiting to be opened today

### Assigning Store Manager

1. Open store details
2. Click **"Assign Manager"**
3. Select from available managers
4. Confirm assignment

---

## Staff Management

### Accessing Staff Management
Menu → Staff Management

### Adding New Staff

1. Click **"+ Add Employee"**
2. Complete the form sections:

**Personal Information:**
- First Name, Last Name
- Display Name
- Email Address
- Phone Number
- Profile Photo

**Employment Details:**
- Employee Code (auto-generated or custom)
- Designation (Owner, Manager, Barber, Stylist, etc.)
- Department
- Employment Type (Full-time, Part-time, Contract, etc.)
- Hire Date
- Probation End Date

**Store Assignment:**
- Primary Store
- Additional Stores (for multi-store employees)
- Assignment Type (Primary, Secondary, Floating)

**Compensation:**
- Pay Type (Monthly, Daily, Hourly, Commission-only)
- Base Salary / Rate
- Commission Enabled
- Commission Percentage
- Tip Eligible

**Permissions:**
- Can Open Store
- Can Close Store
- Can Approve Advances
- Can View Opening Cash

**Banking Details:**
- Bank Name
- Account Number
- IFSC Code
- Account Holder Name

3. Click **"Create Employee"**
4. Share login credentials with the employee

### Employee Status Types

| Status | Description |
|--------|-------------|
| Active | Currently employed and can work |
| Inactive | Temporarily not working |
| On Leave | Approved leave of absence |
| Suspended | Temporarily restricted |
| Probation | New employee trial period |
| Terminated | No longer employed |

### Viewing Employee Details

1. Click on any employee card
2. View tabs:
   - **Profile** - Personal information
   - **Employment** - Work details
   - **Compensation** - Pay structure
   - **Performance** - Ratings and stats
   - **Documents** - Uploaded files
   - **History** - Work history

### Editing Employee Information

1. Click the employee card
2. Click **"Edit"** button
3. Update necessary fields
4. Save changes

---

## Live Tracking

### Accessing Live Tracking
Menu → Live Tracking

### Features

**Map View:**
- Real-time employee positions on map
- Store geofence circle overlay
- Color-coded markers:
  - 🟢 Green - Inside geofence
  - 🔴 Red - Outside geofence

**Employee List:**
- Search by name or employee code
- Filter by:
  - All employees
  - Inside geofence
  - Outside geofence
  - By role/designation

**Sort Options:**
- By name
- By distance from store
- By last update time

**Auto-Refresh:**
- 15 seconds
- 30 seconds
- 1 minute
- Manual refresh

### Geofence Monitoring

When an employee leaves the store geofence while clocked in:
1. System detects the exit
2. Employee receives prompt
3. Options: Take Break or Continue Working
4. If no response in 30 seconds, recorded as anomaly

---

## Tracking Anomalies

### Accessing Anomalies Dashboard
Menu → Live Tracking → Anomalies Tab

### Dashboard Statistics

- **Total Anomalies** - All recorded incidents
- **Needs Review** - Pending manager review
- **High Severity** - Critical incidents
- **Avg Distance** - Average distance outside geofence

### Anomaly Types

| Type | Description |
|------|-------------|
| Geofence Exit | Employee left store boundary |
| Extended Absence | Long period outside geofence |
| Unauthorized Location | Employee at unexpected location |
| Clock Anomaly | Unusual clock-in/out pattern |

### Reviewing Anomalies

1. Click on any anomaly entry
2. View details:
   - Employee name
   - Date/Time
   - Duration
   - Distance from store
   - Employee response (if any)

3. Actions:
   - **Mark Reviewed** - Add review notes
   - **Dismiss** - Mark as false positive
   - **Export** - Download as CSV

### Filtering Anomalies

- Date range selection
- Status (All, Pending, Reviewed)
- Severity level
- Employee filter
- Type filter

---

## Cash Management (Galla)

### Accessing Cash Management
Menu → Cash Management

### Daily Cash Flow

**Opening Balance:**
- View opening cash for each store
- See who opened and when

**Today's Transactions:**
- Cash received from services
- Cash expenses
- Cash advances
- Deposits

**Expected Closing Balance:**
```
Expected = Opening + Cash Sales - Expenses - Advances
```

### Cash Operations

**Add Cash In:**
1. Click **"+ Cash In"**
2. Select category:
   - Service Payment
   - Deposit
   - Other Income
3. Enter amount
4. Add description
5. Submit

**Add Cash Out:**
1. Click **"+ Cash Out"**
2. Select category:
   - Utility Bills
   - Supplies
   - Petty Cash
   - Other Expense
3. Enter amount
4. Add description
5. Attach receipt (optional)
6. Submit

### Cash Advance Requests

**Viewing Requests:**
1. Navigate to "Advance Requests" tab
2. See pending, approved, and rejected requests

**Approving/Rejecting:**
1. Click on pending request
2. Review details:
   - Requester name
   - Amount requested
   - Reason
   - Current advance balance
3. Click **"Approve"** or **"Reject"**
4. Add notes if needed

---

## Appointments Dashboard

### Accessing Appointments
Menu → Appointments

### Views

**Calendar View:**
- Daily, Weekly, Monthly views
- Color-coded by status
- Drag to reschedule

**List View:**
- Filterable table
- Quick actions

### Appointment Statuses

| Status | Color | Description |
|--------|-------|-------------|
| Booked | Blue | Confirmed appointment |
| Checked-In | Green | Customer arrived |
| In Progress | Yellow | Service ongoing |
| Completed | Gray | Service finished |
| No-Show | Red | Customer didn't arrive |
| Cancelled | Striped | Appointment cancelled |

### Creating Appointments (Manual)

1. Click **"+ New Appointment"**
2. Enter details:
   - Customer name and phone
   - Select services
   - Preferred staff (optional)
   - Date and time
   - Notes

3. Confirm booking

### Managing Walk-Ins

1. Use "Quick Check-In" from dashboard
2. Enter customer phone
3. Select services
4. Assign to available staff

---

## Services Catalog

### Accessing Services
Menu → Services Catalog

### Managing Services

**Adding a Service:**
1. Click **"+ Add Service"**
2. Enter:
   - Service Name
   - Category (Haircut, Coloring, Spa, etc.)
   - Duration (minutes)
   - Price
   - Description
   - Skill level required

**Editing Services:**
1. Find service in list
2. Click Edit icon
3. Update details
4. Save

**Service Categories:**
- Haircuts
- Styling
- Coloring
- Spa & Wellness
- Facial
- Grooming
- Packages

---

## Product Inventory

### Accessing Inventory
Menu → Services Catalog → Product Inventory Tab

### Managing Products

**Adding Products:**
1. Click **"+ Add Product"**
2. Enter:
   - Product name
   - SKU/Barcode
   - Category
   - Purchase price
   - Selling price
   - Current stock
   - Minimum stock level
   - Supplier info

**Stock Adjustments:**
1. Find product
2. Click "Adjust Stock"
3. Enter adjustment (+/-)
4. Add reason
5. Submit

### Low Stock Alerts

Products below minimum stock level are highlighted in red.

---

## Reports & Analytics

### Owner Dashboard Stats

**Daily Metrics:**
- Total revenue
- Number of services
- Average ticket value
- Walk-ins vs Appointments

**Employee Performance:**
- Services completed
- Revenue generated
- Tips earned
- Customer ratings

**Store Comparison:**
- Revenue by store
- Staff performance by location
- Busiest hours/days

---

## Business Settings

### Notification Settings
Menu → Settings

**Configure:**
- Email notifications
- SMS notifications (via MSG91)
- Push notifications
- Notification triggers:
  - Appointment reminders
  - Cash alerts
  - Employee alerts

### Store Operations History
Menu → Store Management → Operations History

View complete log of:
- Store openings/closings
- Cash variances
- Responsible staff
- Notes and explanations

---

# Manager Guide

## Overview

As a Manager, you have access to features specific to your assigned store(s):
- Open/Close store
- Manage daily operations
- View store staff and schedules
- Handle appointments
- Cash management for your store
- View staff location (during shifts)

## Key Differences from Owner

| Feature | Owner | Manager |
|---------|-------|---------|
| View all stores | ✅ | ❌ (Only assigned stores) |
| Add stores | ✅ | ❌ |
| Add staff | ✅ | ❌ |
| Approve advances | ✅ | ✅ |
| Cash management | All stores | Assigned store |
| Live tracking | All stores | Assigned store |
| Reports | Business-wide | Store-specific |

---

## Store Opening Procedure

### Pre-Opening Checklist

1. Arrive at store location
2. Open SalonMate app
3. Ensure location services are enabled

### Opening the Store

1. Navigate to **Store Operations** or click **"Open Store"** banner
2. System verifies your location (must be within geofence)
3. Enter **Opening Cash Balance**
4. Check the responsibility acknowledgment box:
   > "I confirm the opening cash balance is accurate and I accept responsibility for today's operations"
5. Add any opening notes (optional)
6. Click **"Open Store"**

### Location Verification

If you're outside the store geofence:
- Error message: "You are Xm away from the store"
- Move closer to the store location
- Try again once within range

### After Opening

- Store status changes to "Open"
- You are automatically clocked in
- Location tracking begins
- Dashboard becomes available

---

## Store Closing Procedure

### Pre-Closing Requirements

1. All staff must clock out (or will be auto-clocked out)
2. All active sessions must be completed
3. Cash count must be performed

### Closing the Store

1. Click **"Close Store"** from dashboard or Store Operations
2. System verifies your location
3. Review the closing summary:
   - Opening balance
   - Cash sales
   - Expenses
   - Expected closing balance

4. Enter **Actual Cash Count**
5. If variance exists, enter explanation:
   > "Variance Reason: [Your explanation]"
6. Check responsibility acknowledgment
7. Add closing notes (optional)
8. Click **"Close Store"**

### Cash Variance Rules

| Variance | Action Required |
|----------|-----------------|
| ₹0 | No explanation needed |
| ₹1-100 | Note recommended |
| ₹100+ | Explanation required |

---

## Managing Your Team

### Daily Staff Overview

View from Dashboard:
- Who is clocked in
- Current status (Working/On Break)
- Active sessions

### Assigning Walk-Ins

1. Customer checks in via kiosk or you enter manually
2. View available staff
3. Assign to appropriate barber
4. Staff receives notification

### Handling Staff Issues

**Employee Running Late:**
- Contact them directly
- Note in system if needed

**Employee Left Geofence:**
- Check anomalies dashboard
- Follow up as needed

**Break Management:**
- View break times
- Ensure coverage

---

## Daily Cash Operations

### Morning Setup

1. Verify opening cash
2. Ensure petty cash is available
3. Check for pending advance requests

### Throughout the Day

**Recording Cash Sales:**
- Automatic when sessions are completed with cash payment

**Recording Expenses:**
1. Click **"+ Cash Out"**
2. Select category
3. Enter amount and description
4. Save

### End of Day

1. Count physical cash
2. Compare to system expected balance
3. Record actual count during store closing
4. Explain any variance

---

## Appointment Management

### Daily View

1. Open Appointments dashboard
2. View today's scheduled appointments
3. Check for any notes or special requests

### Handling Check-Ins

**Customer Arrives:**
1. Find their appointment
2. Click **"Check In"**
3. Customer joins the queue
4. Assign to available staff

**Walk-In Customer:**
1. Click **"Quick Check-In"**
2. Enter phone number
3. Add to queue

**No-Show:**
1. Wait 15 minutes past appointment time
2. Click **"Mark No-Show"**
3. System records for analytics

---

# Employee Guide

## Overview

As an Employee (Barber/Stylist), your main functions are:
- Clock in/out
- Manage your services
- Handle customer sessions
- Request cash advances
- View your earnings

---

## Clocking In

### Requirements

1. Be at the store location (within geofence)
2. Have location services enabled
3. Be scheduled to work (or have permission)

### Clock-In Process

1. Open SalonMate app
2. If store is open, you'll see the clock-in screen
3. Click **"Start Shift"**
4. Location is verified automatically
5. If successful, your shift begins

### Clock-In Errors

**"You are Xm away from the store"**
- You're outside the geofence
- Move closer to the store
- Try again

**"Store is closed"**
- Store hasn't been opened yet
- Contact your manager
- Or open the store (if authorized)

---

## Your Dashboard

### Shift Status Bar

When clocked in, you'll see:
- **Shift Active** - Time elapsed since clock-in
- **Break Time** - Total break time today
- **Status** - CLOCKED IN / ON BREAK
- **Location** - Inside/Outside store + distance

### Quick Actions

- **Take Break** - Start your break
- **Clock Out** - End your shift
- **Start Service** - Begin new customer session

---

## Managing Services

### Starting a New Service

1. Click **"Start Service"** or accept from queue
2. Enter customer details:
   - Phone number (checks for returning customer)
   - Name
3. Select services:
   - Browse by category
   - Click to add to cart
   - Adjust quantities if needed
4. Click **"Start"**

### During the Service

- Timer shows elapsed time
- Services list shows what's included
- Add/remove services as needed
- Add notes for future reference

### Completing a Service

1. Ensure all services are done
2. Click **"Complete Service"**
3. Review total amount
4. Select payment method:
   - Cash
   - UPI/Online
   - Split payment
5. Enter tip amount (if any)
6. Click **"Confirm Payment"**

### Payment Options

| Method | Process |
|--------|---------|
| Cash | Count and verify |
| UPI | Customer scans QR or pays |
| Online | Card payment |
| Split | Partial cash + partial online |

---

## Taking Breaks

### Starting a Break

1. Click **"Take Break"** button
2. Break timer starts
3. Status changes to "ON BREAK"

### Ending a Break

1. Return to work area
2. Click **"Resume Work"**
3. Break time is recorded
4. Status returns to "CLOCKED IN"

### Break Rules

- Complete any active service before break
- Return to geofence after break
- Extended breaks may be flagged

---

## Geofence Monitoring

### What Happens When You Leave

If you leave the store geofence while clocked in:

1. **System detects exit**
2. **30-second countdown appears**
3. **Options:**
   - "Yes, Take Break" - Starts break automatically
   - "Stay Working" - Acknowledges you're still working
   - No response - Recorded as anomaly

### Avoiding Issues

- Start break before leaving store
- Return promptly from breaks
- Respond to prompts quickly

---

## Cash Advance Requests

### Requesting an Advance

1. Navigate to **Cash Management**
2. Click **"Request Advance"**
3. Enter:
   - Amount needed
   - Reason for advance
4. Submit request

### Advance Limits

- Your advance limit is set by management
- Cannot exceed available limit
- Outstanding advances reduce available limit

### Checking Request Status

1. Go to Cash Management
2. View "My Requests" tab
3. See status:
   - Pending - Awaiting approval
   - Approved - Ready for collection
   - Rejected - Denied with reason

---

## Clocking Out

### End of Shift

1. Complete any active services
2. Click **"Clock Out"** button
3. Location verified
4. Shift summary appears:
   - Total work time
   - Break time
   - Services completed
   - Earnings
5. Click **"Done"**

### Clock-Out Restrictions

You cannot clock out if:
- You have an active service in progress
- (Complete or transfer the service first)

---

## Viewing Your Earnings

### Daily Summary

From dashboard, view:
- Services completed today
- Total revenue generated
- Tips received
- Commission earned

### Earnings Dashboard

Navigate to **Earnings** (if available):
- Daily/Weekly/Monthly views
- Commission breakdown
- Tips summary
- Payment history

---

## Multi-Store Employees

If you work at multiple stores:

### Switching Stores

1. Clock in at your current store
2. Use **"Switch Store"** option (if enabled)
3. Select destination store
4. System records store switch

### Important Notes

- You can only be clocked into one store at a time
- Switching stores records time at each location
- Your manager sees all store activity

---

# Common Features

## Theme Toggle

### Switching Between Light/Dark Mode

1. Find the lightbulb icon (header or login screen)
2. Click to toggle
3. Preference is saved automatically

---

## Language Selection

### Changing Language

1. Find language selector (usually in profile menu)
2. Available languages:
   - English
   - Hindi
   - Malayalam
3. Select preferred language
4. App refreshes with new language

---

## Profile Management

### Viewing Your Profile

1. Click profile icon (top right)
2. Select **"My Profile"**
3. View your information

### Updating Profile

1. Open profile
2. Click **"Edit"**
3. Update:
   - Display name
   - Phone number
   - Email
   - Profile photo
4. Save changes

---

## Security Settings

### Accessing Security
Profile Menu → Security

### Change Password

1. Click **"Change Password"**
2. Enter current password
3. Enter new password
4. Confirm new password
5. Save

### Set Up/Change Passcode

1. Click **"Set Passcode"** or **"Change Passcode"**
2. Enter your password to verify
3. Enter 4-digit passcode
4. Confirm passcode
5. Save

### Remove Passcode

1. Click **"Remove Passcode"**
2. Enter password to confirm
3. Passcode is disabled

### Trusted Devices

View and manage devices that can use quick login.

---

## Notifications

### Types of Notifications

- **Appointment Reminders** - Upcoming bookings
- **New Bookings** - When customers book
- **Cash Alerts** - Low cash, variance warnings
- **Staff Alerts** - Clock-in/out, anomalies
- **System Alerts** - Important updates

### Managing Notifications

1. Go to Settings → Notifications
2. Toggle notification types on/off
3. Configure channels (SMS, Email, Push)

---

# Troubleshooting

## Login Issues

### "Invalid Credentials"

- Check username/email spelling
- Verify password (case-sensitive)
- Try password reset

### "Account Locked"

- Too many failed attempts
- Wait 15 minutes or contact admin

### Forgot Password

1. Click "Forgot Password"
2. Enter email
3. Check email for reset link
4. Create new password

---

## Location Issues

### "Location Permission Denied"

1. Open device settings
2. Find SalonMate/Browser
3. Enable location permission
4. Refresh app

### "Unable to Determine Location"

- Ensure GPS is enabled
- Move to area with better signal
- Try WiFi + GPS together

### "You Are Outside the Store Geofence"

- Move closer to store
- Check if standing near boundaries
- Report to manager if persistent

---

## Clock-In/Out Problems

### "Cannot Clock In"

- Verify location services enabled
- Check if store is open
- Confirm you're within geofence
- Contact manager

### "Cannot Clock Out - Active Session"

- Complete or transfer your current service
- Then try clocking out again

### Session Not Saving

- Check internet connection
- Wait for sync
- Don't close app during save
- Contact support if persistent

---

## App Performance

### App Running Slowly

- Close other apps
- Clear browser cache
- Check internet speed
- Try logging out and back in

### Data Not Updating

- Pull to refresh
- Check internet connection
- Log out and log back in

---

## Cash Management Issues

### Variance Not Matching

- Recount physical cash
- Check all transactions recorded
- Verify no missing entries
- Document unexplained variance

### Advance Request Not Appearing

- Refresh the page
- Check with manager
- Verify submission was completed

---

## Contact Support

For issues not covered here:

1. **Contact Your Manager** - For day-to-day issues
2. **Contact Owner** - For access/permission issues
3. **Technical Support** - For system bugs/errors

---

# Appendix

## Keyboard Shortcuts (Desktop)

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Quick search |
| `Esc` | Close modal |
| `Enter` | Confirm action |

## Status Color Codes

| Color | Meaning |
|-------|---------|
| 🟢 Green | Active/Online/Inside |
| 🔴 Red | Inactive/Error/Outside |
| 🟡 Yellow | Warning/Pending |
| 🔵 Blue | Information/Scheduled |
| ⚪ Gray | Neutral/Completed |

## Session Type Codes

| Type | Description |
|------|-------------|
| WALK_IN | Customer walked in |
| ONLINE_BOOKING | Booked via app/website |
| PHONE_BOOKING | Booked via phone call |
| KIOSK | Self-service kiosk registration |

---

*End of Training Guide*

*For the latest updates and features, check release notes or contact your system administrator.*
