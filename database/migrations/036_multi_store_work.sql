-- Migration: Multi-store employee work capability
-- Allows employees to work at multiple stores with store switching during a single shift
-- Transactions are attributed to the current working store

-- ============================================================================
-- 1. ADD CURRENT WORKING STORE TO CLOCK RECORDS
-- ============================================================================
DO $$
BEGIN
    -- Add current_working_store_id column to track which store employee is currently working at
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'employee_clock_records' 
                   AND column_name = 'current_working_store_id') THEN
        ALTER TABLE employee_clock_records 
        ADD COLUMN current_working_store_id UUID REFERENCES stores(store_id);
        
        -- Initialize current_working_store_id with store_id for existing records
        UPDATE employee_clock_records 
        SET current_working_store_id = store_id 
        WHERE current_working_store_id IS NULL;
        
        RAISE NOTICE 'Added current_working_store_id column to employee_clock_records';
    END IF;
END $$;

-- Create index for fast lookups by current working store
CREATE INDEX IF NOT EXISTS idx_clock_records_current_working_store 
ON employee_clock_records(current_working_store_id) 
WHERE current_working_store_id IS NOT NULL;

-- ============================================================================
-- 2. MODIFY UNIQUE CONSTRAINT FOR SINGLE DAILY SHIFT
-- ============================================================================
-- Change from (staff_id, clock_date, store_id) to (staff_id, clock_date)
-- This allows one clock record per day regardless of store switches

DO $$
BEGIN
    -- Drop the old constraint if it exists
    IF EXISTS (SELECT 1 FROM information_schema.table_constraints 
               WHERE constraint_name = 'uq_staff_clock_date' 
               AND table_name = 'employee_clock_records') THEN
        ALTER TABLE employee_clock_records DROP CONSTRAINT uq_staff_clock_date;
        RAISE NOTICE 'Dropped old uq_staff_clock_date constraint';
    END IF;
END $$;

