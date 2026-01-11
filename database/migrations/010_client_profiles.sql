-- Migration: 010_client_profiles.sql
-- Description: Client profiles with preferences, notes, photos, and tags
-- Created: 2026-01-11

-- Extended Client Profiles
CREATE TABLE IF NOT EXISTS client_profiles (
    profile_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_phone VARCHAR(20) NOT NULL UNIQUE,
    client_name VARCHAR(100),
    client_email VARCHAR(255),
    gender VARCHAR(10),
    category VARCHAR(20) DEFAULT 'adult', -- 'adult', 'child'
    date_of_birth DATE,
    profile_photo_url TEXT,

    -- Business association
    business_id UUID REFERENCES business_entities(business_id),
    primary_store_id UUID REFERENCES stores(store_id),

    -- Preferences
    preferred_staff_id UUID REFERENCES staff(staff_id),
    preferred_communication VARCHAR(20) DEFAULT 'sms', -- 'sms', 'whatsapp', 'email', 'call'
    marketing_opt_in BOOLEAN DEFAULT TRUE,

    -- Style Preferences (JSONB for flexibility)
    style_preferences JSONB DEFAULT '{}',
    -- Example: {"hairLength": "medium", "preferredStyles": ["fade", "textured"], "colorPreference": "natural"}

    -- Health & Safety Notes
    allergies TEXT,
    sensitivities TEXT,
    medical_notes TEXT,

    -- Calculated Stats (updated on each visit)
    total_visits INTEGER DEFAULT 0,
    total_spent DECIMAL(12,2) DEFAULT 0,
    avg_ticket DECIMAL(10,2) DEFAULT 0,
    first_visit_date DATE,
    last_visit_date DATE,
    days_since_last_visit INTEGER,

    -- Status
    is_vip BOOLEAN DEFAULT FALSE,
    vip_since DATE,
    status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'blocked'

    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES staff(staff_id)
);

