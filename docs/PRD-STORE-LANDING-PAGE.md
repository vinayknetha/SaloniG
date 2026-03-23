# PRD: Store Landing Page (View Store)

**Version**: 1.0
**Created**: 2026-03-23
**Status**: In Progress
**Last Updated**: 2026-03-23

---

## 1. Executive Summary

Build a dedicated public-facing Store Page for each salon location, accessible via a "View Store" button on the aggregator landing page. Each store page functions as a mini website/storefront, allowing customers to explore the salon visually before booking. Owners manage all content from a "Manage Store Page" Quick Action in the Owner Panel, with full multi-store support.

---

## 2. Goals & Success Metrics

| Goal | Metric |
|------|--------|
| Increase customer trust before booking | Page view → booking conversion rate |
| Showcase salon brand & ambiance | Gallery views, time on page |
| Highlight team expertise | Team section engagement |
| Drive bookings from store page | "Book Now" CTA clicks from store page |
| Enable owners to self-manage | % of stores with published pages |

---

## 3. Infrastructure & Progress Tracking

### Phase 1: Database — Migration 085 ✅ COMPLETE

| # | Task | Status | Notes |
|---|------|--------|-------|
| 1.1 | Create `store_pages` table | ✅ Done | Main config: tagline, about, cover/logo image, publish state |
| 1.2 | Create `store_page_gallery` table | ✅ Done | Base64 media storage, sort_order, captions |
| 1.3 | Create `store_page_highlights` table | ✅ Done | Icon + title + description cards |
| 1.4 | Create `store_page_team_features` table | ✅ Done | Staff FK, bio, badge, featured flag |
| 1.5 | Create `store_page_offers` table | ✅ Done | Promotions with validity dates |
| 1.6 | Create `store_page_social_links` table | ✅ Done | Platform + URL |
| 1.7 | Create `store_page_sections` table | ✅ Done | Section visibility toggles per store |
| 1.8 | Create indexes | ✅ Done | 8 indexes for performance |

**Table Schemas:**

```
store_pages: id, store_id (UNIQUE), business_id, is_published, tagline, about_text,
  brand_story, years_in_business, cover_image (base64), logo_image (base64),
  theme_color, created_at, updated_at

store_page_gallery: id, store_id, media_type (image/video), media_data (base64),
  caption, sort_order, is_active, created_at

store_page_highlights: id, store_id, icon, title, description, sort_order, is_active

store_page_team_features: id, store_id, staff_id (FK), bio, badge, is_featured,
  sort_order, UNIQUE(store_id, staff_id)

store_page_offers: id, store_id, title, description, discount_text, valid_from,
  valid_until, image (base64), sort_order, is_active

store_page_social_links: id, store_id, platform, url, sort_order

store_page_sections: id, store_id, section_key, is_visible, sort_order,
  UNIQUE(store_id, section_key)
```

---

### Phase 2: API Endpoints ✅ COMPLETE

| # | Endpoint | Method | Auth | Status | Notes |
|---|----------|--------|------|--------|-------|
| 2.1 | `/api/store-page/:storeId` | GET | Public | ✅ Done | Aggregated page data with auto-generated fallback |
| 2.2 | `/api/store-page/:storeId/manage` | GET | Owner/Mgr | ✅ Done | Full data for editing including available staff |
| 2.3 | `/api/store-page/:storeId` | PUT | Owner/Mgr | ✅ Done | Upsert page config + sections |
| 2.4 | `/api/store-page/:storeId/gallery` | POST | Owner/Mgr | ✅ Done | Add gallery item (2MB limit, 20 max) |
| 2.5 | `/api/store-page/:storeId/gallery/:id` | PUT | Owner/Mgr | ✅ Done | Update caption/order |
| 2.6 | `/api/store-page/:storeId/gallery/:id` | DELETE | Owner/Mgr | ✅ Done | Remove gallery item |
| 2.7 | `/api/store-page/:storeId/highlights` | PUT | Owner/Mgr | ✅ Done | Bulk upsert highlights |
| 2.8 | `/api/store-page/:storeId/team-features` | PUT | Owner/Mgr | ✅ Done | Bulk upsert team features |
| 2.9 | `/api/store-page/:storeId/offers` | POST | Owner/Mgr | ✅ Done | Create offer |
| 2.10 | `/api/store-page/:storeId/offers/:id` | PUT | Owner/Mgr | ✅ Done | Update offer |
| 2.11 | `/api/store-page/:storeId/offers/:id` | DELETE | Owner/Mgr | ✅ Done | Delete offer |
| 2.12 | `/api/store-page/:storeId/social-links` | PUT | Owner/Mgr | ✅ Done | Bulk upsert social links |
| 2.13 | `/api/store-page/:storeId/copy-from/:sourceStoreId` | POST | Owner | ✅ Done | Copy all content except team features |

---

### Phase 3: Public Store Page (PublicStorePage.tsx) ✅ COMPLETE

