# PRD: Campaign Creator

**Version**: 1.0
**Created**: 2026-03-22
**Status**: Planning

---

## 1. Executive Summary

Build a Campaign Creator feature for salon owners to create and send marketing campaigns via WhatsApp, SMS, Email, and Push Notifications. The system includes pre-built templates, dynamic placeholders, audience targeting, scheduling, and analytics.

---

## 2. Current Infrastructure (Already Built)

| Component | Status | Details |
|-----------|--------|---------|
| `marketing_campaigns` table | ✅ Ready | Migration 033 — full schema with status tracking |
| `marketing_recipients` table | ✅ Ready | Per-recipient delivery status tracking |
| `client_profiles` table | ✅ Ready | Customer data with segmentation fields |
| `client_tags` / `client_tag_assignments` | ✅ Ready | VIP, Regular, New, At Risk tags |
| `loyalty_transactions` | ✅ Ready | Points, visits, engagement data |
| NotificationService | ✅ Ready | SMS + Email sending with templates |
| MSG91 SMS integration | ✅ Ready | Bulk SMS, DLT templates |
| EmailService | ✅ Ready | SMTP with HTML templates |
| Campaign API endpoints | ❌ Not Built | Need CRUD + execution |
| Campaign UI | ❌ Not Built | Need builder wizard |
| Audience builder | ❌ Not Built | Need query builder |
| Analytics dashboard | ❌ Not Built | Need tracking UI |

---

## 3. Implementation Phases

### Phase 1: Database — Migration 083
> Add campaign templates table and extend existing schema

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1.1 | Create `campaign_templates` table | TODO | Pre-built templates with placeholders |
| 1.2 | Add `festival_library` table | TODO | Festival campaign ideas by region |
| 1.3 | Seed pre-built templates (8 types) | TODO | Rewards, Festival, Discount, Service Due, Birthday, Inactive, New Service, Referral |
| 1.4 | Seed festival library (9+ festivals) | TODO | Diwali, Christmas, Eid, etc. |
| 1.5 | Self-healing block | TODO | Auto-create on startup |

**campaign_templates schema:**
```
id, business_id (NULL = global), template_name, campaign_type,
channel (sms/whatsapp/email/push), subject (for email),
message_content (with {placeholders}), cta_text, cta_link,
image_url, is_system (true = pre-built), sort_order,
is_active, created_at
```

**festival_library schema:**
```
id, festival_name, month, day, region (india/global/custom),
default_message, default_discount, default_services,
image_url, is_active
```

---

### Phase 2: Campaign CRUD API
> Endpoints for creating, editing, listing, deleting campaigns

| # | Task | Status | Notes |
|---|------|--------|-------|
| 2.1 | `GET /api/campaigns` — list campaigns for business | TODO | With filters: status, type, date range |
| 2.2 | `POST /api/campaigns` — create campaign | TODO | From template or custom |
| 2.3 | `GET /api/campaigns/:id` — get campaign details | TODO | With recipient stats |
| 2.4 | `PUT /api/campaigns/:id` — update draft campaign | TODO | Only drafts editable |
| 2.5 | `DELETE /api/campaigns/:id` — delete draft campaign | TODO | Soft delete |
| 2.6 | `GET /api/campaign-templates` — list templates | TODO | Global + business-specific |
| 2.7 | `POST /api/campaign-templates` — create custom template | TODO | Business-specific |

---

### Phase 3: Audience Builder API
> Select target customers based on criteria

| # | Task | Status | Notes |
|---|------|--------|-------|
| 3.1 | `POST /api/campaigns/:id/audience` — build audience | TODO | Apply target_criteria filters |
| 3.2 | `GET /api/campaigns/:id/audience/preview` — preview recipients | TODO | Show count + sample list |
| 3.3 | Implement filters: | TODO | |
| | - All customers | TODO | `marketing_opt_in = true` |
| | - Customers with reward points >= X | TODO | `loyalty_points >= X` |
| | - Inactive for X days | TODO | `days_since_last_visit >= X` |
| | - Visited in last X days | TODO | `last_visit_date >= today - X` |
| | - Used specific service | TODO | JOIN service_history |
| | - VIP customers | TODO | `is_vip = true` or tag |
| | - Birthday this month/week | TODO | `date_of_birth` month match |
| | - Anniversary customers | TODO | |
| | - Custom tag filter | TODO | JOIN client_tag_assignments |

