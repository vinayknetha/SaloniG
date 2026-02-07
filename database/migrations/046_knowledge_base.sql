-- Migration 046: Knowledge Base (Help Center)
-- Creates kb_categories, kb_folders, kb_articles tables with full-text search and seed data

-- Categories table
CREATE TABLE IF NOT EXISTS kb_categories (
    category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'HelpCircle',
    sort_order INT DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Folders table
CREATE TABLE IF NOT EXISTS kb_folders (
    folder_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES kb_categories(category_id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    description TEXT,
    sort_order INT DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Articles table
CREATE TABLE IF NOT EXISTS kb_articles (
    article_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folder_id UUID NOT NULL REFERENCES kb_folders(folder_id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) NOT NULL UNIQUE,
    content TEXT NOT NULL DEFAULT '',
    excerpt TEXT,
    author_name VARCHAR(200) DEFAULT 'SalonMate Support',
    status VARCHAR(20) DEFAULT 'draft',
    view_count INT DEFAULT 0,
    helpful_yes INT DEFAULT 0,
    helpful_no INT DEFAULT 0,
    tags TEXT[],
    video_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_kb_articles_folder_id ON kb_articles(folder_id);
CREATE INDEX IF NOT EXISTS idx_kb_articles_status ON kb_articles(status);
CREATE INDEX IF NOT EXISTS idx_kb_articles_slug ON kb_articles(slug);
CREATE INDEX IF NOT EXISTS idx_kb_folders_category_id ON kb_folders(category_id);
CREATE INDEX IF NOT EXISTS idx_kb_folders_slug ON kb_folders(slug);
CREATE INDEX IF NOT EXISTS idx_kb_categories_slug ON kb_categories(slug);

-- Full-text search index
CREATE INDEX IF NOT EXISTS idx_kb_articles_fts ON kb_articles
  USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')));

-- Seed data: Categories
INSERT INTO kb_categories (name, slug, description, icon, sort_order) VALUES
  ('Getting Started', 'getting-started', 'New to SalonMate? Start here to learn the basics.', 'Rocket', 0),
  ('Appointments & Scheduling', 'appointments-scheduling', 'Manage bookings, recurring appointments, and your calendar.', 'Calendar', 1),
  ('Billing & Payments', 'billing-payments', 'Understand invoicing, payment methods, and cash management.', 'CreditCard', 2),
  ('Staff & Store Management', 'staff-store-management', 'Manage employees, stores, roles, and permissions.', 'Users', 3),
  ('Loyalty & Rewards', 'loyalty-rewards', 'Set up and manage your customer loyalty program.', 'Star', 4)
ON CONFLICT (slug) DO NOTHING;

-- Seed data: Folders
INSERT INTO kb_folders (category_id, name, slug, description, sort_order) VALUES
  ((SELECT category_id FROM kb_categories WHERE slug = 'getting-started'), 'Quick Start Guide', 'quick-start-guide', 'Essential steps to get up and running', 0),
  ((SELECT category_id FROM kb_categories WHERE slug = 'getting-started'), 'Account Setup', 'account-setup', 'Configure your account and profile', 1),
  ((SELECT category_id FROM kb_categories WHERE slug = 'appointments-scheduling'), 'Managing Appointments', 'managing-appointments', 'Create, edit, and track appointments', 0),
  ((SELECT category_id FROM kb_categories WHERE slug = 'appointments-scheduling'), 'Recurring Appointments', 'recurring-appointments', 'Set up and manage recurring bookings', 1),
  ((SELECT category_id FROM kb_categories WHERE slug = 'billing-payments'), 'Payment Methods', 'payment-methods', 'Supported payment types and configuration', 0),
  ((SELECT category_id FROM kb_categories WHERE slug = 'billing-payments'), 'Cash Management', 'cash-management', 'Track cash flow, advances, and daily operations', 1),
  ((SELECT category_id FROM kb_categories WHERE slug = 'staff-store-management'), 'Staff Roles & Permissions', 'staff-roles-permissions', 'Understand user roles and what they can do', 0),
  ((SELECT category_id FROM kb_categories WHERE slug = 'loyalty-rewards'), 'Setting Up Rewards', 'setting-up-rewards', 'Configure your loyalty program', 0)
ON CONFLICT (slug) DO NOTHING;

-- Seed data: Articles
INSERT INTO kb_articles (folder_id, title, slug, content, excerpt, status, tags, published_at) VALUES
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'quick-start-guide'),
  'Welcome to SalonMate',
  'welcome-to-salonmate',
  '## Welcome to SalonMate!

SalonMate is an all-in-one salon management platform that helps you run your business efficiently.

### What you can do with SalonMate:

- **Manage Appointments** — Book, reschedule, and track all client visits
- **Track Staff** — Clock-in/out, manage roles, and view live locations
- **Handle Payments** — Accept multiple payment methods and track cash flow
- **Loyalty Program** — Reward your regular customers with points
- **Store Operations** — Open/close stores, manage daily operations
- **Client Profiles** — Maintain detailed client records and history

### First Steps

1. **Set up your store** — Go to Stores and add your salon location
2. **Add your staff** — Invite team members with the right roles
3. **Configure services** — Add your service catalog with prices
4. **Start booking** — Begin managing appointments from the dashboard

Need help? Browse our help center or submit a support ticket.',
  'Get started with SalonMate — your all-in-one salon management platform.',
  'published',
  ARRAY['getting-started', 'welcome', 'overview'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'account-setup'),
  'Setting Up Your Account',
  'setting-up-your-account',
  '## Setting Up Your Account

### Creating Your Business Account

When you first register on SalonMate, you create a **business account** (tenant). This is the top-level entity that holds all your stores, staff, and data.

### Profile Settings

Navigate to your profile by clicking your avatar in the top-right corner:

- **Display Name** — Your name as shown to staff and clients
- **Email** — Used for login and notifications
- **Phone** — Contact number for your account
- **Security** — Set up a passcode for quick device-based login

### Setting Up Stores

1. Go to the **Stores** tab
2. Click **Add Store**
3. Enter your store name, address, and operating hours
4. Set the geofence radius for location-based features

### Inviting Staff

1. Go to the **Staff** tab
2. Click **Invite Staff**
3. Enter their email and assign a role (Barber, Manager, etc.)
4. They will receive an email invitation to join',
  'Learn how to set up your SalonMate business account, stores, and staff.',
  'published',
  ARRAY['account', 'setup', 'profile', 'stores'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'managing-appointments'),
  'Creating and Managing Appointments',
  'creating-and-managing-appointments',
  '## Creating and Managing Appointments

### Booking a New Appointment

From the **Dashboard**, you can quickly start a new session:

1. Search for the client by name or phone
2. Select the services they want
3. Choose the staff member (or assign automatically)
4. The session begins and appears on the dashboard

### Session Flow

Each appointment goes through these stages:

1. **Waiting** — Client has checked in
2. **In Progress** — Service is being performed
3. **Completed** — Service is done, payment collected

### Managing Active Sessions

On the dashboard, you can see all active sessions with:
- Client name and selected services
- Assigned staff member
- Session duration timer
- Quick actions (complete, cancel)

### Completing a Session

When a service is done:
1. Click the session card
2. Add any additional services if needed
3. Select the payment method
4. Mark as completed

The session is recorded in history and the client profile is updated.',
  'Learn how to book, manage, and complete appointments in SalonMate.',
  'published',
  ARRAY['appointments', 'booking', 'sessions'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'recurring-appointments'),
  'Setting Up Recurring Appointments',
  'setting-up-recurring-appointments',
  '## Setting Up Recurring Appointments

Recurring appointments let your regular clients book the same service on a repeating schedule.

### How to Create a Recurring Appointment

1. Go to the **Appointments** tab
2. Click **New Recurring Appointment**
3. Select the client, service, and staff member
4. Choose the recurrence pattern:
   - **Weekly** — Same day each week
   - **Bi-weekly** — Every two weeks
   - **Monthly** — Same date each month
5. Set the start and end dates
6. Click **Create**

### Managing Recurring Appointments

- **View all recurring** — See upcoming instances in the Appointments tab
- **Skip an instance** — Cancel a single occurrence without affecting the series
- **Edit series** — Change the time, service, or staff for all future instances
- **Cancel series** — Stop all future recurring appointments

### Tips

- Recurring appointments show with a repeat icon on the calendar
- Clients receive reminders before each occurrence (if notifications are enabled)
- Staff can see their recurring schedule in their dashboard',
  'Set up repeating appointments for regular clients with weekly, bi-weekly, or monthly schedules.',
  'published',
  ARRAY['recurring', 'appointments', 'scheduling'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'payment-methods'),
  'Understanding Payment Methods',
  'understanding-payment-methods',
  '## Understanding Payment Methods

SalonMate supports multiple payment methods to give your clients flexibility.

### Available Payment Methods

| Method | Description |
|--------|-------------|
| **Cash** | Physical cash payment |
| **UPI** | Digital payment via UPI apps (GPay, PhonePe, etc.) |
| **Card** | Credit or debit card payment |
| **Mixed** | Split payment across multiple methods |

### How Payments Work

When completing a session:
1. The total is calculated from selected services
2. Any applicable discounts or loyalty redemptions are applied
3. The client selects their preferred payment method
4. The payment is recorded and a receipt can be generated

### Cash Management

For cash payments, the amount flows into your daily cash tracking:
- **Cash In** — Payment received from clients
- **Cash Out** — Expenses, advances, or withdrawals
- **Daily Balance** — Running total for the day

Track everything from the **Cash** tab in the sidebar.',
  'Learn about supported payment methods: Cash, UPI, Card, and mixed payments.',
  'published',
  ARRAY['payments', 'billing', 'cash', 'upi'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'cash-management'),
  'Daily Cash Management',
  'daily-cash-management',
  '## Daily Cash Management

The Cash Management feature helps you track all money flowing through your salon each day.

### Cash Operations

From the **Cash** tab, you can record:

- **Cash Advance** — Staff can request advances against their salary
- **Expense** — Record business expenses (supplies, rent, etc.)
- **Deposit** — Record bank deposits
- **Petty Cash** — Small day-to-day expenses

### Cash Balance

The system automatically tracks:
- Opening balance for the day
- All cash received from sessions
- All cash operations (advances, expenses, deposits)
- Running balance in real-time

### Manager Approval

Cash advance requests require manager or owner approval:
1. Staff submits a request with amount and reason
2. Manager reviews in the Cash tab
3. Approve or reject with optional notes
4. Approved amounts are deducted from cash balance

### Reports

View cash flow reports by date range to understand your business finances.',
  'Track daily cash flow, expenses, advances, and deposits across your salon.',
  'published',
  ARRAY['cash', 'management', 'expenses', 'balance'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'staff-roles-permissions'),
  'Staff Roles and Permissions',
  'staff-roles-and-permissions',
  '## Staff Roles and Permissions

SalonMate uses a role-based system to control what each team member can access.

### Available Roles

| Role | Description |
|------|-------------|
| **Owner** | Full access to everything. Can manage stores, staff, settings, and reports |
| **Manager** | Can manage daily operations, approve requests, and view reports |
| **Barber/Stylist** | Can manage their own sessions, clock in/out, and view their schedule |

### What Each Role Can Do

**Owner:**
- Manage all stores and staff
- Configure services and pricing
- Access all reports and analytics
- Manage billing and subscriptions
- Configure notifications and settings

**Manager:**
- Open/close the store
- Manage appointments and sessions
- Approve cash advances
- View store-level reports
- Manage client profiles

**Barber/Stylist:**
- Clock in and out
- View and manage their sessions
- Access their personal history
- Request cash advances
- View services catalog

### Inviting Staff

Owners can invite staff from the **Staff** tab by entering their email and selecting the appropriate role.',
  'Understand the different staff roles (Owner, Manager, Barber) and what each can do.',
  'published',
  ARRAY['staff', 'roles', 'permissions', 'access'],
  CURRENT_TIMESTAMP
),
(
  (SELECT folder_id FROM kb_folders WHERE slug = 'setting-up-rewards'),
  'Configuring Your Loyalty Program',
  'configuring-your-loyalty-program',
  '## Configuring Your Loyalty Program

Reward your regular customers with a points-based loyalty program.

### Enabling Loyalty

1. Go to **Settings** > **Rewards**
2. Toggle **Enable Loyalty Program** on
3. Configure your point rules

### Point Configuration

- **Points Per Visit** — Fixed points awarded for each visit
- **Points Per Rupee** — Points based on bill amount (e.g., 1 point per ₹100)
- **Earn Mode** — Choose between per-visit or per-rupee

### Redemption Settings

- **Redemption Value** — How much each point is worth (e.g., 1 point = ₹1)
- **Minimum Points** — Minimum points needed before redemption (e.g., 100 points)
- **Max Redemption %** — Maximum percentage of a bill that can be paid with points (e.g., 50%)

### How It Works for Clients

1. Clients earn points automatically when they complete a visit
2. Points accumulate in their profile
3. At checkout, they can choose to redeem points as a discount
4. Redeemed points are deducted from their balance

### Loyalty Reminders

Enable loyalty reminders to automatically notify clients who haven''t visited in a while. Set the reminder interval (e.g., every 30 days) to bring clients back.',
  'Set up a points-based loyalty program to reward and retain your regular customers.',
  'published',
  ARRAY['loyalty', 'rewards', 'points', 'program'],
  CURRENT_TIMESTAMP
)
ON CONFLICT (slug) DO NOTHING;
