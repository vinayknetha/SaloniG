-- Migration: Fix ambiguous store_id column reference in get_shift_hours_by_store function
-- The RETURNS TABLE has a "store_id" column which becomes a PL/pgSQL variable,
-- conflicting with employee_clock_records.store_id in the function body.

DROP FUNCTION IF EXISTS get_shift_hours_by_store(UUID);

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
    -- Get clock record details (use table alias to avoid ambiguity with RETURNS TABLE columns)
    SELECT ecr.clock_in_time, ecr.clock_out_time, ecr.store_id
    INTO v_clock_in, v_clock_out, v_initial_store
    FROM employee_clock_records ecr
    WHERE ecr.clock_id = p_clock_record_id;

    -- If not clocked out, use current time
    IF v_clock_out IS NULL THEN
        v_clock_out := CURRENT_TIMESTAMP;
    END IF;

    -- Build timeline of store work periods
    RETURN QUERY
    WITH switch_timeline AS (
        -- Initial store from clock-in
        SELECT
            v_initial_store AS st_store_id,
            v_clock_in AS period_start,
            COALESCE(
                (SELECT MIN(switched_at) FROM employee_store_switches
                 WHERE clock_record_id = p_clock_record_id),
                v_clock_out
            ) AS period_end
        UNION ALL
        -- Each switch creates a new period
        SELECT
            ess.to_store_id AS st_store_id,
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
        st.st_store_id,
        s.store_name,
        st.period_start AS start_time,
        st.period_end AS end_time,
        ROUND(EXTRACT(EPOCH FROM (st.period_end - st.period_start)) / 3600.0, 2)::DECIMAL(5,2) AS hours_worked
    FROM switch_timeline st
    JOIN stores s ON s.store_id = st.st_store_id
    ORDER BY st.period_start;
END;
$$ LANGUAGE plpgsql;
