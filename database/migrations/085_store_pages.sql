-- Migration 085: Store Pages - Public store page content management
-- Each store gets its own manageable public-facing page

-- 1. Main store page config (one per store)
CREATE TABLE IF NOT EXISTS store_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    business_id UUID NOT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    tagline VARCHAR(255),
    about_text TEXT,
    brand_story TEXT,
    years_in_business INTEGER,
    cover_image TEXT,
    logo_image TEXT,
    theme_color VARCHAR(7) DEFAULT '#6366f1',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_store_page UNIQUE (store_id)
);

-- 2. Gallery (images/videos as base64)
CREATE TABLE IF NOT EXISTS store_page_gallery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    media_type VARCHAR(20) DEFAULT 'image',
    media_data TEXT NOT NULL,
    caption VARCHAR(255),
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Highlights (feature cards)
CREATE TABLE IF NOT EXISTS store_page_highlights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    icon VARCHAR(50) NOT NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Featured/star employees
CREATE TABLE IF NOT EXISTS store_page_team_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    bio TEXT,
    badge VARCHAR(100),
    is_featured BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_store_team_feature UNIQUE (store_id, staff_id)
);

-- 5. Offers/promotions
CREATE TABLE IF NOT EXISTS store_page_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    discount_text VARCHAR(100),
    valid_from DATE,
    valid_until DATE,
    image TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Social media links
CREATE TABLE IF NOT EXISTS store_page_social_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL,
    url VARCHAR(500) NOT NULL,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Section visibility config
CREATE TABLE IF NOT EXISTS store_page_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id) ON DELETE CASCADE,
    section_key VARCHAR(50) NOT NULL,
    is_visible BOOLEAN DEFAULT TRUE,
    sort_order INTEGER DEFAULT 0,
    CONSTRAINT uq_store_section UNIQUE (store_id, section_key)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_store_pages_store ON store_pages(store_id);
CREATE INDEX IF NOT EXISTS idx_store_pages_business ON store_pages(business_id);
CREATE INDEX IF NOT EXISTS idx_spg_store ON store_page_gallery(store_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_sph_store ON store_page_highlights(store_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_spo_store ON store_page_offers(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_sptf_store ON store_page_team_features(store_id);
CREATE INDEX IF NOT EXISTS idx_spsl_store ON store_page_social_links(store_id);
CREATE INDEX IF NOT EXISTS idx_sps_store ON store_page_sections(store_id);
