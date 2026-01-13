-- ============================================================================
-- BASE SCHEMA - Part 2
-- Additional supporting tables
-- ============================================================================

-- ============================================================================
-- 1. GALLA ENTRIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS galla_entries (
    entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    daily_record_id UUID REFERENCES galla_daily_records(daily_record_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    session_id VARCHAR(100),
    staff_id UUID REFERENCES staff(staff_id),
    entry_type VARCHAR(50) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    direction VARCHAR(10) NOT NULL,
    balance_before DECIMAL(12, 2),
    balance_after DECIMAL(12, 2),
    reference_type VARCHAR(50),
    reference_id VARCHAR(100),
    expense_category VARCHAR(100),
    description TEXT,
    notes TEXT,
    receipt_url TEXT,
    recorded_by UUID REFERENCES users(user_id),
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'approved',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_galla_entries_daily ON galla_entries(daily_record_id);
CREATE INDEX IF NOT EXISTS idx_galla_entries_store ON galla_entries(store_id);
CREATE INDEX IF NOT EXISTS idx_galla_entries_type ON galla_entries(entry_type);
CREATE INDEX IF NOT EXISTS idx_galla_entries_staff ON galla_entries(staff_id);
CREATE INDEX IF NOT EXISTS idx_galla_entries_date ON galla_entries(recorded_at);

-- ============================================================================
-- 2. EMPLOYEE ADVANCES
-- ============================================================================
CREATE TABLE IF NOT EXISTS employee_advances (
    advance_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    galla_entry_id UUID REFERENCES galla_entries(entry_id),
    advance_type VARCHAR(50) NOT NULL DEFAULT 'salary_advance',
    amount DECIMAL(12, 2) NOT NULL,
    advance_date DATE NOT NULL,
    reason TEXT,
    repayment_method VARCHAR(50) DEFAULT 'salary_deduction',
    repayment_start_date DATE,
    monthly_deduction DECIMAL(12, 2),
    total_installments INTEGER,
    amount_repaid DECIMAL(12, 2) DEFAULT 0,
    balance_remaining DECIMAL(12, 2),
    requested_by UUID REFERENCES users(user_id),
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by UUID REFERENCES users(user_id),
    approved_at TIMESTAMP,
    rejected_by UUID,
    rejection_reason TEXT,
    disbursed_by UUID REFERENCES users(user_id),
    disbursed_at TIMESTAMP,
    disbursement_method VARCHAR(50) DEFAULT 'cash',
    status VARCHAR(50) DEFAULT 'requested',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_advances_staff ON employee_advances(staff_id);
CREATE INDEX IF NOT EXISTS idx_advances_store ON employee_advances(store_id);
CREATE INDEX IF NOT EXISTS idx_advances_status ON employee_advances(status);
CREATE INDEX IF NOT EXISTS idx_advances_date ON employee_advances(advance_date);

-- ============================================================================
-- 3. PAYMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS payments (
    payment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id VARCHAR(100),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    customer_id UUID REFERENCES users(user_id),
    collected_by UUID REFERENCES users(user_id),
    payment_number VARCHAR(50),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    amount DECIMAL(12, 2) NOT NULL,
    tip_amount DECIMAL(10, 2) DEFAULT 0,
    total_amount DECIMAL(12, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    card_type VARCHAR(20),
    card_last_four VARCHAR(4),
    upi_id VARCHAR(100),
    transaction_id VARCHAR(100),
    status VARCHAR(50) DEFAULT 'completed',
    refund_amount DECIMAL(12, 2) DEFAULT 0,
    refund_reason TEXT,
    refunded_at TIMESTAMP,
    galla_entry_id UUID REFERENCES galla_entries(entry_id),
    receipt_number VARCHAR(50),
    notes TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_store ON payments(store_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_method ON payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- ============================================================================
-- 4. AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id UUID,
    user_email VARCHAR(255),
    user_name VARCHAR(200),
    user_role VARCHAR(50),
    business_id UUID,
    store_id UUID,
    session_id VARCHAR(100),
    action_type VARCHAR(50) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    entity_name VARCHAR(255),
    old_values JSONB,
    new_values JSONB,
    changed_fields TEXT[],
    description TEXT,
    ip_address VARCHAR(45),
    user_agent TEXT,
    device_type VARCHAR(50),
    status VARCHAR(50) DEFAULT 'success',
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(event_timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_business ON audit_logs(business_id);
CREATE INDEX IF NOT EXISTS idx_audit_store ON audit_logs(store_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

-- ============================================================================
-- 5. CLIENT PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS client_profiles (
    client_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    store_id UUID REFERENCES stores(store_id),
    phone VARCHAR(20) NOT NULL,
    name VARCHAR(200),
    email VARCHAR(255),
    gender VARCHAR(20),
    date_of_birth DATE,
    anniversary_date DATE,
    address TEXT,
    notes TEXT,
    preferences JSONB DEFAULT '{}',
    tags JSONB DEFAULT '[]',
    total_visits INTEGER DEFAULT 0,
    total_spent DECIMAL(12, 2) DEFAULT 0,
    last_visit_date DATE,
    loyalty_points INTEGER DEFAULT 0,
    membership_tier VARCHAR(50),
    is_vip BOOLEAN DEFAULT FALSE,
    referral_source VARCHAR(100),
    referred_by_phone VARCHAR(20),
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_client_profiles_phone ON client_profiles(phone);
CREATE INDEX IF NOT EXISTS idx_client_profiles_business ON client_profiles(business_id);
CREATE INDEX IF NOT EXISTS idx_client_profiles_store ON client_profiles(store_id);

-- ============================================================================
-- 6. RECURRING APPOINTMENT RULES
-- ============================================================================
CREATE TABLE IF NOT EXISTS recurring_appointment_rules (
    rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_entities(business_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    customer_phone VARCHAR(20) NOT NULL,
    customer_name VARCHAR(200),
    preferred_staff_id UUID REFERENCES staff(staff_id),
    services JSONB DEFAULT '[]',
    recurrence_type VARCHAR(50) NOT NULL DEFAULT 'weekly',
    recurrence_interval INTEGER DEFAULT 1,
    day_of_week VARCHAR(20),
    day_of_month INTEGER,
    preferred_time TIME,
    duration_minutes INTEGER,
    estimated_amount DECIMAL(12, 2),
    start_date DATE NOT NULL,
    end_date DATE,
    max_occurrences INTEGER,
    occurrences_created INTEGER DEFAULT 0,
    auto_confirm BOOLEAN DEFAULT FALSE,
    reminder_days_before INTEGER DEFAULT 1,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recurring_rules_store ON recurring_appointment_rules(store_id);
CREATE INDEX IF NOT EXISTS idx_recurring_rules_phone ON recurring_appointment_rules(customer_phone);
CREATE INDEX IF NOT EXISTS idx_recurring_rules_status ON recurring_appointment_rules(status);

-- ============================================================================
-- 7. EMPLOYEE LOCATION TRACKING
-- ============================================================================
CREATE TABLE IF NOT EXISTS employee_location_tracking (
    tracking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID REFERENCES stores(store_id),
    clock_record_id UUID REFERENCES employee_clock_records(clock_id),
    tracked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    accuracy DECIMAL(10, 2),
    altitude DECIMAL(10, 2),
    speed DECIMAL(10, 2),
    heading DECIMAL(10, 2),
    is_within_geofence BOOLEAN,
    distance_from_store DECIMAL(10, 2),
    tracking_source VARCHAR(50) DEFAULT 'app',
    battery_level INTEGER,
    network_type VARCHAR(50),
    is_anomaly BOOLEAN DEFAULT FALSE,
    anomaly_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_location_tracking_staff ON employee_location_tracking(staff_id);
CREATE INDEX IF NOT EXISTS idx_location_tracking_store ON employee_location_tracking(store_id);
CREATE INDEX IF NOT EXISTS idx_location_tracking_time ON employee_location_tracking(tracked_at);
CREATE INDEX IF NOT EXISTS idx_location_tracking_clock ON employee_location_tracking(clock_record_id);

-- ============================================================================
-- 8. TRACKING ANOMALIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS tracking_anomalies (
    anomaly_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID REFERENCES stores(store_id),
    clock_record_id UUID REFERENCES employee_clock_records(clock_id),
    tracking_id UUID REFERENCES employee_location_tracking(tracking_id),
    anomaly_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) DEFAULT 'medium',
    description TEXT,
    expected_value VARCHAR(100),
    actual_value VARCHAR(100),
    detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_by UUID REFERENCES users(user_id),
    reviewed_at TIMESTAMP,
    review_notes TEXT,
    status VARCHAR(50) DEFAULT 'pending',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_anomalies_staff ON tracking_anomalies(staff_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_store ON tracking_anomalies(store_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_type ON tracking_anomalies(anomaly_type);
CREATE INDEX IF NOT EXISTS idx_anomalies_status ON tracking_anomalies(status);

-- ============================================================================
-- 9. ROLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS roles (
    role_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES business_entities(business_id),
    role_code VARCHAR(50) NOT NULL,
    role_name VARCHAR(100) NOT NULL,
    role_description TEXT,
    role_type VARCHAR(50) DEFAULT 'custom',
    role_level INTEGER DEFAULT 100,
    permissions JSONB DEFAULT '[]',
    parent_role_id UUID REFERENCES roles(role_id),
    is_default BOOLEAN DEFAULT FALSE,
    is_assignable BOOLEAN DEFAULT TRUE,
    status VARCHAR(50) DEFAULT 'active',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_role_code_business UNIQUE (business_id, role_code)
);

CREATE INDEX IF NOT EXISTS idx_roles_business_id ON roles(business_id);
CREATE INDEX IF NOT EXISTS idx_roles_role_type ON roles(role_type);
CREATE INDEX IF NOT EXISTS idx_roles_status ON roles(status);

-- ============================================================================
-- 10. USER ROLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS user_roles (
    user_role_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id),
    role_id UUID NOT NULL REFERENCES roles(role_id),
    store_id UUID REFERENCES stores(store_id),
    assigned_by UUID REFERENCES users(user_id),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_role_store UNIQUE (user_id, role_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);

-- ============================================================================
-- 11. STAFF SERVICES (Many-to-many relationship)
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_services (
    staff_service_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    service_id UUID NOT NULL REFERENCES services(service_id),
    proficiency_level VARCHAR(50) DEFAULT 'standard',
    custom_commission_rate DECIMAL(5, 2),
    is_preferred BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_staff_service UNIQUE (staff_id, service_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_services_staff ON staff_services(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_services_service ON staff_services(service_id);

-- ============================================================================
-- 12. STORE SERVICES (Services available at specific stores)
-- ============================================================================
CREATE TABLE IF NOT EXISTS store_services (
    store_service_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    service_id UUID NOT NULL REFERENCES services(service_id),
    custom_price DECIMAL(10, 2),
    is_available BOOLEAN DEFAULT TRUE,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_store_service UNIQUE (store_id, service_id)
);

CREATE INDEX IF NOT EXISTS idx_store_services_store ON store_services(store_id);
CREATE INDEX IF NOT EXISTS idx_store_services_service ON store_services(service_id);

-- ============================================================================
-- 13. STAFF STORE ASSIGNMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_store_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    is_primary BOOLEAN DEFAULT FALSE,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_staff_store_assignment UNIQUE (staff_id, store_id, effective_from)
);

CREATE INDEX IF NOT EXISTS idx_staff_store_staff ON staff_store_assignments(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_store_store ON staff_store_assignments(store_id);

-- ============================================================================
-- DROP existing triggers if they exist and recreate them
-- ============================================================================
DROP TRIGGER IF EXISTS trg_business_entities_timestamp ON business_entities;
DROP TRIGGER IF EXISTS trg_users_timestamp ON users;
DROP TRIGGER IF EXISTS trg_stores_timestamp ON stores;
DROP TRIGGER IF EXISTS trg_staff_timestamp ON staff;
DROP TRIGGER IF EXISTS trg_services_timestamp ON services;

CREATE TRIGGER trg_business_entities_timestamp
    BEFORE UPDATE ON business_entities
    FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_users_timestamp
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_stores_timestamp
    BEFORE UPDATE ON stores
    FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_staff_timestamp
    BEFORE UPDATE ON staff
    FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_services_timestamp
    BEFORE UPDATE ON services
    FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

-- ============================================================================
-- END OF BASE SCHEMA PART 2
-- ============================================================================
