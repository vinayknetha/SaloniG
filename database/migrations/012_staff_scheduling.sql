-- Migration: 012_staff_scheduling.sql
-- Description: Staff scheduling, shifts, leave management, and coverage tracking
-- Created: 2026-01-11

-- Staff Shifts (individual shift assignments)
CREATE TABLE IF NOT EXISTS staff_shifts (
    shift_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),

    -- Shift timing
    shift_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    break_minutes INTEGER DEFAULT 0,

    -- Status
    status VARCHAR(20) DEFAULT 'scheduled', -- 'scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'

    -- Coverage info
    is_opening_shift BOOLEAN DEFAULT FALSE,
    is_closing_shift BOOLEAN DEFAULT FALSE,
    position_type VARCHAR(50), -- 'barber', 'receptionist', 'manager', etc.

    -- Notes
    notes TEXT,

    -- Tracking
    actual_start_time TIME,
    actual_end_time TIME,
    actual_break_minutes INTEGER,

    -- Who assigned
    created_by UUID REFERENCES staff(staff_id),
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP,

    -- Metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_staff_shift UNIQUE (staff_id, store_id, shift_date)
);

-- Shift Templates (reusable weekly patterns)
CREATE TABLE IF NOT EXISTS shift_templates (
    template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),
    template_name VARCHAR(100) NOT NULL,
    description TEXT,

    -- Template type
    template_type VARCHAR(20) DEFAULT 'weekly', -- 'weekly', 'biweekly', 'monthly'
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,

    -- Weekly pattern (JSONB for flexibility)
    -- Example: {"monday": [{"start": "09:00", "end": "17:00", "position": "barber"}], ...}
    schedule_pattern JSONB NOT NULL DEFAULT '{}',

    -- Metadata
    created_by UUID REFERENCES staff(staff_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_template_name UNIQUE (store_id, template_name)
);

-- Staff Template Assignments
CREATE TABLE IF NOT EXISTS staff_template_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    template_id UUID NOT NULL REFERENCES shift_templates(template_id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(store_id),

    -- Effective dates
    effective_from DATE NOT NULL,
    effective_until DATE,
    is_active BOOLEAN DEFAULT TRUE,

    -- Override pattern for specific days (JSONB)
    day_overrides JSONB DEFAULT '{}',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_staff_template UNIQUE (staff_id, template_id, effective_from)
);

