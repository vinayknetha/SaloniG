-- ============================================================================
-- SALONI G - COMPREHENSIVE SEED DATA
-- Professional Barber & Salon Management System
-- ============================================================================
-- This seed file populates all features with realistic sample data
-- Run after all migrations are complete
-- ============================================================================

-- ============================================================================
-- 1. BUSINESS ENTITIES
-- ============================================================================

INSERT INTO business_entities (business_id, name, contact_email, subscription_plan, status, created_at)
VALUES
    ('b1000000-0000-0000-0000-000000000001', 'SaloniG Professional', 'admin@salonig.com', 'ENTERPRISE', 'ACTIVE', CURRENT_TIMESTAMP - INTERVAL '1 year'),
    ('b1000000-0000-0000-0000-000000000002', 'Urban Cuts Chain', 'contact@urbancuts.in', 'PRO', 'ACTIVE', CURRENT_TIMESTAMP - INTERVAL '6 months')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 2. STORES
-- ============================================================================

INSERT INTO stores (store_id, business_id, name, address, phone, is_active, opening_time, closing_time, geofence_radius_meters)
VALUES
    ('s1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'SaloniG MG Road', '42, MG Road, Kochi, Kerala 682016', '0484-2351234', TRUE, '09:00', '21:00', 100),
    ('s1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'SaloniG Kakkanad', 'InfoPark Road, Kakkanad, Kochi, Kerala 682030', '0484-2422345', TRUE, '08:00', '20:00', 150),
    ('s1000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000001', 'SaloniG Edappally', 'LuLu Mall Road, Edappally, Kochi, Kerala 682024', '0484-2533456', TRUE, '10:00', '22:00', 100),
    ('s1000000-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-000000000002', 'Urban Cuts Trivandrum', 'Statue Junction, Thiruvananthapuram, Kerala 695001', '0471-2234567', TRUE, '09:00', '21:00', 100),
    ('s1000000-0000-0000-0000-000000000005', 'b1000000-0000-0000-0000-000000000002', 'Urban Cuts Calicut', 'SM Street, Kozhikode, Kerala 673001', '0495-2345678', TRUE, '09:30', '20:30', 100)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 3. STAFF MEMBERS
-- ============================================================================

INSERT INTO staff (staff_id, business_id, employee_code, first_name, last_name, display_name, email, phone, designation, department, employment_type, hire_date, skill_level, pay_type, base_salary, commission_enabled, commission_percentage, tip_eligible, status, is_active, can_open_store, can_close_store)
VALUES
    -- SaloniG MG Road Staff
    ('e1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'EMP-001', 'Vijayan', 'Nambiar', 'Vijayan Nambiar', 'vijayan@salonig.com', '9847123456', 'Senior Barber', 'hair', 'full_time', '2023-01-15', 'master', 'monthly', 35000, TRUE, 15.0, TRUE, 'active', TRUE, TRUE, TRUE),
    ('e1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'EMP-002', 'Anitha', 'Krishnan', 'Anitha Krishnan', 'anitha@salonig.com', '9562345678', 'Senior Stylist', 'beauty', 'full_time', '2023-03-20', 'expert', 'monthly', 32000, TRUE, 12.0, TRUE, 'active', TRUE, FALSE, TRUE),
    ('e1000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000001', 'EMP-003', 'Suresh', 'Menon', 'Suresh Menon', 'suresh@salonig.com', '8943567890', 'Barber', 'hair', 'full_time', '2023-06-01', 'advanced', 'monthly', 28000, TRUE, 10.0, TRUE, 'active', TRUE, FALSE, FALSE),
    ('e1000000-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-000000000001', 'EMP-004', 'Fathima', 'Beevi', 'Fathima Beevi', 'fathima@salonig.com', '9447890123', 'Beauty Specialist', 'beauty', 'full_time', '2023-07-15', 'advanced', 'monthly', 26000, TRUE, 10.0, TRUE, 'active', TRUE, FALSE, FALSE),
    ('e1000000-0000-0000-0000-000000000005', 'b1000000-0000-0000-0000-000000000001', 'EMP-005', 'Ramesh', 'Pillai', 'Ramesh Pillai', 'ramesh@salonig.com', '9895432167', 'Junior Barber', 'hair', 'full_time', '2024-01-10', 'intermediate', 'monthly', 22000, TRUE, 8.0, TRUE, 'active', TRUE, FALSE, FALSE),
    ('e1000000-0000-0000-0000-000000000006', 'b1000000-0000-0000-0000-000000000001', 'EMP-006', 'Lakshmi', 'Devi', 'Lakshmi Devi', 'lakshmi@salonig.com', '9746123890', 'Spa Therapist', 'spa', 'full_time', '2023-09-01', 'advanced', 'monthly', 25000, TRUE, 10.0, TRUE, 'active', TRUE, FALSE, FALSE),
    ('e1000000-0000-0000-0000-000000000007', 'b1000000-0000-0000-0000-000000000001', 'EMP-007', 'Priya', 'Nair', 'Priya Nair', 'priya.n@salonig.com', '9567890456', 'Receptionist', 'reception', 'full_time', '2023-05-01', 'intermediate', 'monthly', 20000, FALSE, 0, FALSE, 'active', TRUE, TRUE, FALSE),
    ('e1000000-0000-0000-0000-000000000008', 'b1000000-0000-0000-0000-000000000001', 'EMP-008', 'Raghunath', 'Nair', 'Raghunath Nair', 'raghu@salonig.com', '8547321098', 'Trainee', 'hair', 'intern', '2024-06-01', 'learning', 'monthly', 15000, FALSE, 5.0, TRUE, 'probation', TRUE, FALSE, FALSE),

    -- SaloniG Kakkanad Staff
    ('e1000000-0000-0000-0000-000000000009', 'b1000000-0000-0000-0000-000000000001', 'EMP-009', 'Arun', 'Mohan', 'Arun Mohan', 'arun.m@salonig.com', '9447654321', 'Store Manager', 'management', 'full_time', '2022-08-15', 'expert', 'monthly', 45000, TRUE, 5.0, TRUE, 'active', TRUE, TRUE, TRUE),
    ('e1000000-0000-0000-0000-000000000010', 'b1000000-0000-0000-0000-000000000001', 'EMP-010', 'Divya', 'Sharma', 'Divya Sharma', 'divya@salonig.com', '9562789012', 'Senior Stylist', 'beauty', 'full_time', '2023-02-01', 'expert', 'monthly', 34000, TRUE, 12.0, TRUE, 'active', TRUE, FALSE, TRUE),

    -- Urban Cuts Staff
    ('e1000000-0000-0000-0000-000000000011', 'b1000000-0000-0000-0000-000000000002', 'UC-001', 'Biju', 'Thomas', 'Biju Thomas', 'biju@urbancuts.in', '9895678901', 'Head Barber', 'hair', 'full_time', '2024-01-01', 'master', 'monthly', 38000, TRUE, 15.0, TRUE, 'active', TRUE, TRUE, TRUE),
    ('e1000000-0000-0000-0000-000000000012', 'b1000000-0000-0000-0000-000000000002', 'UC-002', 'Meera', 'Krishnan', 'Meera Krishnan', 'meera@urbancuts.in', '9746234567', 'Stylist', 'beauty', 'full_time', '2024-02-15', 'advanced', 'monthly', 28000, TRUE, 10.0, TRUE, 'active', TRUE, FALSE, FALSE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 4. SERVICES (if services table exists - reference data)
-- ============================================================================

-- Note: Services may be defined in application code. Adding if table exists.
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'services') THEN
        INSERT INTO services (service_id, business_id, name, price, duration_minutes, category, is_active)
        VALUES
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Hair Cut (Men)', 150, 30, 'hair', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Beard Trim & Shape', 80, 20, 'hair', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Hair Wash & Conditioning', 100, 15, 'hair', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Clean Shave', 60, 25, 'hair', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Hair Color', 500, 60, 'beauty', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Facial', 300, 30, 'beauty', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Head Massage', 100, 15, 'spa', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Hair Cut (Kids)', 100, 20, 'hair', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Threading', 30, 10, 'beauty', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Hair Straightening', 1500, 90, 'beauty', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Bridal Makeup', 5000, 120, 'beauty', TRUE),
            (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'Full Body Massage', 1200, 60, 'spa', TRUE)
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- ============================================================================
-- 5. CLIENT TAGS (Segmentation Tags)
-- ============================================================================

-- Business-specific tags (in addition to default system tags already inserted)
INSERT INTO client_tags (tag_id, business_id, tag_name, tag_color, description)
VALUES
    ('t1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 'Premium Member', '#d97706', 'Enrolled in premium membership program'),
    ('t1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 'Bride-to-be', '#ec4899', 'Upcoming wedding, interested in bridal packages'),
    ('t1000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000001', 'Corporate Client', '#0891b2', 'Corporate account billing'),
    ('t1000000-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-000000000001', 'Early Bird', '#84cc16', 'Prefers morning appointments'),
    ('t1000000-0000-0000-0000-000000000005', 'b1000000-0000-0000-0000-000000000001', 'Weekend Only', '#f97316', 'Only available on weekends'),
    ('t1000000-0000-0000-0000-000000000006', 'b1000000-0000-0000-0000-000000000002', 'Student', '#6366f1', 'Student discount eligible')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 6. CLIENT PROFILES
-- ============================================================================

INSERT INTO client_profiles (profile_id, client_phone, client_name, client_email, gender, category, date_of_birth, business_id, primary_store_id, preferred_staff_id, preferred_communication, marketing_opt_in, style_preferences, allergies, total_visits, total_spent, avg_ticket, first_visit_date, last_visit_date, days_since_last_visit, is_vip, status)
VALUES
    -- VIP Customers
    ('cp100000-0000-0000-0000-000000000001', '9847123456', 'Arun Kumar', 'arun.kumar@gmail.com', 'MALE', 'adult', '1985-03-15', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'whatsapp', TRUE, '{"hairLength": "short", "preferredStyles": ["fade", "textured"], "colorPreference": "natural"}', NULL, 48, 12500, 260.42, '2023-02-10', CURRENT_DATE - INTERVAL '3 days', 3, TRUE, 'active'),

    ('cp100000-0000-0000-0000-000000000002', '9562345678', 'Priya Menon', 'priya.menon@gmail.com', 'FEMALE', 'adult', '1990-08-22', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'email', TRUE, '{"hairLength": "long", "preferredStyles": ["layers", "highlights"], "colorPreference": "burgundy"}', 'Sensitive to ammonia-based products', 35, 28000, 800.00, '2023-04-15', CURRENT_DATE - INTERVAL '7 days', 7, TRUE, 'active'),

    -- Regular Customers
    ('cp100000-0000-0000-0000-000000000003', '8943567890', 'Rajesh Nair', 'rajesh.nair@yahoo.com', 'MALE', 'adult', '1978-11-30', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', NULL, 'sms', TRUE, '{"hairLength": "medium", "preferredStyles": ["classic"], "colorPreference": "natural"}', NULL, 22, 5500, 250.00, '2023-06-20', CURRENT_DATE - INTERVAL '14 days', 14, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000004', '9447890123', 'Sreeja Pillai', 'sreeja.pillai@gmail.com', 'FEMALE', 'adult', '1995-05-12', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000004', 'whatsapp', TRUE, '{"hairLength": "medium", "preferredStyles": ["bob", "straight"], "colorPreference": "black"}', NULL, 18, 9200, 511.11, '2023-08-01', CURRENT_DATE - INTERVAL '10 days', 10, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000005', '9895432167', 'Mohammed Ashraf', 'ashraf.m@gmail.com', 'MALE', 'adult', '1982-01-25', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000003', 'call', FALSE, '{"hairLength": "short", "preferredStyles": ["traditional"]}', NULL, 15, 2800, 186.67, '2023-09-10', CURRENT_DATE - INTERVAL '21 days', 21, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000006', '9746123890', 'Kiran Prasad', 'kiran.prasad@gmail.com', 'MALE', 'adult', '1988-07-08', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000006', 'whatsapp', TRUE, '{"preferredStyles": ["spa", "relaxation"]}', NULL, 12, 15000, 1250.00, '2023-10-15', CURRENT_DATE - INTERVAL '5 days', 5, TRUE, 'active'),

    ('cp100000-0000-0000-0000-000000000007', '9567890456', 'Lakshmi Warrier', 'lakshmi.w@gmail.com', 'FEMALE', 'adult', '1975-12-03', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'sms', TRUE, '{"hairLength": "long", "preferredStyles": ["traditional"], "colorPreference": "henna"}', 'Allergic to synthetic dyes', 28, 18500, 660.71, '2023-03-20', CURRENT_DATE - INTERVAL '12 days', 12, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000008', '8547321098', 'Sunil Varghese', 'sunil.v@yahoo.com', 'MALE', 'adult', '1992-04-18', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000002', NULL, 'sms', TRUE, '{"hairLength": "short"}', NULL, 8, 1200, 150.00, '2024-01-05', CURRENT_DATE - INTERVAL '30 days', 30, FALSE, 'active'),

    -- New Customers
    ('cp100000-0000-0000-0000-000000000009', '9447654321', 'Gopalan Kutty', 'gopalan.k@gmail.com', 'MALE', 'adult', '1965-09-28', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', NULL, 'call', FALSE, '{}', NULL, 3, 450, 150.00, CURRENT_DATE - INTERVAL '45 days', CURRENT_DATE - INTERVAL '15 days', 15, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000010', '9562789012', 'Anand Mohan', 'anand.mohan@gmail.com', 'MALE', 'adult', '1998-02-14', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000002', NULL, 'whatsapp', TRUE, '{"hairLength": "medium", "preferredStyles": ["modern", "fade"]}', NULL, 2, 380, 190.00, CURRENT_DATE - INTERVAL '20 days', CURRENT_DATE - INTERVAL '8 days', 8, FALSE, 'active'),

    -- Child Customer
    ('cp100000-0000-0000-0000-000000000011', '9847123456', 'Arjun Kumar', NULL, 'MALE', 'child', '2016-06-10', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000005', 'whatsapp', FALSE, '{"hairLength": "short", "preferredStyles": ["simple"]}', NULL, 6, 600, 100.00, '2024-01-15', CURRENT_DATE - INTERVAL '25 days', 25, FALSE, 'active'),

    -- At-Risk Customer (hasn't visited in a while)
    ('cp100000-0000-0000-0000-000000000012', '8943123456', 'Sreekanth Pillai', 'sreekanth.p@yahoo.com', 'MALE', 'adult', '1980-10-05', 'b1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', NULL, 'sms', TRUE, '{}', NULL, 10, 2200, 220.00, '2023-05-10', CURRENT_DATE - INTERVAL '90 days', 90, FALSE, 'active'),

    -- Urban Cuts Customers
    ('cp100000-0000-0000-0000-000000000013', '9895678901', 'Vineesh Kumar', 'vineesh.k@gmail.com', 'MALE', 'adult', '1993-03-20', 'b1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000011', 'whatsapp', TRUE, '{"preferredStyles": ["urban", "modern"]}', NULL, 8, 2400, 300.00, '2024-03-01', CURRENT_DATE - INTERVAL '6 days', 6, FALSE, 'active'),

    ('cp100000-0000-0000-0000-000000000014', '9746234567', 'Manoj Krishnan', 'manoj.k@gmail.com', 'MALE', 'adult', '1987-11-12', 'b1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000005', NULL, 'sms', TRUE, '{}', NULL, 5, 950, 190.00, '2024-04-15', CURRENT_DATE - INTERVAL '18 days', 18, FALSE, 'active')
ON CONFLICT (client_phone) DO NOTHING;

-- ============================================================================
-- 7. CLIENT TAG ASSIGNMENTS
-- ============================================================================

INSERT INTO client_tag_assignments (client_phone, tag_id, assigned_by)
SELECT cp.client_phone, t.tag_id, 'e1000000-0000-0000-0000-000000000001'
FROM client_profiles cp
CROSS JOIN client_tags t
WHERE
    (cp.is_vip = TRUE AND t.tag_name = 'VIP')
    OR (cp.total_visits >= 20 AND t.tag_name = 'Regular')
    OR (cp.total_visits <= 3 AND t.tag_name = 'New')
    OR (cp.days_since_last_visit > 60 AND t.tag_name = 'At Risk')
ON CONFLICT (client_phone, tag_id) DO NOTHING;

-- Premium Member tags
INSERT INTO client_tag_assignments (client_phone, tag_id)
VALUES
    ('9847123456', 't1000000-0000-0000-0000-000000000001'),
    ('9562345678', 't1000000-0000-0000-0000-000000000001'),
    ('9746123890', 't1000000-0000-0000-0000-000000000001')
ON CONFLICT DO NOTHING;

-- Early Bird tags
INSERT INTO client_tag_assignments (client_phone, tag_id)
VALUES
    ('9895432167', 't1000000-0000-0000-0000-000000000004'),
    ('9447654321', 't1000000-0000-0000-0000-000000000004')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 8. CLIENT NOTES
-- ============================================================================

INSERT INTO client_notes (note_id, client_phone, note_type, content, is_pinned, is_important, created_by, created_by_name)
VALUES
    -- VIP Customer notes
    (gen_random_uuid(), '9847123456', 'preference', 'Prefers Vijayan for all haircuts. Always tips well.', TRUE, FALSE, 'e1000000-0000-0000-0000-000000000007', 'Priya Nair'),
    (gen_random_uuid(), '9847123456', 'style', 'Likes textured top with fade on sides. Uses pomade for styling.', FALSE, FALSE, 'e1000000-0000-0000-0000-000000000001', 'Vijayan Nambiar'),

    -- Allergy notes
    (gen_random_uuid(), '9562345678', 'allergy', 'SENSITIVE TO AMMONIA - Use only organic/ammonia-free products for coloring', TRUE, TRUE, 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan'),
    (gen_random_uuid(), '9567890456', 'allergy', 'Allergic to synthetic dyes. Only use natural henna-based products.', TRUE, TRUE, 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan'),

    -- Style preferences
    (gen_random_uuid(), '9447890123', 'style', 'Getting married in March 2026. Interested in bridal packages.', FALSE, FALSE, 'e1000000-0000-0000-0000-000000000004', 'Fathima Beevi'),

    -- Follow-up notes
    (gen_random_uuid(), '8943123456', 'followup', 'Haven''t seen in 3 months. Send re-engagement offer.', TRUE, TRUE, 'e1000000-0000-0000-0000-000000000007', 'Priya Nair'),

    -- General notes
    (gen_random_uuid(), '9746123890', 'general', 'Corporate executive. Prefers quiet environment during spa treatments.', FALSE, FALSE, 'e1000000-0000-0000-0000-000000000006', 'Lakshmi Devi'),
    (gen_random_uuid(), '9447654321', 'preference', 'Senior citizen. Prefers early morning appointments before 10 AM.', FALSE, FALSE, 'e1000000-0000-0000-0000-000000000007', 'Priya Nair')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 9. SERVICE PHOTOS
-- ============================================================================

INSERT INTO service_photos (photo_id, client_phone, photo_type, photo_url, thumbnail_url, caption, service_name, staff_id, staff_name, is_favorite, is_public, consent_given)
VALUES
    (gen_random_uuid(), '9847123456', 'after', '/uploads/photos/arun_fade_2024_01.jpg', '/uploads/thumbs/arun_fade_2024_01.jpg', 'Classic fade with textured top', 'Hair Cut (Men)', 'e1000000-0000-0000-0000-000000000001', 'Vijayan Nambiar', TRUE, TRUE, TRUE),
    (gen_random_uuid(), '9847123456', 'after', '/uploads/photos/arun_fade_2024_02.jpg', '/uploads/thumbs/arun_fade_2024_02.jpg', 'Low fade variation', 'Hair Cut (Men)', 'e1000000-0000-0000-0000-000000000001', 'Vijayan Nambiar', FALSE, TRUE, TRUE),

    (gen_random_uuid(), '9562345678', 'before', '/uploads/photos/priya_color_before.jpg', '/uploads/thumbs/priya_color_before.jpg', 'Before color treatment', 'Hair Color', 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan', FALSE, FALSE, TRUE),
    (gen_random_uuid(), '9562345678', 'after', '/uploads/photos/priya_color_after.jpg', '/uploads/thumbs/priya_color_after.jpg', 'Burgundy highlights - organic dye', 'Hair Color', 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan', TRUE, TRUE, TRUE),

    (gen_random_uuid(), '9447890123', 'inspiration', '/uploads/photos/bob_inspiration.jpg', '/uploads/thumbs/bob_inspiration.jpg', 'Client reference for bob cut', 'Hair Cut (Women)', 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan', FALSE, FALSE, TRUE),
    (gen_random_uuid(), '9447890123', 'result', '/uploads/photos/sreeja_bob.jpg', '/uploads/thumbs/sreeja_bob.jpg', 'Final bob cut result', 'Hair Cut (Women)', 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan', TRUE, TRUE, TRUE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 10. CLIENT VISIT HISTORY
-- ============================================================================

-- Generate visit history for last 30 days
INSERT INTO client_visit_history (visit_id, client_phone, client_name, store_id, staff_id, staff_name, visit_date, total_spent, tip_amount, services_count, services_list, is_first_visit, visit_number)
VALUES
    -- Arun Kumar visits
    (gen_random_uuid(), '9847123456', 'Arun Kumar', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'Vijayan Nambiar', CURRENT_DATE - INTERVAL '3 days', 280, 50, 2, '[{"name": "Hair Cut (Men)", "price": 150}, {"name": "Beard Trim & Shape", "price": 80}]'::jsonb, FALSE, 48),
    (gen_random_uuid(), '9847123456', 'Arun Kumar', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'Vijayan Nambiar', CURRENT_DATE - INTERVAL '17 days', 250, 50, 2, '[{"name": "Hair Cut (Men)", "price": 150}, {"name": "Head Massage", "price": 100}]'::jsonb, FALSE, 47),

    -- Priya Menon visits
    (gen_random_uuid(), '9562345678', 'Priya Menon', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'Anitha Krishnan', CURRENT_DATE - INTERVAL '7 days', 900, 100, 2, '[{"name": "Hair Color", "price": 500}, {"name": "Hair Wash & Conditioning", "price": 100}, {"name": "Facial", "price": 300}]'::jsonb, FALSE, 35),

    -- Rajesh Nair visits
    (gen_random_uuid(), '8943567890', 'Rajesh Nair', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000003', 'Suresh Menon', CURRENT_DATE - INTERVAL '14 days', 310, 40, 3, '[{"name": "Hair Cut (Men)", "price": 150}, {"name": "Clean Shave", "price": 60}, {"name": "Head Massage", "price": 100}]'::jsonb, FALSE, 22),

    -- Kiran Prasad spa visits
    (gen_random_uuid(), '9746123890', 'Kiran Prasad', 's1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000006', 'Lakshmi Devi', CURRENT_DATE - INTERVAL '5 days', 1500, 200, 2, '[{"name": "Full Body Massage", "price": 1200}, {"name": "Facial", "price": 300}]'::jsonb, FALSE, 12),

    -- Urban Cuts visits
    (gen_random_uuid(), '9895678901', 'Vineesh Kumar', 's1000000-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000011', 'Biju Thomas', CURRENT_DATE - INTERVAL '6 days', 380, 50, 2, '[{"name": "Hair Cut (Men)", "price": 150}, {"name": "Beard Trim & Shape", "price": 80}, {"name": "Hair Wash & Conditioning", "price": 100}]'::jsonb, FALSE, 8)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 11. COMMISSION RULES
-- ============================================================================

INSERT INTO commission_rules (rule_id, staff_id, store_id, rule_name, commission_type, base_percentage, tip_share_percentage, is_active, effective_from, priority)
VALUES
    -- Default store rules
    ('cr100000-0000-0000-0000-000000000001', NULL, 's1000000-0000-0000-0000-000000000001', 'MG Road Default', 'percentage', 10.00, 100, TRUE, '2024-01-01', 0),
    ('cr100000-0000-0000-0000-000000000002', NULL, 's1000000-0000-0000-0000-000000000002', 'Kakkanad Default', 'percentage', 10.00, 100, TRUE, '2024-01-01', 0),

    -- Senior staff higher commission
    ('cr100000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000001', NULL, 'Vijayan Senior Rate', 'percentage', 15.00, 100, TRUE, '2024-01-01', 10),
    ('cr100000-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000002', NULL, 'Anitha Senior Rate', 'percentage', 12.00, 100, TRUE, '2024-01-01', 10),

    -- Tiered commission for high performers
    ('cr100000-0000-0000-0000-000000000005', 'e1000000-0000-0000-0000-000000000009', NULL, 'Arun Manager Bonus', 'tiered', NULL, 100, TRUE, '2024-01-01', 10)
ON CONFLICT DO NOTHING;

-- Update tiered structure for manager
UPDATE commission_rules
SET tier_structure = '[{"min": 0, "max": 50000, "rate": 5}, {"min": 50001, "max": 100000, "rate": 7}, {"min": 100001, "max": null, "rate": 10}]'::jsonb
WHERE rule_id = 'cr100000-0000-0000-0000-000000000005';

-- ============================================================================
-- 12. COMMISSION ENTRIES (Last 30 days)
-- ============================================================================

INSERT INTO commission_entries (entry_id, staff_id, store_id, source_type, service_amount, tip_amount, commission_type, commission_rate, commission_amount, entry_date, status)
VALUES
    -- Vijayan's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'service_history', 4500, 350, 'percentage', 15.00, 675, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'service_history', 5200, 420, 'percentage', 15.00, 780, CURRENT_DATE - INTERVAL '2 days', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'service_history', 3800, 280, 'percentage', 15.00, 570, CURRENT_DATE - INTERVAL '3 days', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'service_history', 4100, 300, 'percentage', 15.00, 615, CURRENT_DATE - INTERVAL '4 days', 'pending'),

    -- Anitha's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'service_history', 6500, 500, 'percentage', 12.00, 780, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'service_history', 7200, 600, 'percentage', 12.00, 864, CURRENT_DATE - INTERVAL '2 days', 'approved'),

    -- Suresh's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', 'service_history', 3200, 200, 'percentage', 10.00, 320, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', 'service_history', 2800, 180, 'percentage', 10.00, 280, CURRENT_DATE - INTERVAL '2 days', 'pending'),

    -- Bonuses
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'bonus', 0, 0, 'flat', NULL, 2000, CURRENT_DATE - INTERVAL '15 days', 'paid'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'bonus', 0, 0, 'flat', NULL, 1500, CURRENT_DATE - INTERVAL '15 days', 'paid')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 13. COMMISSION PAYOUTS
-- ============================================================================

INSERT INTO commission_payouts (payout_id, staff_id, store_id, period_start, period_end, total_services, total_commission, total_tips, net_amount, payment_method, status, paid_at)
VALUES
    ('cpay1000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 45000, 6750, 3200, 9950, 'bank_transfer', 'paid', CURRENT_DATE - INTERVAL '14 days'),
    ('cpay1000-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 52000, 6240, 4100, 10340, 'bank_transfer', 'paid', CURRENT_DATE - INTERVAL '14 days'),
    ('cpay1000-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 28000, 2800, 1500, 4300, 'upi', 'paid', CURRENT_DATE - INTERVAL '14 days')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 14. STAFF SCHEDULING - SHIFT TEMPLATES
-- ============================================================================

INSERT INTO shift_templates (template_id, store_id, template_name, description, template_type, is_active, is_default, schedule_pattern, created_by)
VALUES
    ('st100000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'Standard Full-Time', 'Standard 9-6 schedule, Tuesday off', 'weekly', TRUE, TRUE,
     '{"monday": [{"start": "09:00", "end": "18:00", "position": "barber", "break_minutes": 60}], "tuesday": [], "wednesday": [{"start": "09:00", "end": "18:00", "position": "barber", "break_minutes": 60}], "thursday": [{"start": "09:00", "end": "18:00", "position": "barber", "break_minutes": 60}], "friday": [{"start": "09:00", "end": "18:00", "position": "barber", "break_minutes": 60}], "saturday": [{"start": "09:00", "end": "20:00", "position": "barber", "break_minutes": 60}], "sunday": [{"start": "10:00", "end": "18:00", "position": "barber", "break_minutes": 60}]}'::jsonb,
     'e1000000-0000-0000-0000-000000000009'),

    ('st100000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'Opening Shift', 'Early shift with store opening duties', 'weekly', TRUE, FALSE,
     '{"monday": [{"start": "08:30", "end": "17:30", "position": "barber", "is_opening": true, "break_minutes": 60}], "tuesday": [], "wednesday": [{"start": "08:30", "end": "17:30", "position": "barber", "is_opening": true, "break_minutes": 60}], "thursday": [{"start": "08:30", "end": "17:30", "position": "barber", "is_opening": true, "break_minutes": 60}], "friday": [{"start": "08:30", "end": "17:30", "position": "barber", "is_opening": true, "break_minutes": 60}], "saturday": [{"start": "08:30", "end": "19:30", "position": "barber", "is_opening": true, "break_minutes": 60}], "sunday": [{"start": "09:30", "end": "17:30", "position": "barber", "is_opening": true, "break_minutes": 60}]}'::jsonb,
     'e1000000-0000-0000-0000-000000000009'),

    ('st100000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', 'Closing Shift', 'Late shift with store closing duties', 'weekly', TRUE, FALSE,
     '{"monday": [{"start": "12:00", "end": "21:00", "position": "barber", "is_closing": true, "break_minutes": 60}], "tuesday": [], "wednesday": [{"start": "12:00", "end": "21:00", "position": "barber", "is_closing": true, "break_minutes": 60}], "thursday": [{"start": "12:00", "end": "21:00", "position": "barber", "is_closing": true, "break_minutes": 60}], "friday": [{"start": "12:00", "end": "21:00", "position": "barber", "is_closing": true, "break_minutes": 60}], "saturday": [{"start": "12:00", "end": "22:00", "position": "barber", "is_closing": true, "break_minutes": 60}], "sunday": [{"start": "12:00", "end": "21:00", "position": "barber", "is_closing": true, "break_minutes": 60}]}'::jsonb,
     'e1000000-0000-0000-0000-000000000009'),

    ('st100000-0000-0000-0000-000000000004', 's1000000-0000-0000-0000-000000000001', 'Part-Time Weekend', 'Weekend only shifts', 'weekly', TRUE, FALSE,
     '{"monday": [], "tuesday": [], "wednesday": [], "thursday": [], "friday": [], "saturday": [{"start": "10:00", "end": "20:00", "position": "barber", "break_minutes": 60}], "sunday": [{"start": "10:00", "end": "18:00", "position": "barber", "break_minutes": 30}]}'::jsonb,
     'e1000000-0000-0000-0000-000000000009')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 15. STAFF SHIFTS (Next 14 days)
-- ============================================================================

-- Generate shifts for next 2 weeks
INSERT INTO staff_shifts (shift_id, staff_id, store_id, shift_date, start_time, end_time, break_minutes, status, is_opening_shift, is_closing_shift, position_type, created_by)
SELECT
    gen_random_uuid(),
    staff_id,
    store_id,
    shift_date,
    start_time,
    end_time,
    60,
    CASE WHEN shift_date < CURRENT_DATE THEN 'completed' ELSE 'scheduled' END,
    is_opening,
    is_closing,
    'barber',
    'e1000000-0000-0000-0000-000000000009'
FROM (
    -- Vijayan - Opening shifts
    SELECT 'e1000000-0000-0000-0000-000000000001'::uuid as staff_id,
           's1000000-0000-0000-0000-000000000001'::uuid as store_id,
           d::date as shift_date,
           '08:30'::time as start_time,
           '17:30'::time as end_time,
           TRUE as is_opening,
           FALSE as is_closing
    FROM generate_series(CURRENT_DATE - INTERVAL '7 days', CURRENT_DATE + INTERVAL '14 days', '1 day') d
    WHERE EXTRACT(DOW FROM d) NOT IN (2) -- Not Tuesday

    UNION ALL

    -- Suresh - Closing shifts
    SELECT 'e1000000-0000-0000-0000-000000000003'::uuid,
           's1000000-0000-0000-0000-000000000001'::uuid,
           d::date,
           '12:00'::time,
           '21:00'::time,
           FALSE,
           TRUE
    FROM generate_series(CURRENT_DATE - INTERVAL '7 days', CURRENT_DATE + INTERVAL '14 days', '1 day') d
    WHERE EXTRACT(DOW FROM d) NOT IN (0, 2) -- Not Sunday, Tuesday

    UNION ALL

    -- Anitha - Standard shifts
    SELECT 'e1000000-0000-0000-0000-000000000002'::uuid,
           's1000000-0000-0000-0000-000000000001'::uuid,
           d::date,
           '09:00'::time,
           '18:00'::time,
           FALSE,
           FALSE
    FROM generate_series(CURRENT_DATE - INTERVAL '7 days', CURRENT_DATE + INTERVAL '14 days', '1 day') d
    WHERE EXTRACT(DOW FROM d) NOT IN (1, 2) -- Not Monday, Tuesday
) shifts
ON CONFLICT (staff_id, store_id, shift_date) DO NOTHING;

-- ============================================================================
-- 16. COVERAGE REQUIREMENTS
-- ============================================================================

INSERT INTO coverage_requirements (requirement_id, store_id, day_of_week, start_time, end_time, min_staff, ideal_staff, position_type, is_critical)
VALUES
    -- MG Road - Weekdays
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 1, '09:00', '12:00', 2, 3, 'barber', TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 1, '12:00', '15:00', 3, 4, 'barber', FALSE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 1, '15:00', '18:00', 3, 4, 'barber', FALSE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 1, '18:00', '21:00', 2, 3, 'barber', TRUE),

    -- MG Road - Saturday (busier)
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 6, '09:00', '12:00', 3, 4, 'barber', TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 6, '12:00', '15:00', 4, 5, 'barber', TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 6, '15:00', '18:00', 4, 5, 'barber', TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 6, '18:00', '22:00', 3, 4, 'barber', TRUE),

    -- Reception coverage
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 1, '09:00', '21:00', 1, 1, 'receptionist', TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 6, '09:00', '22:00', 1, 2, 'receptionist', TRUE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 17. STAFF AVAILABILITY PREFERENCES
-- ============================================================================

INSERT INTO staff_availability (availability_id, staff_id, day_of_week, start_time, end_time, availability_type, is_recurring, reason)
VALUES
    -- Vijayan prefers mornings
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 1, '08:00', '14:00', 'preferred', TRUE, NULL),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 3, '08:00', '14:00', 'preferred', TRUE, NULL),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 2, NULL, NULL, 'unavailable', TRUE, 'Weekly off'),

    -- Suresh prefers evenings
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 1, '14:00', '21:00', 'preferred', TRUE, NULL),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 0, NULL, NULL, 'unavailable', TRUE, 'Sunday off'),

    -- Anitha unavailable Mondays
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 1, NULL, NULL, 'unavailable', TRUE, 'Personal commitment'),

    -- Ramesh (trainee) limited hours
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000008', 1, '10:00', '16:00', 'available', TRUE, 'Training hours'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000008', 0, NULL, NULL, 'unavailable', TRUE, 'Not scheduled Sundays')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 18. LEAVE REQUESTS
-- ============================================================================

INSERT INTO leave_requests (leave_id, staff_id, store_id, leave_type, start_date, end_date, total_days, reason, status, reviewed_by, reviewed_at)
VALUES
    -- Approved leaves
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'annual', CURRENT_DATE + INTERVAL '30 days', CURRENT_DATE + INTERVAL '34 days', 5, 'Family vacation', 'approved', 'e1000000-0000-0000-0000-000000000009', CURRENT_TIMESTAMP - INTERVAL '5 days'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', 'sick', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE - INTERVAL '9 days', 2, 'Fever', 'approved', 'e1000000-0000-0000-0000-000000000009', CURRENT_TIMESTAMP - INTERVAL '10 days'),

    -- Pending leave
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'personal', CURRENT_DATE + INTERVAL '14 days', CURRENT_DATE + INTERVAL '14 days', 1, 'Personal work', 'pending', NULL, NULL),

    -- Past sick leave
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000004', 's1000000-0000-0000-0000-000000000001', 'sick', CURRENT_DATE - INTERVAL '20 days', CURRENT_DATE - INTERVAL '18 days', 3, 'Medical procedure', 'approved', 'e1000000-0000-0000-0000-000000000009', CURRENT_TIMESTAMP - INTERVAL '21 days')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 19. LEAVE BALANCES
-- ============================================================================

INSERT INTO leave_balances (balance_id, staff_id, leave_type, year, allocated_days, used_days, pending_days, carried_over_days)
VALUES
    -- Vijayan
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 'annual', 2026, 21, 5, 5, 3),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 'sick', 2026, 10, 1, 0, 0),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 'personal', 2026, 3, 0, 0, 0),

    -- Anitha
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 'annual', 2026, 21, 3, 1, 2),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 'sick', 2026, 10, 0, 0, 0),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 'personal', 2026, 3, 1, 0, 0),

    -- Suresh
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 'annual', 2026, 18, 2, 0, 0),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 'sick', 2026, 10, 2, 0, 0),

    -- Fathima
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000004', 'annual', 2026, 18, 0, 0, 0),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000004', 'sick', 2026, 10, 3, 0, 0)
ON CONFLICT (staff_id, leave_type, year) DO NOTHING;

