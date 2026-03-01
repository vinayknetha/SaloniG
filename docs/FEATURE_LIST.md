# SalonMate — Complete Feature List

> Comprehensive salon and barbershop management platform with multi-store, multi-tenant operations.
>
> **Tech Stack:** React + TypeScript + Vite | Express.js | PostgreSQL (Neon) | Tailwind CSS
>
> **Database:** 106 tables | **Components:** 50+ | **API Endpoints:** 100+

---

## 1. Authentication & Security

| Feature | Description |
|---------|-------------|
| Email/Password Login | Multi-role authentication (Owner, Manager, Barber, SuperAdmin) |
| Quick Passcode Login | Device-based PIN with 7-day device recognition and fingerprinting |
| Password Reset | Email token-based password recovery |
| Trusted Device Management | View and revoke recognized devices |
| Staff Invitations | Email-based onboarding with invitation tokens and expiry |
| Super Admin Impersonation | View-only and full-access modes with complete audit trail |

---

## 2. Onboarding & Tenant Setup

| Feature | Description |
|---------|-------------|
| Multi-Step Business Registration | Plan selection, business scale, profile completion |
| Subscription Tiers | Basic, Professional, Enterprise plans |
| Post-Login Onboarding | Store creation, operating hours setup, geocoding |

---

## 3. Role-Based Dashboards

| Feature | Description |
|---------|-------------|
| Owner Panel | Business KPIs, multi-store overview, today's summary, quick navigation |
| Manager Panel | Store-specific stats, quick actions (Work, Activity, Cash, Store Open) |
| Barber Panel | Personal shift dashboard, session logging, break management |
| Super Admin Dashboard | Global tenant management, user browser, support tickets, knowledge base |

---

## 4. Live Employee Tracking & Geofencing

| Feature | Description |
|---------|-------------|
| Real-Time GPS Tracking | Live location logs for all staff with accuracy tracking |
| Geofence Configuration | Per-store radius and buffer zone setup |
| Live Tracking Map | Real-time map visualization, employee filtering, distance calculation |
| Geofence Exit Prompt | Alerts when employee leaves boundary, take-break option |
| Pre-Shift Tracking | Location monitoring before clock-in for store opening duties |
| Tracking Anomaly Detection | Violation reports, acknowledgment workflow, anomaly history |

---

## 5. Clock In/Out & Shift Management

| Feature | Description |
|---------|-------------|
| Time Tracking | Clock in/out with geofence verification |
| Break Management | Start/end breaks with time logging |
| Shift Summary | End-of-shift modal with revenue, sessions, breaks recap |
| Store-Aware Clock-In | Prevents clock-in if store is closed |
| Shift Templates | Recurring weekly schedules, assignment to staff |
| Shift Swaps | Request, approve/reject shift swaps with manager oversight |
| Leave Management | Leave requests, approval workflow, balance tracking, history |

---

## 6. Session & Service Workflow

| Feature | Description |
|---------|-------------|
| Client Search | Phone-based lookup, walk-in vs appointment identification |
| Active Session Tracking | Real-time session monitoring with service addition |
| Payment & Tips Collection | Multiple payment methods, tip tracking |
| Session Persistence | localStorage + server sync with offline support |
| Service History Logging | Complete session records per client |

---

## 7. Client Management

| Feature | Description |
|---------|-------------|
| Client Profiles | Comprehensive info — contact, preferences, notes, loyalty points |
| Photo Gallery | Before/after photos, style references, favorites |
| Service History | Full transaction timeline per client |
| Client Notes | Session-based and preference notes |
| Client Tags | Tagging and categorization for targeted outreach |

---

## 8. Appointments & Booking

| Feature | Description |
|---------|-------------|
| Online Booking | Staff and time slot selection, service browsing |
| Kiosk Registration Tracking | Walk-in customer registration via kiosk |
| Appointment Status Flow | Confirmed → Checked-In → Completed / Cancelled |
| Recurring Appointments | Series creation, exception handling, auto-generation |
| Notifications | Confirmation, reminder, and no-show alerts |
| Receipt Generation | Itemized receipts for completed appointments |

---

## 9. Customer Kiosk

| Feature | Description |
|---------|-------------|
| Self-Service Check-In | Standalone terminal for customer walk-ins |
| New Customer Registration | Multi-step form (phone → name → DOB → email) |
| Existing Customer Identification | Phone-based lookup and check-in |
| Inactivity Auto-Reset | 60-second timeout for unattended kiosk |
| Customer Code Generation | Unique code for queue/tracking |

