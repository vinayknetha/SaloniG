-- ============================================================================
-- SALONI G - COMPREHENSIVE SEED DATA
-- Professional Barber & Salon Management System
-- ============================================================================
-- This seed file populates all features with realistic sample data
-- Aligned with actual production database schema
-- ============================================================================

-- ============================================================================
-- 1. BUSINESS ENTITIES
-- ============================================================================

INSERT INTO business_entities (business_id, business_name, trading_name, business_type, industry_type, registered_address_line1, registered_city, registered_state, registered_pincode, registered_country, primary_email, primary_phone, status, created_at)
VALUES
    ('b1000001-0000-0000-0000-000000000001', 'SaloniG Professional Pvt Ltd', 'SaloniG', 'pvt_ltd', 'unisex_salon', '42, MG Road', 'Kochi', 'Kerala', '682016', 'India', 'admin@salonig.com', '9847000000', 'active', CURRENT_TIMESTAMP - INTERVAL '1 year'),
    ('b1000002-0000-0000-0000-000000000002', 'Urban Cuts Chain Pvt Ltd', 'Urban Cuts', 'pvt_ltd', 'barbershop', 'Statue Junction', 'Thiruvananthapuram', 'Kerala', '695001', 'India', 'contact@urbancuts.in', '9746000000', 'active', CURRENT_TIMESTAMP - INTERVAL '6 months')
ON CONFLICT (business_id) DO NOTHING;

-- ============================================================================
-- 2. STORES
-- ============================================================================

INSERT INTO stores (store_id, business_id, store_code, store_name, address_line1, city, state, pincode, store_phone, is_active, geofence_radius_meters, accepts_walkins, accepts_online_booking, status)
VALUES
    ('51000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', 'SG-MG01', 'SaloniG MG Road', '42, MG Road', 'Kochi', 'Kerala', '682016', '0484-2351234', TRUE, 100, TRUE, TRUE, 'active'),
    ('51000002-0000-0000-0000-000000000002', 'b1000001-0000-0000-0000-000000000001', 'SG-KK01', 'SaloniG Kakkanad', 'InfoPark Road, Kakkanad', 'Kochi', 'Kerala', '682030', '0484-2422345', TRUE, 150, TRUE, TRUE, 'active'),
    ('51000003-0000-0000-0000-000000000003', 'b1000001-0000-0000-0000-000000000001', 'SG-ED01', 'SaloniG Edappally', 'LuLu Mall Road, Edappally', 'Kochi', 'Kerala', '682024', '0484-2533456', TRUE, 100, TRUE, TRUE, 'active'),
    ('51000004-0000-0000-0000-000000000004', 'b1000002-0000-0000-0000-000000000002', 'UC-TV01', 'Urban Cuts Trivandrum', 'Statue Junction', 'Thiruvananthapuram', 'Kerala', '695001', '0471-2234567', TRUE, 100, TRUE, TRUE, 'active'),
    ('51000005-0000-0000-0000-000000000005', 'b1000002-0000-0000-0000-000000000002', 'UC-CL01', 'Urban Cuts Calicut', 'SM Street', 'Kozhikode', 'Kerala', '673001', '0495-2345678', TRUE, 100, TRUE, FALSE, 'active')
ON CONFLICT (store_id) DO NOTHING;

-- ============================================================================
-- 3. USERS (Required for staff foreign key)
-- ============================================================================