-- Service Photos (Before/After)
CREATE TABLE IF NOT EXISTS service_photos (
    photo_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_phone VARCHAR(20) NOT NULL,
    session_id VARCHAR(100),
    store_id UUID REFERENCES stores(store_id),
    photo_type VARCHAR(20) NOT NULL, -- 'before', 'after', 'inspiration', 'result'
    photo_url TEXT NOT NULL,
    thumbnail_url TEXT,
    caption TEXT,

    -- Service details
    service_name VARCHAR(100),
    staff_id UUID REFERENCES staff(staff_id),
    staff_name VARCHAR(100),

    -- Metadata
    taken_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_favorite BOOLEAN DEFAULT FALSE,
    is_public BOOLEAN DEFAULT FALSE, -- Can be shown in portfolio
    consent_given BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Client Notes (per visit or general)
CREATE TABLE IF NOT EXISTS client_notes (
    note_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_phone VARCHAR(20) NOT NULL,
    session_id VARCHAR(100), -- NULL for general notes
    store_id UUID REFERENCES stores(store_id),
    note_type VARCHAR(30) DEFAULT 'general', -- 'general', 'style', 'preference', 'issue', 'followup', 'allergy'
    content TEXT NOT NULL,

    -- Organization
    is_pinned BOOLEAN DEFAULT FALSE,
    is_important BOOLEAN DEFAULT FALSE,

    -- Metadata
    created_by UUID REFERENCES staff(staff_id),
    created_by_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Client Tags (for segmentation)
CREATE TABLE IF NOT EXISTS client_tags (
    tag_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    tag_name VARCHAR(50) NOT NULL,
    tag_color VARCHAR(20) DEFAULT '#6366f1',
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_tag_per_business UNIQUE (business_id, tag_name)
);

-- Client Tag Assignments
CREATE TABLE IF NOT EXISTS client_tag_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_phone VARCHAR(20) NOT NULL,
    tag_id UUID NOT NULL REFERENCES client_tags(tag_id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES staff(staff_id),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_client_tag UNIQUE (client_phone, tag_id)
);

-- Client Visit History (for tracking patterns)
CREATE TABLE IF NOT EXISTS client_visit_history (
    visit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_phone VARCHAR(20) NOT NULL,
    client_name VARCHAR(100),
    store_id UUID REFERENCES stores(store_id),
    staff_id UUID REFERENCES staff(staff_id),
    staff_name VARCHAR(100),
    visit_date DATE NOT NULL,
    session_id VARCHAR(100),

    -- Financial
    total_spent DECIMAL(12,2) DEFAULT 0,
    tip_amount DECIMAL(10,2) DEFAULT 0,
    services_count INTEGER DEFAULT 1,
    services_list JSONB DEFAULT '[]',

    -- Tracking
    is_first_visit BOOLEAN DEFAULT FALSE,
    days_since_last_visit INTEGER,
    visit_number INTEGER DEFAULT 1,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_client_visit UNIQUE (client_phone, store_id, visit_date, session_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_client_profiles_phone ON client_profiles(client_phone);
CREATE INDEX IF NOT EXISTS idx_client_profiles_business ON client_profiles(business_id);
CREATE INDEX IF NOT EXISTS idx_client_profiles_preferred_staff ON client_profiles(preferred_staff_id);
CREATE INDEX IF NOT EXISTS idx_client_profiles_status ON client_profiles(status);
CREATE INDEX IF NOT EXISTS idx_client_profiles_vip ON client_profiles(is_vip) WHERE is_vip = TRUE;

CREATE INDEX IF NOT EXISTS idx_service_photos_client ON service_photos(client_phone);
CREATE INDEX IF NOT EXISTS idx_service_photos_session ON service_photos(session_id);
CREATE INDEX IF NOT EXISTS idx_service_photos_staff ON service_photos(staff_id);
CREATE INDEX IF NOT EXISTS idx_service_photos_favorite ON service_photos(is_favorite) WHERE is_favorite = TRUE;

CREATE INDEX IF NOT EXISTS idx_client_notes_client ON client_notes(client_phone);
CREATE INDEX IF NOT EXISTS idx_client_notes_session ON client_notes(session_id);
CREATE INDEX IF NOT EXISTS idx_client_notes_pinned ON client_notes(is_pinned) WHERE is_pinned = TRUE;
CREATE INDEX IF NOT EXISTS idx_client_notes_type ON client_notes(note_type);

CREATE INDEX IF NOT EXISTS idx_client_tags_business ON client_tags(business_id);

CREATE INDEX IF NOT EXISTS idx_client_tag_assignments_phone ON client_tag_assignments(client_phone);
CREATE INDEX IF NOT EXISTS idx_client_tag_assignments_tag ON client_tag_assignments(tag_id);

CREATE INDEX IF NOT EXISTS idx_client_visit_history_phone ON client_visit_history(client_phone);
CREATE INDEX IF NOT EXISTS idx_client_visit_history_date ON client_visit_history(visit_date);
CREATE INDEX IF NOT EXISTS idx_client_visit_history_store ON client_visit_history(store_id);
CREATE INDEX IF NOT EXISTS idx_client_visit_history_staff ON client_visit_history(staff_id);

-- Function to update client profile stats
CREATE OR REPLACE FUNCTION update_client_profile_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Update or insert client profile with new stats
    INSERT INTO client_profiles (client_phone, client_name, total_visits, total_spent, first_visit_date, last_visit_date, days_since_last_visit)
    VALUES (
        NEW.client_phone,
        NEW.client_name,
        1,
        NEW.total_spent,
        NEW.visit_date,
        NEW.visit_date,
        0
    )
    ON CONFLICT (client_phone) DO UPDATE SET
        client_name = COALESCE(EXCLUDED.client_name, client_profiles.client_name),
        total_visits = client_profiles.total_visits + 1,
        total_spent = client_profiles.total_spent + EXCLUDED.total_spent,
        avg_ticket = (client_profiles.total_spent + EXCLUDED.total_spent) / (client_profiles.total_visits + 1),
        first_visit_date = LEAST(client_profiles.first_visit_date, EXCLUDED.first_visit_date),
        last_visit_date = GREATEST(client_profiles.last_visit_date, EXCLUDED.last_visit_date),
        days_since_last_visit = EXTRACT(DAY FROM (CURRENT_DATE - GREATEST(client_profiles.last_visit_date, EXCLUDED.last_visit_date))),
        updated_at = CURRENT_TIMESTAMP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update client stats on new visit
DROP TRIGGER IF EXISTS trigger_update_client_stats ON client_visit_history;
CREATE TRIGGER trigger_update_client_stats
    AFTER INSERT ON client_visit_history
    FOR EACH ROW
    EXECUTE FUNCTION update_client_profile_stats();

-- Insert default tags
INSERT INTO client_tags (business_id, tag_name, tag_color, description) VALUES
    (NULL, 'VIP', '#f59e0b', 'VIP customer with special treatment'),
    (NULL, 'Regular', '#10b981', 'Frequent visitor'),
    (NULL, 'New', '#3b82f6', 'New customer'),
    (NULL, 'At Risk', '#ef4444', 'Customer who hasn''t visited recently'),
    (NULL, 'Sensitive Scalp', '#8b5cf6', 'Requires gentle products'),
    (NULL, 'Color Client', '#ec4899', 'Regular color services')
ON CONFLICT DO NOTHING;