---

### Phase 4: Campaign Execution Service
> Send campaigns to selected audience

| # | Task | Status | Notes |
|---|------|--------|-------|
| 4.1 | Create `CampaignService` class | TODO | In server/services/ |
| 4.2 | Populate `marketing_recipients` from audience | TODO | Batch insert |
| 4.3 | Replace placeholders with actual data | TODO | Per-recipient personalization |
| 4.4 | Send via SMS (MSG91) | TODO | Use existing MSG91Service |
| 4.5 | Send via Email | TODO | Use existing EmailService |
| 4.6 | Send via WhatsApp | TODO | MSG91 WhatsApp API or separate |
| 4.7 | Track delivery status per recipient | TODO | Update marketing_recipients |
| 4.8 | `POST /api/campaigns/:id/send` — trigger send | TODO | Immediate or scheduled |
| 4.9 | `POST /api/campaigns/:id/schedule` — schedule for later | TODO | Store scheduled_at |
| 4.10 | Cron job: process scheduled campaigns | TODO | Check every minute |
| 4.11 | Rate limiting and throttling | TODO | Prevent SMS/email overload |

---

### Phase 5: Campaign Creator UI
> The main builder wizard for creating campaigns

| # | Task | Status | Notes |
|---|------|--------|-------|
| 5.1 | `CampaignCreator.tsx` — main component | TODO | Multi-step wizard |
| 5.2 | Step 1: Choose Campaign Type | TODO | 8 types with icons |
| 5.3 | Step 2: Select Template or Custom | TODO | Pre-built templates grid |
| 5.4 | Step 3: Edit Message Content | TODO | Rich editor with placeholder insertion |
| 5.5 | Step 4: Select Delivery Channel | TODO | WhatsApp / SMS / Email / Push toggles |
| 5.6 | Step 5: Select Audience | TODO | Filter builder with preview count |
| 5.7 | Step 6: Schedule or Send Now | TODO | Date/time picker or immediate |
| 5.8 | Step 7: Preview & Confirm | TODO | Final message preview with sample data |
| 5.9 | Add to Owner Quick Actions | TODO | "Campaigns" tile |
| 5.10 | Image upload for campaign banner | TODO | Optional |
| 5.11 | CTA button configuration | TODO | "Book Now", "Call Now", etc. |

**Wizard Flow:**
```
[Type] → [Template] → [Edit Message] → [Channel] → [Audience] → [Schedule] → [Preview & Send]
```

---

### Phase 6: Campaign List & Analytics Dashboard
> View past campaigns and track performance

| # | Task | Status | Notes |
|---|------|--------|-------|
| 6.1 | `CampaignDashboard.tsx` — campaign list | TODO | Filterable by status, type |
| 6.2 | Campaign card: name, status, sent/delivered/clicked | TODO | Visual progress bars |
| 6.3 | Campaign detail view | TODO | Per-recipient delivery status |
| 6.4 | Analytics summary | TODO | Total sent, delivery rate, click rate |
| 6.5 | `GET /api/campaigns/:id/analytics` — detailed stats | TODO | With timeline |
| 6.6 | Revenue attribution (future) | FUTURE | Track bookings from campaign links |

---

### Phase 7: Festival Campaign Library
> Pre-built festival campaign suggestions

| # | Task | Status | Notes |
|---|------|--------|-------|
| 7.1 | Festival library UI | TODO | Cards with festival name, date, template |
| 7.2 | One-click "Create Campaign" from festival | TODO | Pre-fills template + date |
| 7.3 | Upcoming festivals indicator | TODO | "Diwali in 15 days" banner |
| 7.4 | Region-based festivals | TODO | India: Diwali, Eid, Pongal, Onam |

**Seeded Festivals:**