---

## 10. Services Catalog & Management

| Feature | Description |
|---------|-------------|
| Service Browsing | Category-based organization with search |
| Bulk Service Upload | Spreadsheet import for mass service creation |
| Review & Approval Workflow | Service review before activation |
| Per-Store Custom Pricing | Store-specific enablement and pricing overrides |
| Service Export | Data export functionality |
| Store Services TV Display | Full-screen display with slideshow mode and browser fullscreen toggle |

---

## 11. Product & Inventory Management

| Feature | Description |
|---------|-------------|
| Product Management | CRUD with SKU, barcode, HSN code, GST configuration |
| Multi-Store Inventory | Track stock levels across all stores |
| Reorder Alerts | Configurable reorder levels with low stock notifications |
| Stock Adjustments | Adjustments with reason tracking and audit trail |
| Product Sales | Sales recording with revenue tracking by product |

---

## 12. Loyalty & Rewards Program

| Feature | Description |
|---------|-------------|
| Points Earning | Configurable modes — per visit or per rupee spent |
| Redemption Rules | Min/max thresholds, percentage limits |
| Points Expiry | Automatic expiration with configurable duration |
| Reminder Notifications | Alerts for unused points nearing expiry |
| Customer Dashboard | Loyalty balance, redemption history, lifetime points |

---

## 13. Discount Management

| Feature | Description |
|---------|-------------|
| Global Toggle | Enable/disable discounts across the business |
| Discount Types | Percentage and custom amount discounts |
| Granular Permissions | Per-store and per-employee discount rights |
| Max Limits | Maximum discount percentage caps |
| Reason Tracking | Required reason for discount application |
| Approval Workflows | Manager approval for discounts above threshold |

---

## 14. Payment & Cash Management

| Feature | Description |
|---------|-------------|
| Cash Requests | Creation and approval workflow |
| Cash Operations | Advances, settlements, movement tracking |
| Galla (Cash Register) | Daily records, entries, register management |
| Opening/Closing Cash | Set opening cash, reconcile at closing |
| Variance Tracking | Expected vs actual balance with alerts |
| Auto-Approve Thresholds | Automatic approval for small cash requests |
| Large Variance Alerts | Notifications for significant discrepancies |
| Receipt Generation | Itemized receipts with payment method tracking |

---

## 15. Store Management

| Feature | Description |
|---------|-------------|
| Multi-Store CRUD | Name, address, contact, timezone per store |
| Operating Hours | Per-day configuration with open/close times |
| Geofence Setup | Coordinates, radius, buffer zone |
| Service & Staff Assignment | Per-store service enablement and staff mapping |
| Manager Assignment | Multi-manager support per store |
| Store Open/Close Workflows | First-arrival procedures, closing confirmation |
| Cash Reconciliation | Expected vs actual balance at store close |
| Reverse Close | Reopen a store after accidental closure |

---

## 16. Staff & Team Management

| Feature | Description |
|---------|-------------|
| Employee Profiles | Multi-role assignments, employment types |
| Departments | Hair, Beauty, Spa, Reception, Management, Housekeeping |
| Skill Levels | Track and assign skill levels per staff |
| Status Management | Active, Inactive, On Leave, Suspended, Terminated |
| Documents & Banking | Photo/document uploads, banking info for payouts |
| Commission Config | Per-staff commission setup |
| Multi-Store Assignment | Primary and secondary store assignments |

---

## 17. Earnings & Commission System

| Feature | Description |
|---------|-------------|
| Earnings Dashboard | Daily/weekly/monthly breakdowns per staff |
| Commission Types | Percentage, flat, tiered, hybrid |
| Auto Commission Calculation | Automatic entries on session completion |
| Approval Workflow | Pending → Approved → Paid status flow |
| Payouts | Creation, processing, deductions, bonuses, net amount |
| Tip Tracking | Per-staff tip recording and reporting |
| Store-Wise Breakdown | Earnings split by store for multi-store staff |

---

## 18. Reporting & Analytics

| Feature | Description |
|---------|-------------|
| Revenue Trends | Line/bar charts by configurable period |
| Service Popularity | Doughnut/bar charts showing top services |
| Staff Performance | Comparison and ranking across team |
| Peak Hours Heatmap | Busiest times identification for staffing |
| KPI Tracking | Revenue, sessions, average ticket, new clients |
| Period Comparison | Today, week, month, quarter, year views |

