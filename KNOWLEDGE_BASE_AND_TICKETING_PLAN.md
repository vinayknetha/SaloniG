# SalonMate Knowledge Base & Ticketing System - Implementation Plan

## Executive Summary

This document outlines a comprehensive plan to implement a **Knowledge Base (Help Center)** and **Support Ticketing System** for SalonMate, inspired by analysis of the Salonify Freshdesk support portal (https://salonify.freshdesk.com/support/solutions). The system will be built natively into the SalonMate application — no third-party tools like Freshdesk required.

---

## Part 1: Analysis of Salonify's Freshdesk Knowledge Base

### 1.1 Complete Content Structure (14 Categories, 40+ Articles)

| # | Category | Folders | Articles | Description |
|---|----------|---------|----------|-------------|
| 1 | **General** | 1 (Account Settings) | 3 | Account Setup, Add Services, Add Employees |
| 2 | **Billing** | 2 (Services, Memberships) | 5 | Creating Service Bill, Types of Memberships, Discount/Cashback/Credit Memberships |
| 3 | **Inventory Management** | 2 (Retail, Inhouse) | 6 | Adding Products, Stock Movement, Suppliers, Pool/Station Stock, Consumption |
| 4 | **Settings** | 1 (General) | 1 | Billing, Employees, Rooms, Expenses, Appearance, Business Hours settings |
| 5 | **Appointments** | 1 (Creating Appointments) | 1 | Creating, rescheduling, canceling, service workflow |
| 6 | **Customer Profile** | 2 (Advantage, Creating) | 2 | 360-degree profile, creating customers, customer groups |
| 7 | **Therapist App** | 1 | 2 | About the app, How to log in |
| 8 | **Access Control** | 1 (Permissions) | 1 | Role-based permissions and access |
| 9 | **SMS** | 2 (SMS, Vendor Templates) | 2 | Bill SMS, Thank you SMS, Textlocal templates |
| 10 | **Others** | 4 (Printer, Intake Forms, Data Migration, Downloads) | 8 | Printer settings, consent forms, intake forms, data migration, bill/customer downloads |
| 11 | **Salonify Enterprise** | 1 | 1 | Multi-branch, unified customer DB, consolidated reports |
| 12 | **Mobile App** | 1 (Strizly App) | 1 | Appointment booking, feedback, wallet, membership tracking |
| 13 | **WhatsApp** | 4 (WhatsApp, Meta Verification, Twilio, Vendor Template) | 5 | WhatsApp Business API, setup, Meta verification, Twilio console/templates |

### 1.2 Ticketing System Structure

Salonify uses Freshdesk with these ticket fields:

| Field | Type | Options |
|-------|------|---------|
| **Requester** | Dropdown (required) | Logged-in user |
| **Subject** | Text (required) | Free text |
| **Type** | Dropdown (required) | Question, Incident, Problem, Feature Request, Training |
| **Priority** | Dropdown | Low, Medium, High, Urgent |
| **Product** | Dropdown | Pre-selected "Salonify" |
| **Description** | Rich text (required) | Full description |
| **Attachment** | File upload | Optional |

### 1.3 Article Content Patterns

Each article follows a consistent pattern:
- **Title** — Clear, action-oriented (e.g., "How to Create the Customer Profile?")
- **Overview paragraph** — Why this feature matters
- **Step-by-step instructions** — Numbered steps with bold UI element names
- **Screenshots** — Visual reference for each step
- **Related articles** — Cross-links to related content
- **Video tutorials** — YouTube embeds where applicable
- **Metadata** — Author, last modified date, helpful vote buttons

---

## Part 2: SalonMate Knowledge Base Implementation

### 2.1 Database Schema

#### Migration: `044_knowledge_base.sql`

```sql
-- ============================================================================
-- KNOWLEDGE BASE & TICKETING SYSTEM
-- ============================================================================

-- KB Categories (top-level grouping)
CREATE TABLE kb_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID, -- NULL = global (SalonMate platform docs)
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    description TEXT,
    icon VARCHAR(50), -- lucide icon name
    sort_order INTEGER DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- KB Folders (within categories)
CREATE TABLE kb_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES kb_categories(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_visible BOOLEAN DEFAULT TRUE,
    article_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- KB Articles
CREATE TABLE kb_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folder_id UUID NOT NULL REFERENCES kb_folders(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) NOT NULL,
    content TEXT NOT NULL, -- Markdown content
    excerpt TEXT, -- Short preview (auto-generated if empty)
    author_name VARCHAR(200) DEFAULT 'SalonMate Support',
    status VARCHAR(20) DEFAULT 'published', -- draft, published, archived
    view_count INTEGER DEFAULT 0,
    helpful_yes INTEGER DEFAULT 0,
    helpful_no INTEGER DEFAULT 0,
    tags TEXT[], -- searchable tags
    related_article_ids UUID[], -- cross-reference links
    video_url TEXT, -- YouTube/video embed URL
    meta_title VARCHAR(200), -- SEO
    meta_description TEXT, -- SEO
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP
);

-- KB Article Images/Attachments
CREATE TABLE kb_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES kb_articles(id) ON DELETE CASCADE,
    file_name VARCHAR(500) NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(50), -- image/png, image/jpeg, video/mp4
    file_size INTEGER,
    sort_order INTEGER DEFAULT 0,
    caption TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Full-text search index
CREATE INDEX idx_kb_articles_search ON kb_articles
    USING GIN (to_tsvector('english', title || ' ' || content));
CREATE INDEX idx_kb_articles_folder ON kb_articles(folder_id);
CREATE INDEX idx_kb_articles_status ON kb_articles(status);
CREATE INDEX idx_kb_folders_category ON kb_folders(category_id);
CREATE INDEX idx_kb_categories_business ON kb_categories(business_id);

-- ============================================================================
-- SUPPORT TICKETS
-- ============================================================================

CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number SERIAL, -- Auto-incrementing ticket #
    business_id UUID NOT NULL,
    store_id UUID,
    requester_id UUID NOT NULL, -- staff member who created
    requester_name VARCHAR(200) NOT NULL,
    requester_email VARCHAR(200),
    requester_phone VARCHAR(20),
    subject VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    ticket_type VARCHAR(50) NOT NULL DEFAULT 'question',
        -- question, incident, problem, feature_request, training
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',
        -- low, medium, high, urgent
    status VARCHAR(30) NOT NULL DEFAULT 'open',
        -- open, pending, in_progress, resolved, closed
    assigned_to UUID, -- support staff assigned
    assigned_name VARCHAR(200),
    category VARCHAR(100), -- billing, technical, account, feature, etc.
    tags TEXT[],
    resolved_at TIMESTAMP,
    closed_at TIMESTAMP,
    first_response_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ticket Replies/Comments
CREATE TABLE ticket_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    author_id UUID NOT NULL,
    author_name VARCHAR(200) NOT NULL,
    author_role VARCHAR(50) DEFAULT 'user', -- user, support, system
    content TEXT NOT NULL,
    is_internal_note BOOLEAN DEFAULT FALSE, -- internal support notes
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ticket Attachments
CREATE TABLE ticket_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID,
    reply_id UUID,
    file_name VARCHAR(500) NOT NULL,
    file_url TEXT NOT NULL,
    file_type VARCHAR(50),
    file_size INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ticket Activity Log
CREATE TABLE ticket_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    actor_id UUID,
    actor_name VARCHAR(200),
    action VARCHAR(100) NOT NULL,
        -- created, status_changed, priority_changed, assigned, replied, resolved, closed
    old_value TEXT,
    new_value TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tickets_business ON support_tickets(business_id);
CREATE INDEX idx_tickets_status ON support_tickets(status);
CREATE INDEX idx_tickets_requester ON support_tickets(requester_id);
CREATE INDEX idx_ticket_replies ON ticket_replies(ticket_id);
CREATE INDEX idx_ticket_activity ON ticket_activity(ticket_id);
```

### 2.2 API Endpoints

#### Knowledge Base APIs (Public - no auth required for reading)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/kb/categories` | List all visible categories with folder counts |
| `GET` | `/api/kb/categories/:slug` | Get category with its folders |
| `GET` | `/api/kb/folders/:slug` | Get folder with its articles (title, excerpt, date) |
| `GET` | `/api/kb/articles/:slug` | Get full article content (increments view_count) |
| `GET` | `/api/kb/search?q=term` | Full-text search across articles |
| `POST` | `/api/kb/articles/:id/feedback` | Submit helpful yes/no vote |
| `GET` | `/api/kb/popular` | Top 10 most-viewed articles |

#### Knowledge Base Admin APIs (SuperAdmin/Owner only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/admin/kb/categories` | Create category |
| `PUT` | `/api/admin/kb/categories/:id` | Update category |
| `DELETE` | `/api/admin/kb/categories/:id` | Delete category |
| `POST` | `/api/admin/kb/folders` | Create folder |
| `PUT` | `/api/admin/kb/folders/:id` | Update folder |
| `DELETE` | `/api/admin/kb/folders/:id` | Delete folder |
| `POST` | `/api/admin/kb/articles` | Create article |
| `PUT` | `/api/admin/kb/articles/:id` | Update article |
| `DELETE` | `/api/admin/kb/articles/:id` | Delete (archive) article |
| `POST` | `/api/admin/kb/articles/:id/publish` | Publish draft |
| `POST` | `/api/admin/kb/attachments` | Upload image/file |

#### Ticketing APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/tickets?status=open&page=1` | List tickets (filtered, paginated) |
| `GET` | `/api/tickets/:id` | Get ticket with replies and activity |
| `POST` | `/api/tickets` | Create new ticket |
| `PUT` | `/api/tickets/:id` | Update ticket (status, priority, assignment) |
| `POST` | `/api/tickets/:id/reply` | Add reply to ticket |
| `POST` | `/api/tickets/:id/close` | Close ticket |
| `GET` | `/api/tickets/stats` | Ticket stats (open, pending, resolved counts) |

### 2.3 Frontend Components

#### Knowledge Base UI

```
components/
  help/
    HelpCenter.tsx           -- Main help center page (category grid)
    KBCategoryPage.tsx       -- Category view (folder list)
    KBFolderPage.tsx         -- Folder view (article list)
    KBArticlePage.tsx        -- Full article view with content
    KBSearchResults.tsx      -- Search results page
    KBArticleEditor.tsx      -- Admin: Markdown editor for creating/editing articles
    KBSidebar.tsx            -- Navigation sidebar (categories > folders > articles)
    KBBreadcrumb.tsx         -- Breadcrumb navigation
    KBFeedback.tsx           -- "Was this helpful?" yes/no widget
    KBRelatedArticles.tsx    -- Related articles sidebar
```

#### Ticketing UI

```
components/
  support/
    TicketList.tsx           -- List of tickets with filters (status, priority, type)
    TicketDetail.tsx         -- Single ticket view with reply thread
    TicketCreate.tsx         -- New ticket form
    TicketReply.tsx          -- Reply composer with rich text + attachments
    TicketStatusBadge.tsx    -- Color-coded status/priority badges
    TicketStats.tsx          -- Dashboard widget showing open/pending/resolved counts
```

---

## Part 3: Detailed Feature Specifications

### 3.1 Help Center / Knowledge Base

#### 3.1.1 Public Help Center Page

**Route:** `/help` or accessible via `?` icon in header

**Layout:**
- Header with search bar (prominent, centered)
- Category grid (2-3 columns) with icon, name, description, article count
- Popular articles section below
- Dark theme consistent with SalonMate (slate-950 bg, slate-800 cards)

**Categories for SalonMate (mapped from Salonify analysis):**

| Category | Icon | Folders | Articles Needed |
|----------|------|---------|-----------------|
| Getting Started | `Rocket` | Account Setup, Add Services, Add Employees | 3-5 |
| Billing & Payments | `Receipt` | Creating Bills, Payment Methods | 3-4 |
| Client Management | `Users` | Client Profiles, Client Search, Rewards/Loyalty | 3-4 |
| Appointments | `Calendar` | Creating, Managing, Walk-ins | 2-3 |
| Staff & Roles | `UserCog` | Employee Management, Permissions, Commissions | 3-4 |
| Settings | `Settings` | General, Notifications, Business Hours, Rewards | 4-5 |
| Reports & Downloads | `BarChart` | Bill Reports, Revenue, Client Reports | 3-4 |
| Kiosk Mode | `Monitor` | Setup, Customer Check-in, Configuration | 2-3 |
| Integrations | `Plug` | WhatsApp, SMS, Email Notifications | 2-3 |
| Troubleshooting | `Wrench` | Common Issues, FAQ, Contact Support | 3-5 |

#### 3.1.2 Article Content Format

Each article should contain:

```markdown
# Article Title

Brief overview paragraph explaining what this feature does and why it matters.

## Prerequisites
- List any requirements before following this guide

## Step-by-Step Instructions

### Step 1: Navigate to [Section]
Description of first step with **bold UI elements**.
![Screenshot description](attachment-url)

### Step 2: Configure [Feature]
Description with field explanations:
- **Field Name**: What to enter
- **Option Name**: What it does

### Step 3: Save Changes
Final step with confirmation.

## Tips & Best Practices
- Useful tips

## Related Articles
- [Link to related article 1]
- [Link to related article 2]

## Video Tutorial
[Embedded video if available]
```

#### 3.1.3 Search Functionality

- **PostgreSQL full-text search** using `to_tsvector` / `to_tsquery`
- Search across article titles, content, and tags
- Results ranked by relevance (ts_rank)
- Highlight matching snippets in results
- Minimum 2-character query
- Debounced search input (300ms)

#### 3.1.4 Article Feedback System

- "Was this article helpful?" with thumbs up/down buttons
- Stores count in `helpful_yes` / `helpful_no` columns
- One vote per session (tracked via localStorage)
- Admin dashboard shows articles with low helpfulness ratios

#### 3.1.5 Admin Article Editor

- **Markdown editor** with live preview (split pane)
- Image upload with drag-and-drop
- Category/folder selection dropdown
- Tags input (comma-separated)
- Related articles multi-select
- Video URL input field
- Draft/Publish toggle
- SEO fields (meta title, meta description)
- Slug auto-generation from title

### 3.2 Ticketing System

#### 3.2.1 Create Ticket Form

**Fields:**

| Field | Type | Required | Options |
|-------|------|----------|---------|
| Subject | Text input | Yes | Free text, max 500 chars |
| Type | Dropdown | Yes | Question, Incident, Problem, Feature Request, Training |
| Priority | Dropdown | No (default: Medium) | Low, Medium, High, Urgent |
| Category | Dropdown | No | Billing, Technical, Account, Feature, General |
| Description | Rich text editor | Yes | Markdown support, 10000 char max |
| Attachments | File upload | No | Images, PDFs, max 5 files, 10MB each |

**Auto-populated:**
- Requester name, email, phone (from logged-in user)
- Business ID, Store ID (from session)
- Ticket number (auto-incrementing)

#### 3.2.2 Ticket List View

**Layout:**
- Filter bar: Status (All, Open, Pending, In Progress, Resolved, Closed), Priority, Type
- Sort by: Created date (newest first), Priority, Last updated
- Each ticket row shows: #number, subject, status badge, priority badge, type, created date, last reply date
- Pagination (20 per page)

**Status Badge Colors:**
- Open: `blue-500`
- Pending: `yellow-500`
- In Progress: `purple-500`
- Resolved: `green-500`
- Closed: `slate-500`

**Priority Badge Colors:**
- Low: `slate-400`
- Medium: `blue-400`
- High: `orange-500`
- Urgent: `red-500`

#### 3.2.3 Ticket Detail View

**Layout:**
- Header: Subject, status, priority, type, category, created date
- Info sidebar: Requester info, assigned agent, activity timeline
- Reply thread: Chronological list of replies with author, timestamp, content
- Reply composer at bottom: Rich text, attachment upload, submit button
- Action buttons: Change Status, Change Priority, Close Ticket

#### 3.2.4 Ticket Notifications

When a ticket event occurs, notify via:
- **In-app notification** (bell icon badge)
- **Email** (if SMTP configured) for: new ticket confirmation, reply received, status changed, ticket resolved
- **Activity log** entry for every state change

#### 3.2.5 Ticket Stats Dashboard Widget

For Owner/SuperAdmin dashboard:
- Open tickets count
- Average response time
- Tickets by type (pie chart)
- Tickets by status (bar chart)
- Recent tickets list

---

## Part 4: Navigation & Access

### 4.1 Entry Points

| Location | Element | Target |
|----------|---------|--------|
| App header | `?` help icon | Help Center main page |
| App header | `Headset` support icon | Ticket list / Create ticket |
| Settings page | "Help & Support" tab | Help Center + Tickets combined view |
| Login page | "Need Help?" link | Public KB (no auth required) |
| Any error page | "Get Help" button | KB search pre-filled with error context |

### 4.2 Role-Based Access

| Role | KB Read | KB Admin | Create Ticket | View Own Tickets | View All Tickets | Manage Tickets |
|------|---------|----------|---------------|------------------|------------------|----------------|
| SuperAdmin | Yes | Yes | Yes | Yes | Yes | Yes |
| Owner | Yes | Yes | Yes | Yes | Yes (own business) | Yes |
| Manager | Yes | No | Yes | Yes | Yes (own store) | No |
| Staff | Yes | No | Yes | Yes | No | No |
| Public (not logged in) | Yes | No | No | No | No | No |

---

## Part 5: SalonMate-Specific Content Plan

### 5.1 Initial Articles to Create (Based on Salonify Analysis, Mapped to SalonMate Features)

#### Category: Getting Started
1. **Account Setup** — Register, configure business profile, add stores
2. **Add Services** — Create service categories, add services with pricing/duration
3. **Add Employees/Staff** — Create staff profiles, set roles, assign to stores
4. **Quick Start Guide** — End-to-end walkthrough of first bill

#### Category: Billing & Payments
5. **Creating a Service Bill** — Session flow: select client > add services > assign staff > payment > receipt
6. **Payment Methods** — Cash, UPI, Card, split payments
7. **Tips & Gratuity** — Adding tips to bills
8. **Viewing Past Bills** — Service history, invoices

#### Category: Client Management
9. **Searching for Clients** — Client search modal, phone/name lookup
10. **Client Profile** — 360-degree view: visits, spending, rewards points, history
11. **Rewards & Loyalty** — How points are earned, viewing balance on receipt
12. **Walk-in vs Registered Clients** — Guest sessions vs phone-registered

#### Category: Appointments
13. **Creating Appointments** — Book, assign staff, set time
14. **Managing Appointments** — Reschedule, cancel, mark complete
15. **Walk-in Sessions** — Starting ad-hoc sessions

#### Category: Staff & Roles
16. **Staff Management** — Add/edit/deactivate staff
17. **Roles & Permissions** — Owner, Manager, Staff access levels
18. **Commissions** — Setting up commission structures
19. **Passcode Login** — Staff passcode for quick login

#### Category: Settings
20. **General Settings** — Business name, hours, store configuration
21. **Notification Settings** — SMS, email, WhatsApp preferences
22. **Rewards Settings** — Points per visit, redemption rules, reminders
23. **Store Settings** — Multi-store setup, store-specific config

#### Category: Reports & Downloads
24. **Revenue Reports** — Daily, monthly, yearly breakdown
25. **Employee Performance** — Bills per staff member
26. **Client Reports** — New vs returning, top spenders
27. **Exporting Data** — Download bills, client lists

#### Category: Kiosk Mode
28. **Setting Up Kiosk** — Enable kiosk mode, configure store
29. **Customer Self-Check-in** — How customers use the kiosk
30. **Kiosk Keyboard Input** — Physical keyboard support

#### Category: Integrations
31. **SMS Notifications** — Setup, templates, delivery
32. **WhatsApp Integration** — Business API, message templates
33. **Email Notifications** — SMTP setup, notification types

#### Category: Troubleshooting
34. **Common Issues & FAQ** — Login problems, data not showing, etc.
35. **Browser Compatibility** — Supported browsers
36. **Contact Support** — How to create a support ticket

---

## Part 6: Implementation Order

### Phase 1: Database & Backend (Priority: High)
1. Create migration `044_knowledge_base.sql` with all tables
2. Add KB read APIs (categories, folders, articles, search)
3. Add KB admin APIs (CRUD for categories/folders/articles)
4. Add Ticket CRUD APIs (create, list, detail, reply, status change)
5. Add self-healing schema check for KB tables

### Phase 2: Help Center Frontend (Priority: High)
6. `HelpCenter.tsx` — Main page with category grid + search
7. `KBCategoryPage.tsx` — Category > folders view
8. `KBFolderPage.tsx` — Folder > article list view
9. `KBArticlePage.tsx` — Full article renderer (Markdown to HTML)
10. `KBSearchResults.tsx` — Search results with snippets
11. `KBBreadcrumb.tsx` — Navigation breadcrumbs
12. `KBFeedback.tsx` — Helpful yes/no widget
13. Add `?` help icon to App header, route to help center

### Phase 3: Article Admin (Priority: Medium)
14. `KBArticleEditor.tsx` — Markdown editor with preview
15. Category/folder management UI (create, edit, reorder, delete)
16. Image upload for articles
17. Draft/publish workflow

### Phase 4: Ticketing System (Priority: Medium)
18. `TicketCreate.tsx` — New ticket form
19. `TicketList.tsx` — Ticket list with filters
20. `TicketDetail.tsx` — Ticket view with reply thread
21. `TicketReply.tsx` — Reply composer
22. Add support icon to App header

### Phase 5: Notifications & Polish (Priority: Low)
23. Email notifications for ticket events
24. In-app notification badge for new ticket replies
25. `TicketStats.tsx` — Dashboard widget
26. Populate initial 10-15 help articles for SalonMate
27. Related articles suggestions
28. Article view analytics

---

## Part 7: Technical Decisions

### 7.1 Markdown Rendering
- **Editor:** Use `react-markdown` + `remark-gfm` for rendering
- **Admin Editor:** Use `@uiw/react-md-editor` or simple textarea with live preview
- **Syntax:** GitHub Flavored Markdown (tables, checklists, code blocks)

### 7.2 Image Storage
- Store images via existing file upload mechanism or base64 in DB
- Reference by URL in markdown: `![alt](url)`

### 7.3 Search
- PostgreSQL `tsvector` full-text search (no external search engine needed)
- Trigger to auto-update search vectors on article insert/update
- `ts_headline()` for result snippets with highlighted matches

### 7.4 Slug Generation
- Auto-generate from title: `"Account Setup"` → `"account-setup"`
- Ensure uniqueness per folder (append `-2`, `-3` if collision)

### 7.5 No External Dependencies
- No Freshdesk, Zendesk, or Intercom — fully self-hosted
- No additional npm packages beyond what's already in use (except markdown renderer)
- All data stored in existing Neon PostgreSQL database

---

## Part 8: UI/UX Design Specifications

### 8.1 Help Center Theme
- Consistent with SalonMate dark theme (slate-950 bg)
- Category cards: slate-800 bg, rounded-xl, hover:slate-700
- Search bar: prominent, centered, white text on slate-800 input
- Article text: slate-200 on slate-900 bg, max-width 768px, readable line height
- Code blocks: slate-800 bg with monospace font
- Images: rounded-lg, shadow, click to zoom

### 8.2 Ticket Theme
- Status badges: colored pills (blue/yellow/purple/green/slate)
- Priority indicators: colored dots or bars
- Reply thread: alternating alignment for user vs support replies (chat-like)
- Timeline: vertical line with activity dots

---

## Part 9: Estimated Scope

| Component | New Files | Lines (est.) |
|-----------|-----------|-------------|
| Migration | 1 | ~120 |
| KB Backend APIs | In server/index.ts | ~400 |
| Ticket Backend APIs | In server/index.ts | ~350 |
| Help Center UI (6 components) | 6 | ~1200 |
| Article Editor UI | 1 | ~300 |
| Ticket UI (5 components) | 5 | ~900 |
| App.tsx navigation | Modified | ~50 |
| **Total** | **~14 new files** | **~3,300 lines** |

---

## Appendix A: Salonify Complete Article Inventory

### General > Account Settings
| Article | Content Summary |
|---------|----------------|
| Account Setup | My Account > Edit Profile > Business Name/Phone/Email/Address > Save. Users Tab for password change and adding users (Name, Username, Password, Branch, Role) |
| Add Services | Settings > Services > Create Category (Hair, Facials, etc.) > Create Service (name, category, rate, duration) > View Rate Card |
| Add Employees | Settings > Employees > Create Employee (name + details) |

### Billing > Services
| Article | Content Summary |
|---------|----------------|
| Creating a Service Bill | Search customer > Select customer (or create new) > Select service (by name/rate/category) > Assign employee > Proceed to Payment > Select payment mode > Save Bill > Invoice generated |

### Billing > Memberships
| Article | Content Summary |
|---------|----------------|
| Types of Memberships | 3 types: Discount, Cashback, Credits. Increases loyalty, revenue, referrals |
| Create Discount Membership | Settings > Membership > Create > Name, Validity (6 months), Price (1600), Discount (25%). Members show on billing, discount auto-applied |
| Create Cashback Membership | Settings > Membership > Create > Name, Validity (3 months), Price (3000), Cashback (10%). Cashback goes to customer wallet, redeemable on next visit |
| Create Membership with Credits | Settings > Membership > Create > Name, Validity (3 months), Price (5000), Credit Value (6500). Virtual currency for services at reduced effective rate |

### Inventory > Retail
| Article | Content Summary |
|---------|----------------|
| Adding Products | Settings > Retail Inventory > Create Brand > Create Product (name, brand, price, supplier, stock count, stock alert level) |
| Stock Movement Details | Dashboard > In-house Inventory. View product, brand, cost, quantity, station stocks, usage in services |
| Adding Suppliers | Settings > Suppliers > Create Supplier (name, phone, address, notes). Benefits: lower costs, better control, easy ordering |

### Inventory > Inhouse
| Article | Content Summary |
|---------|----------------|
| Adding Products | Settings > In House Inventory > Create Brand > Create Product (brand, name, cost, pool stock, station stock) > Link to services with usage amounts |
| Pool Stock & Station Stock | Pool = warehouse stock, Station = stylist station stock. Operations: add, remove, monitor movement, transfer between pool/station |
| Add Consumption Details | Settings > In-house Inventory > Create product > Add Service > Select category > Enter usage amount per service |

### Settings > General
| Article | Content Summary |
|---------|----------------|
| Settings General | 6 sub-features: Billing (bill prefix, next bill number), Employees (name, phone, salary, joining date, status), Rooms (prevent double-booking), Expenses (categories, visibility controls), Appearance (taskbar position), Business Hours & Online Portal |

### Appointments
| Article | Content Summary |
|---------|----------------|
| Appointments | Create appointment (customer, service, time, employee). Manage: reschedule, add services, cancel. Service workflow: Start > Monitor > Finish > Checkout/Invoice |

### Customer Profile
| Article | Content Summary |
|---------|----------------|
| Customer Profile | 360-degree view, financial tracking (bills, wallet), notes & reminders, birthday/anniversary notifications, marketing tools, behavior analysis |
| How to Create Customer Profile | Customers > Create Customer: Name, Phone, Customer Number, Email, Group, Birthday, Anniversary, Note. Detailed: Notifications (SMS/email), OTP security, Discounts, Preferred Employee, Address. Groups: Create with name, description, color, discount, cashback |

### Therapist App
| Article | Content Summary |
|---------|----------------|
| About Strizly Therapist App | Mobile app for staff to start/finish spa services from phone, integrated with ticketing |
| How to Log-in | Login procedure for the mobile app |

### Access Control
| Article | Content Summary |
|---------|----------------|
| Permissions | Role-based access control using username/password verification to restrict system features |

### SMS
| Article | Content Summary |
|---------|----------------|
| SMS | Edit/personalize Bill SMS and Thank You SMS templates |
| Textlocal Template | Vendor-specific SMS template configuration |

### Others
| Article | Content Summary |
|---------|----------------|
| Printers Setting | Settings > Printers: Header, Line 1 (address), Line 2 (unit), GST number, Footer. Custom template with logo |
| Client Intake/Consent Form | Consent forms for spa estimates/consent. Intake forms for client preferences/styling info |
| How to Create Client In-Take Form | Step-by-step intake form creation |
| How to Take Consent | Consent collection process |
| Data Migration | Import customer data from Excel using provided template format |
| Downloads | Download bills and customer details. Bill reports: Yearly, Monthly, Daily, Employee-wise |
| Bills | 4 report types: Yearly (full year revenue), Monthly (per month revenue), Day-wise (daily transactions), Employee-wise (bills per staff per date/month) |
| Customers | Customer data export with phone numbers and emails |

### Enterprise
| Article | Content Summary |
|---------|----------------|
| Salonify Enterprise | Multi-branch: unified customer DB (synced across branches), branch-wise reports in single dashboard (day/month), cross-location customer access |

### Mobile App
| Article | Content Summary |
|---------|----------------|
| Strizly App | Android app (9.8MB, Android 4.1+, 100+ installs). Features: appointment booking, feedback, upsell offers, wallet balance, membership/package tracking |

### WhatsApp
| Article | Content Summary |
|---------|----------------|
| WhatsApp Business API | Bill notifications (normal, wallet, membership), appointment reminders (reduce no-shows), personalized templates (salon name, logo, contact, website) |
| Set up WhatsApp Integration | WhatsApp Business API setup guide |
| Facebook Business on Meta | Meta business verification procedure for WhatsApp |
| Get Started in Twilio Console | Twilio console setup for WhatsApp messaging |
| Twilio Template | WhatsApp message template configuration in Twilio |