-- Shift Swap Requests
CREATE TABLE IF NOT EXISTS shift_swap_requests (
    swap_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Original shift
    original_shift_id UUID NOT NULL REFERENCES staff_shifts(shift_id) ON DELETE CASCADE,
    requesting_staff_id UUID NOT NULL REFERENCES staff(staff_id),

    -- Swap type
    swap_type VARCHAR(20) NOT NULL, -- 'swap', 'giveaway', 'cover_request'

    -- Target (for swap or cover request)
    target_staff_id UUID REFERENCES staff(staff_id),
    target_shift_id UUID REFERENCES staff_shifts(shift_id),

    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'accepted', 'rejected', 'cancelled', 'expired'

    -- Reason and notes
    reason TEXT,
    requester_notes TEXT,
    responder_notes TEXT,

    -- Response tracking
    responded_by UUID REFERENCES staff(staff_id),
    responded_at TIMESTAMP,

    -- Manager approval (if required)
    requires_approval BOOLEAN DEFAULT TRUE,
    approved_by UUID REFERENCES staff(staff_id),
    approved_at TIMESTAMP,

    -- Expiration
    expires_at TIMESTAMP,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Leave Requests
CREATE TABLE IF NOT EXISTS leave_requests (
    leave_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    store_id UUID REFERENCES stores(store_id),

    -- Leave details
    leave_type VARCHAR(30) NOT NULL, -- 'annual', 'sick', 'unpaid', 'personal', 'bereavement', 'maternity', 'paternity', 'other'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    half_day_start BOOLEAN DEFAULT FALSE, -- Leave starts at noon
    half_day_end BOOLEAN DEFAULT FALSE, -- Leave ends at noon

    -- Duration (calculated)
    total_days DECIMAL(5,1) NOT NULL,

    -- Reason
    reason TEXT,
    attachment_url TEXT, -- For sick notes, etc.

    -- Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'

    -- Approval
    reviewed_by UUID REFERENCES staff(staff_id),
    reviewed_at TIMESTAMP,
    review_notes TEXT,

    -- Tracking
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Leave Balances (annual allocation tracking)
CREATE TABLE IF NOT EXISTS leave_balances (
    balance_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,
    leave_type VARCHAR(30) NOT NULL,
    year INTEGER NOT NULL,

    -- Balances
    allocated_days DECIMAL(5,1) DEFAULT 0,
    used_days DECIMAL(5,1) DEFAULT 0,
    pending_days DECIMAL(5,1) DEFAULT 0,
    carried_over_days DECIMAL(5,1) DEFAULT 0,

    -- Calculated
    remaining_days DECIMAL(5,1) GENERATED ALWAYS AS (allocated_days + carried_over_days - used_days - pending_days) STORED,

    -- Settings
    can_carry_over BOOLEAN DEFAULT TRUE,
    max_carry_over_days DECIMAL(5,1) DEFAULT 5,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_leave_balance UNIQUE (staff_id, leave_type, year)
);

-- Coverage Requirements (min staff per time slot)
CREATE TABLE IF NOT EXISTS coverage_requirements (
    requirement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES stores(store_id),

    -- Day and time
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,

    -- Requirements
    min_staff INTEGER NOT NULL DEFAULT 1,
    ideal_staff INTEGER,
    position_type VARCHAR(50), -- NULL = any position

    -- Priority
    is_critical BOOLEAN DEFAULT FALSE, -- Can't operate without coverage

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_coverage_slot UNIQUE (store_id, day_of_week, start_time, end_time, position_type)
);

-- Availability Preferences (staff preferred working times)
CREATE TABLE IF NOT EXISTS staff_availability (
    availability_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES staff(staff_id) ON DELETE CASCADE,

    -- Day and time preferences
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME,
    end_time TIME,

    -- Type
    availability_type VARCHAR(20) NOT NULL, -- 'available', 'preferred', 'unavailable'

    -- Recurrence
    is_recurring BOOLEAN DEFAULT TRUE,
    specific_date DATE, -- For one-time availability changes

    -- Reason (for unavailable)
    reason TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_staff_availability UNIQUE (staff_id, day_of_week, specific_date, start_time)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_staff_shifts_staff ON staff_shifts(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_store ON staff_shifts(store_id);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_date ON staff_shifts(shift_date);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_store_date ON staff_shifts(store_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_status ON staff_shifts(status);

CREATE INDEX IF NOT EXISTS idx_shift_templates_store ON shift_templates(store_id);

CREATE INDEX IF NOT EXISTS idx_shift_swaps_original ON shift_swap_requests(original_shift_id);
CREATE INDEX IF NOT EXISTS idx_shift_swaps_requesting ON shift_swap_requests(requesting_staff_id);
CREATE INDEX IF NOT EXISTS idx_shift_swaps_target ON shift_swap_requests(target_staff_id);
CREATE INDEX IF NOT EXISTS idx_shift_swaps_status ON shift_swap_requests(status);

CREATE INDEX IF NOT EXISTS idx_leave_requests_staff ON leave_requests(staff_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON leave_requests(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);

CREATE INDEX IF NOT EXISTS idx_leave_balances_staff ON leave_balances(staff_id);
CREATE INDEX IF NOT EXISTS idx_leave_balances_year ON leave_balances(year);

CREATE INDEX IF NOT EXISTS idx_coverage_requirements_store ON coverage_requirements(store_id);
CREATE INDEX IF NOT EXISTS idx_coverage_requirements_day ON coverage_requirements(day_of_week);

CREATE INDEX IF NOT EXISTS idx_staff_availability_staff ON staff_availability(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_availability_day ON staff_availability(day_of_week);

-- Function to check coverage status for a time slot
CREATE OR REPLACE FUNCTION check_coverage_status(
    p_store_id UUID,
    p_date DATE,
    p_time TIME
)
RETURNS TABLE (
    required INTEGER,
    scheduled INTEGER,
    coverage_status VARCHAR(20)
) AS $$
DECLARE
    v_day_of_week INTEGER;
BEGIN
    v_day_of_week := EXTRACT(DOW FROM p_date);

    RETURN QUERY
    WITH requirements AS (
        SELECT COALESCE(SUM(min_staff), 0) as total_required
        FROM coverage_requirements
        WHERE store_id = p_store_id
          AND day_of_week = v_day_of_week
          AND p_time >= start_time AND p_time < end_time
    ),
    scheduled AS (
        SELECT COUNT(*) as total_scheduled
        FROM staff_shifts
        WHERE store_id = p_store_id
          AND shift_date = p_date
          AND p_time >= start_time AND p_time < end_time
          AND status IN ('scheduled', 'confirmed', 'in_progress')
    )
    SELECT
        r.total_required::INTEGER,
        s.total_scheduled::INTEGER,
        CASE
            WHEN s.total_scheduled >= r.total_required THEN 'adequate'::VARCHAR
            WHEN s.total_scheduled >= (r.total_required * 0.7) THEN 'warning'::VARCHAR
            ELSE 'critical'::VARCHAR
        END as coverage_status
    FROM requirements r, scheduled s;
END;
$$ LANGUAGE plpgsql;

-- Function to generate shifts from template
CREATE OR REPLACE FUNCTION generate_shifts_from_template(
    p_template_id UUID,
    p_staff_id UUID,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS INTEGER AS $$
DECLARE
    v_template RECORD;
    v_store_id UUID;
    v_current_date DATE;
    v_day_name VARCHAR(10);
    v_schedule JSONB;
    v_shift JSONB;
    v_shifts_created INTEGER := 0;
BEGIN
    -- Get template
    SELECT * INTO v_template FROM shift_templates WHERE template_id = p_template_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Template not found';
    END IF;

    v_store_id := v_template.store_id;
    v_current_date := p_start_date;

    WHILE v_current_date <= p_end_date LOOP
        -- Get day name
        v_day_name := LOWER(TO_CHAR(v_current_date, 'Day'));
        v_day_name := TRIM(v_day_name);

        -- Get schedule for this day
        v_schedule := v_template.schedule_pattern -> v_day_name;

        IF v_schedule IS NOT NULL AND jsonb_array_length(v_schedule) > 0 THEN
            FOR v_shift IN SELECT * FROM jsonb_array_elements(v_schedule)
            LOOP
                INSERT INTO staff_shifts (
                    staff_id, store_id, shift_date, start_time, end_time,
                    position_type, is_opening_shift, is_closing_shift
                ) VALUES (
                    p_staff_id,
                    v_store_id,
                    v_current_date,
                    (v_shift->>'start')::TIME,
                    (v_shift->>'end')::TIME,
                    v_shift->>'position',
                    COALESCE((v_shift->>'is_opening')::BOOLEAN, FALSE),
                    COALESCE((v_shift->>'is_closing')::BOOLEAN, FALSE)
                )
                ON CONFLICT (staff_id, store_id, shift_date) DO NOTHING;

                v_shifts_created := v_shifts_created + 1;
            END LOOP;
        END IF;

        v_current_date := v_current_date + INTERVAL '1 day';
    END LOOP;

    RETURN v_shifts_created;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update leave balances when leave is approved
CREATE OR REPLACE FUNCTION update_leave_balance_on_approval()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
        -- Update used days
        INSERT INTO leave_balances (staff_id, leave_type, year, used_days)
        VALUES (NEW.staff_id, NEW.leave_type, EXTRACT(YEAR FROM NEW.start_date), NEW.total_days)
        ON CONFLICT (staff_id, leave_type, year) DO UPDATE
        SET used_days = leave_balances.used_days + EXCLUDED.used_days,
            pending_days = GREATEST(0, leave_balances.pending_days - EXCLUDED.used_days);
    ELSIF NEW.status = 'pending' AND (OLD.status IS NULL OR OLD.status != 'pending') THEN
        -- Update pending days
        INSERT INTO leave_balances (staff_id, leave_type, year, pending_days)
        VALUES (NEW.staff_id, NEW.leave_type, EXTRACT(YEAR FROM NEW.start_date), NEW.total_days)
        ON CONFLICT (staff_id, leave_type, year) DO UPDATE
        SET pending_days = leave_balances.pending_days + EXCLUDED.pending_days;
    ELSIF NEW.status IN ('rejected', 'cancelled') AND OLD.status = 'pending' THEN
        -- Remove from pending
        UPDATE leave_balances
        SET pending_days = GREATEST(0, pending_days - NEW.total_days)
        WHERE staff_id = NEW.staff_id
          AND leave_type = NEW.leave_type
          AND year = EXTRACT(YEAR FROM NEW.start_date);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_leave_balance ON leave_requests;
CREATE TRIGGER trigger_update_leave_balance
    AFTER INSERT OR UPDATE OF status ON leave_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_leave_balance_on_approval();

-- Insert default leave allocations for current year
-- This would typically be done by the application during onboarding
INSERT INTO leave_balances (staff_id, leave_type, year, allocated_days)
SELECT
    s.staff_id,
    lt.leave_type,
    EXTRACT(YEAR FROM CURRENT_DATE),
    lt.default_days
FROM staff s
CROSS JOIN (
    VALUES
        ('annual', 21.0),
        ('sick', 10.0),
        ('personal', 3.0)
) AS lt(leave_type, default_days)
WHERE s.status = 'active' AND s.is_deleted = FALSE
ON CONFLICT (staff_id, leave_type, year) DO NOTHING;