-- ============================================================================
-- 20. LOCATION TRACKING CONFIG
-- ============================================================================

INSERT INTO location_tracking_config (config_id, store_id, geofence_radius_meters, geofence_buffer_meters, location_update_interval_seconds, pre_shift_tracking_enabled, pre_shift_tracking_minutes, stop_tracking_on_clock_out, notify_on_geofence_exit, violation_threshold_minutes, is_enabled)
VALUES
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 100, 20, 300, TRUE, 60, TRUE, TRUE, 5, TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000002', 150, 25, 300, TRUE, 45, TRUE, TRUE, 10, TRUE),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000003', 100, 20, 300, FALSE, 0, TRUE, TRUE, 5, FALSE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 21. STORE OPENING DUTIES
-- ============================================================================

INSERT INTO store_opening_duties (duty_id, staff_id, store_id, day_of_week, effective_from, pre_shift_tracking_minutes, is_active)
VALUES
    -- Vijayan opens Mon, Wed, Fri
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 1, CURRENT_DATE - INTERVAL '30 days', 60, TRUE),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 3, CURRENT_DATE - INTERVAL '30 days', 60, TRUE),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 5, CURRENT_DATE - INTERVAL '30 days', 60, TRUE),

    -- Priya (receptionist) opens Sat, Sun
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000007', 's1000000-0000-0000-0000-000000000001', 6, CURRENT_DATE - INTERVAL '30 days', 45, TRUE),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000007', 's1000000-0000-0000-0000-000000000001', 0, CURRENT_DATE - INTERVAL '30 days', 45, TRUE),

    -- Anitha opens Thu
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 4, CURRENT_DATE - INTERVAL '30 days', 60, TRUE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 22. EMPLOYEE TRACKING SESSIONS
-- ============================================================================