-- Note: password_hash is bcrypt hash of 'password123'
INSERT INTO users (user_id, email, phone, first_name, last_name, display_name, user_type, password_hash, status, created_at)
VALUES
    ('a1000001-0000-0000-0000-000000000001', 'vijayan@salonig.com', '9847123456', 'Vijayan', 'Nambiar', 'Vijayan Nambiar', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '2 years'),
    ('a1000002-0000-0000-0000-000000000002', 'anitha@salonig.com', '9562345678', 'Anitha', 'Krishnan', 'Anitha Krishnan', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '2 years'),
    ('a1000003-0000-0000-0000-000000000003', 'suresh@salonig.com', '8943567890', 'Suresh', 'Menon', 'Suresh Menon', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '18 months'),
    ('a1000004-0000-0000-0000-000000000004', 'fathima@salonig.com', '9447890123', 'Fathima', 'Beevi', 'Fathima Beevi', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '18 months'),
    ('a1000005-0000-0000-0000-000000000005', 'ramesh@salonig.com', '9895432167', 'Ramesh', 'Pillai', 'Ramesh Pillai', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '1 year'),
    ('a1000006-0000-0000-0000-000000000006', 'lakshmi@salonig.com', '9746123890', 'Lakshmi', 'Devi', 'Lakshmi Devi', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '15 months'),
    ('a1000007-0000-0000-0000-000000000007', 'priya.n@salonig.com', '9567890456', 'Priya', 'Nair', 'Priya Nair', 'receptionist', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '20 months'),
    ('a1000008-0000-0000-0000-000000000008', 'raghu@salonig.com', '8547321098', 'Raghunath', 'Nair', 'Raghunath Nair', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '6 months'),
    ('a1000009-0000-0000-0000-000000000009', 'arun.m@salonig.com', '9447654321', 'Arun', 'Mohan', 'Arun Mohan', 'manager', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '2 years'),
    ('a1000010-0000-0000-0000-000000000010', 'divya@salonig.com', '9562789012', 'Divya', 'Sharma', 'Divya Sharma', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '22 months'),
    ('a1000011-0000-0000-0000-000000000011', 'biju@urbancuts.in', '9895678901', 'Biju', 'Thomas', 'Biju Thomas', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '1 year'),
    ('a1000012-0000-0000-0000-000000000012', 'meera@urbancuts.in', '9746234567', 'Meera', 'Krishnan', 'Meera Krishnan', 'employee', '$2a$10$abcdefghijklmnopqrstuv.wxyz0123456789ABCDEFGHIJKLMNO', 'active', CURRENT_TIMESTAMP - INTERVAL '10 months')
ON CONFLICT (user_id) DO NOTHING;

-- ============================================================================
-- 4. STAFF MEMBERS
-- ============================================================================

