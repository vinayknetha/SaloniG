-- ============================================================================
-- BASE SCHEMA - Part 1
-- Core tables for the Salon Management System
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. BUSINESS ENTITIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS business_entities (
    business_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name VARCHAR(255) NOT NULL,
    trading_name VARCHAR(255),
    business_type VARCHAR(50) DEFAULT 'pvt_ltd',
    registration_number VARCHAR(100),
    incorporation_date DATE,
    gstin VARCHAR(15),
    pan_number VARCHAR(10),
    registered_address_line1 VARCHAR(255),
    registered_address_line2 VARCHAR(255),
    registered_city VARCHAR(100),
    registered_state VARCHAR(100),
    registered_pincode VARCHAR(10),
    registered_country VARCHAR(100) DEFAULT 'India',
    primary_email VARCHAR(255),
    primary_phone VARCHAR(20),
    secondary_phone VARCHAR(20),
    website_url VARCHAR(500),
    industry_type VARCHAR(50) DEFAULT 'salon',
    logo_url TEXT,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_business_entities_status ON business_entities(status);

-- ============================================================================
-- 2. USERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20),
    password_hash VARCHAR(255),
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100),
    display_name VARCHAR(150),
    date_of_birth DATE,
    gender VARCHAR(20),
    profile_photo_url TEXT,
    user_type VARCHAR(50) NOT NULL DEFAULT 'employee',
    preferred_language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    is_email_verified BOOLEAN DEFAULT FALSE,
    is_phone_verified BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP,
    login_count INTEGER DEFAULT 0,
    failed_login_attempts INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_business_id ON users(business_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

-- ============================================================================
-- 3. STORES
-- ============================================================================
CREATE TABLE IF NOT EXISTS stores (
    store_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id) ON DELETE CASCADE,
    store_code VARCHAR(20) NOT NULL,
    store_name VARCHAR(255) NOT NULL,
    store_type VARCHAR(50) DEFAULT 'branch',
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    landmark VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    country VARCHAR(100) DEFAULT 'India',
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    geofence_radius_meters INTEGER DEFAULT 100,
    store_email VARCHAR(255),
    store_phone VARCHAR(20),
    alternate_phone VARCHAR(20),
    whatsapp_number VARCHAR(20),
    operating_hours JSONB DEFAULT '{}',
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    total_chairs INTEGER DEFAULT 1,
    manager_id UUID REFERENCES users(user_id),
    is_active BOOLEAN DEFAULT TRUE,
    accepts_walkins BOOLEAN DEFAULT TRUE,
    accepts_online_booking BOOLEAN DEFAULT TRUE,
    operational_status VARCHAR(50) DEFAULT 'closed',
    last_opened_at TIMESTAMP,
    last_opened_by UUID,
    last_closed_at TIMESTAMP,
    last_closed_by UUID,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_store_code_business UNIQUE (business_id, store_code)
);

CREATE INDEX IF NOT EXISTS idx_stores_business_id ON stores(business_id);
CREATE INDEX IF NOT EXISTS idx_stores_city ON stores(city);
CREATE INDEX IF NOT EXISTS idx_stores_operational_status ON stores(operational_status);
CREATE INDEX IF NOT EXISTS idx_stores_status ON stores(status);

-- ============================================================================
-- 4. STAFF
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff (
    staff_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    primary_store_id UUID REFERENCES stores(store_id),
    employee_code VARCHAR(50) NOT NULL,
    designation VARCHAR(100),
    department VARCHAR(50) DEFAULT 'other',
    employment_type VARCHAR(50) NOT NULL DEFAULT 'full_time',
    hire_date DATE,
    confirmation_date DATE,
    probation_end_date DATE,
    termination_date DATE,
    termination_reason TEXT,
    reports_to UUID REFERENCES staff(staff_id),
    default_shift_start TIME,
    default_shift_end TIME,
    weekly_off_days JSONB DEFAULT '[]',
    specializations JSONB DEFAULT '[]',
    skill_level VARCHAR(50) DEFAULT 'junior',
    certifications JSONB DEFAULT '[]',
    pay_type VARCHAR(50) DEFAULT 'monthly',
    base_salary DECIMAL(12, 2) DEFAULT 0,
    hourly_rate DECIMAL(10, 2) DEFAULT 0,
    daily_rate DECIMAL(10, 2) DEFAULT 0,
    commission_enabled BOOLEAN DEFAULT FALSE,
    commission_percentage DECIMAL(5, 2) DEFAULT 0,
    commission_type VARCHAR(50) DEFAULT 'flat',
    tip_eligible BOOLEAN DEFAULT TRUE,
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(20),
    bank_ifsc_code VARCHAR(11),
    rating DECIMAL(3, 2) DEFAULT 0,
    total_reviews INTEGER DEFAULT 0,
    total_services_completed INTEGER DEFAULT 0,
    availability_status VARCHAR(50) DEFAULT 'off_duty',
    can_open_store BOOLEAN DEFAULT FALSE,
    can_close_store BOOLEAN DEFAULT FALSE,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_employee_code_business UNIQUE (business_id, employee_code)
);