-- Add new constraint for single shift per day (regardless of store)
-- Note: This may fail if there are existing duplicate (staff_id, clock_date) records
-- In that case, you'll need to clean up duplicates first
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints 
                   WHERE constraint_name = 'uq_staff_clock_date_single_shift' 
                   AND table_name = 'employee_clock_records') THEN
        -- Check for duplicates before creating constraint
        IF EXISTS (
            SELECT staff_id, clock_date, COUNT(*) 
            FROM employee_clock_records 
            WHERE is_deleted = FALSE
            GROUP BY staff_id, clock_date 
            HAVING COUNT(*) > 1
        ) THEN
            RAISE NOTICE 'Warning: Duplicate staff_id/clock_date records exist. Keeping old constraint behavior.';
        ELSE
            ALTER TABLE employee_clock_records 
            ADD CONSTRAINT uq_staff_clock_date_single_shift UNIQUE (staff_id, clock_date);
            RAISE NOTICE 'Added new uq_staff_clock_date_single_shift constraint';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- 3. CREATE EMPLOYEE STORE SWITCHES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS employee_store_switches (
    switch_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clock_record_id UUID NOT NULL REFERENCES employee_clock_records(clock_id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(staff_id),
    from_store_id UUID NOT NULL REFERENCES stores(store_id),
    to_store_id UUID NOT NULL REFERENCES stores(store_id),
    switched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    gps_lat DECIMAL(10, 8),
    gps_lng DECIMAL(11, 8),
    gps_accuracy DECIMAL(10, 2),
    is_within_geofence BOOLEAN DEFAULT TRUE,
    distance_from_store_meters DECIMAL(10, 2),
    switch_reason TEXT,
    approved_by UUID REFERENCES users(user_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_store_switches_clock_record ON employee_store_switches(clock_record_id);
CREATE INDEX IF NOT EXISTS idx_store_switches_staff ON employee_store_switches(staff_id);
CREATE INDEX IF NOT EXISTS idx_store_switches_date ON employee_store_switches(switched_at);
CREATE INDEX IF NOT EXISTS idx_store_switches_to_store ON employee_store_switches(to_store_id);

COMMENT ON TABLE employee_store_switches IS 'Logs store switches during a shift for multi-store employees';
COMMENT ON COLUMN employee_store_switches.from_store_id IS 'Store employee was working at before switch';
COMMENT ON COLUMN employee_store_switches.to_store_id IS 'Store employee switched to';
COMMENT ON COLUMN employee_store_switches.is_within_geofence IS 'Whether employee was within target store geofence when switching';

-- ============================================================================
-- 4. CREATE VIEW FOR CURRENT WORKING LOCATION
-- ============================================================================
CREATE OR REPLACE VIEW v_employee_current_work_location AS
SELECT 
    ecr.clock_id,
    ecr.staff_id,
    ecr.store_id AS clock_in_store_id,
    ecr.current_working_store_id,
    s.store_name AS current_working_store_name,
    ecr.clock_date,
    ecr.clock_in_time,
    ecr.clock_out_time,
    ecr.status,
    ecr.business_id,
    -- Count of store switches today
    (SELECT COUNT(*) FROM employee_store_switches ess 
     WHERE ess.clock_record_id = ecr.clock_id) AS switch_count,
    -- Last switch time
    (SELECT MAX(switched_at) FROM employee_store_switches ess 
     WHERE ess.clock_record_id = ecr.clock_id) AS last_switch_at
FROM employee_clock_records ecr
LEFT JOIN stores s ON s.store_id = ecr.current_working_store_id
WHERE ecr.is_deleted = FALSE;

COMMENT ON VIEW v_employee_current_work_location IS 'Shows current working location for employees with switch history';

-- ============================================================================
-- 5. FUNCTION TO GET EMPLOYEE HOURS BY STORE FOR A SHIFT
-- ============================================================================
CREATE OR REPLACE FUNCTION get_shift_hours_by_store(p_clock_record_id UUID)
RETURNS TABLE (
    store_id UUID,
    store_name VARCHAR,
    start_time TIMESTAMP,
    end_time TIMESTAMP,
    hours_worked DECIMAL(5,2)
) AS $$
DECLARE
    v_clock_in TIMESTAMP;
    v_clock_out TIMESTAMP;
    v_initial_store UUID;
BEGIN
    -- Get clock record details
    SELECT clock_in_time, clock_out_time, store_id 
    INTO v_clock_in, v_clock_out, v_initial_store
    FROM employee_clock_records 
    WHERE clock_id = p_clock_record_id;
    
    -- If not clocked out, use current time
    IF v_clock_out IS NULL THEN
        v_clock_out := CURRENT_TIMESTAMP;
    END IF;
    
    -- Build timeline of store work periods
    RETURN QUERY
    WITH switch_timeline AS (
        -- Initial store from clock-in
        SELECT 
            v_initial_store AS store_id,
            v_clock_in AS period_start,
            COALESCE(
                (SELECT MIN(switched_at) FROM employee_store_switches 
                 WHERE clock_record_id = p_clock_record_id),
                v_clock_out
            ) AS period_end
        UNION ALL
        -- Each switch creates a new period
        SELECT 
            ess.to_store_id AS store_id,
            ess.switched_at AS period_start,
            COALESCE(
                (SELECT MIN(e2.switched_at) 
                 FROM employee_store_switches e2 
                 WHERE e2.clock_record_id = p_clock_record_id 
                 AND e2.switched_at > ess.switched_at),
                v_clock_out
            ) AS period_end
        FROM employee_store_switches ess
        WHERE ess.clock_record_id = p_clock_record_id
    )
    SELECT 
        st.store_id,
        s.store_name,
        st.period_start AS start_time,
        st.period_end AS end_time,
        ROUND(EXTRACT(EPOCH FROM (st.period_end - st.period_start)) / 3600.0, 2)::DECIMAL(5,2) AS hours_worked
    FROM switch_timeline st
    JOIN stores s ON s.store_id = st.store_id
    ORDER BY st.period_start;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_shift_hours_by_store IS 'Calculates hours worked at each store during a shift with store switches';