INSERT INTO staff (staff_id, user_id, business_id, primary_store_id, employee_code, designation, department, employment_type, hire_date, skill_level, pay_type, base_salary, commission_enabled, commission_percentage, tip_eligible, status, is_deleted)
VALUES
    -- SaloniG MG Road Staff
    ('e1000000-0000-0000-0000-000000000001', 'a1000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-001', 'Senior Barber', 'hair', 'full_time', '2023-01-15', 'master', 'monthly', 35000, TRUE, 15.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000002', 'a1000002-0000-0000-0000-000000000002', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-002', 'Senior Stylist', 'beauty', 'full_time', '2023-03-20', 'expert', 'monthly', 32000, TRUE, 12.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000003', 'a1000003-0000-0000-0000-000000000003', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-003', 'Barber', 'hair', 'full_time', '2023-06-01', 'senior', 'monthly', 28000, TRUE, 10.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000004', 'a1000004-0000-0000-0000-000000000004', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-004', 'Beauty Specialist', 'beauty', 'full_time', '2023-07-15', 'senior', 'monthly', 26000, TRUE, 10.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000005', 'a1000005-0000-0000-0000-000000000005', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-005', 'Junior Barber', 'hair', 'full_time', '2024-01-10', 'mid', 'monthly', 22000, TRUE, 8.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000006', 'a1000006-0000-0000-0000-000000000006', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-006', 'Spa Therapist', 'spa', 'full_time', '2023-09-01', 'senior', 'monthly', 25000, TRUE, 10.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000007', 'a1000007-0000-0000-0000-000000000007', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-007', 'Receptionist', 'reception', 'full_time', '2023-05-01', 'mid', 'monthly', 20000, FALSE, 0, FALSE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000008', 'a1000008-0000-0000-0000-000000000008', 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'EMP-008', 'Trainee', 'hair', 'intern', '2024-06-01', 'trainee', 'monthly', 15000, FALSE, 5.0, TRUE, 'active', FALSE),

    -- SaloniG Kakkanad Staff
    ('e1000000-0000-0000-0000-000000000009', 'a1000009-0000-0000-0000-000000000009', 'b1000001-0000-0000-0000-000000000001', '51000002-0000-0000-0000-000000000002', 'EMP-009', 'Store Manager', 'management', 'full_time', '2022-08-15', 'expert', 'monthly', 45000, TRUE, 5.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000010', 'a1000010-0000-0000-0000-000000000010', 'b1000001-0000-0000-0000-000000000001', '51000002-0000-0000-0000-000000000002', 'EMP-010', 'Senior Stylist', 'beauty', 'full_time', '2023-02-01', 'expert', 'monthly', 34000, TRUE, 12.0, TRUE, 'active', FALSE),

    -- Urban Cuts Staff
    ('e1000000-0000-0000-0000-000000000011', 'a1000011-0000-0000-0000-000000000011', 'b1000002-0000-0000-0000-000000000002', '51000004-0000-0000-0000-000000000004', 'UC-001', 'Head Barber', 'hair', 'full_time', '2024-01-01', 'master', 'monthly', 38000, TRUE, 15.0, TRUE, 'active', FALSE),
    ('e1000000-0000-0000-0000-000000000012', 'a1000012-0000-0000-0000-000000000012', 'b1000002-0000-0000-0000-000000000002', '51000005-0000-0000-0000-000000000005', 'UC-002', 'Stylist', 'beauty', 'full_time', '2024-02-15', 'senior', 'monthly', 28000, TRUE, 10.0, TRUE, 'active', FALSE)
ON CONFLICT (staff_id) DO NOTHING;

-- ============================================================================
-- 5. SERVICES
-- ============================================================================

INSERT INTO services (service_id, business_id, service_code, service_name, service_description, base_price, duration_minutes, gender_applicable, status)
VALUES
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-001', 'Hair Cut (Men)', 'Standard men''s haircut with styling', 150, 30, 'male', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-002', 'Beard Trim & Shape', 'Beard trimming and shaping', 80, 20, 'male', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-003', 'Hair Wash & Conditioning', 'Hair wash with conditioner treatment', 100, 15, 'unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-004', 'Clean Shave', 'Traditional clean shave with hot towel', 60, 25, 'male', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-005', 'Hair Color', 'Full hair coloring service', 500, 60, 'unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-006', 'Facial', 'Deep cleansing facial treatment', 300, 30, 'unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-007', 'Head Massage', 'Relaxing head and scalp massage', 100, 15, 'unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-008', 'Hair Cut (Kids)', 'Children''s haircut', 100, 20, 'child_unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-009', 'Threading', 'Eyebrow and facial threading', 30, 10, 'female', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-010', 'Hair Straightening', 'Keratin hair straightening treatment', 1500, 90, 'unisex', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-011', 'Bridal Makeup', 'Complete bridal makeup package', 5000, 120, 'female', 'active'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', 'SVC-012', 'Full Body Massage', 'Full body relaxation massage', 1200, 60, 'unisex', 'active')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 6. COMMISSION RULES
-- ============================================================================

INSERT INTO commission_rules (rule_id, staff_id, store_id, rule_name, commission_type, base_percentage, tip_share_percentage, is_active, effective_from, priority)
VALUES
    -- Default store rules
    ('c1000001-0000-0000-0000-000000000001', NULL, '51000001-0000-0000-0000-000000000001', 'MG Road Default', 'percentage', 10.00, 100, TRUE, '2024-01-01', 0),
    ('c1000002-0000-0000-0000-000000000002', NULL, '51000002-0000-0000-0000-000000000002', 'Kakkanad Default', 'percentage', 10.00, 100, TRUE, '2024-01-01', 0),

    -- Senior staff higher commission
    ('c1000003-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000001', NULL, 'Vijayan Senior Rate', 'percentage', 15.00, 100, TRUE, '2024-01-01', 10),
    ('c1000004-0000-0000-0000-000000000004', 'e1000000-0000-0000-0000-000000000002', NULL, 'Anitha Senior Rate', 'percentage', 12.00, 100, TRUE, '2024-01-01', 10),

    -- Tiered commission for high performers
    ('c1000005-0000-0000-0000-000000000005', 'e1000000-0000-0000-0000-000000000009', NULL, 'Arun Manager Bonus', 'tiered', NULL, 100, TRUE, '2024-01-01', 10)
ON CONFLICT (rule_id) DO NOTHING;

-- Update tiered structure for manager
UPDATE commission_rules
SET tier_structure = '[{"min": 0, "max": 50000, "rate": 5}, {"min": 50001, "max": 100000, "rate": 7}, {"min": 100001, "max": null, "rate": 10}]'::jsonb
WHERE rule_id = 'c1000005-0000-0000-0000-000000000005';

-- ============================================================================
-- 7. COMMISSION ENTRIES (Last 30 days)
-- ============================================================================

INSERT INTO commission_entries (entry_id, staff_id, store_id, source_type, service_amount, tip_amount, commission_type, commission_rate, commission_amount, entry_date, status)
VALUES
    -- Vijayan's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'service_history', 4500, 350, 'percentage', 15.00, 675, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'service_history', 5200, 420, 'percentage', 15.00, 780, CURRENT_DATE - INTERVAL '2 days', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'service_history', 3800, 280, 'percentage', 15.00, 570, CURRENT_DATE - INTERVAL '3 days', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'service_history', 4100, 300, 'percentage', 15.00, 615, CURRENT_DATE - INTERVAL '4 days', 'pending'),

    -- Anitha's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'service_history', 6500, 500, 'percentage', 12.00, 780, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'service_history', 7200, 600, 'percentage', 12.00, 864, CURRENT_DATE - INTERVAL '2 days', 'approved'),

    -- Suresh's commissions
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'service_history', 3200, 200, 'percentage', 10.00, 320, CURRENT_DATE - INTERVAL '1 day', 'approved'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'service_history', 2800, 180, 'percentage', 10.00, 280, CURRENT_DATE - INTERVAL '2 days', 'pending'),

    -- Bonuses
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'bonus', 0, 0, 'flat', NULL, 2000, CURRENT_DATE - INTERVAL '15 days', 'paid'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'bonus', 0, 0, 'flat', NULL, 1500, CURRENT_DATE - INTERVAL '15 days', 'paid')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 8. COMMISSION PAYOUTS
-- ============================================================================