---

## 19. Advanced Analytics

| Feature | Description |
|---------|-------------|
| Client Retention Analysis | Retention rates, returning customer metrics |
| Churn Rate Calculation | Identify and measure customer drop-off |
| Customer Lifetime Value | Revenue projection per client |
| Revenue Forecasting | Predictive revenue trends |
| Staff Rankings | Performance ranking with trending indicators |
| Custom Date Ranges | Flexible date selection for all reports |
| Data Export | Export analytics and reports |

---

## 20. Notifications & Communication

| Feature | Description |
|---------|-------------|
| SMS Notifications | Appointment confirmations, reminders, alerts |
| Email Notifications | Account, booking, and system notifications |
| Template Management | Customizable SMS/email templates with variable substitution |
| Scheduled Notifications | Future send, batch processing |
| Per-Entity Preferences | Opt-in/opt-out per notification type and channel |
| Geofence Notifications | Alerts on geofence entry/exit events |

---

## 21. Help Center & Knowledge Base

| Feature | Description |
|---------|-------------|
| Article Browsing | Category and folder-organized articles |
| Full-Text Search | PostgreSQL GIN index-powered search |
| Article Feedback | Helpful/not helpful ratings |
| View Count Tracking | Popular articles identification |
| Video Support | Embedded video in articles |
| Tag-Based Organization | Flexible article tagging |

---

## 22. Support Ticket System

| Feature | Description |
|---------|-------------|
| Ticket Creation | With priority and type classification |
| Assignment | Route tickets to support staff |
| Status Flow | Open → In Progress → Resolved → Closed |
| Internal Notes | Staff-only notes vs customer-facing replies |
| File Attachments | Upload supporting documents and screenshots |
| Activity Logging | Full audit trail of ticket changes |
| Auto Ticket Numbers | System-generated unique ticket identifiers |

---

## 23. System Settings

| Feature | Description |
|---------|-------------|
| Store Settings | Operating hours, timezone, geofence, capacity, walk-in/booking config |
| Tracking Settings | Location tracking config, anomaly thresholds |
| Cash Settings | Auto-approve thresholds, variance rules, closing confirmation |
| Billing Settings | GST enablement, tax rate, GSTIN management |
| Security Settings | Device management, passcode configuration |
| Geocoding | Manual lat/lng assignment for store locations |

---

## 24. Multi-Language Support

| Feature | Description |
|---------|-------------|
| i18n Integration | Full internationalization framework |
| Language Switcher | In-app language selection |
| User Preference Saving | Language preference persisted per user |

---

## 25. Public-Facing Pages

| Feature | Description |
|---------|-------------|
| Public Landing Page | Store showcase with search, map/list view, distance sorting |
| Client Portal | Self-service booking with store, staff, and time slot selection |
| Store Services TV Display | Full-screen, TV-optimized services page with slideshow and fullscreen mode |

---

## 26. Super Admin Tools

| Feature | Description |
|---------|-------------|
| Tenant Management | Approve/reject businesses, trial extensions, subscription status |
| User Browser | Global search with filtering by role, business, store |
| Pricing Configuration | Update tiers and feature availability |
| Global Reporting | Cross-tenant analytics and history access |
| Impersonation | Full audit trail with view-only and full-access modes |

---

## Core Features (All Plans)

These are mandatory features included in every subscription tier.

- Email/Password Login
- Quick Passcode Login
- Password Reset
- Staff Invitations
- Business Registration & Onboarding
- Post-Login Onboarding (Store Setup, Operating Hours)
- Owner Panel
- Manager Panel
- Barber Panel
- Clock In/Out with Geofence Verification
- Break Management
- Shift Summary on Clock-Out
- Store-Aware Clock-In
- Client Search (Phone-Based)
- Active Session Tracking
- Payment & Tips Collection
- Service History Logging
- Client Profiles
- Client Notes
- Online Booking
- Appointment Status Flow (Confirmed → Checked-In → Completed → Cancelled)
- Receipt Generation
- Service Browsing & Categories
- Service Creation / Editing
- Per-Store Service Enablement
- Store CRUD (Name, Address, Phone, Timezone)
- Operating Hours Configuration
- Manager Assignment
- Store Open / Close Workflows
- Employee Profiles & Roles
- Status Management (Active, Inactive, On Leave, Suspended, Terminated)
- Multi-Store Staff Assignment
- Cash Requests & Approval
- Opening / Closing Cash
- Variance Tracking (Expected vs Actual)
- Receipt Generation with Payment Method
- Basic Reporting (Revenue, Sessions, Average Ticket)
- KPI Cards (Today, Week, Month)
- SMS & Email Notifications
- Appointment Confirmation & Reminders
- System Settings (Store, Cash, Billing, Security)
- GST / Tax Billing Settings
- Public Landing Page
- Client Portal (Self-Service Booking)
- Multi-Language Support
- Help Center & Knowledge Base
- Support Ticket Creation

