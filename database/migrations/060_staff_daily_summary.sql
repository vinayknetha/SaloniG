-- Migration: 060_staff_daily_summary.sql
-- PostgreSQL function to compute a staff member's daily summary in one call

CREATE OR REPLACE FUNCTION get_staff_daily_summary(
  p_employee_id UUID,
  p_business_id UUID,
  p_date DATE,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  total_customers INT,
  total_revenue NUMERIC,
  total_tips NUMERIC,
  avg_ticket NUMERIC,
  cash_amount NUMERIC,
  upi_amount NUMERIC,
  online_amount NUMERIC,
  card_amount NUMERIC,
  walk_in_count INT,
  booking_count INT,
  phone_booking_count INT,
  services_breakdown JSONB,
  sessions_list JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH day_sessions AS (
    SELECT sh.*
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE sh.employee_id = p_employee_id
      AND s.business_id = p_business_id
      AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) = p_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
  ),
  totals AS (
    SELECT
      COUNT(*)::INT AS total_customers,
      COALESCE(SUM(ds.total_amount), 0)::NUMERIC AS total_revenue,
      COALESCE(SUM(ds.tip_amount), 0)::NUMERIC AS total_tips,
      COALESCE(AVG(ds.total_amount), 0)::NUMERIC AS avg_ticket
    FROM day_sessions ds
  ),
  payments AS (
    SELECT
      COALESCE(SUM(
        CASE
          WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ds.split_payments->>'CASH')::numeric, 0)
          WHEN ds.payment_method = 'CASH' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS cash_amount,
      COALESCE(SUM(
        CASE
          WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ds.split_payments->>'UPI')::numeric, 0)
          WHEN ds.payment_method = 'UPI' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS upi_amount,
      COALESCE(SUM(
        CASE
          WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ds.split_payments->>'ONLINE')::numeric, 0)
          WHEN ds.payment_method = 'ONLINE' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS online_amount,
      COALESCE(SUM(
        CASE
          WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
            THEN COALESCE((ds.split_payments->>'CARD')::numeric, 0)
          WHEN ds.payment_method = 'CARD' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
          ELSE 0
        END
      ), 0)::NUMERIC AS card_amount
    FROM day_sessions ds
  ),
  session_types AS (
    SELECT
      COUNT(*) FILTER (WHERE ds.session_type = 'WALK_IN')::INT AS walk_in_count,
      COUNT(*) FILTER (WHERE ds.session_type = 'ONLINE_BOOKING')::INT AS booking_count,
      COUNT(*) FILTER (WHERE ds.session_type = 'PHONE_BOOKING')::INT AS phone_booking_count
    FROM day_sessions ds
  ),
  svc_breakdown AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object('name', svc_name, 'count', svc_count, 'revenue', svc_revenue)
      ORDER BY svc_count DESC
    ), '[]'::jsonb) AS services_breakdown
    FROM (
      SELECT
        svc.value->>'name' AS svc_name,
        COUNT(*)::INT AS svc_count,
        SUM(COALESCE((svc.value->>'price')::numeric, 0))::NUMERIC AS svc_revenue
      FROM day_sessions ds,
        jsonb_array_elements(ds.services) AS svc(value)
      GROUP BY svc.value->>'name'
    ) grouped
  ),
  sess_list AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'time', to_char(ds.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone, 'HH12:MI AM'),
        'clientName', COALESCE(ds.client_name, 'Walk-in'),
        'services', (
          SELECT string_agg(sv.value->>'name', ', ')
          FROM jsonb_array_elements(ds.services) AS sv(value)
        ),
        'amount', ds.total_amount,
        'tip', COALESCE(ds.tip_amount, 0),
        'paymentMethod', ds.payment_method,
        'sessionType', ds.session_type
      )
      ORDER BY ds.end_time ASC
    ), '[]'::jsonb) AS sessions_list
    FROM day_sessions ds
  )
  SELECT
    t.total_customers,
    t.total_revenue,
    t.total_tips,
    t.avg_ticket,
    p.cash_amount,
    p.upi_amount,
    p.online_amount,
    p.card_amount,
    st.walk_in_count,
    st.booking_count,
    st.phone_booking_count,
    sb.services_breakdown,
    sl.sessions_list
  FROM totals t, payments p, session_types st, svc_breakdown sb, sess_list sl;
END;
$$ LANGUAGE plpgsql;