INSERT INTO commission_payouts (payout_id, staff_id, store_id, period_start, period_end, total_services, total_commission, total_tips, net_amount, payment_method, status, paid_at)
VALUES
    ('c2000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 45000, 6750, 3200, 9950, 'bank_transfer', 'paid', CURRENT_DATE - INTERVAL '14 days'),
    ('c2000002-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 52000, 6240, 4100, 10340, 'bank_transfer', 'paid', CURRENT_DATE - INTERVAL '14 days'),
    ('c2000003-0000-0000-0000-000000000003', 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE - INTERVAL '16 days', 28000, 2800, 1500, 4300, 'upi', 'paid', CURRENT_DATE - INTERVAL '14 days')
ON CONFLICT (payout_id) DO NOTHING;

-- ============================================================================
-- 9. STAFF AVAILABILITY
-- ============================================================================

INSERT INTO staff_availability (availability_id, staff_id, store_id, day_of_week, start_time, end_time, effective_from, status)
VALUES
    -- Vijayan - All weekdays except Tuesday
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'sunday', '08:30', '17:30', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'monday', '08:30', '17:30', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'wednesday', '08:30', '17:30', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'thursday', '08:30', '17:30', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'friday', '08:30', '17:30', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'saturday', '09:00', '20:00', '2024-01-01', 'active'),

    -- Anitha - Not available Monday and Tuesday
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'sunday', '09:00', '18:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'wednesday', '09:00', '18:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'thursday', '09:00', '18:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'friday', '09:00', '18:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'saturday', '09:00', '20:00', '2024-01-01', 'active'),

    -- Suresh - Evening shift preference
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'monday', '12:00', '21:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'wednesday', '12:00', '21:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'thursday', '12:00', '21:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'friday', '12:00', '21:00', '2024-01-01', 'active'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000003', '51000001-0000-0000-0000-000000000001', 'saturday', '12:00', '22:00', '2024-01-01', 'active')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 10. SERVICE HISTORY (Sample completed services)
-- ============================================================================