| Festival | Month | Default Discount | Template |
|----------|-------|-----------------|----------|
| New Year | Jan | 20% | "Ring in the New Year with a fresh look..." |
| Valentine's Day | Feb | 15% | "Treat yourself this Valentine's..." |
| Women's Day | Mar | 25% | "Celebrate Women's Day..." |
| Eid | (varies) | 20% | "Eid Mubarak from {Business Name}..." |
| Mother's Day | May | 20% | "Pamper your mom this Mother's Day..." |
| Onam | Aug-Sep | 15% | "Onam special at {Business Name}..." |
| Diwali | Oct-Nov | 25% | "Glow this Diwali with {Business Name}..." |
| Christmas | Dec | 20% | "Merry Christmas from {Business Name}..." |
| Pongal | Jan | 15% | "Happy Pongal! Celebrate with..." |

---

### Phase 8: Multi-Tenant & Settings
> Per-business campaign configuration

| # | Task | Status | Notes |
|---|------|--------|-------|
| 8.1 | Campaign settings per business | TODO | Default channel, sender name, opt-out link |
| 8.2 | Custom template management | TODO | Create/edit/delete business templates |
| 8.3 | Opt-out handling | TODO | Respect marketing_opt_in flag |
| 8.4 | Campaign limits per plan | FUTURE | Start: 2/month, Grow: 10, Expand: unlimited |
| 8.5 | WhatsApp Business API setup per tenant | FUTURE | Requires approval |

---

## 4. Pre-Built Templates (8)

### Template 1: Rewards Reminder
**Type**: `rewards_reminder` | **Channel**: SMS, WhatsApp
```
Hi {Customer Name}, you have {Reward Points} reward points waiting for you at {Business Name}. Visit us before {Offer Expiry Date} to redeem your rewards. Book now or call us at {Phone Number}.
```

### Template 2: Festival Offer
**Type**: `festival_offer` | **Channel**: SMS, WhatsApp, Email
```
Celebrate {Festival Name} with {Business Name}! Enjoy {Discount Value}% off on {Eligible Services} until {Offer Expiry Date}. Book your appointment today and treat yourself.
```

### Template 3: Discount Campaign
**Type**: `discount_promotion` | **Channel**: SMS, WhatsApp
```
Special offer from {Business Name}! Get {Discount Value}% off on {Service Name} valid until {Offer Expiry Date}. Limited slots available. Book now.
```

### Template 4: Service Due Reminder
**Type**: `service_due` | **Channel**: SMS, WhatsApp
```
Hi {Customer Name}, it's time for your next {Service Name} at {Business Name}. Book before {Offer Expiry Date} and enjoy {Offer Details}.
```

### Template 5: Inactive Client Re-engagement
**Type**: `inactive_reengagement` | **Channel**: SMS, WhatsApp, Email
```
We miss you at {Business Name}! Come back and enjoy {Offer Details}. Offer valid until {Offer Expiry Date}. We'd love to see you again.
```

### Template 6: Birthday/Anniversary Wishes
**Type**: `birthday_anniversary` | **Channel**: SMS, WhatsApp
```
Happy Birthday, {Customer Name}! 🎂 {Business Name} wishes you a wonderful day. Enjoy {Discount Value}% off on your birthday visit. Valid for {Offer Expiry Date}. Treat yourself!
```

### Template 7: New Service Launch
**Type**: `new_service` | **Channel**: SMS, WhatsApp, Email
```
Exciting news from {Business Name}! We've launched {Service Name} — {Offer Details}. Be among the first to try it. Book now and get {Discount Value}% introductory discount.
```

### Template 8: Referral Campaign
**Type**: `referral` | **Channel**: SMS, WhatsApp
```
Love {Business Name}? Share the love! Refer a friend and both of you get {Discount Value}% off your next visit. Share your referral code: {Referral Code}. Valid until {Offer Expiry Date}.
```

---

## 5. Dynamic Placeholders

| Placeholder | Source | Auto-filled |
|-------------|--------|-------------|
| `{Customer Name}` | client_profiles.client_name | Yes — per recipient |
| `{Business Name}` | business_entities.business_name | Yes — per business |
| `{Reward Points}` | client_profiles.loyalty_points | Yes — per recipient |
| `{Offer Expiry Date}` | Campaign setting | Manual input |
| `{Festival Name}` | Festival library or manual | Manual/auto |
| `{Discount Value}` | Campaign setting | Manual input |
| `{Eligible Services}` | Campaign setting | Manual input |
| `{Service Name}` | Campaign setting | Manual input |
| `{Offer Details}` | Campaign setting | Manual input |
| `{Phone Number}` | business contact | Yes — per business |
| `{Booking Link}` | Generated | Auto — per business |
| `{Location Address}` | stores.address | Yes — per store |
| `{Referral Code}` | client_profiles or generated | Auto — per recipient |