INSERT INTO employee_tracking_sessions (session_id, staff_id, store_id, started_at, ended_at, tracking_reason, is_pre_shift, status, end_reason, total_locations_logged, time_within_geofence_minutes, time_outside_geofence_minutes)
VALUES
    -- Yesterday's sessions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '08:30',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '17:35',
     'clock_in', FALSE, 'ended', 'clock_out', 108, 540, 5),

    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '11:55',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '21:05',
     'clock_in', FALSE, 'ended', 'clock_out', 109, 545, 10),

    -- Today's active session
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001',
     CURRENT_TIMESTAMP - INTERVAL '4 hours',
     NULL,
     'clock_in', FALSE, 'active', NULL, 48, 235, 0)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 23. GEOFENCE VIOLATIONS
-- ============================================================================

INSERT INTO geofence_violations (violation_id, staff_id, store_id, started_at, ended_at, duration_minutes, exit_distance_meters, status, acknowledged, explanation)
VALUES
    -- Past resolved violations
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001',
     (CURRENT_DATE - INTERVAL '5 days')::timestamp + TIME '14:30',
     (CURRENT_DATE - INTERVAL '5 days')::timestamp + TIME '14:42',
     12, 250, 'resolved', TRUE, 'Went to bank to deposit cash for the store'),

    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000005', 's1000000-0000-0000-0000-000000000001',
     (CURRENT_DATE - INTERVAL '3 days')::timestamp + TIME '16:15',
     (CURRENT_DATE - INTERVAL '3 days')::timestamp + TIME '16:25',
     10, 180, 'excused', TRUE, 'Lunch break - manager approved'),

    -- Recent unacknowledged
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '19:45',
     (CURRENT_DATE - INTERVAL '1 day')::timestamp + TIME '19:55',
     10, 200, 'resolved', FALSE, NULL)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 24. DAILY STORE STATS (Last 30 days)