-- Insert sample service history for analytics
INSERT INTO service_history (id, client_id, client_name, client_phone, store_id, employee_id, employee_name, services, start_time, end_time, total_amount, tip_amount, payment_method, session_type)
SELECT
    'SH-' || d::text || '-' || s::text,
    'CL-' || s::text,
    'Client ' || s,
    '98471' || LPAD((23456 + s)::text, 5, '0'),
    CASE WHEN s % 3 = 0 THEN '51000002-0000-0000-0000-000000000002'::uuid ELSE '51000001-0000-0000-0000-000000000001'::uuid END,
    CASE
        WHEN s % 4 = 0 THEN 'e1000000-0000-0000-0000-000000000001'::uuid
        WHEN s % 4 = 1 THEN 'e1000000-0000-0000-0000-000000000002'::uuid
        WHEN s % 4 = 2 THEN 'e1000000-0000-0000-0000-000000000003'::uuid
        ELSE 'e1000000-0000-0000-0000-000000000004'::uuid
    END,
    CASE
        WHEN s % 4 = 0 THEN 'Vijayan Nambiar'
        WHEN s % 4 = 1 THEN 'Anitha Krishnan'
        WHEN s % 4 = 2 THEN 'Suresh Menon'
        ELSE 'Fathima Beevi'
    END,
    '[{"name": "Hair Cut (Men)", "price": 150}]'::jsonb,
    (CURRENT_DATE - (d || ' days')::interval)::timestamp + ((9 + s % 10) || ' hours')::interval,
    (CURRENT_DATE - (d || ' days')::interval)::timestamp + ((9 + s % 10 + 1) || ' hours')::interval,
    150 + (s % 5) * 50,
    20 + (s % 4) * 10,
    CASE WHEN s % 3 = 0 THEN 'CASH' WHEN s % 3 = 1 THEN 'UPI' ELSE 'ONLINE' END,
    CASE WHEN s % 2 = 0 THEN 'WALK_IN' ELSE 'ONLINE_BOOKING' END
FROM generate_series(1, 30) d
CROSS JOIN generate_series(1, 5) s
WHERE EXTRACT(DOW FROM CURRENT_DATE - (d || ' days')::interval) != 2  -- Skip Tuesdays
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 11. APPOINTMENTS (Future appointments)
-- ============================================================================

INSERT INTO appointments (appointment_id, business_id, store_id, preferred_staff_id, appointment_number, booking_source, customer_name, customer_phone, customer_email, appointment_date, appointment_start_time, appointment_end_time, total_duration_minutes, estimated_amount, customer_notes, status, created_at)
VALUES
    -- Today's appointments
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'APT-001', 'online_website', 'Arun Kumar', '9847123456', 'arun@gmail.com', CURRENT_DATE, '10:00', '10:45', 45, 230, 'Regular customer - VIP', 'confirmed', CURRENT_TIMESTAMP - INTERVAL '2 days'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'APT-002', 'phone_inbound', 'Priya Menon', '9562345678', 'priya@gmail.com', CURRENT_DATE, '14:00', '15:30', 90, 600, 'Ammonia-free products only', 'confirmed', CURRENT_TIMESTAMP - INTERVAL '3 days'),

    -- Tomorrow's appointments
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'APT-003', 'walk_in_advance', 'Rajesh Nair', '8943567890', 'rajesh@yahoo.com', CURRENT_DATE + INTERVAL '1 day', '11:00', '12:00', 60, 310, NULL, 'confirmed', CURRENT_TIMESTAMP - INTERVAL '1 day'),
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000006', 'APT-004', 'online_mobile_app', 'Kiran Prasad', '9746123890', 'kiran@gmail.com', CURRENT_DATE + INTERVAL '1 day', '17:00', '18:30', 90, 1500, 'Corporate client - quiet environment', 'confirmed', CURRENT_TIMESTAMP),

    -- Next week appointments
    (gen_random_uuid(), 'b1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'APT-005', 'whatsapp', 'Lakshmi Warrier', '9567890456', 'lakshmi@gmail.com', CURRENT_DATE + INTERVAL '5 days', '10:00', '11:30', 90, 1500, 'Henna products only - allergic to synthetic dyes', 'pending', CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'b1000002-0000-0000-0000-000000000002', '51000002-0000-0000-0000-000000000002', 'e1000000-0000-0000-0000-000000000009', 'APT-006', 'phone_inbound', 'Mohammed Ashraf', '9895432167', 'ashraf@gmail.com', CURRENT_DATE + INTERVAL '7 days', '09:30', '10:00', 30, 150, NULL, 'pending', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 12. EMPLOYEE CLOCK RECORDS (Recent attendance)
-- ============================================================================

INSERT INTO employee_clock_records (clock_id, staff_id, store_id, business_id, clock_date, clock_in_time, clock_out_time, actual_hours, clock_in_method, clock_out_method, status)
SELECT
    gen_random_uuid(),
    staff_id,
    store_id,
    'b1000001-0000-0000-0000-000000000001'::uuid,
    (CURRENT_DATE - (d || ' days')::interval)::date,
    (CURRENT_DATE - (d || ' days')::interval)::timestamp + '09:00'::interval,
    (CURRENT_DATE - (d || ' days')::interval)::timestamp + '18:00'::interval,
    9.0,
    'app',
    'app',
    'clocked_out'
FROM (
    SELECT 'e1000000-0000-0000-0000-000000000001'::uuid as staff_id, '51000001-0000-0000-0000-000000000001'::uuid as store_id
    UNION ALL SELECT 'e1000000-0000-0000-0000-000000000002'::uuid, '51000001-0000-0000-0000-000000000001'::uuid
    UNION ALL SELECT 'e1000000-0000-0000-0000-000000000003'::uuid, '51000001-0000-0000-0000-000000000001'::uuid
) staff
CROSS JOIN generate_series(1, 7) d
WHERE EXTRACT(DOW FROM CURRENT_DATE - (d || ' days')::interval) NOT IN (2)  -- Skip Tuesday
ON CONFLICT DO NOTHING;

-- Today's clock-ins (active)
INSERT INTO employee_clock_records (clock_id, staff_id, store_id, business_id, clock_date, clock_in_time, clock_in_method, status)
VALUES
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', CURRENT_DATE, CURRENT_TIMESTAMP - INTERVAL '4 hours', 'app', 'clocked_in'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000002', '51000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', CURRENT_DATE, CURRENT_TIMESTAMP - INTERVAL '3 hours', 'app', 'clocked_in'),
    (gen_random_uuid(), 'e1000000-0000-0000-0000-000000000007', '51000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', CURRENT_DATE, CURRENT_TIMESTAMP - INTERVAL '4 hours', 'app', 'clocked_in')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 13. GALLA (Cash Drawer) RECORDS
