-- ============================================================================
-- Migration 065: Staff Performance Report stored procedure
-- ============================================================================

CREATE OR REPLACE FUNCTION get_staff_performance_report(
  p_staff_id UUID,
  p_business_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_store_id UUID DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  total_sessions INT,
  total_revenue NUMERIC,
  total_tips NUMERIC,
  avg_ticket NUMERIC,
  unique_clients INT,
  active_days INT,
  cash_amount NUMERIC,
  upi_amount NUMERIC,
  online_amount NUMERIC,
  card_amount NUMERIC,
  walk_in_count INT,
  booking_count INT,
  services_breakdown JSONB,
  daily_data JSONB,
  attendance_summary JSONB,
  recent_sessions JSONB
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  WITH sessions AS (
    SELECT sh.*
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE sh.employee_id = p_staff_id
      AND s.business_id = p_business_id
      AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  totals AS (
    SELECT
      COUNT(*)::INT AS t_sessions,
      COALESCE(SUM(ss.total_amount), 0)::NUMERIC AS t_revenue,
      COALESCE(SUM(ss.tip_amount), 0)::NUMERIC AS t_tips,
      COALESCE(AVG(ss.total_amount), 0)::NUMERIC AS t_avg_ticket,
      COUNT(DISTINCT ss.client_phone)::INT AS t_unique_clients,
      COUNT(DISTINCT DATE(ss.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone))::INT AS t_active_days
    FROM sessions ss
  ),
  payments AS (
    SELECT
      COALESCE(SUM(
        CASE
          WHEN ss.split_payments IS NOT NULL AND ss.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ss.split_payments->>'CASH')::numeric, 0)
          WHEN ss.payment_method = 'CASH' THEN ss.total_amount + COALESCE(ss.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS p_cash,
      COALESCE(SUM(
        CASE
          WHEN ss.split_payments IS NOT NULL AND ss.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ss.split_payments->>'UPI')::numeric, 0)
          WHEN ss.payment_method = 'UPI' THEN ss.total_amount + COALESCE(ss.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS p_upi,
      COALESCE(SUM(
        CASE
          WHEN ss.split_payments IS NOT NULL AND ss.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ss.split_payments->>'ONLINE')::numeric, 0)
          WHEN ss.payment_method = 'ONLINE' THEN ss.total_amount + COALESCE(ss.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS p_online,
      COALESCE(SUM(
        CASE
          WHEN ss.split_payments IS NOT NULL AND ss.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ss.split_payments->>'CARD')::numeric, 0)
          WHEN ss.payment_method = 'CARD' THEN ss.total_amount + COALESCE(ss.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS p_card
    FROM sessions ss
  ),
  session_types AS (
    SELECT
      COUNT(*) FILTER (WHERE ss.session_type = 'WALK_IN')::INT AS st_walk_in,
      COUNT(*) FILTER (WHERE ss.session_type IN ('ONLINE_BOOKING', 'PHONE_BOOKING'))::INT AS st_booking
    FROM sessions ss
  ),
  by_service AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object('name', svc_name, 'count', svc_count, 'revenue', svc_revenue)
      ORDER BY svc_count DESC
    ), '[]'::jsonb) AS data
    FROM (
      SELECT
        svc.value->>'name' AS svc_name,
        COUNT(*)::INT AS svc_count,
        SUM(COALESCE((svc.value->>'price')::numeric, 0))::NUMERIC AS svc_revenue
      FROM sessions ss,
        jsonb_array_elements(ss.services) AS svc(value)
      GROUP BY svc.value->>'name'
    ) grouped
  ),
  by_day AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'date', to_char(day_date, 'YYYY-MM-DD'),
        'displayDate', to_char(day_date, 'DD Mon'),
        'sessions', day_sessions,
        'revenue', day_revenue,
        'tips', day_tips
      )
      ORDER BY day_date ASC
    ), '[]'::jsonb) AS data
    FROM (
      SELECT
        DATE(ss.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) AS day_date,
        COUNT(*)::INT AS day_sessions,
        COALESCE(SUM(ss.total_amount), 0)::NUMERIC AS day_revenue,
        COALESCE(SUM(ss.tip_amount), 0)::NUMERIC AS day_tips
      FROM sessions ss
      GROUP BY DATE(ss.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)
    ) daily
  ),
  attendance AS (
    SELECT jsonb_build_object(
      'daysPresent', COALESCE(COUNT(*)::INT, 0),
      'totalHours', COALESCE(SUM(ecr.actual_hours), 0)::NUMERIC,
      'avgHoursPerDay', COALESCE(AVG(ecr.actual_hours), 0)::NUMERIC,
      'lateCount', COALESCE(COUNT(*) FILTER (WHERE ecr.is_late = true)::INT, 0),
      'onTimeCount', COALESCE(COUNT(*) FILTER (WHERE ecr.is_late = false OR ecr.is_late IS NULL)::INT, 0),
      'earlyDepartureCount', COALESCE(COUNT(*) FILTER (WHERE ecr.is_early_departure = true)::INT, 0)
    ) AS data
    FROM employee_clock_records ecr
    WHERE ecr.staff_id = p_staff_id
      AND ecr.business_id = p_business_id
      AND ecr.clock_date BETWEEN p_start_date AND p_end_date
      AND ecr.is_deleted = FALSE
      AND ecr.clock_in_time IS NOT NULL
      AND (p_store_id IS NULL OR ecr.store_id = p_store_id)
  ),
  recent AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'clientName', COALESCE(r.client_name, 'Walk-in'),
        'services', (
          SELECT string_agg(sv.value->>'name', ', ')
          FROM jsonb_array_elements(r.services) AS sv(value)
        ),
        'amount', r.total_amount,
        'tip', COALESCE(r.tip_amount, 0),
        'paymentMethod', r.payment_method,
        'date', to_char(r.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone, 'DD Mon YYYY'),
        'time', to_char(r.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone, 'HH12:MI AM'),
        'sessionType', r.session_type
      )
      ORDER BY r.end_time DESC
    ), '[]'::jsonb) AS data
    FROM (
      SELECT * FROM sessions ORDER BY end_time DESC LIMIT 20
    ) r
  )
  SELECT
    t.t_sessions,
    t.t_revenue,
    t.t_tips,
    t.t_avg_ticket,
    t.t_unique_clients,
    t.t_active_days,
    p.p_cash,
    p.p_upi,
    p.p_online,
    p.p_card,
    st.st_walk_in,
    st.st_booking,
    bs.data AS services_breakdown,
    bd.data AS daily_data,
    att.data AS attendance_summary,
    rc.data AS recent_sessions
  FROM totals t
  CROSS JOIN payments p
  CROSS JOIN session_types st
  CROSS JOIN by_service bs
  CROSS JOIN by_day bd
  CROSS JOIN attendance att
  CROSS JOIN recent rc;
END;
$$;