-- ============================================================================

INSERT INTO daily_store_stats (stat_id, store_id, stat_date, total_revenue, total_tips, cash_revenue, online_revenue, total_sessions, walk_in_sessions, online_booking_sessions, unique_clients, new_clients, returning_clients, avg_ticket_value, active_staff_count, sessions_by_hour, revenue_by_hour)
SELECT
    gen_random_uuid(),
    's1000000-0000-0000-0000-000000000001',
    d::date,
    -- Revenue varies by day of week
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 35000 + (random() * 15000)::int  -- Saturday
        WHEN 0 THEN 28000 + (random() * 12000)::int  -- Sunday
        ELSE 22000 + (random() * 10000)::int         -- Weekdays
    END,
    -- Tips ~8% of revenue
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 2800 + (random() * 1200)::int
        WHEN 0 THEN 2200 + (random() * 1000)::int
        ELSE 1800 + (random() * 800)::int
    END,
    -- Cash ~40%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 14000 + (random() * 6000)::int
        WHEN 0 THEN 11000 + (random() * 5000)::int
        ELSE 8800 + (random() * 4000)::int
    END,
    -- Online ~60%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 21000 + (random() * 9000)::int
        WHEN 0 THEN 17000 + (random() * 7000)::int
        ELSE 13200 + (random() * 6000)::int
    END,
    -- Sessions
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 45 + (random() * 20)::int
        WHEN 0 THEN 35 + (random() * 15)::int
        WHEN 2 THEN 0  -- Tuesday closed
        ELSE 28 + (random() * 12)::int
    END,
    -- Walk-ins ~60%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 27 + (random() * 12)::int
        WHEN 0 THEN 21 + (random() * 9)::int
        WHEN 2 THEN 0
        ELSE 17 + (random() * 7)::int
    END,
    -- Online bookings ~40%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 18 + (random() * 8)::int
        WHEN 0 THEN 14 + (random() * 6)::int
        WHEN 2 THEN 0
        ELSE 11 + (random() * 5)::int
    END,
    -- Unique clients
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 40 + (random() * 15)::int
        WHEN 0 THEN 30 + (random() * 12)::int
        WHEN 2 THEN 0
        ELSE 24 + (random() * 10)::int
    END,
    -- New clients ~15%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 6 + (random() * 3)::int
        WHEN 0 THEN 4 + (random() * 2)::int
        WHEN 2 THEN 0
        ELSE 3 + (random() * 2)::int
    END,
    -- Returning clients ~85%
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 34 + (random() * 12)::int
        WHEN 0 THEN 26 + (random() * 10)::int
        WHEN 2 THEN 0
        ELSE 21 + (random() * 8)::int
    END,
    -- Avg ticket
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 750 + (random() * 200)::int
        WHEN 0 THEN 780 + (random() * 180)::int
        ELSE 720 + (random() * 150)::int
    END,
    -- Active staff
    CASE EXTRACT(DOW FROM d)
        WHEN 6 THEN 5
        WHEN 0 THEN 4
        WHEN 2 THEN 0
        ELSE 4
    END,
    -- Sessions by hour
    '{"9": 3, "10": 5, "11": 6, "12": 4, "13": 3, "14": 5, "15": 6, "16": 7, "17": 6, "18": 5, "19": 4, "20": 3}'::jsonb,
    '{"9": 800, "10": 1200, "11": 1500, "12": 1000, "13": 800, "14": 1200, "15": 1500, "16": 1800, "17": 1500, "18": 1200, "19": 1000, "20": 800}'::jsonb