-- ============================================================================

-- First create registers
INSERT INTO galla_registers (register_id, store_id, business_id, register_name, register_code, current_balance, status)
VALUES
    ('d1000001-0000-0000-0000-000000000001', '51000001-0000-0000-0000-000000000001', 'b1000001-0000-0000-0000-000000000001', 'Main Register', 'REG-MG01', 5000, 'active'),
    ('d1000002-0000-0000-0000-000000000002', '51000002-0000-0000-0000-000000000002', 'b1000001-0000-0000-0000-000000000001', 'Kakkanad Register', 'REG-KK01', 5000, 'active')
ON CONFLICT DO NOTHING;

-- Daily galla records (completed days)
INSERT INTO galla_daily_records (daily_record_id, register_id, store_id, business_id, record_date, opening_balance, closing_balance, total_cash_in, total_cash_out, opened_by, closed_by, status)
SELECT
    gen_random_uuid(),
    'd1000001-0000-0000-0000-000000000001'::uuid,
    '51000001-0000-0000-0000-000000000001'::uuid,
    'b1000001-0000-0000-0000-000000000001'::uuid,
    (CURRENT_DATE - (d || ' days')::interval)::date,
    5000,
    5000 + (2000 + d * 100),
    8000 + d * 200,
    6000 + d * 100,
    'a1000007-0000-0000-0000-000000000007'::uuid,
    'a1000007-0000-0000-0000-000000000007'::uuid,
    'closed'
FROM generate_series(1, 7) d
WHERE EXTRACT(DOW FROM CURRENT_DATE - (d || ' days')::interval) != 2
ON CONFLICT DO NOTHING;

-- Today's open galla
INSERT INTO galla_daily_records (daily_record_id, register_id, store_id, business_id, record_date, opening_balance, total_cash_in, total_cash_out, opened_by, status)
VALUES
    (gen_random_uuid(), 'd1000001-0000-0000-0000-000000000001'::uuid, '51000001-0000-0000-0000-000000000001'::uuid, 'b1000001-0000-0000-0000-000000000001'::uuid, CURRENT_DATE, 5000, 3500, 800, 'a1000007-0000-0000-0000-000000000007'::uuid, 'active')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 14. CASH REQUESTS
-- ============================================================================