CREATE INDEX IF NOT EXISTS idx_staff_user_id ON staff(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_business_id ON staff(business_id);
CREATE INDEX IF NOT EXISTS idx_staff_primary_store_id ON staff(primary_store_id);
CREATE INDEX IF NOT EXISTS idx_staff_status ON staff(status);
CREATE INDEX IF NOT EXISTS idx_staff_availability ON staff(availability_status);

-- ============================================================================
-- 5. SERVICES
-- ============================================================================
CREATE TABLE IF NOT EXISTS services (
    service_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    service_code VARCHAR(50) NOT NULL,
    service_name VARCHAR(200) NOT NULL,
    service_description TEXT,
    gender_applicable VARCHAR(50) DEFAULT 'unisex',
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    buffer_time_minutes INTEGER DEFAULT 0,
    base_price DECIMAL(10, 2) NOT NULL DEFAULT 0,
    member_price DECIMAL(10, 2),
    price_type VARCHAR(50) DEFAULT 'fixed',
    tax_inclusive BOOLEAN DEFAULT TRUE,
    tax_percentage DECIMAL(5, 2) DEFAULT 18.00,
    commission_percentage DECIMAL(5, 2),
    image_url TEXT,
    display_order INTEGER DEFAULT 0,
    is_online_bookable BOOLEAN DEFAULT TRUE,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_service_code_business UNIQUE (business_id, service_code)
);

CREATE INDEX IF NOT EXISTS idx_services_business_id ON services(business_id);
CREATE INDEX IF NOT EXISTS idx_services_status ON services(status);

-- ============================================================================
-- 6. EMPLOYEE CLOCK RECORDS
-- ============================================================================
CREATE TABLE IF NOT EXISTS employee_clock_records (
    clock_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    clock_date DATE NOT NULL,
    clock_in_time TIMESTAMP,
    clock_in_gps_lat DECIMAL(10, 8),
    clock_in_gps_lng DECIMAL(11, 8),
    clock_in_gps_accuracy DECIMAL(10, 2),
    clock_in_photo_url TEXT,
    clock_in_method VARCHAR(50) DEFAULT 'app',
    clock_in_within_geofence BOOLEAN,
    clock_in_notes TEXT,
    clock_out_time TIMESTAMP,
    clock_out_gps_lat DECIMAL(10, 8),
    clock_out_gps_lng DECIMAL(11, 8),
    clock_out_gps_accuracy DECIMAL(10, 2),
    clock_out_photo_url TEXT,
    clock_out_method VARCHAR(50) DEFAULT 'app',
    clock_out_within_geofence BOOLEAN,
    clock_out_notes TEXT,
    break_start_time TIMESTAMP,
    break_end_time TIMESTAMP,
    scheduled_hours DECIMAL(5, 2),
    actual_hours DECIMAL(5, 2),
    break_hours DECIMAL(5, 2) DEFAULT 0,
    overtime_hours DECIMAL(5, 2) DEFAULT 0,
    is_late BOOLEAN DEFAULT FALSE,
    late_minutes INTEGER DEFAULT 0,
    is_early_departure BOOLEAN DEFAULT FALSE,
    early_departure_minutes INTEGER DEFAULT 0,
    is_overtime BOOLEAN DEFAULT FALSE,
    approved_by UUID REFERENCES users(user_id),
    approved_at TIMESTAMP,
    status VARCHAR(50) DEFAULT 'clocked_in',
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_staff_clock_date UNIQUE (staff_id, clock_date, store_id)
);

CREATE INDEX IF NOT EXISTS idx_clock_records_staff ON employee_clock_records(staff_id);
CREATE INDEX IF NOT EXISTS idx_clock_records_store ON employee_clock_records(store_id);
CREATE INDEX IF NOT EXISTS idx_clock_records_date ON employee_clock_records(clock_date);
CREATE INDEX IF NOT EXISTS idx_clock_records_status ON employee_clock_records(status);

-- ============================================================================
-- 7. GALLA REGISTERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS galla_registers (
    register_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    register_name VARCHAR(100) NOT NULL,
    register_code VARCHAR(50),
    current_balance DECIMAL(12, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_galla_registers_store ON galla_registers(store_id);

-- ============================================================================
-- 8. GALLA DAILY RECORDS
-- ============================================================================
CREATE TABLE IF NOT EXISTS galla_daily_records (
    daily_record_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    register_id UUID REFERENCES galla_registers(register_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    record_date DATE NOT NULL,
    opening_balance DECIMAL(12, 2) NOT NULL DEFAULT 0,
    opening_time TIMESTAMP,
    opened_by UUID REFERENCES users(user_id),
    opening_notes TEXT,
    total_cash_in DECIMAL(12, 2) DEFAULT 0,
    total_cash_out DECIMAL(12, 2) DEFAULT 0,
    total_sales_cash DECIMAL(12, 2) DEFAULT 0,
    total_sales_card DECIMAL(12, 2) DEFAULT 0,
    total_sales_upi DECIMAL(12, 2) DEFAULT 0,
    total_tips_cash DECIMAL(10, 2) DEFAULT 0,
    total_expenses DECIMAL(12, 2) DEFAULT 0,
    expected_balance DECIMAL(12, 2) DEFAULT 0,
    actual_balance DECIMAL(12, 2),
    variance DECIMAL(12, 2) DEFAULT 0,
    variance_reason TEXT,
    closing_balance DECIMAL(12, 2),
    closing_time TIMESTAMP,
    closed_by UUID REFERENCES users(user_id),
    closing_notes TEXT,
    is_reconciled BOOLEAN DEFAULT FALSE,
    status VARCHAR(50) DEFAULT 'opened',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_galla_daily_store_date UNIQUE (store_id, record_date)
);

CREATE INDEX IF NOT EXISTS idx_galla_daily_store ON galla_daily_records(store_id);
CREATE INDEX IF NOT EXISTS idx_galla_daily_date ON galla_daily_records(record_date);
CREATE INDEX IF NOT EXISTS idx_galla_daily_status ON galla_daily_records(status);

-- ============================================================================
-- 9. SERVICE HISTORY
-- ============================================================================
CREATE TABLE IF NOT EXISTS service_history (
    id VARCHAR(100) PRIMARY KEY,
    client_id VARCHAR(100),
    client_name VARCHAR(200),
    client_phone VARCHAR(20),
    store_id UUID REFERENCES stores(store_id),
    employee_id UUID REFERENCES staff(staff_id),
    employee_name VARCHAR(200),
    services JSONB DEFAULT '[]',
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    total_amount DECIMAL(12, 2) DEFAULT 0,
    tip_amount DECIMAL(10, 2) DEFAULT 0,
    payment_method VARCHAR(50),
    session_type VARCHAR(50) DEFAULT 'WALK_IN',
    notes TEXT,
    rating INTEGER,
    feedback TEXT,
    status VARCHAR(50) DEFAULT 'completed',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_service_history_store ON service_history(store_id);
CREATE INDEX IF NOT EXISTS idx_service_history_employee ON service_history(employee_id);
CREATE INDEX IF NOT EXISTS idx_service_history_client_phone ON service_history(client_phone);
CREATE INDEX IF NOT EXISTS idx_service_history_start_time ON service_history(start_time);

-- ============================================================================
-- 10. APPOINTMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS appointments (
    appointment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    customer_id UUID REFERENCES users(user_id),
    preferred_staff_id UUID REFERENCES staff(staff_id),
    appointment_number VARCHAR(50),
    booking_source VARCHAR(50) DEFAULT 'walk_in',
    customer_name VARCHAR(200),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(255),
    customer_gender VARCHAR(20),
    appointment_date DATE NOT NULL,
    appointment_start_time TIME,
    appointment_end_time TIME,
    services JSONB DEFAULT '[]',
    total_duration_minutes INTEGER,
    estimated_amount DECIMAL(12, 2),
    actual_amount DECIMAL(12, 2),
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    tip_amount DECIMAL(10, 2) DEFAULT 0,
    customer_notes TEXT,
    staff_notes TEXT,
    status VARCHAR(50) DEFAULT 'pending',
    confirmed_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    cancellation_reason TEXT,
    completed_at TIMESTAMP,
    is_recurring BOOLEAN DEFAULT FALSE,
    recurrence_rule_id UUID,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_appointments_business ON appointments(business_id);
CREATE INDEX IF NOT EXISTS idx_appointments_store ON appointments(store_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_customer_phone ON appointments(customer_phone);

-- ============================================================================
-- 11. STAFF AVAILABILITY
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_availability (
    availability_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID REFERENCES stores(store_id),
    day_of_week VARCHAR(20) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_break BOOLEAN DEFAULT FALSE,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_staff_availability_staff ON staff_availability(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_availability_store ON staff_availability(store_id);
CREATE INDEX IF NOT EXISTS idx_staff_availability_day ON staff_availability(day_of_week);

-- ============================================================================
-- 12. CASH REQUESTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS cash_requests (
    id VARCHAR(100) PRIMARY KEY,
    requester_id UUID NOT NULL,
    requester_name VARCHAR(200),
    requester_role VARCHAR(100),
    store_id UUID REFERENCES stores(store_id),
    amount DECIMAL(12, 2) NOT NULL,
    reason TEXT,
    status VARCHAR(50) DEFAULT 'pending',
    request_date BIGINT,
    processed_by UUID,
    processed_at BIGINT,
    rejection_reason TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cash_requests_store ON cash_requests(store_id);
CREATE INDEX IF NOT EXISTS idx_cash_requests_requester ON cash_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_cash_requests_status ON cash_requests(status);

-- ============================================================================
-- 13. BOOKING ANALYTICS DAILY
-- ============================================================================
CREATE TABLE IF NOT EXISTS booking_analytics_daily (
    analytics_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    store_id UUID REFERENCES stores(store_id),
    analytics_date DATE NOT NULL,
    total_appointments INTEGER DEFAULT 0,
    completed_appointments INTEGER DEFAULT 0,
    cancelled_appointments INTEGER DEFAULT 0,
    no_show_appointments INTEGER DEFAULT 0,
    walk_in_advance_bookings INTEGER DEFAULT 0,
    online_bookings INTEGER DEFAULT 0,
    phone_bookings INTEGER DEFAULT 0,
    actual_revenue DECIMAL(12, 2) DEFAULT 0,
    estimated_revenue DECIMAL(12, 2) DEFAULT 0,
    new_customers INTEGER DEFAULT 0,
    returning_customers INTEGER DEFAULT 0,
    average_wait_time_minutes INTEGER DEFAULT 0,
    peak_hour_start TIME,
    peak_hour_end TIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_analytics_store_date UNIQUE (store_id, analytics_date)
);

CREATE INDEX IF NOT EXISTS idx_booking_analytics_store ON booking_analytics_daily(store_id);
CREATE INDEX IF NOT EXISTS idx_booking_analytics_date ON booking_analytics_daily(analytics_date);

-- ============================================================================
-- 14. STORE DAILY OPERATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS store_daily_operations (
    operation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    operation_date DATE NOT NULL,
    opened_at TIMESTAMP,
    opened_by UUID REFERENCES staff(staff_id),
    opening_cash DECIMAL(12, 2) DEFAULT 0,
    opening_notes TEXT,
    closed_at TIMESTAMP,
    closed_by UUID REFERENCES staff(staff_id),
    closing_cash DECIMAL(12, 2),
    closing_notes TEXT,
    closing_responsibility_accepted BOOLEAN DEFAULT FALSE,
    first_arrival_staff_id UUID REFERENCES staff(staff_id),
    first_arrival_time TIMESTAMP,
    auto_closed BOOLEAN DEFAULT FALSE,
    auto_closed_at TIMESTAMP,
    status VARCHAR(50) DEFAULT 'pending',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_store_operations_date UNIQUE (store_id, operation_date)
);

CREATE INDEX IF NOT EXISTS idx_store_operations_store ON store_daily_operations(store_id);
CREATE INDEX IF NOT EXISTS idx_store_operations_date ON store_daily_operations(operation_date);
CREATE INDEX IF NOT EXISTS idx_store_operations_status ON store_daily_operations(status);

-- ============================================================================
-- Timestamp update trigger function
-- ============================================================================
CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Note: Triggers are created in 002_additional_tables.sql after dropping existing ones

-- ============================================================================
-- END OF BASE SCHEMA PART 1
-- ============================================================================