FROM generate_series(CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '1 day', '1 day') d
ON CONFLICT (store_id, stat_date) DO NOTHING;

-- ============================================================================
-- 25. DAILY STAFF STATS (Last 30 days)
-- ============================================================================

INSERT INTO daily_staff_stats (stat_id, staff_id, store_id, stat_date, total_revenue, total_tips, commission_earned, total_sessions, services_rendered, unique_clients, new_clients, clock_in_time, clock_out_time, total_work_hours, utilization_rate, revenue_per_hour)
SELECT
    gen_random_uuid(),
    'e1000000-0000-0000-0000-000000000001',
    's1000000-0000-0000-0000-000000000001',
    d::date,
    4500 + (random() * 2000)::int,
    350 + (random() * 150)::int,
    675 + (random() * 300)::int,
    12 + (random() * 6)::int,
    15 + (random() * 8)::int,
    10 + (random() * 5)::int,
    1 + (random() * 2)::int,
    '08:30'::time,
    '17:30'::time,
    8.5,
    75 + (random() * 15)::int,
    550 + (random() * 200)::int
FROM generate_series(CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '1 day', '1 day') d
WHERE EXTRACT(DOW FROM d) NOT IN (2) -- Not Tuesday
ON CONFLICT (staff_id, store_id, stat_date) DO NOTHING;