INSERT INTO cash_requests (id, requester_id, requester_name, requester_role, store_id, amount, reason, status, request_date, processed_by, processed_at)
VALUES
    -- Approved requests
    ('CR-001', 'e1000000-0000-0000-0000-000000000001'::uuid, 'Vijayan Nambiar', 'Senior Barber', '51000001-0000-0000-0000-000000000001'::uuid, 5000, 'Advance for medical expenses', 'approved', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '10 days')::bigint * 1000, 'e1000000-0000-0000-0000-000000000009'::uuid, EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '9 days')::bigint * 1000),
    ('CR-002', 'e1000000-0000-0000-0000-000000000003'::uuid, 'Suresh Menon', 'Barber', '51000001-0000-0000-0000-000000000001'::uuid, 2000, 'Emergency advance', 'approved', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '5 days')::bigint * 1000, 'e1000000-0000-0000-0000-000000000009'::uuid, EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '5 days')::bigint * 1000),

    -- Pending request
    ('CR-003', 'e1000000-0000-0000-0000-000000000005'::uuid, 'Ramesh Pillai', 'Junior Barber', '51000001-0000-0000-0000-000000000001'::uuid, 3000, 'Festival advance', 'pending', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '1 day')::bigint * 1000, NULL, NULL),

    -- Rejected request
    ('CR-004', 'e1000000-0000-0000-0000-000000000008'::uuid, 'Raghunath Nair', 'Trainee', '51000001-0000-0000-0000-000000000001'::uuid, 10000, 'Large advance request', 'rejected', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '7 days')::bigint * 1000, 'e1000000-0000-0000-0000-000000000009'::uuid, EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - INTERVAL '6 days')::bigint * 1000)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 15. BOOKING ANALYTICS (Daily aggregates)
-- ============================================================================

INSERT INTO booking_analytics_daily (analytics_id, business_id, store_id, analytics_date, total_appointments, completed_appointments, cancelled_appointments, no_show_appointments, walk_in_advance_bookings, online_bookings, phone_bookings, actual_revenue, new_customers, returning_customers, created_at)
SELECT
    gen_random_uuid(),
    'b1000001-0000-0000-0000-000000000001'::uuid,
    '51000001-0000-0000-0000-000000000001'::uuid,
    (CURRENT_DATE - (d || ' days')::interval)::date,
    20 + (random() * 15)::int,
    15 + (random() * 12)::int,
    1 + (random() * 3)::int,
    (random() * 2)::int,
    10 + (random() * 8)::int,
    5 + (random() * 5)::int,
    2 + (random() * 3)::int,
    15000 + (random() * 10000)::int,
    3 + (random() * 5)::int,
    12 + (random() * 10)::int,
    CURRENT_TIMESTAMP
FROM generate_series(1, 30) d
WHERE EXTRACT(DOW FROM CURRENT_DATE - (d || ' days')::interval) != 2
ON CONFLICT DO NOTHING;

-- ============================================================================
-- VERIFICATION QUERIES (Optional - run to verify data)
-- ============================================================================

-- Uncomment to verify counts
/*
SELECT 'business_entities' as table_name, COUNT(*) as count FROM business_entities
UNION ALL SELECT 'stores', COUNT(*) FROM stores
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'staff', COUNT(*) FROM staff
UNION ALL SELECT 'services', COUNT(*) FROM services
UNION ALL SELECT 'commission_rules', COUNT(*) FROM commission_rules
UNION ALL SELECT 'commission_entries', COUNT(*) FROM commission_entries
UNION ALL SELECT 'commission_payouts', COUNT(*) FROM commission_payouts
UNION ALL SELECT 'staff_availability', COUNT(*) FROM staff_availability
UNION ALL SELECT 'service_history', COUNT(*) FROM service_history
UNION ALL SELECT 'appointments', COUNT(*) FROM appointments
UNION ALL SELECT 'employee_clock_records', COUNT(*) FROM employee_clock_records
UNION ALL SELECT 'galla_daily_records', COUNT(*) FROM galla_daily_records
UNION ALL SELECT 'cash_requests', COUNT(*) FROM cash_requests
UNION ALL SELECT 'booking_analytics_daily', COUNT(*) FROM booking_analytics_daily
ORDER BY table_name;
*/

-- ============================================================================
-- END OF SEED DATA
-- ============================================================================
