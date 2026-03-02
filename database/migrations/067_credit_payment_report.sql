-- Migration: 067_credit_payment_report.sql
-- Add CREDIT payment method extraction to payment report and owner daily report functions
-- Must DROP first because return type is changing (new columns added)

DROP FUNCTION IF EXISTS get_payment_report(UUID, DATE, DATE, UUID, TEXT);
DROP FUNCTION IF EXISTS get_owner_daily_report(UUID, DATE, UUID, TEXT);

CREATE OR REPLACE FUNCTION get_payment_report(
  p_business_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_store_id UUID DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  total_revenue NUMERIC,
  total_sessions INT,
  total_tips NUMERIC,
  svc_cash NUMERIC,
  svc_upi NUMERIC,
  svc_online NUMERIC,
  svc_card NUMERIC,
  svc_credit NUMERIC,
  prod_cash NUMERIC,
  prod_upi NUMERIC,
  prod_online NUMERIC,
  prod_card NUMERIC,
  prod_credit NUMERIC,
  store_breakdown JSONB,
  daily_trend JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH svc AS (
    SELECT
      sh.store_id,
      s.store_name,
      DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) AS txn_date,
      sh.total_amount,
      sh.tip_amount,
      CASE
        WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((sh.split_payments->>'CASH')::numeric, 0)
        WHEN sh.payment_method = 'CASH' THEN sh.total_amount + COALESCE(sh.tip_amount, 0)
        ELSE 0
      END AS cash_amt,
      CASE
        WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((sh.split_payments->>'UPI')::numeric, 0)
        WHEN sh.payment_method = 'UPI' THEN sh.total_amount + COALESCE(sh.tip_amount, 0)
        ELSE 0
      END AS upi_amt,
      CASE
        WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((sh.split_payments->>'ONLINE')::numeric, 0)
        WHEN sh.payment_method = 'ONLINE' THEN sh.total_amount + COALESCE(sh.tip_amount, 0)
        ELSE 0
      END AS online_amt,
      CASE
        WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((sh.split_payments->>'CARD')::numeric, 0)
        WHEN sh.payment_method = 'CARD' THEN sh.total_amount + COALESCE(sh.tip_amount, 0)
        ELSE 0
      END AS card_amt,
      CASE
        WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((sh.split_payments->>'CREDIT')::numeric, 0)
        ELSE 0
      END AS credit_amt
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE s.business_id = p_business_id
      AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  prod AS (
    SELECT
      ps.store_id,
      s.store_name,
      DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) AS txn_date,
      ps.total_amount,
      CASE
        WHEN ps.split_payments IS NOT NULL AND ps.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ps.split_payments->>'CASH')::numeric, 0)
        WHEN ps.payment_method = 'CASH' THEN ps.total_amount
        ELSE 0
      END AS cash_amt,
      CASE
        WHEN ps.split_payments IS NOT NULL AND ps.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ps.split_payments->>'UPI')::numeric, 0)
        WHEN ps.payment_method = 'UPI' THEN ps.total_amount
        ELSE 0
      END AS upi_amt,
      CASE
        WHEN ps.split_payments IS NOT NULL AND ps.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ps.split_payments->>'ONLINE')::numeric, 0)
        WHEN ps.payment_method = 'ONLINE' THEN ps.total_amount
        ELSE 0
      END AS online_amt,
      CASE
        WHEN ps.split_payments IS NOT NULL AND ps.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ps.split_payments->>'CARD')::numeric, 0)
        WHEN ps.payment_method = 'CARD' THEN ps.total_amount
        ELSE 0
      END AS card_amt,
      CASE
        WHEN ps.split_payments IS NOT NULL AND ps.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ps.split_payments->>'CREDIT')::numeric, 0)
        ELSE 0
      END AS credit_amt
    FROM product_sales ps
    JOIN stores s ON s.store_id = ps.store_id
    WHERE ps.business_id = p_business_id
      AND DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN p_start_date AND p_end_date
      AND ps.status = 'completed'
      AND (p_store_id IS NULL OR ps.store_id = p_store_id)
  ),
  svc_totals AS (
    SELECT
      COALESCE(SUM(total_amount), 0)::NUMERIC AS revenue,
      COUNT(*)::INT AS sessions,
      COALESCE(SUM(tip_amount), 0)::NUMERIC AS tips,
      COALESCE(SUM(cash_amt), 0)::NUMERIC AS s_cash,
      COALESCE(SUM(upi_amt), 0)::NUMERIC AS s_upi,
      COALESCE(SUM(online_amt), 0)::NUMERIC AS s_online,
      COALESCE(SUM(card_amt), 0)::NUMERIC AS s_card,
      COALESCE(SUM(credit_amt), 0)::NUMERIC AS s_credit
    FROM svc
  ),
  prod_totals AS (
    SELECT
      COALESCE(SUM(total_amount), 0)::NUMERIC AS revenue,
      COALESCE(SUM(cash_amt), 0)::NUMERIC AS p_cash,
      COALESCE(SUM(upi_amt), 0)::NUMERIC AS p_upi,
      COALESCE(SUM(online_amt), 0)::NUMERIC AS p_online,
      COALESCE(SUM(card_amt), 0)::NUMERIC AS p_card,
      COALESCE(SUM(credit_amt), 0)::NUMERIC AS p_credit
    FROM prod
  ),
  combined AS (
    SELECT store_id, store_name, txn_date, cash_amt, upi_amt, online_amt, card_amt, credit_amt,
           total_amount AS row_total
    FROM svc
    UNION ALL
    SELECT store_id, store_name, txn_date, cash_amt, upi_amt, online_amt, card_amt, credit_amt,
           total_amount AS row_total
    FROM prod
  ),
  by_store AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'storeId', c.store_id,
        'storeName', c.store_name,
        'cash', c.cash_total,
        'upi', c.upi_total,
        'online', c.online_total,
        'card', c.card_total,
        'credit', c.credit_total,
        'total', c.grand_total
      ) ORDER BY c.grand_total DESC
    ), '[]'::jsonb) AS store_breakdown
    FROM (
      SELECT
        store_id, store_name,
        SUM(cash_amt)::NUMERIC AS cash_total,
        SUM(upi_amt)::NUMERIC AS upi_total,
        SUM(online_amt)::NUMERIC AS online_total,
        SUM(card_amt)::NUMERIC AS card_total,
        SUM(credit_amt)::NUMERIC AS credit_total,
        SUM(row_total)::NUMERIC AS grand_total
      FROM combined
      GROUP BY store_id, store_name
    ) c
  ),
  by_day AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'date', d.txn_date,
        'cash', d.cash_total,
        'upi', d.upi_total,
        'online', d.online_total,
        'card', d.card_total,
        'credit', d.credit_total,
        'total', d.grand_total
      ) ORDER BY d.txn_date ASC
    ), '[]'::jsonb) AS daily_trend
    FROM (
      SELECT
        txn_date,
        SUM(cash_amt)::NUMERIC AS cash_total,
        SUM(upi_amt)::NUMERIC AS upi_total,
        SUM(online_amt)::NUMERIC AS online_total,
        SUM(card_amt)::NUMERIC AS card_total,
        SUM(credit_amt)::NUMERIC AS credit_total,
        SUM(row_total)::NUMERIC AS grand_total
      FROM combined
      GROUP BY txn_date
    ) d
  )
  SELECT
    (st.revenue + pt.revenue)::NUMERIC AS total_revenue,
    st.sessions AS total_sessions,
    st.tips AS total_tips,
    st.s_cash AS svc_cash,
    st.s_upi AS svc_upi,
    st.s_online AS svc_online,
    st.s_card AS svc_card,
    st.s_credit AS svc_credit,
    pt.p_cash AS prod_cash,
    pt.p_upi AS prod_upi,
    pt.p_online AS prod_online,
    pt.p_card AS prod_card,
    pt.p_credit AS prod_credit,
    bs.store_breakdown,
    bd.daily_trend
  FROM svc_totals st, prod_totals pt, by_store bs, by_day bd;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION get_owner_daily_report(
  p_business_id UUID,
  p_date DATE,
  p_store_id UUID DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  total_revenue NUMERIC,
  total_sessions INT,
  total_tips NUMERIC,
  avg_ticket NUMERIC,
  cash_amount NUMERIC,
  upi_amount NUMERIC,
  online_amount NUMERIC,
  card_amount NUMERIC,
  credit_amount NUMERIC,
  walk_in_count INT,
  booking_count INT,
  phone_booking_count INT,
  staff_breakdown JSONB,
  store_breakdown JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH day_sessions AS (
    SELECT sh.*,
      s.store_name
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE s.business_id = p_business_id
      AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) = p_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  day_sessions_ext AS (
    SELECT ds.*,
      CASE
        WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ds.split_payments->>'CASH')::numeric, 0)
        WHEN ds.payment_method = 'CASH' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
        ELSE 0
      END AS cash_amt,
      CASE
        WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ds.split_payments->>'UPI')::numeric, 0)
        WHEN ds.payment_method = 'UPI' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
        ELSE 0
      END AS upi_amt,
      CASE
        WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ds.split_payments->>'ONLINE')::numeric, 0)
        WHEN ds.payment_method = 'ONLINE' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
        ELSE 0
      END AS online_amt,
      CASE
        WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ds.split_payments->>'CARD')::numeric, 0)
        WHEN ds.payment_method = 'CARD' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
        ELSE 0
      END AS card_amt,
      CASE
        WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '')
          THEN COALESCE((ds.split_payments->>'CREDIT')::numeric, 0)
        ELSE 0
      END AS credit_amt
    FROM day_sessions ds
  ),
  totals AS (
    SELECT
      COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS total_revenue,
      COUNT(*)::INT AS total_sessions,
      COALESCE(SUM(dse.tip_amount), 0)::NUMERIC AS total_tips,
      COALESCE(AVG(dse.total_amount), 0)::NUMERIC AS avg_ticket
    FROM day_sessions_ext dse
  ),
  payments AS (
    SELECT
      COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_amount,
      COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_amount,
      COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_amount,
      COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_amount,
      COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_amount
    FROM day_sessions_ext dse
  ),
  session_types AS (
    SELECT
      COUNT(*) FILTER (WHERE dse.session_type = 'WALK_IN')::INT AS walk_in_count,
      COUNT(*) FILTER (WHERE dse.session_type = 'ONLINE_BOOKING')::INT AS booking_count,
      COUNT(*) FILTER (WHERE dse.session_type = 'PHONE_BOOKING')::INT AS phone_booking_count
    FROM day_sessions_ext dse
  ),
  by_staff AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'employeeId', staff_data.employee_id,
        'employeeName', staff_data.employee_name,
        'revenue', staff_data.revenue,
        'sessions', staff_data.sessions,
        'tips', staff_data.tips,
        'avgTicket', staff_data.avg_ticket,
        'cash', staff_data.cash_total,
        'upi', staff_data.upi_total,
        'online', staff_data.online_total,
        'card', staff_data.card_total,
        'credit', staff_data.credit_total,
        'walkIns', staff_data.walk_ins,
        'bookings', staff_data.bookings,
        'phoneBookings', staff_data.phone_bookings,
        'topServices', staff_data.top_services
      ) ORDER BY staff_data.revenue DESC
    ), '[]'::jsonb) AS staff_breakdown
    FROM (
      SELECT
        dse.employee_id,
        dse.employee_name,
        COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS revenue,
        COUNT(*)::INT AS sessions,
        COALESCE(SUM(dse.tip_amount), 0)::NUMERIC AS tips,
        COALESCE(AVG(dse.total_amount), 0)::NUMERIC AS avg_ticket,
        COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_total,
        COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_total,
        COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_total,
        COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_total,
        COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_total,
        COUNT(*) FILTER (WHERE dse.session_type = 'WALK_IN')::INT AS walk_ins,
        COUNT(*) FILTER (WHERE dse.session_type = 'ONLINE_BOOKING')::INT AS bookings,
        COUNT(*) FILTER (WHERE dse.session_type = 'PHONE_BOOKING')::INT AS phone_bookings,
        (
          SELECT COALESCE(jsonb_agg(
            jsonb_build_object('name', svc_agg.svc_name, 'count', svc_agg.svc_count)
            ORDER BY svc_agg.svc_count DESC
          ), '[]'::jsonb)
          FROM (
            SELECT
              svc.value->>'name' AS svc_name,
              COUNT(*)::INT AS svc_count
            FROM day_sessions_ext inner_dse,
              jsonb_array_elements(inner_dse.services) AS svc(value)
            WHERE inner_dse.employee_id = dse.employee_id
            GROUP BY svc.value->>'name'
            ORDER BY COUNT(*) DESC
            LIMIT 3
          ) svc_agg
        ) AS top_services
      FROM day_sessions_ext dse
      WHERE dse.employee_id IS NOT NULL
      GROUP BY dse.employee_id, dse.employee_name
    ) staff_data
  ),
  by_store AS (
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'storeId', store_data.store_id,
        'storeName', store_data.store_name,
        'revenue', store_data.revenue,
        'sessions', store_data.sessions,
        'staffCount', store_data.staff_count,
        'cash', store_data.cash_total,
        'upi', store_data.upi_total,
        'online', store_data.online_total,
        'card', store_data.card_total,
        'credit', store_data.credit_total
      ) ORDER BY store_data.revenue DESC
    ), '[]'::jsonb) AS store_breakdown
    FROM (
      SELECT
        dse.store_id,
        dse.store_name,
        COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS revenue,
        COUNT(*)::INT AS sessions,
        COUNT(DISTINCT dse.employee_id)::INT AS staff_count,
        COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_total,
        COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_total,
        COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_total,
        COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_total,
        COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_total
      FROM day_sessions_ext dse
      GROUP BY dse.store_id, dse.store_name
    ) store_data
  )
  SELECT
    t.total_revenue,
    t.total_sessions,
    t.total_tips,
    t.avg_ticket,
    p.cash_amount,
    p.upi_amount,
    p.online_amount,
    p.card_amount,
    p.credit_amount,
    st.walk_in_count,
    st.booking_count,
    st.phone_booking_count,
    bs.staff_breakdown,
    bst.store_breakdown
  FROM totals t, payments p, session_types st, by_staff bs, by_store bst;
END;
$$ LANGUAGE plpgsql;
