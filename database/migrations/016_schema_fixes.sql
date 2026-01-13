-- Migration: 016_schema_fixes.sql
-- Description: Add missing columns and tables required by server code
-- Date: 2026-01-13

-- ============================================================================
-- 1. STORES - Add missing columns
-- ============================================================================
ALTER TABLE stores
    ADD COLUMN IF NOT EXISTS manager_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS legacy_id VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_stores_legacy_id ON stores(legacy_id);

-- ============================================================================
-- 2. STAFF_STORE_ASSIGNMENTS - Add missing column
-- ============================================================================
ALTER TABLE staff_store_assignments
    ADD COLUMN IF NOT EXISTS assignment_type VARCHAR(50) DEFAULT 'secondary';

-- Drop old constraint and add new one that allows conflict resolution
ALTER TABLE staff_store_assignments DROP CONSTRAINT IF EXISTS uq_staff_store_assignment;
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_store_unique ON staff_store_assignments(staff_id, store_id);

-- ============================================================================
-- 3. SERVICE_HISTORY - Add missing columns
-- ============================================================================
ALTER TABLE service_history
    ADD COLUMN IF NOT EXISTS client_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS split_payments JSONB DEFAULT '[]';

-- ============================================================================
-- 4. APPOINTMENTS - Add missing columns
-- ============================================================================
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES staff(staff_id),
    ADD COLUMN IF NOT EXISTS confirmation_status VARCHAR(50) DEFAULT 'pending';

CREATE INDEX IF NOT EXISTS idx_appointments_assigned_staff ON appointments(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_appointments_confirmation_status ON appointments(confirmation_status);

-- ============================================================================
-- 5. STORE_DAILY_OPERATIONS - Add missing columns
-- ============================================================================
-- Add id column if it doesn't exist (needed for tracking records)
ALTER TABLE store_daily_operations
    ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();

-- Update existing rows that have NULL id
UPDATE store_daily_operations SET id = gen_random_uuid() WHERE id IS NULL;

-- Add other missing columns
ALTER TABLE store_daily_operations
    ADD COLUMN IF NOT EXISTS business_id UUID REFERENCES business_entities(business_id),
    ADD COLUMN IF NOT EXISTS total_cash_collected DECIMAL(12, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS opening_responsibility_accepted BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_store_daily_operations_id ON store_daily_operations(id);

-- ============================================================================
-- 6. CASH_OPS - New table for cash operations tracking
-- ============================================================================
CREATE TABLE IF NOT EXISTS cash_ops (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    store_id UUID NOT NULL REFERENCES stores(store_id),
    type VARCHAR(50) NOT NULL, -- 'cash_in', 'cash_out', 'expense', 'deposit', 'withdrawal'
    category VARCHAR(100), -- 'sales', 'tips', 'supplies', 'utilities', 'salary', etc.
    amount DECIMAL(12, 2) NOT NULL,
    description TEXT,
    reference_id VARCHAR(100), -- Reference to related record (session_id, advance_id, etc.)
    recorded_by UUID REFERENCES staff(staff_id),
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cash_ops_store ON cash_ops(store_id);
CREATE INDEX IF NOT EXISTS idx_cash_ops_date ON cash_ops(date);
CREATE INDEX IF NOT EXISTS idx_cash_ops_type ON cash_ops(type);

-- ============================================================================
-- 6. EMPLOYEE_BALANCES - New table for tracking employee advance balances
-- ============================================================================
CREATE TABLE IF NOT EXISTS employee_balances (
    balance_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    advance_balance DECIMAL(12, 2) DEFAULT 0, -- Total outstanding advances
    total_advances_taken DECIMAL(12, 2) DEFAULT 0, -- Lifetime advances taken
    total_advances_repaid DECIMAL(12, 2) DEFAULT 0, -- Lifetime advances repaid
    last_advance_date DATE,
    last_repayment_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_employee_balance UNIQUE (staff_id)
);

CREATE INDEX IF NOT EXISTS idx_employee_balances_staff ON employee_balances(staff_id);

-- ============================================================================
-- 7. Add trigger for employee_balances updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION update_employee_balances_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_employee_balances_updated ON employee_balances;
CREATE TRIGGER trigger_employee_balances_updated
    BEFORE UPDATE ON employee_balances
    FOR EACH ROW
    EXECUTE FUNCTION update_employee_balances_timestamp();

-- ============================================================================
-- Comments
-- ============================================================================
COMMENT ON TABLE cash_ops IS 'Tracks all cash operations (ins/outs) for stores';
COMMENT ON TABLE employee_balances IS 'Tracks running balance of employee advances';
COMMENT ON COLUMN stores.legacy_id IS 'Legacy ID for backward compatibility with old system';
COMMENT ON COLUMN stores.manager_name IS 'Name of the store manager';
COMMENT ON COLUMN staff_store_assignments.assignment_type IS 'Type of assignment: primary or secondary';
COMMENT ON COLUMN service_history.split_payments IS 'Array of split payment details when payment is split across methods';
COMMENT ON COLUMN store_daily_operations.total_cash_collected IS 'Total cash collected/available at store opening';
