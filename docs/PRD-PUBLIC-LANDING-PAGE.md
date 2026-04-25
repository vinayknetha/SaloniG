# Product Requirements Document: Public Landing Page
## SaloniG — Salon Aggregator Platform

**Version:** 1.0
**Date:** March 31, 2026
**Author:** Product & UX Strategy
**Status:** Ready for Design

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Target Users](#2-target-users)
3. [Landing Page Objectives](#3-landing-page-objectives)
4. [Core User Problems to Solve](#4-core-user-problems-to-solve)
5. [UX Principles](#5-ux-principles)
6. [Detailed Information Architecture](#6-detailed-information-architecture)
7. [Section-by-Section PRD](#7-section-by-section-prd)
8. [Hero Section Requirements](#8-hero-section-requirements)
9. [Search, Filter & Discovery](#9-search-filter--discovery)
10. [Salon Card Design Requirements](#10-salon-listing-feedcard-design-requirements)
11. [Busy/Availability Logic Display](#11-busyavailability-logic-display)
12. [Booking Funnel Entry Points](#12-booking-funnel-entry-points)
13. [Trust-Building Elements](#13-trust-building-elements)
14. [Location & Local Discovery](#14-location--local-discovery)
15. [Offers & Promotions](#15-offers--promotions)
16. [Responsive Design Requirements](#16-responsive-design-requirements)
17. [Visual Design Direction](#17-visual-design-direction-for-figma)
18. [Figma Deliverables](#18-figma-deliverables-required)
19. [Copy & Microcopy Suggestions](#19-copy--microcopy-suggestions)
20. [Functional Notes for Engineering](#20-functional-notes-for-engineering)
21. [Edge Cases & Failure States](#21-edge-cases--failure-states)
22. [Bonus: Sitemap, Components, Variants, Designer Notes](#22-bonus-deliverables)

---

## 1. Product Overview

### Purpose
The public landing page is the primary discovery and conversion surface for SaloniG — a multi-salon aggregator. It enables walk-in and appointment-seeking users to find nearby salons, evaluate availability in real time, compare trust signals, and book instantly without requiring login.

### Business Goal
Maximize same-day and advance bookings through the platform by converting anonymous visitors into booked customers. Establish SaloniG as the default local salon discovery tool.

### User Goal
Find a nearby, open, available salon — and book in under 60 seconds.

### Primary Conversion Goal
**Booking initiated** — user taps "Book Now" on a salon card and enters the booking flow.

### Secondary Conversion Goals
| Priority | Goal | Metric |
|----------|------|--------|
| 2 | Store page view | Card → Store detail click-through rate |
| 3 | Salon owner signup | "List Your Salon" CTA conversion |
| 4 | Location permission grant | Geolocation opt-in rate |
| 5 | Return visit / saved salon | Bookmark/favorite interaction |

---

## 2. Target Users

| Segment | Behavior | Primary Need |
|---------|----------|-------------|
| **Walk-in seeker** | Near a salon area, wants immediate service | Open now + available now + closest |
| **Advance planner** | Browsing from home/office for a future visit | Compare ratings, services, prices |
| **Price-conscious user** | Comparing deals across salons | Offers, starting prices, discounts |
| **Trust-driven user** | First-time visitor to platform or new city | Ratings, reviews, verified badges |
| **Service-specific searcher** | Needs a specific treatment (bridal, keratin, etc.) | Service filter → salon match |
| **Returning user** | Has used platform before, wants to rebook | Quick access to previously visited salons |

---

## 3. Landing Page Objectives

| # | Objective | How We Measure It |
|---|-----------|-------------------|
| 1 | Increase salon discovery | Salons viewed per session |
| 2 | Improve booking conversion | Visitor → Book Now click rate |
| 3 | Reduce evaluation friction | Time from landing to first card interaction |
| 4 | Highlight trust signals | Verified badge visibility, review section scroll depth |
| 5 | Encourage location-based browsing | Geolocation opt-in rate, distance filter usage |
| 6 | Make same-day booking effortless | % of bookings made for current day |

---

## 4. Core User Problems to Solve

| Problem | Current Pain | Landing Page Solution |
|---------|-------------|----------------------|
| "Is this salon open right now?" | Must call or visit Google Maps | Real-time Open/Closed badge with live hours |
| "Can I walk in now or is it packed?" | No visibility | Busy/Available/Medium badge with wait estimate |
| "Which salon near me is best?" | Fragmented info across Google, Instagram, WhatsApp | Unified cards with rating, distance, price, availability |
| "Can I trust this place?" | No aggregated trust signals | Rating, review count, verified badge, booking count |
| "I want to book without calling" | Phone tag with salon | Direct Book Now → time slot selection |
| "What will it cost?" | Prices hidden until you visit | Starting price shown on card |

---

## 5. UX Principles

1. **Mobile-first, scan-friendly** — 70%+ of users will be on mobile. Design for thumb reach and vertical scan patterns.
2. **Fast visual decision-making** — Users should evaluate a salon in <3 seconds using badges, color codes, and structured cards.
3. **Clear hierarchy** — Hero → Search → Cards → Trust. No competing focal points within a viewport.
4. **Minimal friction** — Zero login required to browse. One tap to start booking. No forced modals or signup walls.
5. **Strong CTA visibility** — "Book Now" must be the highest-contrast element on every salon card.
6. **Trust and transparency** — Show real data (ratings, hours, availability). Never fake or placeholder data.
7. **Local discovery focus** — Default to nearby salons. Distance and "near me" are first-class signals.

---

## 6. Detailed Information Architecture

Page structure from top to bottom:

```
┌─────────────────────────────────────────────┐
│  1. Announcement Bar (optional/collapsible)  │
├─────────────────────────────────────────────┤
│  2. Sticky Header / Navigation               │
├─────────────────────────────────────────────┤
│  3. Hero Section                             │
│     - Headline + subheadline                 │
│     - Unified search bar                     │
│     - Quick action pills                     │
│     - Trust stats row                        │
├─────────────────────────────────────────────┤
│  4. Popular Services Quick-Select            │
├─────────────────────────────────────────────┤
│  5. Search Results / Salon Listing Feed      │
│     - Filter bar (sticky on scroll)          │
│     - Sort controls                          │
│     - Salon card grid/list                   │
│     - Load more / infinite scroll            │
├─────────────────────────────────────────────┤
│  6. Map Discovery Section                    │
│     - Toggle: List ↔ Map                     │
│     - Interactive map with salon pins        │
├─────────────────────────────────────────────┤
│  7. Featured Offers / Promotions Band        │
├─────────────────────────────────────────────┤
│  8. How It Works                             │
│     - 3-step visual guide                    │
├─────────────────────────────────────────────┤
│  9. Social Proof / Testimonials              │
├─────────────────────────────────────────────┤
│ 10. Salon Owner CTA ("List Your Salon")      │
├─────────────────────────────────────────────┤
│ 11. Footer                                   │
│     - Links, legal, social, download CTA     │
└─────────────────────────────────────────────┘
```

---

## 7. Section-by-Section PRD

### 7.1 Announcement Bar

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Surface time-sensitive platform messages (launch offer, new city, seasonal promo) |
| **Content** | Single line of text + optional CTA link |
| **UX behavior** | Dismissible via "×" icon. Once dismissed, stays hidden for session. |
| **Desktop layout** | Full-width bar, centered text, 40px height |
| **Mobile layout** | Full-width, text may wrap to 2 lines max, 48px min height |
| **Primary CTA** | Inline text link (e.g., "See Offers →") |
| **Components** | Text, dismiss button, optional link |
| **Edge cases** | If no announcement configured, bar does not render (no empty space) |

---

### 7.2 Sticky Header / Navigation

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Persistent brand presence, navigation, login/signup access |
| **Content** | Logo (left), Nav links (center), Action buttons (right) |
| **Nav links** | Salons Near Me, Services, Offers, For Business |
| **Action buttons** | "Log In" (ghost), "List Your Salon" (secondary), Theme toggle |
| **UX behavior** | Sticky on scroll. Shrinks from 72px to 56px on scroll (desktop). Background blurs on scroll. |
| **Desktop** | Horizontal nav, all links visible |
| **Mobile** | Logo + hamburger menu. Menu opens as full-screen overlay with nav + login |
| **Components** | Logo, NavLink[], Button[], HamburgerMenu, ThemeToggle |
| **Edge cases** | On store detail page, header shows back arrow + store name |

---

### 7.3 Hero Section
*(Detailed in Section 8)*

---

### 7.4 Popular Services Quick-Select

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Let users jump to service-filtered results in one tap |
| **Content** | 6–8 service category pills with icons |
| **Services shown** | Haircut, Hair Color, Facial, Bridal, Beard Trim, Manicure/Pedicure, Spa, Keratin |
| **UX behavior** | Tapping a pill scrolls to salon listing and applies that service filter |
| **Desktop** | Horizontal row, evenly spaced, icon above label |
| **Mobile** | Horizontally scrollable row with scroll indicators (fade edges) |
| **Primary CTA** | Each pill is a CTA (navigates + filters) |
| **Components** | ServicePill (icon + label), horizontal scroll container |
| **Edge cases** | If no salons match a service, show empty state in listing below |

---

### 7.5 Salon Listing Feed
*(Detailed in Section 10)*

---

### 7.6 Map Discovery Section

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Visual spatial browsing for location-oriented users |
| **Content** | Interactive map with salon pins, mini-cards on pin click |
| **UX behavior** | Toggle between List and Map views. Map pins color-coded: green (available), orange (medium), red (busy), gray (closed). Clicking pin shows mini-card with name, rating, status, "Book Now". |
| **Desktop** | Map appears as right-side panel (40% width) alongside card list (60%). Toggleable. |
| **Mobile** | Full-screen map overlay with "Show List" button at bottom. Mini-card slides up from bottom. |
| **Components** | MapContainer, SalonPin, MiniCard, ViewToggle |
| **Data** | Latitude, longitude, operational_status per salon |
| **Edge cases** | No geolocation → map centers on detected city or default (India center). No salons in view → "Zoom out to see more salons" message. |

---

### 7.7 Featured Offers / Promotions Band

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Highlight active deals to drive urgency and value perception |
| **Content** | 3–4 offer cards in a horizontal scroll |
| **Card content** | Salon image/logo, offer text ("30% off first visit"), salon name, "Claim" CTA |
| **Desktop** | 3 cards in a row, full bleed background accent |
| **Mobile** | Horizontal carousel, 1.2 cards visible (peek next card) |
| **Primary CTA** | "Claim Offer" on each card → opens that salon's booking flow |
| **Edge cases** | No offers → section hidden entirely. Expired offers auto-removed. |

---

### 7.8 How It Works

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Reduce uncertainty for first-time visitors |
| **Content** | 3 steps: (1) Search & Discover → (2) Compare & Choose → (3) Book Instantly |
| **Desktop** | 3 columns with numbered icons, heading, 1-line description |
| **Mobile** | Vertical stack, each step as a card |
| **Components** | StepCard (number, icon, heading, description) |
| **Edge cases** | None — static content |

---

### 7.9 Social Proof / Testimonials

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Build trust through real user voices |
| **Content** | 3–5 testimonial cards with name, photo, rating, review text, salon name |
| **Desktop** | 3-column grid or carousel |
| **Mobile** | Horizontal carousel, 1 card visible + peek |
| **Components** | TestimonialCard (avatar, name, stars, text, salon_name) |
| **Edge cases** | < 3 testimonials → show as centered row. No testimonials → hide section. |

---

### 7.10 Salon Owner CTA Band

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Convert salon owners browsing the page into platform signups |
| **Content** | Headline: "Own a salon? List it on SaloniG." Subtext: brief value prop. CTA: "Get Started Free" |
| **Desktop** | Split layout — text left, illustration/photo right |
| **Mobile** | Stacked — text above, image below, CTA full width |
| **Primary CTA** | "Get Started Free" → navigates to /register |
| **Components** | CTABand (heading, subtext, button, image) |

---

### 7.11 Footer

| Attribute | Specification |
|-----------|---------------|
| **Purpose** | Navigation fallback, legal, SEO link equity |
| **Content** | Column 1: Logo + tagline. Column 2: Quick Links (Home, Salons, Services, Offers). Column 3: For Business (List Salon, Pricing, Features). Column 4: Legal (Terms, Privacy, Contact). Bottom row: Copyright, social icons. |
| **Desktop** | 4-column grid |
| **Mobile** | Accordion/collapsible sections per column |
| **Components** | FooterColumn, SocialIcon[], AccordionSection (mobile) |

---

## 8. Hero Section Requirements

### Layout Structure

```
┌────────────────────────────────────────────────────────┐
│                                                        │
│  [Headline - large, bold]                              │
│  [Subheadline - medium, muted]                         │
│                                                        │
│  ┌──────────────────────────────────────────────────┐  │
│  │ 📍 Location  │  🔍 Search salons or services...  │  │
│  │              │                            [Search]│  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
│  [🟢 Book Today]  [💇 Haircut]  [💆 Facial]  [Offers] │  ← Quick pills
│                                                        │
│  ─────────────────────────────────────────────────────  │
│  ✓ 10,000+ Appointments  │  ✓ 500+ Salons  │  4.8★    │  ← Trust bar
│                                                        │
└────────────────────────────────────────────────────────┘
```

### Headline Options (A/B test candidates)

| Option | Headline |
|--------|----------|
| A | "Find and book the best salons near you" |
| B | "Your next great haircut is around the corner" |
| C | "Discover salons. Check availability. Book instantly." |
| D | "Book a salon — open, available, near you" |

### Subheadline Options

| Option | Subheadline |
|--------|-------------|
| A | "Compare ratings, see real-time availability, and book in seconds" |
| B | "Real-time salon availability across your city" |
| C | "No calls needed. See who's free and book now." |

### Search Bar Requirements

| Element | Specification |
|---------|---------------|
| **Location input** | Left segment. Auto-detects via geolocation. Shows city name + pincode. Editable — opens dropdown with recent + suggestions. Icon: map pin. |
| **Search input** | Right segment. Placeholder: "Search salons, services, or areas..." Auto-suggest as user types (salon names + service names). |
| **Submit button** | Right-end. Label: "Search" (desktop), magnifying glass icon (mobile). |
| **Behavior on submit** | Scrolls to salon listing section, applies search + location filter. |

### Quick Action Pills (below search)

| Pill | Icon | Action |
|------|------|--------|
| "Book Today" | Calendar | Filters to salons open today with availability |
| "Open Now" | Green dot | Filters to currently open salons |
| "Offers" | Tag | Filters to salons with active promotions |
| "Near Me" | Location pin | Triggers geolocation if not granted, sorts by distance |

### Trust Stats Bar

| Stat | Display |
|------|---------|
| Appointments | "10,000+ Appointments Booked" |
| Salons | "500+ Verified Salons" |
| Rating | "4.8★ Average Rating" |
| Cities | "Across 15+ Cities" |

### Desktop vs Mobile

| Aspect | Desktop | Mobile |
|--------|---------|--------|
| Headline size | 48px / 3rem | 28px / 1.75rem |
| Search bar | Single row, inline segments | Stacked — location top, search below |
| Quick pills | Horizontal row | Horizontally scrollable |
| Trust bar | Horizontal, separator-divided | 2×2 grid |
| Background | Subtle gradient or lifestyle image with overlay | Solid color or simplified gradient |
| Height | ~60vh | Auto (content-driven) |

---

## 9. Search, Filter & Discovery

### Search Capabilities

| Search Type | Input | Behavior |
|-------------|-------|----------|
| Salon name | "LikeMe Tower" | Fuzzy match against store names |
| Service | "Keratin treatment" | Match against salon service catalogs |
| Area/location | "Kozhikode" or "673001" | Filter by city name or pincode |
| Combined | "Haircut in Kozhikode" | Parse service + location |

### Filter System

| Filter | Type | Options | Default |
|--------|------|---------|---------|
| Open Now | Toggle | On/Off | Off |
| Available Now | Toggle | On/Off | Off |
| Rating | Range slider | 3★+ / 4★+ / 4.5★+ | Any |
| Distance | Range slider | 1km / 2km / 5km / 10km / 25km / 50km | 50km |
| Price Range | Range slider | ₹ / ₹₹ / ₹₹₹ | Any |
| Offers | Toggle | Has offers | Off |
| Services | Multi-select chips | Haircut, Coloring, Facial, Bridal, Spa, Beard, Nails | None |
| Gender | Tabs | All / Men / Women / Unisex | All |

### Sort Options

| Sort | Logic | Icon |
|------|-------|------|
| Nearest First | Haversine distance ascending | Location pin |
| Best Rated | Average rating descending, then review count | Star |
| Most Available | Available > Medium > Busy > Closed | Clock |
| Price: Low to High | Starting service price ascending | Rupee ↑ |
| Offers First | Salons with active offers first | Tag |

### Filter Bar UX

| Aspect | Desktop | Mobile |
|--------|---------|--------|
| Position | Sticky below header on scroll (z-10) | Sticky below header (z-10) |
| Layout | Horizontal bar: [Open Now] [Available] [Rating ▾] [Distance ▾] [More Filters ▾] + Sort dropdown right | Compact bar: [🔽 Filters] [Sort ▾] — "Filters" opens bottom drawer |
| Filter drawer (mobile) | N/A | Full-height bottom sheet with all filters, "Apply" + "Reset" buttons at bottom |
| Active filter indicator | Highlighted pill + count badge | Badge on filter button: "Filters (3)" |
| Clear all | "Clear all" link when any filter active | Inside drawer + inline |

---

## 10. Salon Listing Feed/Card Design Requirements

### Card Anatomy (Desktop)

```
┌────────────────────────────────────────────────────┐
│  ┌──────────┐                                      │
│  │          │  Salon Name                   ♥ Save │
│  │  IMAGE   │  ★ 4.5 (128 reviews) · Verified ✓   │
│  │          │  📍 1.2 km · MG Road, Kozhikode      │
│  │          │                                      │
│  │  [OFFER  │  🟢 Available · ~10 min wait         │
│  │   BADGE] │  ⏰ Open · Closes at 9:00 PM         │
│  └──────────┘                                      │
│                                                    │
│  💇 Haircut from ₹200 · Facial · Coloring          │
│                                                    │
│  [Directions]              [View Store] [Book Now] │
└────────────────────────────────────────────────────┘
```

### Card Anatomy (Mobile)

```
┌──────────────────────────────────┐
│  IMAGE (full width, 180px tall)  │
│  [OFFER BADGE]          ♥ Save  │
├──────────────────────────────────┤
│  Salon Name                      │
│  ★ 4.5 (128) · ✓ Verified       │
│  📍 1.2 km · MG Road            │
│                                  │
│  🟢 Available · ~10 min wait     │
│  ⏰ Open until 9:00 PM           │
│                                  │
│  Haircut from ₹200 · +3 more    │
│                                  │
│  [    Book Now (full width)    ] │
└──────────────────────────────────┘
```

### Mandatory Fields

| Field | Source | Display Rule |
|-------|--------|-------------|
| Salon name | `store.name` | Always shown. Truncate at 30 chars with ellipsis. |
| Open/Closed status | `store.operationalStatus` | Badge: green "Open" / red "Closed" |
| Operating hours | `store.operatingHours[today]` | "Open until 9:00 PM" or "Opens at 10:00 AM" |
| Address | `store.address + city` | Single line, truncated. Full on hover/tap. |
| Book Now CTA | — | Always present. Primary button. |

### Optional Fields (shown when available)

| Field | Source | Display Rule |
|-------|--------|-------------|
| Rating | `store.averageRating` | Star icon + number. Hidden if no reviews. |
| Review count | `store.reviewCount` | "(128 reviews)". Hidden if 0. |
| Distance | Calculated client-side | "1.2 km". Hidden if no geolocation. |
| Busy level | `/api/store-busyness` | Color badge. Hidden if data unavailable. |
| Wait time | `busyness.waitMinutes` | "~10 min wait". Hidden if 0 or unavailable. |
| Next available | `busyness.nextFreeAt` | "Next slot: 2:30 PM". Shown when busy. |
| Starting price | `store.startingPrice` | "Haircut from ₹200". Hidden if not set. |
| Offer badge | `store.activeOffers` | Overlay on image corner. Hidden if none. |
| Services preview | `store.topServices` | Comma-separated, max 3 + "+N more" |
| Salon image | `store.galleryImages[0]` | Primary card image. Fallback to placeholder. |
| Verified badge | `store.isVerified` | "✓ Verified" next to rating |
| Favorite/Save | — | Heart icon, top-right. Requires login to persist. |

### Badge System

| Badge | Color | Position | Content |
|-------|-------|----------|---------|
| Open | `bg-green-100 text-green-700` | Inline with hours | "Open" |
| Closed | `bg-red-100 text-red-700` | Inline with hours | "Closed" |
| Available | `bg-green-500 text-white` | Standalone row | "🟢 Available" |
| Medium | `bg-orange-500 text-white` | Standalone row | "🟠 Moderate Wait" |
| Busy | `bg-red-500 text-white` | Standalone row | "🔴 Busy" |
| Offer | `bg-yellow-400 text-yellow-900` | Image overlay, bottom-left | "30% Off" |
| New | `bg-blue-500 text-white` | Next to name | "New" |
| Trending | `bg-purple-500 text-white` | Next to name | "🔥 Trending" |
| Verified | `bg-emerald-50 text-emerald-700` | Inline with rating | "✓ Verified" |

### Image Rules

| Rule | Specification |
|------|---------------|
| Aspect ratio | 4:3 (desktop side image), 16:9 (mobile top image) |
| Fallback | Gradient placeholder with salon initial letter (like avatar) |
| Loading | Blurhash or skeleton shimmer |
| Count | Show primary image only on card. Gallery on store page. |
| Quality | WebP preferred, max 400px wide, lazy loaded |

### Card States

#### Default / Available State
Standard card with green availability badge.

#### Hover State (Desktop)
- Subtle shadow elevation (`shadow-md → shadow-xl`)
- Border color shift to brand primary
- "Book Now" button fills with color (ghost → solid)
- Cursor: pointer

#### Loading / Skeleton State
```
┌────────────────────────────────┐
│  ▒▒▒▒▒▒▒▒▒▒  ▒▒▒▒▒▒▒▒▒▒▒▒▒  │
│  ▒▒▒▒▒▒▒▒▒▒  ▒▒▒▒▒▒▒ ▒▒▒▒▒  │
│  ▒▒▒▒▒▒▒▒▒▒  ▒▒▒▒▒▒▒▒▒▒▒    │
│  ▒▒▒▒▒▒▒▒▒▒  ▒▒▒▒ ▒▒▒▒▒▒    │
│              ▒▒▒▒▒▒▒▒▒▒▒▒▒▒  │
└────────────────────────────────┘
```
Animated shimmer effect (left-to-right gradient sweep). Show 6 skeleton cards on initial load.

#### Empty State (No Results)
- Illustration: magnifying glass with question mark
- Headline: "No salons found"
- Subtext: "Try adjusting your filters or searching a different area"
- CTA: "Clear Filters" + "Browse All Salons"

#### Closed Salon State
- Image desaturated (CSS `grayscale(50%) opacity(80%)`)
- Status badge: Red "Closed"
- Busy badge: Hidden
- Hours line: "Opens tomorrow at 10:00 AM" (or next opening)
- Book Now → "Book for Later" (muted style)
- Card sorted to bottom of list

#### Fully Booked State
- Busy badge: "Fully Booked Today" (dark gray)
- Replace wait time with: "Next available: Tomorrow 10:00 AM"
- Book Now → "Book Tomorrow" or "Join Waitlist"
- Card not grayed but visually de-emphasized (reduced shadow)

#### Busy State
- Red busy badge prominent
- Wait time shown: "~45 min wait"
- Next slot shown: "Next slot: 3:30 PM"
- Book Now still active (user can book future slot)

#### No Image State
- Gradient background using brand colors
- Large first letter of salon name (centered, white, 48px)
- Subtle salon icon watermark

#### New Salon / No Reviews State
- Rating section replaced with: "New on SaloniG" blue badge
- No star display (avoid showing 0 or placeholder stars)
- Add "Be the first to review" subtle text

---

## 11. Busy/Availability Logic Display

### Status Definitions

| Status | Color | Badge | Conditions |
|--------|-------|-------|------------|
| **Available** | Green (`#22c55e`) | "🟢 Available" | `freeStaff > 0` AND `waitMinutes <= 5` |
| **Medium** | Orange (`#f97316`) | "🟠 Moderate Wait" | `freeStaff > 0` AND `waitMinutes` 6–20 |
| **Busy** | Red (`#ef4444`) | "🔴 Busy" | `freeStaff == 0` OR `waitMinutes > 20` |
| **Closed** | Gray (`#6b7280`) | "Closed" | `operationalStatus == 'closed'` |
| **Opens Soon** | Blue (`#3b82f6`) | "Opens at 10:00 AM" | Closed but opening within 60 min |
| **Fully Booked** | Dark Gray (`#374151`) | "Fully Booked Today" | All slots filled for today |
| **Next Available** | Muted text | "Next: Tomorrow 10 AM" | No availability today |

### Microcopy Examples

| State | Primary Badge | Secondary Line |
|-------|---------------|----------------|
| Available, no wait | "Available Now" | "Walk-in or book a slot" |
| Available, short wait | "Available" | "~5 min wait" |
| Medium busy | "Moderate Wait" | "~15 min · Next slot: 2:30 PM" |
| Busy, long wait | "Busy Right Now" | "~45 min wait · Book a later slot" |
| Closed, reopens today | "Closed" | "Opens at 2:00 PM today" |
| Closed, reopens tomorrow | "Closed" | "Opens tomorrow at 10:00 AM" |
| Opens soon | "Opens Soon" | "Opens in 30 minutes" |
| Fully booked | "Fully Booked Today" | "Next available: Mar 22, 10:00 AM" |

### Refresh Behavior
- Busyness data refreshed every **60 seconds** via batch API
- On refresh, badges animate subtly (fade transition, not jarring color flash)
- Stale data (>2 min old) shows "Updated 2m ago" tooltip on hover

---

## 12. Booking Funnel Entry Points

| Entry Point | Location | CTA Text | Next Step |
|-------------|----------|----------|-----------|
| Hero search | Hero section | "Search" | Scrolls to filtered salon listing |
| Hero quick pill | Below search | "Book Today" | Filters listing to available-today salons |
| Salon card | Card grid | "Book Now" | Opens booking flow for that salon (service → time → confirm) |
| Salon card (closed) | Card grid | "Book for Later" | Opens booking flow with date pre-set to next open day |
| Store page | Store detail | "Book Appointment" | Booking flow within store context |
| Map mini-card | Map pin popup | "Book Now" | Same as salon card |
| Offer card | Promotions band | "Claim Offer" | Opens booking flow with offer pre-applied |
| Service pill | Popular services | e.g., "Haircut" | Filters listing to salons offering haircut |

### Recommended CTA Wording

| Context | Primary | Secondary |
|---------|---------|-----------|
| Available salon | "Book Now" | "View Store" |
| Busy salon | "Book a Slot" | "View Wait Time" |
| Closed salon | "Book for Later" | "View Store" |
| Fully booked | "Book Tomorrow" | "Join Waitlist" |
| Offer active | "Claim & Book" | "See Offer Details" |

---

## 13. Trust-Building Elements

### Ratings & Reviews

| Element | Placement | Spec |
|---------|-----------|------|
| Star rating | Salon card, inline below name | Filled stars (gold), 1 decimal (e.g., 4.5) |
| Review count | Next to rating | "(128 reviews)" — clickable, scrolls to reviews on store page |
| Top review snippet | Store page only (not on card) | 1-line truncated review with reviewer name |

### Trust Badges

| Badge | Criteria | Display |
|-------|----------|---------|
| Verified | Salon has completed verification | "✓ Verified" green badge |
| Popular | Top 10% bookings in area | "Popular" purple badge |
| Trending | >20% booking increase in 7 days | "🔥 Trending" badge |
| Top Rated | Rating ≥ 4.5 with ≥ 50 reviews | "Top Rated" gold badge |
| Hygiene Certified | Passed hygiene audit (if applicable) | Shield icon |

### Platform-Level Trust Signals

| Signal | Location | Content |
|--------|----------|---------|
| Stats bar | Hero section | "10,000+ appointments · 500+ salons · 4.8★ avg" |
| Booking count | Individual card (optional) | "2,400+ bookings" |
| Testimonials | Dedicated section | 3–5 real user reviews with photos |
| "Powered by SaloniG" | Footer / watermark | Subtle brand reinforcement |

---

## 14. Location & Local Discovery

### Geolocation Flow

```
Page Load
  ├─ Check cached location (localStorage, <1hr old)
  │   └─ Yes → Use cached → reverse geocode for city name
  └─ No cache → Prompt for geolocation permission
      ├─ Granted → Get coordinates → reverse geocode → show nearby salons
      ├─ Denied → Show "Enter your location" input → manual city/pincode
      └─ Dismissed → Same as denied
```

### Location Display

| State | Display |
|-------|---------|
| Detecting | "📍 Detecting your location..." (spinner) |
| Detected | "📍 Kozhikode, 673001" (editable) |
| Manual | "📍 Enter city or pincode" (input field) |
| Denied | "📍 Location off — Enter your area" (input + subtle prompt to enable) |

### Distance Display Rules

| Distance | Format |
|----------|--------|
| < 1 km | "800m away" |
| 1–10 km | "1.2 km" (1 decimal) |
| 10–50 km | "23 km" (no decimal) |
| > 50 km | "52 km · Outside your area" (muted text) |
| No location | Distance hidden entirely |

### Permission Denied Fallback
- Show all salons sorted alphabetically or by rating
- Persistent but non-intrusive banner: "Enable location for better results near you" with "Enable" button
- Allow manual city selection via search

### Local SEO
- URL structure: `salonig.com/salons/{city}` for city pages
- Store detail: `salonig.com/{city}/{salon-slug}`
- Meta description per city: "Find and book the best salons in {city}. See real-time availability and book instantly."
- Schema.org LocalBusiness markup per salon

---

## 15. Offers & Promotions

### Placement Strategy

| Location | Type | Format |
|----------|------|--------|
| Salon card image overlay | Salon-specific offer | Small badge: "30% Off" or "₹100 Off First Visit" |
| Dedicated offers band | Platform-wide + salon offers | Horizontal carousel of offer cards |
| Hero quick pill | Platform promo | "🏷 Offers" pill → filters to salons with deals |
| Filter | Offer filter | Toggle: "Has Offers" |

### Offer Badge Format

| Format | Example | When to Use |
|--------|---------|-------------|
| Percentage | "30% Off" | Discount on total bill |
| Flat discount | "₹100 Off" | Fixed amount off |
| Free add-on | "Free Facial" | Bundle promotion |
| First-time | "First Visit: 20% Off" | New customer on platform |
| Limited | "Today Only" + offer | Time-bound urgency |

### Rules to Avoid Clutter
- Max 1 offer badge per salon card
- If salon has multiple offers, show highest-value one on card, rest on store page
- Offer badge max 20 characters
- No offers section if < 2 active offers platform-wide
- Expired offers never shown (enforce server-side)

---

## 16. Responsive Design Requirements

### Breakpoints

| Breakpoint | Width | Layout |
|------------|-------|--------|
| Mobile | < 640px | Single column |
| Tablet | 640–1024px | 2-column card grid |
| Desktop | > 1024px | 3-column card grid + optional map sidebar |

### Section Behavior by Device

| Section | Desktop | Tablet | Mobile |
|---------|---------|--------|--------|
| Header | Full nav visible | Condensed nav | Hamburger menu |
| Hero search | Inline single row | Inline, slightly tighter | Stacked (location above, search below) |
| Quick pills | Horizontal row | Horizontal row | Horizontal scroll |
| Filter bar | Inline pills + dropdowns | Inline, fewer visible | "Filters" button → bottom drawer |
| Salon cards | 3-col grid, horizontal layout | 2-col grid, horizontal | 1-col stack, vertical layout |
| Map | Side panel (toggleable) | Full width toggle | Full screen overlay |
| Offers band | 3 cards visible | 2 cards visible | Carousel, 1.2 cards visible |
| How it works | 3 columns | 3 columns | Vertical stack |
| Testimonials | 3-col grid | 2-col grid | Carousel |
| Footer | 4-col grid | 2×2 grid | Accordion |

### Mobile-Specific Behaviors

| Behavior | Specification |
|----------|---------------|
| **Sticky CTA bar** | When user scrolls past hero, a thin bottom bar appears: "📍 Kozhikode · [Search] [Filter]" — 56px tall, blur backdrop |
| **Sticky filter bar** | Sticks below header on scroll (z-index: 10) |
| **Bottom sheet modals** | Filters, sort options, location edit all open as bottom sheets (not full-page navigations) |
| **Pull-to-refresh** | On salon listing, pull down to refresh availability data |
| **Infinite scroll** | Load 10 cards initially, load 10 more on scroll threshold (200px from bottom) |
| **Card tap area** | Entire card is tappable (navigates to store page), except CTA buttons |

---

## 17. Visual Design Direction for Figma

### Overall Tone
**Premium yet approachable.** Think Airbnb meets ClassPass — clean, image-forward, high contrast CTAs, generous whitespace. Not overly corporate. Feels curated, not cluttered.

### Color System

| Role | Token | Suggested Value | Usage |
|------|-------|-----------------|-------|
| Background | `--bg-primary` | `#FFFFFF` (light) / `#0f172a` (dark) | Page background |
| Card surface | `--bg-card` | `#FFFFFF` / `#1e293b` | Card and elevated surfaces |
| Text primary | `--text-primary` | `#0f172a` / `#f8fafc` | Headlines, salon names |
| Text secondary | `--text-secondary` | `#64748b` / `#94a3b8` | Addresses, descriptions |
| Brand primary | `--brand` | `#7c3aed` (violet-600) | CTAs, active states, links |
| Brand hover | `--brand-hover` | `#6d28d9` (violet-700) | Hover states |
| Success / Available | `--success` | `#22c55e` | Available badge, open status |
| Warning / Medium | `--warning` | `#f97316` | Medium busy badge |
| Danger / Busy | `--danger` | `#ef4444` | Busy badge, closed status |
| Accent / Offer | `--accent` | `#eab308` | Offer badges |

### Typography

| Element | Size (Desktop / Mobile) | Weight | Font |
|---------|------------------------|--------|------|
| Hero headline | 48px / 28px | 700 (Bold) | Inter or System |
| Section heading | 32px / 24px | 600 (Semibold) | Inter |
| Card salon name | 18px / 16px | 600 | Inter |
| Card body text | 14px / 13px | 400 | Inter |
| Badge text | 12px / 11px | 600 | Inter |
| CTA button | 14px / 14px | 600 | Inter |

### Spacing & Layout

| Property | Value |
|----------|-------|
| Page max-width | 1280px (centered) |
| Section padding | 80px vertical (desktop) / 48px (mobile) |
| Card gap | 24px (desktop) / 16px (mobile) |
| Card padding | 16px internal |
| Card border-radius | 12px |
| Card shadow | `0 1px 3px rgba(0,0,0,0.1)` default, `0 10px 25px rgba(0,0,0,0.1)` hover |
| Button border-radius | 8px |
| Badge border-radius | 6px (rectangular badges), 999px (pill badges) |
| Image border-radius | 12px (standalone) or 12px top-corners (card image) |

### Design Principles for the Designer

1. **Image-to-text ratio**: Cards should feel image-forward. Salon image occupies ~40% of card width (desktop) or full width (mobile).
2. **White space is intentional**: Don't fill every pixel. Breathing room between sections and within cards aids scan-ability.
3. **CTA contrast**: "Book Now" must be the highest visual weight element on every card. Use brand primary color, solid fill, bold text.
4. **Badge restraint**: Max 3 badges visible on a card at once. Prioritize: Status > Availability > Offer.
5. **Accessibility**: WCAG 2.1 AA minimum. 4.5:1 contrast for body text. 3:1 for large text. Focus rings on all interactive elements.
6. **Dark mode**: Full dark mode support. Use `slate-950` backgrounds, `slate-800` card surfaces.

---

## 18. Figma Deliverables Required

### Screens to Design

| # | Screen | Breakpoint | Notes |
|---|--------|-----------|-------|
| 1 | Landing page — Desktop | 1440px | Full page, all sections |
| 2 | Landing page — Tablet | 768px | Responsive adjustments |
| 3 | Landing page — Mobile | 375px | Full page, all sections |
| 4 | Search expanded state | All | Dropdown with suggestions |
| 5 | Filter drawer open (mobile) | 375px | Bottom sheet with all filters |
| 6 | Filter bar active (desktop) | 1440px | Active filter pills highlighted |
| 7 | Map view — Desktop | 1440px | Side-panel map + list |
| 8 | Map view — Mobile | 375px | Full-screen map + mini-card |
| 9 | Salon card — Available | Component | Green state |
| 10 | Salon card — Medium busy | Component | Orange state |
| 11 | Salon card — Busy | Component | Red state |
| 12 | Salon card — Closed | Component | Grayed, "Book for Later" |
| 13 | Salon card — Fully booked | Component | "Book Tomorrow" |
| 14 | Salon card — New salon | Component | No reviews state |
| 15 | Salon card — No image | Component | Gradient placeholder |
| 16 | Salon card — With offer | Component | Offer badge on image |
| 17 | Salon card — Hover state | Component | Elevated, CTA filled |
| 18 | Salon card — Loading skeleton | Component | Shimmer animation |
| 19 | Empty results state | Component | No salons found |
| 20 | Location permission prompt | Component | Browser permission UX |
| 21 | Location denied fallback | Component | Manual entry state |
| 22 | Dark mode — Full landing page | 1440px + 375px | All sections in dark |

### Component Library

| Component | Variants |
|-----------|----------|
| SalonCard | available, medium, busy, closed, booked, new, noImage, offer, hover, skeleton |
| Badge | open, closed, available, medium, busy, offer, new, trending, verified, topRated |
| SearchBar | default, focused, withLocation, withSuggestions |
| FilterPill | default, active |
| FilterDrawer | mobile bottom sheet |
| QuickActionPill | default, active |
| CTAButton | primary, secondary, ghost, disabled |
| TestimonialCard | default |
| StepCard | default |
| OfferCard | default |
| MapPin | available, medium, busy, closed |
| MiniCard | map popup card |
| EmptyState | noResults, locationDenied, error |
| SkeletonCard | loading shimmer |

---

## 19. Copy & Microcopy Suggestions

### Headlines & Subheadlines

| Element | Copy |
|---------|------|
| Headline (primary) | "Find and book the best salons near you" |
| Headline (alt) | "Book a salon — open, available, near you" |
| Subheadline | "See real-time availability, compare ratings, and book in seconds" |

### Search

| Element | Copy |
|---------|------|
| Search placeholder | "Search salons, services, or areas..." |
| Location detected | "📍 Kozhikode, 673001" |
| Location detecting | "📍 Detecting location..." |
| Location denied | "📍 Enter your city or pincode" |

### Badges & Labels

| Element | Copy |
|---------|------|
| Available | "Available Now" |
| Medium | "Moderate Wait" |
| Busy | "Busy Right Now" |
| Closed | "Closed" |
| Opens soon | "Opens at 10:00 AM" |
| Fully booked | "Fully Booked Today" |
| Wait time | "~15 min wait" |
| Next slot | "Next slot: 2:30 PM" |

### CTAs

| Element | Copy |
|---------|------|
| Primary booking | "Book Now" |
| Closed salon | "Book for Later" |
| Fully booked | "Book Tomorrow" |
| Waitlist | "Join Waitlist" |
| View salon | "View Store" |
| Directions | "Get Directions" |
| Claim offer | "Claim & Book" |
| Salon owner | "List Your Salon" |
| Hero CTA | "Search" |

### Empty & Error States

| State | Headline | Subtext |
|-------|----------|---------|
| No results | "No salons found" | "Try adjusting your filters or searching a different area" |
| Location denied | "Enable location for better results" | "We'll show salons closest to you" |
| Loading error | "Something went wrong" | "We're having trouble loading salons. Please try again." |
| No offers | (section hidden) | — |

### Offer Banners

| Type | Copy |
|------|------|
| First visit | "New here? Get 20% off your first booking" |
| Flash deal | "⚡ Today only: Flat ₹100 off at select salons" |
| Salon-specific | "30% off coloring at {Salon Name}" |

---

## 20. Functional Notes for Engineering

### Required Data Fields Per Salon

| Field | Source | Required | Notes |
|-------|--------|----------|-------|
| store_id | stores table | Yes | UUID |
| store_name | stores table | Yes | |
| address_line1 | stores table | Yes | |
| city | stores table | Yes | For URL routing + SEO |
| pincode | stores table | Yes | For location search |
| store_phone | stores table | Yes | |
| latitude, longitude | stores table | Yes | For distance calc + map |
| operational_status | stores table | Yes | open/closed |
| operating_hours | stores table | Yes | JSON per weekday |
| is_active | stores table | Yes | Filter inactive |
| average_rating | Calculated | No | Aggregate from reviews |
| review_count | Calculated | No | Count of reviews |
| gallery_images | store_gallery | No | Array of image URLs |
| starting_price | Derived from services | No | MIN(service_price) |
| top_services | store_services | No | Top 3 by booking count |
| active_offers | offers table | No | Currently valid offers |
| busyness_status | Realtime API | No | Available/Medium/Busy |
| wait_minutes | Realtime API | No | Estimated wait |
| next_free_at | Realtime API | No | Timestamp of next opening |
| is_verified | stores table | No | Boolean |

### API Dependencies

| Endpoint | Method | Purpose | Cache |
|----------|--------|---------|-------|
| `/api/stores` | GET | List all active salons | 5 min |
| `/api/store-busyness/batch` | GET | Real-time availability | 60 sec |
| `/api/store-page/:storeId` | GET | Full store detail | 2 min |
| `/api/store-page/resolve/:city/:slug` | GET | URL → store ID resolution | 10 min |
| Nominatim (external) | GET | Reverse geocoding | 1 hr |

### Performance Requirements

| Metric | Target |
|--------|--------|
| First Contentful Paint | < 1.5s |
| Largest Contentful Paint | < 2.5s |
| Time to Interactive | < 3.5s |
| Cumulative Layout Shift | < 0.1 |
| Salon card render (skeleton → data) | < 500ms |
| Busyness batch API response | < 300ms |

### SEO Requirements

- Server-side rendering (SSR) or static generation for landing page
- `<title>`: "Find & Book Salons Near You | SaloniG"
- `<meta description>`: "Discover salons near you with real-time availability. Compare ratings, check wait times, and book instantly on SaloniG."
- Open Graph tags for social sharing
- Schema.org `ItemList` for salon listings
- Schema.org `LocalBusiness` per salon
- Sitemap.xml with city and store pages
- Canonical URLs

### Analytics Events to Track

| Event | Trigger | Properties |
|-------|---------|------------|
| `page_view` | Landing page load | referrer, city, has_location |
| `location_detected` | Geolocation granted | city, lat, lng |
| `location_denied` | Geolocation denied | — |
| `search_performed` | Search submitted | query, type (salon/service/location) |
| `filter_applied` | Any filter toggled | filter_name, filter_value |
| `sort_changed` | Sort option changed | sort_type |
| `salon_card_viewed` | Card enters viewport (Intersection Observer) | store_id, position |
| `salon_card_clicked` | Card body tapped | store_id, entry_point |
| `book_now_clicked` | Book Now CTA tapped | store_id, availability_status |
| `directions_clicked` | Directions tapped | store_id |
| `map_view_toggled` | List↔Map toggle | view_type |
| `offer_clicked` | Offer CTA tapped | store_id, offer_id |
| `service_pill_clicked` | Service quick-select tapped | service_name |

### Accessibility Requirements

| Requirement | Specification |
|-------------|---------------|
| Color contrast | WCAG 2.1 AA (4.5:1 body, 3:1 large text) |
| Keyboard navigation | All interactive elements focusable, tab order logical |
| Screen reader | All images have alt text, badges have aria-labels, status badges announced |
| Reduced motion | Respect `prefers-reduced-motion` — disable shimmer/animations |
| Focus indicators | Visible focus ring on all buttons, links, cards |
| Touch targets | Min 44×44px on mobile |
| Semantic HTML | Proper heading hierarchy (h1 → h2 → h3), landmark roles |

---

## 21. Edge Cases & Failure States

| Scenario | Display | Behavior |
|----------|---------|----------|
| **No salons found** | Empty state illustration + "No salons found" + "Clear Filters" CTA | Reset filters or broaden search |
| **User denies location** | Show all salons, sorted by rating. Persistent "Enable location" banner. | Distance hidden on cards. Manual city input available. |
| **Salon open but no staff free** | "Busy Right Now" badge + "~30 min wait" + "Next slot: 3:00 PM" | Book Now still available for future slots |
| **Salon temporarily unavailable** | "Temporarily Unavailable" gray badge | Hide Book Now. Show "Check Back Later". |
| **Missing ratings** | "New on SaloniG" badge instead of stars | No star component rendered. |
| **Missing image** | Gradient placeholder with salon initial | Never show broken image icon. |
| **Offer expired** | Badge removed immediately | Server filters expired offers. Client: hide badge if `expiry < now`. |
| **Cannot calculate wait time** | Hide wait time line entirely | Show only open/closed status. Do not show "0 min wait". |
| **Data loading delay** | Skeleton cards (6) with shimmer | Busyness loads after initial cards appear (progressive enhancement). |
| **Busyness API fails** | Cards render without busyness badges | Graceful degradation — everything else works. |
| **Geolocation timeout** | "Couldn't detect location" + manual input | Falls back after 10 seconds. |
| **0 salons in user's city** | "No salons in {city} yet" + "Explore nearby cities" + "Notify me when salons are added" | Capture email for waitlist. |
| **All salons closed (late night)** | Show salons sorted by next opening time | "Opens at 10:00 AM" prominently on each card. |
| **Very long salon name** | Truncate at 30 chars with "..." | Full name on hover tooltip (desktop) or store page. |
| **Very long address** | Truncate to single line | Full address on store page. |

---

## 22. Bonus Deliverables

### A. Sitemap — Public Landing Page

```
/                          → Landing page (salon discovery)
/salons/{city}             → City-specific landing page
/{city}/{salon-slug}       → Individual store page
/features                  → Platform features page
/pricing                   → Pricing for salon owners
/register                  → Salon owner onboarding
/login                     → Staff/owner login
/terms                     → Terms of service
/privacy                   → Privacy policy
/contact                   → Contact page
```

### B. Component Inventory for Figma

| Category | Components |
|----------|-----------|
| **Navigation** | Header, MobileMenu, NavLink, Logo, ThemeToggle, HeaderScrolled |
| **Hero** | HeroSection, SearchBar, LocationInput, SearchInput, QuickActionPill, TrustStatsBar |
| **Cards** | SalonCard (10 variants), SkeletonCard, OfferCard, TestimonialCard, StepCard |
| **Badges** | StatusBadge (open/closed), BusyBadge (available/medium/busy), OfferBadge, VerifiedBadge, NewBadge, TrendingBadge, TopRatedBadge |
| **Filters** | FilterBar, FilterPill, FilterDrawer (mobile), SortDropdown, ViewToggle |
| **Map** | MapContainer, SalonPin (4 states), MiniCard, MapOverlay (mobile) |
| **CTAs** | PrimaryButton, SecondaryButton, GhostButton, FullWidthButton (mobile) |
| **States** | EmptyState, ErrorState, LocationDenied, LoadingShimmer |
| **Layout** | SectionContainer, CardGrid, HorizontalScroll, BottomSheet |
| **Footer** | Footer, FooterColumn, SocialIcons, AccordionSection |
| **Misc** | AnnouncementBar, CTABand (salon owners), StarRating, DistancePill |

### C. Recommended Design Variants to Explore

| Variant | Description |
|---------|-------------|
| **Hero A** | Search-centered hero with gradient background, no image |
| **Hero B** | Split hero — search left, lifestyle salon image right |
| **Card Layout A** | Horizontal card (image left, info right) — desktop |
| **Card Layout B** | Vertical card (image top, info below) — both |
| **Card Layout C** | Compact list row (thumbnail, name, status, CTA) — for dense results |
| **Map-first** | Map is default view with card list as sidebar |
| **Dark mode default** | Explore dark-first with light as toggle |
| **Offer-heavy** | Landing variant with prominent offer banner above salon listing |
| **Same-day mode** | Landing variant filtered to "Available Now" by default with countdown to closing |

### D. Designer Notes — What to Visually Emphasize for Conversion

1. **"Book Now" button** is the #1 conversion element. It must be:
   - Highest contrast on every card
   - Brand primary color, filled, bold text
   - Right-aligned on desktop, full-width on mobile
   - Never hidden, collapsed, or below fold of the card

2. **Availability badges** are the #2 conversion driver. Users book faster when they can see "Available Now":
   - Use color to its fullest (green = go, red = stop, orange = caution)
   - Badge should be large enough to see when scanning the card grid
   - Position consistently across all card variants

3. **Distance** resolves the "is it convenient?" question instantly. Show it prominently on every card when available.

4. **Star rating** builds trust at a glance. Use filled gold stars — never outline/empty stars for the earned rating portion.

5. **Salon image** creates emotional appeal. Cards with images convert 40–60% higher than text-only. Always prioritize image presence.

6. **Filter for "Available Now"** should be the most prominent filter option — it drives same-day bookings.

7. **Mobile bottom sticky bar** keeps search/filter accessible when user scrolls deep into results. Don't let them lose context.

8. **Progressive disclosure**: Show essential info on card (name, status, rating, distance, price, CTA). Everything else belongs on the store detail page. Don't overload cards.

9. **Trust stats bar** in the hero should feel effortless, not promotional. Small text, subtle icons, high credibility.

10. **Dark mode** is not an afterthought. Many users browse at night. Design both themes with equal care.

---

*End of PRD. This document is ready for design handoff.*