-- Anitha's stats
INSERT INTO daily_staff_stats (stat_id, staff_id, store_id, stat_date, total_revenue, total_tips, commission_earned, total_sessions, services_rendered, unique_clients, clock_in_time, clock_out_time, total_work_hours, utilization_rate, revenue_per_hour)
SELECT
    gen_random_uuid(),
    'e1000000-0000-0000-0000-000000000002',
    's1000000-0000-0000-0000-000000000001',
    d::date,
    6000 + (random() * 3000)::int,
    480 + (random() * 200)::int,
    720 + (random() * 360)::int,
    8 + (random() * 4)::int,
    10 + (random() * 5)::int,
    7 + (random() * 3)::int,
    '09:00'::time,
    '18:00'::time,
    8.0,
    70 + (random() * 20)::int,
    750 + (random() * 300)::int
FROM generate_series(CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '1 day', '1 day') d
WHERE EXTRACT(DOW FROM d) NOT IN (1, 2) -- Not Monday, Tuesday
ON CONFLICT (staff_id, store_id, stat_date) DO NOTHING;

-- ============================================================================
-- 26. SERVICE ANALYTICS
-- ============================================================================

INSERT INTO service_analytics (analytics_id, store_id, service_name, period_type, period_start, period_end, times_rendered, unique_clients, total_revenue, avg_price, trend_direction, trend_percentage)
VALUES
    -- Weekly analytics for current week
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Hair Cut (Men)', 'weekly', DATE_TRUNC('week', CURRENT_DATE)::date, (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::date, 145, 120, 21750, 150, 'up', 8.5),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Beard Trim & Shape', 'weekly', DATE_TRUNC('week', CURRENT_DATE)::date, (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::date, 98, 85, 7840, 80, 'stable', 1.2),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Hair Color', 'weekly', DATE_TRUNC('week', CURRENT_DATE)::date, (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::date, 28, 25, 14000, 500, 'up', 12.0),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Facial', 'weekly', DATE_TRUNC('week', CURRENT_DATE)::date, (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::date, 45, 40, 13500, 300, 'up', 5.5),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Full Body Massage', 'weekly', DATE_TRUNC('week', CURRENT_DATE)::date, (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::date, 18, 15, 21600, 1200, 'down', -3.2),

    -- Monthly analytics
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Hair Cut (Men)', 'monthly', DATE_TRUNC('month', CURRENT_DATE)::date, (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day')::date, 580, 420, 87000, 150, 'up', 6.2),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Hair Color', 'monthly', DATE_TRUNC('month', CURRENT_DATE)::date, (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day')::date, 112, 95, 56000, 500, 'up', 15.0),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'Hair Straightening', 'monthly', DATE_TRUNC('month', CURRENT_DATE)::date, (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day')::date, 22, 20, 33000, 1500, 'stable', 0.5)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 27. CLIENT RETENTION STATS
-- ============================================================================

INSERT INTO client_retention_stats (retention_id, store_id, period_type, period_start, period_end, total_clients_start, new_clients, returning_clients, churned_clients, reactivated_clients, retention_rate, churn_rate, avg_client_value, avg_visits_per_client, avg_days_between_visits)
VALUES
    -- Monthly retention
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'monthly', DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')::date, (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 day')::date, 450, 68, 382, 28, 12, 84.89, 6.22, 520, 2.3, 18),
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'monthly', DATE_TRUNC('month', CURRENT_DATE)::date, (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day')::date, 490, 52, 405, 22, 15, 86.53, 4.49, 545, 2.5, 16),

    -- Quarterly retention
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', 'quarterly', DATE_TRUNC('quarter', CURRENT_DATE)::date, (DATE_TRUNC('quarter', CURRENT_DATE) + INTERVAL '3 months' - INTERVAL '1 day')::date, 420, 180, 520, 65, 35, 78.50, 9.76, 1650, 3.2, 22)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 28. KPI SNAPSHOTS
-- ============================================================================

INSERT INTO kpi_snapshots (snapshot_id, store_id, snapshot_date, daily_revenue, daily_sessions, daily_avg_ticket, wtd_revenue, wtd_sessions, mtd_revenue, mtd_sessions, ytd_revenue, ytd_sessions, active_clients_30d, new_clients_30d, retention_rate_30d, top_performer_id, top_performer_revenue, avg_staff_revenue)
VALUES
    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '1 day',
     32500, 42, 774,
     185000, 238,
     720000, 920,
     2850000, 3650,
     485, 52, 85.20,
     'e1000000-0000-0000-0000-000000000001', 145000, 95000),

    (gen_random_uuid(), 's1000000-0000-0000-0000-000000000002', CURRENT_DATE - INTERVAL '1 day',
     24500, 32, 766,
     142000, 185,
     545000, 710,
     2150000, 2820,
     380, 45, 82.50,
     'e1000000-0000-0000-0000-000000000009', 125000, 85000)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 29. RECURRING APPOINTMENTS