| # | Section Component | Status | Notes |
|---|-------------------|--------|-------|
| 3.1 | `HeroSection.tsx` | ✅ Done | Cover image, logo, name, tagline, open/closed status, hours, CTA buttons (Book Now, View Services, Call, WhatsApp, Directions) |
| 3.2 | `GallerySection.tsx` | ✅ Done | Image grid with lightbox, prev/next navigation, video support |
| 3.3 | `AboutSection.tsx` | ✅ Done | About text, brand story, years in business badge |
| 3.4 | `HighlightsSection.tsx` | ✅ Done | Card grid with icons (12 icon options), Why Choose Us |
| 3.5 | `TeamSection.tsx` | ✅ Done | Star employee board (featured with badges) + regular team grid with ratings, specializations |
| 3.6 | `ServicesPreview.tsx` | ✅ Done | Top 8 services with price, duration, category, View All link |
| 3.7 | `OffersSection.tsx` | ✅ Done | Promotions with discount badges, validity dates |
| 3.8 | `ContactSection.tsx` | ✅ Done | Address, phone, WhatsApp, Google Maps link, weekly hours (rotated from today) |
| 3.9 | `SocialLinksSection.tsx` | ✅ Done | Platform-colored buttons (Instagram, Facebook, YouTube, Website, WhatsApp) |
| 3.10 | `PublicStorePage.tsx` (assembler) | ✅ Done | Fetches data, section ordering/visibility, sticky bottom CTA, loading/error states |
| 3.11 | Auto-generated fallback | ✅ Done | If no store_pages config exists, auto-generates team from staff table |

---

### Phase 4: Navigation & Wiring ✅ COMPLETE

| # | Task | Status | Notes |
|---|------|--------|-------|
| 4.1 | Add `'store-page'` to AppMode type | ✅ Done | App.tsx |
| 4.2 | Add `storePageStore` state | ✅ Done | App.tsx |
| 4.3 | Render PublicStorePage in App.tsx | ✅ Done | With onBookNow and onViewServices callbacks |
| 4.4 | Add `onViewStore` prop to PublicLandingPage | ✅ Done | Interface + destructuring |
| 4.5 | Add "View Store" button on store cards | ✅ Done | Below "View Services", Building2 icon |
| 4.6 | Pass `onViewStore` from App.tsx | ✅ Done | Sets store + switches to store-page mode |

---

### Phase 5: Owner Management (ManageStorePage.tsx) ✅ COMPLETE

| # | Tab/Feature | Status | Notes |
|---|-------------|--------|-------|
| 5.1 | Store selector (multi-store) | ✅ Done | Dropdown for owners with multiple stores |
| 5.2 | General tab | ✅ Done | Tagline, about, brand story, years, cover image, logo, theme color, publish toggle |
| 5.3 | Gallery tab | ✅ Done | Grid view, add/delete images, 20 item limit, 2MB per image |
| 5.4 | Highlights tab | ✅ Done | Add/remove highlight cards, icon selector, title/description |
| 5.5 | Team tab | ✅ Done | Staff selector, bio, badge, featured toggle |
| 5.6 | Offers tab | ✅ Done | Add/edit/delete offers with title, discount, dates |
| 5.7 | Social tab | ✅ Done | Add/remove platform links |
| 5.8 | Sections tab | ✅ Done | Toggle visibility per section (Eye/EyeOff) |
| 5.9 | Copy from store | ✅ Done | Multi-store owners can copy content (excludes team features) |

---

### Phase 6: Owner Panel Integration ✅ COMPLETE

| # | Task | Status | Notes |
|---|------|--------|-------|
| 6.1 | Add `'storePage'` to ViewMode type | ✅ Done | App.tsx |
| 6.2 | Add Quick Action in OwnerPanel | ✅ Done | "Store Page" with Globe icon, cyan theme |
| 6.3 | Render ManageStorePage for storePage view | ✅ Done | App.tsx, passes stores list |

---

### Phase 7: Enhancements — TODO

| # | Task | Status | Priority | Notes |
|---|------|--------|----------|-------|
| 7.1 | Gallery drag-and-drop reordering | ❌ TODO | Medium | Currently manual sort_order |
| 7.2 | Image compression before upload | ❌ TODO | Medium | Reduce base64 payload size |
| 7.3 | Preview mode (see page before publishing) | ❌ TODO | High | In-app preview from ManageStorePage |
| 7.4 | Customer trust section | ❌ TODO | Medium | Overall rating, review count, happy clients count |
| 7.5 | Before/after photos | ❌ TODO | Low | Requires service_photos integration |
| 7.6 | Video upload support | ❌ TODO | Low | Video base64 is very large; may need file upload |
| 7.7 | Analytics tracking | ❌ TODO | High | Page views, CTA clicks, booking conversions |
| 7.8 | SEO meta tags | ❌ TODO | Low | meta_title, meta_description fields exist but not rendered |
| 7.9 | QR code generation | ❌ TODO | Medium | Generate QR linking to store page |
| 7.10 | Hygiene/quality badges | ❌ TODO | Low | Configurable trust badges |
| 7.11 | Awards/certifications display | ❌ TODO | Low | New table or extend highlights |
| 7.12 | Coupon banner | ❌ TODO | Medium | Promotional coupon codes on store page |
| 7.13 | Manager role editing | ❌ TODO | Medium | Currently owner-only; extend to assigned managers |
| 7.14 | Draft/publish versioning | ❌ TODO | Low | Save draft without publishing |
| 7.15 | Shared brand defaults | ❌ TODO | Low | Business-level defaults with per-store overrides |

