-- Migration: 017_service_categories.sql
-- Add service categories table and update services table

-- ============================================================================
-- 1. SERVICE CATEGORIES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS service_categories (
    category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    category_code VARCHAR(50) NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    category_description TEXT,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. ADD CATEGORY_ID TO SERVICES TABLE
-- ============================================================================
ALTER TABLE services ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES service_categories(category_id);

-- ============================================================================
-- 3. SEED DEFAULT CATEGORIES (Global - no business_id)
-- ============================================================================
INSERT INTO service_categories (category_id, business_id, category_code, category_name, category_description, display_order)
VALUES
    ('ca100001-0000-0000-0000-000000000001', NULL, 'HAIR', 'Hair', 'Haircuts, styling, and hair treatments', 1),
    ('ca100002-0000-0000-0000-000000000002', NULL, 'COLOR', 'Color', 'Hair coloring and highlighting services', 2),
    ('ca100003-0000-0000-0000-000000000003', NULL, 'NAILS', 'Nails', 'Manicure, pedicure, and nail art', 3),
    ('ca100004-0000-0000-0000-000000000004', NULL, 'SKIN', 'Skin & Facial', 'Facials, skincare, and treatments', 4),
    ('ca100005-0000-0000-0000-000000000005', NULL, 'MASSAGE', 'Massage', 'Body massage and relaxation services', 5),
    ('ca100006-0000-0000-0000-000000000006', NULL, 'GROOMING', 'Grooming', 'Beard, shave, and men''s grooming', 6),
    ('ca100007-0000-0000-0000-000000000007', NULL, 'BRIDAL', 'Bridal', 'Wedding and bridal packages', 7),
    ('ca100008-0000-0000-0000-000000000008', NULL, 'OTHER', 'Other', 'Other services', 99)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 4. UPDATE EXISTING SERVICES WITH CATEGORIES (based on name matching)
-- ============================================================================
UPDATE services SET category_id = 'ca100001-0000-0000-0000-000000000001'
WHERE category_id IS NULL AND (
    service_name ILIKE '%hair cut%' OR
    service_name ILIKE '%haircut%' OR
    service_name ILIKE '%hair wash%' OR
    service_name ILIKE '%straightening%'
);

UPDATE services SET category_id = 'ca100002-0000-0000-0000-000000000002'
WHERE category_id IS NULL AND (
    service_name ILIKE '%color%' OR
    service_name ILIKE '%highlight%' OR
    service_name ILIKE '%balayage%'
);

UPDATE services SET category_id = 'ca100003-0000-0000-0000-000000000003'
WHERE category_id IS NULL AND (
    service_name ILIKE '%nail%' OR
    service_name ILIKE '%manicure%' OR
    service_name ILIKE '%pedicure%'
);

UPDATE services SET category_id = 'ca100004-0000-0000-0000-000000000004'
WHERE category_id IS NULL AND (
    service_name ILIKE '%facial%' OR
    service_name ILIKE '%threading%' OR
    service_name ILIKE '%skin%'
);

UPDATE services SET category_id = 'ca100005-0000-0000-0000-000000000005'
WHERE category_id IS NULL AND (
    service_name ILIKE '%massage%'
);

UPDATE services SET category_id = 'ca100006-0000-0000-0000-000000000006'
WHERE category_id IS NULL AND (
    service_name ILIKE '%beard%' OR
    service_name ILIKE '%shave%'
);

UPDATE services SET category_id = 'ca100007-0000-0000-0000-000000000007'
WHERE category_id IS NULL AND (
    service_name ILIKE '%bridal%' OR
    service_name ILIKE '%wedding%'
);

-- Set remaining services to 'Other'
UPDATE services SET category_id = 'ca100008-0000-0000-0000-000000000008'
WHERE category_id IS NULL;

-- ============================================================================
-- 5. SEED COMPREHENSIVE SERVICE CATALOG (only if business entity exists)
-- ============================================================================
DO $seed$
DECLARE
    v_biz UUID := 'b1000001-0000-0000-0000-000000000001';
BEGIN
IF NOT EXISTS (SELECT 1 FROM business_entities WHERE business_id = v_biz) THEN
    RAISE NOTICE 'Business entity not found — skipping service seed data';
    RETURN;
END IF;

-- Clear existing store_services links first (foreign key constraint)
DELETE FROM store_services WHERE service_id IN (
    SELECT service_id FROM services WHERE business_id = v_biz
);
-- Clear existing services and re-seed with proper categories
DELETE FROM services WHERE business_id = v_biz;

INSERT INTO services (service_id, business_id, category_id, service_code, service_name, service_description, base_price, member_price, duration_minutes, gender_applicable, status)
VALUES
    -- HAIR SERVICES
    ('5ec00001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-001', 'Men''s Haircut', 'Classic men''s haircut with styling', 250.00, 200.00, 30, 'male', 'active'),
    ('5ec00002-0000-0000-0000-000000000002', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-002', 'Women''s Haircut & Style', 'Professional women''s haircut with blow dry styling', 800.00, 700.00, 60, 'female', 'active'),
    ('5ec00003-0000-0000-0000-000000000003', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-003', 'Kids Haircut', 'Haircut for children under 12', 150.00, 120.00, 20, 'unisex', 'active'),
    ('5ec00004-0000-0000-0000-000000000004', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-004', 'Hair Wash & Blow Dry', 'Shampoo, conditioning and blow dry', 300.00, 250.00, 30, 'unisex', 'active'),
    ('5ec00005-0000-0000-0000-000000000005', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-005', 'Hair Spa Treatment', 'Deep conditioning hair spa with head massage', 600.00, 500.00, 45, 'unisex', 'active'),
    ('5ec00006-0000-0000-0000-000000000006', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-006', 'Keratin Treatment', 'Smoothing keratin treatment for frizz-free hair', 3500.00, 3000.00, 120, 'unisex', 'active'),
    ('5ec00007-0000-0000-0000-000000000007', 'b1000001-0000-0000-0000-000000000001', 'ca100001-0000-0000-0000-000000000001', 'HAIR-007', 'Hair Straightening', 'Permanent hair straightening/rebonding', 4000.00, 3500.00, 180, 'unisex', 'active'),

    -- COLOR SERVICES
    ('5ec00008-0000-0000-0000-000000000008', 'b1000001-0000-0000-0000-000000000001', 'ca100002-0000-0000-0000-000000000002', 'COLOR-001', 'Global Hair Color', 'Full head single color application', 1200.00, 1000.00, 90, 'unisex', 'active'),
    ('5ec00009-0000-0000-0000-000000000009', 'b1000001-0000-0000-0000-000000000001', 'ca100002-0000-0000-0000-000000000002', 'COLOR-002', 'Root Touch-up', 'Color application on roots only', 600.00, 500.00, 45, 'unisex', 'active'),
    ('5ec00010-0000-0000-0000-000000000010', 'b1000001-0000-0000-0000-000000000001', 'ca100002-0000-0000-0000-000000000002', 'COLOR-003', 'Highlights', 'Partial or full head highlights', 2000.00, 1800.00, 120, 'unisex', 'active'),
    ('5ec00011-0000-0000-0000-000000000011', 'b1000001-0000-0000-0000-000000000001', 'ca100002-0000-0000-0000-000000000002', 'COLOR-004', 'Balayage', 'Hand-painted balayage color technique', 3000.00, 2700.00, 150, 'unisex', 'active'),
    ('5ec00012-0000-0000-0000-000000000012', 'b1000001-0000-0000-0000-000000000001', 'ca100002-0000-0000-0000-000000000002', 'COLOR-005', 'Fashion Colors', 'Bold fashion colors (blue, pink, purple, etc.)', 2500.00, 2200.00, 120, 'unisex', 'active'),

    -- NAIL SERVICES
    ('5ec00013-0000-0000-0000-000000000013', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-001', 'Classic Manicure', 'Basic manicure with nail shaping and polish', 300.00, 250.00, 30, 'unisex', 'active'),
    ('5ec00014-0000-0000-0000-000000000014', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-002', 'Classic Pedicure', 'Basic pedicure with foot care and polish', 400.00, 350.00, 45, 'unisex', 'active'),
    ('5ec00015-0000-0000-0000-000000000015', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-003', 'Gel Manicure', 'Long-lasting gel nail polish manicure', 600.00, 500.00, 45, 'unisex', 'active'),
    ('5ec00016-0000-0000-0000-000000000016', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-004', 'Gel Pedicure', 'Long-lasting gel nail polish pedicure', 700.00, 600.00, 60, 'unisex', 'active'),
    ('5ec00017-0000-0000-0000-000000000017', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-005', 'Nail Art', 'Custom nail art and designs', 200.00, 150.00, 30, 'unisex', 'active'),
    ('5ec00018-0000-0000-0000-000000000018', 'b1000001-0000-0000-0000-000000000001', 'ca100003-0000-0000-0000-000000000003', 'NAIL-006', 'Acrylic Nails', 'Full set acrylic nail extensions', 1500.00, 1300.00, 90, 'female', 'active'),

    -- SKIN & FACIAL SERVICES
    ('5ec00019-0000-0000-0000-000000000019', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-001', 'Basic Facial', 'Cleansing facial with basic skincare', 500.00, 400.00, 45, 'unisex', 'active'),
    ('5ec00020-0000-0000-0000-000000000020', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-002', 'Deep Cleansing Facial', 'Deep pore cleansing with extraction', 800.00, 700.00, 60, 'unisex', 'active'),
    ('5ec00021-0000-0000-0000-000000000021', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-003', 'Anti-Aging Facial', 'Premium anti-aging treatment', 1200.00, 1000.00, 75, 'unisex', 'active'),
    ('5ec00022-0000-0000-0000-000000000022', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-004', 'Eyebrow Threading', 'Precise eyebrow shaping', 50.00, 40.00, 10, 'unisex', 'active'),
    ('5ec00023-0000-0000-0000-000000000023', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-005', 'Full Face Threading', 'Complete facial threading', 150.00, 120.00, 20, 'female', 'active'),
    ('5ec00024-0000-0000-0000-000000000024', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-006', 'Waxing - Full Arms', 'Full arm waxing service', 300.00, 250.00, 30, 'unisex', 'active'),
    ('5ec00025-0000-0000-0000-000000000025', 'b1000001-0000-0000-0000-000000000001', 'ca100004-0000-0000-0000-000000000004', 'SKIN-007', 'Waxing - Full Legs', 'Full leg waxing service', 500.00, 400.00, 45, 'unisex', 'active'),

    -- MASSAGE SERVICES
    ('5ec00026-0000-0000-0000-000000000026', 'b1000001-0000-0000-0000-000000000001', 'ca100005-0000-0000-0000-000000000005', 'MASS-001', 'Head Massage', 'Relaxing scalp and head massage', 200.00, 150.00, 20, 'unisex', 'active'),
    ('5ec00027-0000-0000-0000-000000000027', 'b1000001-0000-0000-0000-000000000001', 'ca100005-0000-0000-0000-000000000005', 'MASS-002', 'Back & Shoulder Massage', 'Tension relief back massage', 500.00, 400.00, 30, 'unisex', 'active'),
    ('5ec00028-0000-0000-0000-000000000028', 'b1000001-0000-0000-0000-000000000001', 'ca100005-0000-0000-0000-000000000005', 'MASS-003', 'Full Body Massage', 'Complete body relaxation massage', 1200.00, 1000.00, 60, 'unisex', 'active'),
    ('5ec00029-0000-0000-0000-000000000029', 'b1000001-0000-0000-0000-000000000001', 'ca100005-0000-0000-0000-000000000005', 'MASS-004', 'Foot Reflexology', 'Therapeutic foot massage', 400.00, 350.00, 30, 'unisex', 'active'),

    -- GROOMING SERVICES (Men's)
    ('5ec00030-0000-0000-0000-000000000030', 'b1000001-0000-0000-0000-000000000001', 'ca100006-0000-0000-0000-000000000006', 'GROOM-001', 'Beard Trim', 'Professional beard trimming and shaping', 100.00, 80.00, 15, 'male', 'active'),
    ('5ec00031-0000-0000-0000-000000000031', 'b1000001-0000-0000-0000-000000000001', 'ca100006-0000-0000-0000-000000000006', 'GROOM-002', 'Clean Shave', 'Traditional hot towel clean shave', 150.00, 120.00, 20, 'male', 'active'),
    ('5ec00032-0000-0000-0000-000000000032', 'b1000001-0000-0000-0000-000000000001', 'ca100006-0000-0000-0000-000000000006', 'GROOM-003', 'Beard Color', 'Beard coloring to cover grey', 300.00, 250.00, 30, 'male', 'active'),
    ('5ec00033-0000-0000-0000-000000000033', 'b1000001-0000-0000-0000-000000000001', 'ca100006-0000-0000-0000-000000000006', 'GROOM-004', 'Haircut + Beard Combo', 'Men''s haircut with beard trim', 300.00, 250.00, 45, 'male', 'active'),

    -- BRIDAL SERVICES
    ('5ec00034-0000-0000-0000-000000000034', 'b1000001-0000-0000-0000-000000000001', 'ca100007-0000-0000-0000-000000000007', 'BRIDAL-001', 'Bridal Makeup', 'Complete bridal makeup with HD finish', 8000.00, 7500.00, 120, 'female', 'active'),
    ('5ec00035-0000-0000-0000-000000000035', 'b1000001-0000-0000-0000-000000000001', 'ca100007-0000-0000-0000-000000000007', 'BRIDAL-002', 'Bridal Hair Styling', 'Elegant bridal hairstyling', 3000.00, 2500.00, 90, 'female', 'active'),
    ('5ec00036-0000-0000-0000-000000000036', 'b1000001-0000-0000-0000-000000000001', 'ca100007-0000-0000-0000-000000000007', 'BRIDAL-003', 'Bridal Package', 'Complete bridal package (makeup, hair, nails)', 15000.00, 13000.00, 240, 'female', 'active'),
    ('5ec00037-0000-0000-0000-000000000037', 'b1000001-0000-0000-0000-000000000001', 'ca100007-0000-0000-0000-000000000007', 'BRIDAL-004', 'Party Makeup', 'Glamorous party/event makeup', 2500.00, 2000.00, 60, 'female', 'active'),

    -- OTHER SERVICES
    ('5ec00038-0000-0000-0000-000000000038', 'b1000001-0000-0000-0000-000000000001', 'ca100008-0000-0000-0000-000000000008', 'OTHER-001', 'Ear Piercing', 'Professional ear piercing', 200.00, 150.00, 15, 'unisex', 'active'),
    ('5ec00039-0000-0000-0000-000000000039', 'b1000001-0000-0000-0000-000000000001', 'ca100008-0000-0000-0000-000000000008', 'OTHER-002', 'Consultation', 'Hair/skin consultation with expert', 0.00, 0.00, 15, 'unisex', 'active'),
    ('5ec00040-0000-0000-0000-000000000040', 'b1000001-0000-0000-0000-000000000001', 'ca100008-0000-0000-0000-000000000008', 'OTHER-003', 'Express Grooming', 'Quick refresh service', 100.00, 80.00, 15, 'unisex', 'active')
ON CONFLICT (service_id) DO NOTHING;

-- ============================================================================
-- 6. LINK SERVICES TO STORES
-- ============================================================================
-- Add all services to both stores
INSERT INTO store_services (store_id, service_id, is_available, display_order)
SELECT '51000001-0000-0000-0000-000000000001', service_id, TRUE, display_order
FROM services WHERE business_id = 'b1000001-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO store_services (store_id, service_id, is_available, display_order)
SELECT '51000002-0000-0000-0000-000000000002', service_id, TRUE, display_order
FROM services WHERE business_id = 'b1000001-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

END $seed$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_service_categories_business ON service_categories(business_id);
CREATE INDEX IF NOT EXISTS idx_services_category ON services(category_id);