-- ============================================================================

INSERT INTO recurring_series (series_id, store_id, customer_name, customer_phone, customer_email, preferred_staff_id, recurrence_type, recurrence_interval, recurrence_days_of_week, start_date, appointment_time, duration_minutes, end_type, services, estimated_amount, status, auto_create_days_ahead)
VALUES
    -- Weekly haircut client
    ('rs100000-0000-0000-0000-000000000001', 's1000000-0000-0000-0000-000000000001', 'Arun Kumar', '9847123456', 'arun.kumar@gmail.com', 'e1000000-0000-0000-0000-000000000001', 'weekly', 1, '["saturday"]'::jsonb, CURRENT_DATE - INTERVAL '60 days', '10:00', 45, 'never', '[{"name": "Hair Cut (Men)", "price": 150}, {"name": "Beard Trim & Shape", "price": 80}]'::jsonb, 230, 'active', 30),

    -- Biweekly spa client
    ('rs100000-0000-0000-0000-000000000002', 's1000000-0000-0000-0000-000000000001', 'Kiran Prasad', '9746123890', 'kiran.prasad@gmail.com', 'e1000000-0000-0000-0000-000000000006', 'biweekly', 2, '["friday"]'::jsonb, CURRENT_DATE - INTERVAL '45 days', '17:00', 90, 'never', '[{"name": "Full Body Massage", "price": 1200}, {"name": "Facial", "price": 300}]'::jsonb, 1500, 'active', 30),

    -- Monthly color client
    ('rs100000-0000-0000-0000-000000000003', 's1000000-0000-0000-0000-000000000001', 'Priya Menon', '9562345678', 'priya.menon@gmail.com', 'e1000000-0000-0000-0000-000000000002', 'monthly', 1, NULL, CURRENT_DATE - INTERVAL '90 days', '14:00', 90, 'after_occurrences', '[{"name": "Hair Color", "price": 500}, {"name": "Hair Wash & Conditioning", "price": 100}]'::jsonb, 600, 'active', 45),

    -- Paused series
    ('rs100000-0000-0000-0000-000000000004', 's1000000-0000-0000-0000-000000000001', 'Mohammed Ashraf', '9895432167', 'ashraf.m@gmail.com', NULL, 'weekly', 1, '["monday"]'::jsonb, CURRENT_DATE - INTERVAL '120 days', '09:30', 30, 'never', '[{"name": "Hair Cut (Men)", "price": 150}]'::jsonb, 150, 'paused', 30)
ON CONFLICT DO NOTHING;

-- Update max_occurrences for monthly client
UPDATE recurring_series SET max_occurrences = 12, day_of_month = 15 WHERE series_id = 'rs100000-0000-0000-0000-000000000003';

-- ============================================================================
-- 30. RECURRING EXCEPTIONS
-- ============================================================================