---

## Premium Features

These features are available on Professional and Enterprise plans.

### Analytics & Intelligence
- Advanced Analytics Dashboard
- Client Retention Analysis
- Churn Rate Calculation
- Customer Lifetime Value
- Revenue Forecasting
- Peak Hours Heatmap
- Staff Performance Ranking
- Custom Date Range Reports
- Data Export

### Live Tracking & Geofencing
- Real-Time GPS Tracking
- Live Tracking Map
- Geofence Configuration (Radius, Buffer Zone)
- Geofence Exit Prompt
- Pre-Shift Location Tracking
- Tracking Anomaly Detection
- Geofence Violation History

### Loyalty & Rewards
- Points Earning (Per Visit / Per Rupee)
- Redemption Rules (Min/Max, Percentage Limits)
- Points Expiry Management
- Loyalty Reminder Notifications
- Customer Loyalty Dashboard

### Discount Management
- Percentage & Custom Amount Discounts
- Per-Store Discount Permissions
- Per-Employee Discount Permissions
- Max Discount Percentage Caps
- Reason Requirement & Approval Workflows

### Commission & Earnings
- Earnings Dashboard (Daily / Weekly / Monthly)
- Commission Types (Percentage, Flat, Tiered, Hybrid)
- Auto Commission Calculation
- Commission Approval Workflow
- Payouts (Deductions, Bonuses, Net Amount)
- Tip Tracking
- Store-Wise Earnings Breakdown

### Shift & Scheduling
- Shift Templates & Weekly Scheduling
- Shift Swaps & Approval
- Leave Management (Requests, Approval, Balance)

### Product & Inventory
- Product Management (SKU, Barcode, HSN, GST)
- Multi-Store Inventory Tracking
- Reorder Alerts & Low Stock Notifications
- Stock Adjustments with Reason Tracking
- Product Sales Recording

### Customer Kiosk
- Self-Service Check-In Terminal
- New Customer Registration Flow
- Inactivity Auto-Reset
- Customer Code Generation

### Advanced Store Operations
- Galla (Cash Register) Management
- Auto-Approve Thresholds
- Large Variance Alerts
- Physical Count Requirements
- Store Closing Confirmation with Cash Reconciliation
- Reverse Close
- First-Arrival Store Opening Procedures

### Marketing & Communication
- Notification Templates (SMS / Email) with Variables
- Scheduled Notifications (Future Send, Batch)
- Per-Entity Notification Preferences
- Geofence-Based Notifications

### Client Enhancements
- Client Photo Gallery (Before / After)
- Client Tags & Categorization
- Client Preferences Panel
- Client Rewards Tab

### Catalog & Display
- Bulk Service Upload (Spreadsheet Import)
- Service Review & Approval Workflow
- Service Export
- Store Services TV Display (Fullscreen, Slideshow)

### Security & Admin
- Trusted Device Management
- Super Admin Impersonation (View-Only / Full Access)
- Impersonation Audit Trail

### Support (Enterprise)
- Ticket Assignment to Support Staff
- Internal Notes vs Customer Replies
- File Attachments on Tickets
- Activity Logging & Audit Trail
- Knowledge Base Administration
- Recurring Appointments (Series, Exceptions, Auto-Generation)

### Super Admin (Platform)
- Tenant Management (Approve / Reject / Trial Extensions)
- Global User Browser
- Pricing Configuration
- Cross-Tenant Analytics
- Global Reporting & History

---

## Summary

| Metric | Count |
|--------|-------|
| Database Tables | 106 |
| React Components | 50+ |
| API Endpoints | 100+ |
| Database Migrations | 46 |
| Feature Modules | 26 |
| Core Features | 46 |
| Premium Features | 70+ |
