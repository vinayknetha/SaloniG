# SalonMate Instagram Ad Creative — Design System

**Version:** 2.0
**Updated:** 2026-03-24

---

## Primary Goal
Design high-converting Instagram ads that help salon owners understand SalonMate's value. Each ad should feel like a real paid creative from a premium SaaS brand.

## Formats (Priority Order)
1. **4:5 Portrait (1080x1350)** — Primary. Instagram feed ads.
2. **1:1 Square (1080x1080)** — General posting, grid-safe.
3. **3:4 Portrait (1080x1440)** — 2026 recommended, maximum feed space.

---

## Visual Style
- Luxurious dark navy, indigo, deep violet gradient background
- Soft ambient glow, subtle texture
- Premium beauty-tech aesthetics
- Elegant, modern, polished, high-end, conversion-focused
- Must look like a real paid ad, NOT a website hero section

## Color Palette
| Element | Color |
|---------|-------|
| Background | Dark navy → deep violet gradient (`#080b16` → `#1e1b4b`) |
| Headline | White (`#ffffff`) with highlighted lavender key phrase (`#818cf8`) |
| CTA button | Luminous violet (`#4f46e5` → `#6366f1`) with soft glow |
| Badge pills | Soft blue-violet border on dark bg |
| Status badges | Green for "Open/Available" (`#4ade80`) |
| Offer strip | Warm gold/amber (`#f59e0b`, `#fcd34d`) |
| Body text | Muted blue-gray (`#7c8db5`, `#94a3b8`) |
| Proof checks | Indigo icons (`#818cf8`) |
| Trust line | Dark gray (`#4a5578`) |

---

## Layout Structure
Clean split layout:
- **Left:** Message + CTA stack
- **Right:** Large dominant phone mockup
- Phone should be large, dominant, clearly readable on mobile
- Tight, balanced, ad-focused — reduce dead space
- Slight overlap between columns for integrated feel (not two rigid columns)

## Text Hierarchy (top to bottom)
1. **Badge pill** — small, rounded, subtle glow, supports the ad angle
2. **Headline** — bold, 46-48px, 900 weight, 2-second scan
3. **Subtext** — 18-19px, benefit-focused, max 2 lines
4. **3 proof bullets** — concise, benefit-driven, with check icons
5. **CTA button** — bright violet, prominent, clearly clickable
6. **Trust line** — small text below CTA ("No credit card · Cancel anytime")
7. **Brand lockup** — subtle SalonMate logo, lower left, integrated not parked

---

## Badge Pill Examples
- Built for Salons
- More Bookings
- 5-Minute Setup
- No Website Needed
- Feature Spotlight

## Headline Rules
- Bold modern sans-serif (Inter, 900 weight)
- Strong contrast: white + one lavender highlight phrase
- Short, punchy, scannable in under 2 seconds
- Max 3 lines, clean breaks

## Subtext Rules
- Concise, benefit-focused
- No long sentences
- Ad-ready, conversion-oriented

## Proof Bullet Rules
- 3 bullets max
- Check icon + short benefit phrase
- Examples: "More bookings, less calls" / "5-minute setup" / "Start free for 14 days"

## CTA Rules
- Bright violet button with soft glow shadow
- Text: "Start Free Trial →" / "Get Started →" / "Launch Your Page →"
- Must feel prominent and clickable
- Trust line directly below: "No credit card · Cancel anytime"

---

## Phone Mockup Rules

### Must Include
- Realistic salon cover (blurred premium interior feel, warm light)
- Store rating badge (e.g., ★ 4.8)
- "Open Now" status badge
- Real salon name + location/category line
- Offer strip (e.g., "20% OFF — First visit hair spa")
- Popular services list with icons, durations, prices
- Top stylist section with profile photo (NOT initial-based avatar)
- Availability chip (e.g., "Available")
- Strong "Book Now →" button at bottom

### UI Realism Rules
- NO generic placeholder blocks
- NO initials for staff avatars — use realistic photo or premium avatar
- Salon cover must feel like a real salon brand, not a wireframe
- UI must look like a polished live product screen
- Everything readable on mobile

---

## What to AVOID
- Excessive empty space
- Website hero page composition
- Placeholder-looking UI
- Tiny unreadable text
- Generic tech startup visuals
- Weak CTA treatment
- Flat lifeless mockup design
- Too many decorative effects
- Two rigid disconnected columns

---

## Tone
Premium · Modern · Beauty-tech · Conversion-focused · Trustworthy · Polished

## Core Message
Every ad should communicate: "This product helps salons look more professional online, showcase their services and team, and get bookings from one beautiful store page."

---

## Font Stack
```css
font-family: 'Inter', -apple-system, sans-serif;
```
- Headlines: 900 weight, -1px letter-spacing
- Body: 500 weight
- Badges/labels: 700-800 weight
- Proof bullets: 600 weight

## Rendering
- Puppeteer at 2x device pixel ratio for retina quality
- Render script: `marketing/instagram/posts/render.cjs`
- PNGs gitignored, only HTML source tracked