INSERT INTO recurring_exceptions (exception_id, series_id, exception_date, exception_type, reason, created_by)
VALUES
    -- Arun skipped one week for travel
    (gen_random_uuid(), 'rs100000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '14 days', 'skip', 'Customer travelling', 'e1000000-0000-0000-0000-000000000007'),

    -- Kiran rescheduled
    (gen_random_uuid(), 'rs100000-0000-0000-0000-000000000002', CURRENT_DATE - INTERVAL '7 days', 'modify', 'Client requested reschedule', 'e1000000-0000-0000-0000-000000000007')
ON CONFLICT DO NOTHING;

-- Update the modified exception with new time
UPDATE recurring_exceptions SET new_date = (CURRENT_DATE - INTERVAL '6 days')::date, new_time = '18:30'
WHERE series_id = 'rs100000-0000-0000-0000-000000000002' AND exception_type = 'modify';

-- ============================================================================
-- 31. NOTIFICATION PREFERENCES
-- ============================================================================

INSERT INTO notification_preferences (preference_id, entity_type, entity_id, sms_enabled, email_enabled, reminder_1day, reminder_1hour, promotional)
VALUES
    -- Customer preferences
    (gen_random_uuid(), 'customer', '9847123456', TRUE, TRUE, TRUE, TRUE, TRUE),
    (gen_random_uuid(), 'customer', '9562345678', TRUE, TRUE, TRUE, FALSE, TRUE),
    (gen_random_uuid(), 'customer', '8943567890', TRUE, FALSE, TRUE, TRUE, FALSE),
    (gen_random_uuid(), 'customer', '9895432167', FALSE, FALSE, TRUE, FALSE, FALSE),
    (gen_random_uuid(), 'customer', '9746123890', TRUE, TRUE, TRUE, TRUE, TRUE),

    -- Staff preferences
    (gen_random_uuid(), 'staff', 'e1000000-0000-0000-0000-000000000001', TRUE, TRUE, TRUE, TRUE, FALSE),
    (gen_random_uuid(), 'staff', 'e1000000-0000-0000-0000-000000000002', TRUE, TRUE, TRUE, TRUE, FALSE)
ON CONFLICT (entity_type, entity_id) DO NOTHING;

-- ============================================================================
-- 32. SCHEDULED NOTIFICATIONS
-- ============================================================================

INSERT INTO scheduled_notifications (schedule_id, business_id, entity_type, entity_id, notification_type, template_code, recipient_phone, variables, scheduled_for, status)
VALUES
    -- Upcoming appointment reminders
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-001', 'sms', 'reminder_1day', '9847123456', '{"customerName": "Arun Kumar", "storeName": "SaloniG MG Road", "date": "Tomorrow", "time": "10:00 AM"}'::jsonb, CURRENT_TIMESTAMP + INTERVAL '1 day', 'pending'),
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-002', 'sms', 'reminder_1hour', '9562345678', '{"customerName": "Priya Menon", "storeName": "SaloniG MG Road", "time": "2:00 PM"}'::jsonb, CURRENT_TIMESTAMP + INTERVAL '23 hours', 'pending'),

    -- Follow-up for at-risk customer
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'customer', 'cp100000-0000-0000-0000-000000000012', 'sms', 'noshow_followup', '8943123456', '{"customerName": "Sreekanth Pillai", "storeName": "SaloniG MG Road", "storePhone": "0484-2351234"}'::jsonb, CURRENT_TIMESTAMP + INTERVAL '2 hours', 'pending')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 33. NOTIFICATION LOGS (Recent history)
-- ============================================================================

INSERT INTO notification_logs (log_id, business_id, entity_type, entity_id, notification_type, template_code, recipient_name, recipient_phone, message_body, status, provider, sent_at, delivered_at)
VALUES
    -- Successful deliveries
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-past-001', 'sms', 'appointment_confirmation', 'Arun Kumar', '9847123456', 'Hi Arun Kumar, your appointment at SaloniG MG Road is confirmed for Saturday at 10:00 AM. See you soon!', 'delivered', 'msg91', CURRENT_TIMESTAMP - INTERVAL '3 days', CURRENT_TIMESTAMP - INTERVAL '3 days' + INTERVAL '5 seconds'),
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-past-001', 'sms', 'reminder_1day', 'Arun Kumar', '9847123456', 'Reminder: Your appointment at SaloniG MG Road is tomorrow at 10:00 AM. Reply CANCEL to cancel.', 'delivered', 'msg91', CURRENT_TIMESTAMP - INTERVAL '4 days', CURRENT_TIMESTAMP - INTERVAL '4 days' + INTERVAL '3 seconds'),

    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-past-002', 'sms', 'appointment_confirmation', 'Priya Menon', '9562345678', 'Hi Priya Menon, your appointment at SaloniG MG Road is confirmed for Friday at 2:00 PM. See you soon!', 'delivered', 'msg91', CURRENT_TIMESTAMP - INTERVAL '7 days', CURRENT_TIMESTAMP - INTERVAL '7 days' + INTERVAL '4 seconds'),

    -- Failed delivery
    (gen_random_uuid(), 'b1000000-0000-0000-0000-000000000001', 'appointment', 'apt-past-003', 'sms', 'reminder_1hour', 'Invalid Number', '0000000000', 'Test message', 'failed', 'msg91', CURRENT_TIMESTAMP - INTERVAL '10 days', NULL)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- VERIFICATION QUERIES (Optional - run to verify data)
-- ============================================================================

-- Uncomment to verify counts
/*
SELECT 'business_entities' as table_name, COUNT(*) as count FROM business_entities
UNION ALL SELECT 'stores', COUNT(*) FROM stores
UNION ALL SELECT 'staff', COUNT(*) FROM staff
UNION ALL SELECT 'client_profiles', COUNT(*) FROM client_profiles
UNION ALL SELECT 'client_tags', COUNT(*) FROM client_tags
UNION ALL SELECT 'client_notes', COUNT(*) FROM client_notes
UNION ALL SELECT 'service_photos', COUNT(*) FROM service_photos
UNION ALL SELECT 'client_visit_history', COUNT(*) FROM client_visit_history
UNION ALL SELECT 'commission_rules', COUNT(*) FROM commission_rules
UNION ALL SELECT 'commission_entries', COUNT(*) FROM commission_entries
UNION ALL SELECT 'commission_payouts', COUNT(*) FROM commission_payouts
UNION ALL SELECT 'shift_templates', COUNT(*) FROM shift_templates
UNION ALL SELECT 'staff_shifts', COUNT(*) FROM staff_shifts
UNION ALL SELECT 'coverage_requirements', COUNT(*) FROM coverage_requirements
UNION ALL SELECT 'staff_availability', COUNT(*) FROM staff_availability
UNION ALL SELECT 'leave_requests', COUNT(*) FROM leave_requests
UNION ALL SELECT 'leave_balances', COUNT(*) FROM leave_balances
UNION ALL SELECT 'location_tracking_config', COUNT(*) FROM location_tracking_config
UNION ALL SELECT 'store_opening_duties', COUNT(*) FROM store_opening_duties
UNION ALL SELECT 'employee_tracking_sessions', COUNT(*) FROM employee_tracking_sessions
UNION ALL SELECT 'geofence_violations', COUNT(*) FROM geofence_violations
UNION ALL SELECT 'daily_store_stats', COUNT(*) FROM daily_store_stats
UNION ALL SELECT 'daily_staff_stats', COUNT(*) FROM daily_staff_stats
UNION ALL SELECT 'service_analytics', COUNT(*) FROM service_analytics
UNION ALL SELECT 'client_retention_stats', COUNT(*) FROM client_retention_stats
UNION ALL SELECT 'kpi_snapshots', COUNT(*) FROM kpi_snapshots
UNION ALL SELECT 'recurring_series', COUNT(*) FROM recurring_series
UNION ALL SELECT 'recurring_exceptions', COUNT(*) FROM recurring_exceptions
UNION ALL SELECT 'notification_preferences', COUNT(*) FROM notification_preferences
UNION ALL SELECT 'scheduled_notifications', COUNT(*) FROM scheduled_notifications
UNION ALL SELECT 'notification_logs', COUNT(*) FROM notification_logs
ORDER BY table_name;
*/

-- ============================================================================
-- END OF SEED DATA
-- ============================================================================