---

## 4. Architecture

### Data Flow

```
Customer Journey:
  PublicLandingPage → "View Store" → PublicStorePage
                                       ├── HeroSection (store data + page config)
                                       ├── GallerySection (store_page_gallery)
                                       ├── AboutSection (store_pages)
                                       ├── HighlightsSection (store_page_highlights)
                                       ├── TeamSection (store_page_team_features + staff/users)
                                       ├── ServicesPreview (store_services + services)
                                       ├── OffersSection (store_page_offers)
                                       ├── ContactSection (stores.operating_hours)
                                       └── SocialLinksSection (store_page_social_links)

Owner Journey:
  OwnerPanel → "Store Page" Quick Action → ManageStorePage
                                              ├── Store Selector (multi-store)
                                              ├── General Tab (page config + images)
                                              ├── Gallery Tab (add/delete images)
                                              ├── Highlights Tab (icon cards)
                                              ├── Team Tab (featured staff)
                                              ├── Offers Tab (promotions CRUD)
                                              ├── Social Tab (platform links)
                                              └── Sections Tab (visibility toggles)
```

### API Data Aggregation

The public `GET /api/store-page/:storeId` endpoint performs a single aggregated query that JOINs:
- `stores` + `business_entities` → store details, business logo
- `store_pages` → page config (if exists)
- `store_page_gallery` → media items
- `store_page_highlights` → highlight cards
- `store_page_team_features` + `staff` + `users` → team with names, photos, ratings
- `store_page_offers` → active promotions (filtered by date)
- `store_page_social_links` → social media
- `store_page_sections` → visibility config
- `store_services` + `services` + `service_categories` → top 12 services

If no `store_pages` row exists, the page auto-generates a team section from `staff` table data.

### Multi-Store Isolation

- All store page tables have `store_id` FK
- Each store has independent content
- "Copy from Another Store" duplicates content (except team features) without overwriting source
- Owner sees store selector dropdown when managing multiple locations

---

## 5. File Inventory

### New Files Created

| File | Lines | Purpose |
|------|-------|---------|
| `database/migrations/085_store_pages.sql` | 95 | 7 tables + 8 indexes |
| `components/PublicStorePage.tsx` | 120 | Public page assembler |
| `components/ManageStorePage.tsx` | 380 | Owner editor (7 tabs) |
| `components/store-page/HeroSection.tsx` | 110 | Hero with CTAs |
| `components/store-page/GallerySection.tsx` | 70 | Image grid + lightbox |
| `components/store-page/AboutSection.tsx` | 35 | About/brand story |
| `components/store-page/HighlightsSection.tsx` | 40 | Highlight cards |
| `components/store-page/TeamSection.tsx` | 110 | Team + star board |
| `components/store-page/ServicesPreview.tsx` | 60 | Services preview |
| `components/store-page/OffersSection.tsx` | 55 | Promotions |
| `components/store-page/ContactSection.tsx` | 85 | Contact + hours |
| `components/store-page/SocialLinksSection.tsx` | 50 | Social links |

### Modified Files

| File | Changes |
|------|---------|
| `server/index.ts` | +15 API endpoints (~300 lines) |
| `App.tsx` | AppMode type, ViewMode type, state, routing, imports |
| `components/PublicLandingPage.tsx` | onViewStore prop + "View Store" button |
| `components/OwnerPanel.tsx` | Globe import + "Store Page" Quick Action |

---

## 6. Constraints & Limits

| Constraint | Value | Reason |
|------------|-------|--------|
| Max gallery items | 20 per store | DB storage (base64) |
| Max image size | 2MB per image | base64 in PostgreSQL |
| Services preview | 12 max | Performance + UI space |
| Auto-team fallback | 10 staff max | Performance |
| Media storage | base64 in PostgreSQL | Simplicity (no external storage) |

---

## 7. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Large base64 images bloat DB | High | 2MB cap, 20 item limit, consider migration to file storage later |
| No auth on management endpoints | Medium | Endpoints rely on frontend auth; add middleware in Phase 7 |
| Slow aggregated query | Medium | Indexed queries, limited JOINs, cached on CDN |
| Team features break if staff deleted | Low | CASCADE DELETE on FK handles cleanup |

---

## 8. Rollout Plan

| Step | Action | Status |
|------|--------|--------|
| 1 | Deploy migration 085 | ✅ Done (2026-03-23) |
| 2 | Deploy API + frontend code | ✅ Done (2026-03-23) |
| 3 | Test "View Store" button on landing page | 🔄 Testing |
| 4 | Test ManageStorePage from Owner Panel | 🔄 Testing |
| 5 | Onboard first store owner to set up page | ⏳ Pending |
| 6 | Gather feedback and iterate | ⏳ Pending |
| 7 | Build Phase 7 enhancements based on feedback | ⏳ Pending |