---

## 6. Task Execution Order

| Priority | Phase | Effort | Dependencies |
|----------|-------|--------|-------------|
| 1 | Phase 1: Database (migration + seeds) | LOW | None |
| 2 | Phase 2: Campaign CRUD API | MEDIUM | Phase 1 |
| 3 | Phase 3: Audience Builder API | MEDIUM | Phase 1 |
| 4 | Phase 5: Campaign Creator UI (wizard) | HIGH | Phase 2, 3 |
| 5 | Phase 4: Campaign Execution Service | HIGH | Phase 2, 3 |
| 6 | Phase 7: Festival Library | LOW | Phase 1 |
| 7 | Phase 6: Analytics Dashboard | MEDIUM | Phase 4 |
| 8 | Phase 8: Multi-tenant settings | LOW | Phase 4 |

**Estimated total**: ~500-800K tokens across all phases

---

## 7. UI Design Concept

### Campaign Creator Wizard (Mobile-First)

```
┌─────────────────────────────┐
│  ← Create Campaign          │
│                              │
│  Step 1 of 7: Campaign Type  │
│  ━━━━━━━○○○○○○              │
│                              │
│  ┌─────────┐ ┌─────────┐   │
│  │ 🎁      │ │ 🎉      │   │
│  │ Rewards │ │ Festival │   │
│  │ Reminder│ │ Offer    │   │
│  └─────────┘ └─────────┘   │
│  ┌─────────┐ ┌─────────┐   │
│  │ 💰      │ │ ✂️      │   │
│  │ Discount│ │ Service  │   │
│  │ Promo   │ │ Reminder │   │
│  └─────────┘ └─────────┘   │
│  ┌─────────┐ ┌─────────┐   │
│  │ 🎂      │ │ 💤      │   │
│  │ Birthday│ │ Win-Back │   │
│  └─────────┘ └─────────┘   │
│  ┌─────────┐ ┌─────────┐   │
│  │ 🆕      │ │ 🤝      │   │
│  │ New     │ │ Referral │   │
│  │ Service │ │          │   │
│  └─────────┘ └─────────┘   │
│                              │
│         [Next →]             │
└─────────────────────────────┘
```

### Message Editor

```
┌─────────────────────────────┐
│  Step 3: Edit Message        │
│                              │
│  ┌───────────────────────┐  │
│  │ Hi {Customer Name},   │  │
│  │ you have {Reward      │  │
│  │ Points} points at     │  │
│  │ {Business Name}...    │  │
│  └───────────────────────┘  │
│                              │
│  Insert: [Name] [Points]    │
│  [Business] [Expiry] [More] │
│                              │
│  Channel: ☑ SMS ☑ WhatsApp  │
│           ☐ Email ☐ Push    │
│                              │
│  CTA: [Book Now ▾]          │
│                              │
│  [← Back]      [Next →]     │
└─────────────────────────────┘
```

### Audience Selection

```
┌─────────────────────────────┐
│  Step 5: Select Audience     │
│                              │
│  ○ All customers (587)       │
│  ○ With reward points (234)  │
│  ○ Inactive 30+ days (89)   │
│  ○ VIP customers (45)       │
│  ○ Birthday this month (12) │
│  ○ Custom filter             │
│    ┌─ Visited last [30] days │
│    ├─ Used service [▾ Hair]  │
│    └─ Tag [▾ Regular]        │
│                              │
│  Selected: 89 customers      │
│  [Preview Recipients]        │
│                              │
│  [← Back]      [Next →]     │
└─────────────────────────────┘
```

---

## 8. Changelog

| Date | Change | By |
|------|--------|-----|
| 2026-03-22 | Initial PRD created | Claude |
| | Mapped existing infrastructure (DB + services ready) | |
| | Designed 8 phases, 8 templates, 12 placeholders | |
| | UI wireframes for wizard, editor, audience selector | |
