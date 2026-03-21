-- Migration 082: Update report functions for cross-midnight business_date support
-- Uses COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE ...)) pattern

-- Drop existing functions first (return types changed)
DROP FUNCTION IF EXISTS get_staff_daily_summary(UUID, UUID, DATE, TEXT);
DROP FUNCTION IF EXISTS get_owner_daily_report(UUID, DATE, UUID, TEXT);
DROP FUNCTION IF EXISTS get_payment_report(UUID, DATE, DATE, UUID, TEXT);
DROP FUNCTION IF EXISTS get_staff_performance_report(UUID, UUID, DATE, DATE, UUID, TEXT);

-- Update get_staff_daily_summary to use business_date
CREATE OR REPLACE FUNCTION get_staff_daily_summary(
  p_employee_id UUID,
  p_business_id UUID,
  p_date DATE,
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
  top_services JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH day_sessions AS (
    SELECT sh.*
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE sh.employee_id = p_employee_id
      AND s.business_id = p_business_id
      AND COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) = p_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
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
        WHEN ds.payment_method = 'CREDIT' THEN ds.total_amount + COALESCE(ds.tip_amount, 0)
        ELSE 0
      END AS credit_amt
    FROM day_sessions ds
  )
  SELECT
    COALESCE(SUM(dse.total_amount), 0)::NUMERIC,
    COUNT(*)::INT,
    COALESCE(SUM(dse.tip_amount), 0)::NUMERIC,
    COALESCE(AVG(dse.total_amount), 0)::NUMERIC,
    COALESCE(SUM(dse.cash_amt), 0)::NUMERIC,
    COALESCE(SUM(dse.upi_amt), 0)::NUMERIC,
    COALESCE(SUM(dse.online_amt), 0)::NUMERIC,
    COALESCE(SUM(dse.card_amt), 0)::NUMERIC,
    COALESCE(SUM(dse.credit_amt), 0)::NUMERIC,
    COUNT(*) FILTER (WHERE dse.session_type = 'WALK_IN')::INT,
    COUNT(*) FILTER (WHERE dse.session_type = 'ONLINE_BOOKING')::INT,
    COUNT(*) FILTER (WHERE dse.session_type = 'PHONE_BOOKING')::INT,
    (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', svc_agg.svc_name, 'count', svc_agg.svc_count) ORDER BY svc_agg.svc_count DESC), '[]'::jsonb)
     FROM (
       SELECT svc.value->>'name' AS svc_name, COUNT(*)::INT AS svc_count
       FROM day_sessions_ext inner_dse, jsonb_array_elements(inner_dse.services) AS svc(value)
       GROUP BY svc.value->>'name'
       ORDER BY COUNT(*) DESC LIMIT 5
     ) svc_agg
    )
  FROM day_sessions_ext dse;
END;
$$ LANGUAGE plpgsql;

-- Update get_owner_daily_report to use business_date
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
    SELECT sh.*, s.store_name
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE s.business_id = p_business_id
      AND COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) = p_date
      AND sh.status = 'completed'
      AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  day_sessions_ext AS (
    SELECT ds.*,
      CASE WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '') THEN COALESCE((ds.split_payments->>'CASH')::numeric, 0) WHEN ds.payment_method = 'CASH' THEN ds.total_amount + COALESCE(ds.tip_amount, 0) ELSE 0 END AS cash_amt,
      CASE WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '') THEN COALESCE((ds.split_payments->>'UPI')::numeric, 0) WHEN ds.payment_method = 'UPI' THEN ds.total_amount + COALESCE(ds.tip_amount, 0) ELSE 0 END AS upi_amt,
      CASE WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '') THEN COALESCE((ds.split_payments->>'ONLINE')::numeric, 0) WHEN ds.payment_method = 'ONLINE' THEN ds.total_amount + COALESCE(ds.tip_amount, 0) ELSE 0 END AS online_amt,
      CASE WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '') THEN COALESCE((ds.split_payments->>'CARD')::numeric, 0) WHEN ds.payment_method = 'CARD' THEN ds.total_amount + COALESCE(ds.tip_amount, 0) ELSE 0 END AS card_amt,
      CASE WHEN ds.split_payments IS NOT NULL AND ds.split_payments::text NOT IN ('null', '[]', '{}', '') THEN COALESCE((ds.split_payments->>'CREDIT')::numeric, 0) WHEN ds.payment_method = 'CREDIT' THEN ds.total_amount + COALESCE(ds.tip_amount, 0) ELSE 0 END AS credit_amt
    FROM day_sessions ds
  ),
  totals AS (
    SELECT COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS total_revenue, COUNT(*)::INT AS total_sessions, COALESCE(SUM(dse.tip_amount), 0)::NUMERIC AS total_tips, COALESCE(AVG(dse.total_amount), 0)::NUMERIC AS avg_ticket FROM day_sessions_ext dse
  ),
  payments AS (
    SELECT COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_amount, COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_amount, COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_amount, COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_amount, COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_amount FROM day_sessions_ext dse
  ),
  session_types AS (
    SELECT COUNT(*) FILTER (WHERE dse.session_type = 'WALK_IN')::INT AS walk_in_count, COUNT(*) FILTER (WHERE dse.session_type = 'ONLINE_BOOKING')::INT AS booking_count, COUNT(*) FILTER (WHERE dse.session_type = 'PHONE_BOOKING')::INT AS phone_booking_count FROM day_sessions_ext dse
  ),
  by_staff AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('employeeId', sd.employee_id, 'employeeName', sd.employee_name, 'revenue', sd.revenue, 'sessions', sd.sessions, 'tips', sd.tips, 'avgTicket', sd.avg_ticket, 'cash', sd.cash_total, 'upi', sd.upi_total, 'online', sd.online_total, 'card', sd.card_total, 'credit', sd.credit_total, 'walkIns', sd.walk_ins, 'bookings', sd.bookings, 'phoneBookings', sd.phone_bookings, 'topServices', sd.top_services) ORDER BY sd.revenue DESC), '[]'::jsonb) AS staff_breakdown
    FROM (
      SELECT dse.employee_id, dse.employee_name, COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS revenue, COUNT(*)::INT AS sessions, COALESCE(SUM(dse.tip_amount), 0)::NUMERIC AS tips, COALESCE(AVG(dse.total_amount), 0)::NUMERIC AS avg_ticket, COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_total, COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_total, COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_total, COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_total, COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_total, COUNT(*) FILTER (WHERE dse.session_type = 'WALK_IN')::INT AS walk_ins, COUNT(*) FILTER (WHERE dse.session_type = 'ONLINE_BOOKING')::INT AS bookings, COUNT(*) FILTER (WHERE dse.session_type = 'PHONE_BOOKING')::INT AS phone_bookings,
        (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', sa.svc_name, 'count', sa.svc_count) ORDER BY sa.svc_count DESC), '[]'::jsonb) FROM (SELECT svc.value->>'name' AS svc_name, COUNT(*)::INT AS svc_count FROM day_sessions_ext idse, jsonb_array_elements(idse.services) AS svc(value) WHERE idse.employee_id = dse.employee_id GROUP BY svc.value->>'name' ORDER BY COUNT(*) DESC LIMIT 3) sa) AS top_services
      FROM day_sessions_ext dse WHERE dse.employee_id IS NOT NULL GROUP BY dse.employee_id, dse.employee_name
    ) sd
  ),
  by_store AS (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('storeId', sd.store_id, 'storeName', sd.store_name, 'revenue', sd.revenue, 'sessions', sd.sessions, 'staffCount', sd.staff_count, 'cash', sd.cash_total, 'upi', sd.upi_total, 'online', sd.online_total, 'card', sd.card_total, 'credit', sd.credit_total) ORDER BY sd.revenue DESC), '[]'::jsonb) AS store_breakdown
    FROM (
      SELECT dse.store_id, dse.store_name, COALESCE(SUM(dse.total_amount), 0)::NUMERIC AS revenue, COUNT(*)::INT AS sessions, COUNT(DISTINCT dse.employee_id)::INT AS staff_count, COALESCE(SUM(dse.cash_amt), 0)::NUMERIC AS cash_total, COALESCE(SUM(dse.upi_amt), 0)::NUMERIC AS upi_total, COALESCE(SUM(dse.online_amt), 0)::NUMERIC AS online_total, COALESCE(SUM(dse.card_amt), 0)::NUMERIC AS card_total, COALESCE(SUM(dse.credit_amt), 0)::NUMERIC AS credit_total
      FROM day_sessions_ext dse GROUP BY dse.store_id, dse.store_name
    ) sd
  )
  SELECT t.total_revenue, t.total_sessions, t.total_tips, t.avg_ticket, p.cash_amount, p.upi_amount, p.online_amount, p.card_amount, p.credit_amount, st.walk_in_count, st.booking_count, st.phone_booking_count, bs.staff_breakdown, bst.store_breakdown
  FROM totals t, payments p, session_types st, by_staff bs, by_store bst;
END;
$$ LANGUAGE plpgsql;

-- Update get_payment_report to use business_date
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
  WITH filtered AS (
    SELECT sh.*,
      COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) AS txn_date,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CASH')::numeric,0) WHEN sh.payment_method='CASH' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS cash_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'UPI')::numeric,0) WHEN sh.payment_method='UPI' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS upi_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'ONLINE')::numeric,0) WHEN sh.payment_method='ONLINE' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS online_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CARD')::numeric,0) WHEN sh.payment_method='CARD' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS card_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CREDIT')::numeric,0) WHEN sh.payment_method='CREDIT' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS credit_amt
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE s.business_id = p_business_id
      AND COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed' AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  totals AS (SELECT COALESCE(SUM(total_amount),0)::NUMERIC AS tr, COUNT(*)::INT AS ts, COALESCE(SUM(tip_amount),0)::NUMERIC AS tt, COALESCE(SUM(cash_amt),0)::NUMERIC AS ca, COALESCE(SUM(upi_amt),0)::NUMERIC AS ua, COALESCE(SUM(online_amt),0)::NUMERIC AS oa, COALESCE(SUM(card_amt),0)::NUMERIC AS cda, COALESCE(SUM(credit_amt),0)::NUMERIC AS cra FROM filtered),
  daily AS (SELECT COALESCE(jsonb_agg(jsonb_build_object('date',d.txn_date,'revenue',d.rev,'sessions',d.sess,'cash',d.c,'upi',d.u,'online',d.o,'card',d.cd,'credit',d.cr) ORDER BY d.txn_date),'[]'::jsonb) AS daily_trend FROM (SELECT f.txn_date, SUM(f.total_amount)::NUMERIC AS rev, COUNT(*)::INT AS sess, SUM(f.cash_amt)::NUMERIC AS c, SUM(f.upi_amt)::NUMERIC AS u, SUM(f.online_amt)::NUMERIC AS o, SUM(f.card_amt)::NUMERIC AS cd, SUM(f.credit_amt)::NUMERIC AS cr FROM filtered f GROUP BY f.txn_date) d),
  by_store AS (SELECT COALESCE(jsonb_agg(jsonb_build_object('storeId',sd.store_id,'storeName',sn.store_name,'revenue',sd.rev,'sessions',sd.sess,'cash',sd.c,'upi',sd.u,'online',sd.o,'card',sd.cd,'credit',sd.cr) ORDER BY sd.rev DESC),'[]'::jsonb) AS store_breakdown FROM (SELECT f.store_id, SUM(f.total_amount)::NUMERIC AS rev, COUNT(*)::INT AS sess, SUM(f.cash_amt)::NUMERIC AS c, SUM(f.upi_amt)::NUMERIC AS u, SUM(f.online_amt)::NUMERIC AS o, SUM(f.card_amt)::NUMERIC AS cd, SUM(f.credit_amt)::NUMERIC AS cr FROM filtered f GROUP BY f.store_id) sd JOIN stores sn ON sn.store_id = sd.store_id),
  prod_totals AS (
    SELECT
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CASH' OR (ps.split_payments->>'CASH')::numeric > 0 THEN COALESCE((ps.split_payments->>'CASH')::numeric, ps.total_amount) ELSE 0 END), 0)::NUMERIC AS pc,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'UPI' OR (ps.split_payments->>'UPI')::numeric > 0 THEN COALESCE((ps.split_payments->>'UPI')::numeric, ps.total_amount) ELSE 0 END), 0)::NUMERIC AS pu,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'ONLINE' OR (ps.split_payments->>'ONLINE')::numeric > 0 THEN COALESCE((ps.split_payments->>'ONLINE')::numeric, ps.total_amount) ELSE 0 END), 0)::NUMERIC AS po,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CARD' OR (ps.split_payments->>'CARD')::numeric > 0 THEN COALESCE((ps.split_payments->>'CARD')::numeric, ps.total_amount) ELSE 0 END), 0)::NUMERIC AS pcd,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CREDIT' OR (ps.split_payments->>'CREDIT')::numeric > 0 THEN COALESCE((ps.split_payments->>'CREDIT')::numeric, ps.total_amount) ELSE 0 END), 0)::NUMERIC AS pcr
    FROM product_sales ps
    JOIN stores s ON s.store_id = ps.store_id
    WHERE s.business_id = p_business_id
      AND DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone) BETWEEN p_start_date AND p_end_date
      AND (p_store_id IS NULL OR ps.store_id = p_store_id)
  )
  SELECT t.tr, t.ts, t.tt, t.ca, t.ua, t.oa, t.cda, t.cra, pt.pc, pt.pu, pt.po, pt.pcd, pt.pcr, bs.store_breakdown, d.daily_trend
  FROM totals t, daily d, by_store bs, prod_totals pt;
END;
$$ LANGUAGE plpgsql;

-- Update get_staff_performance_report to use business_date
CREATE OR REPLACE FUNCTION get_staff_performance_report(
  p_staff_id UUID,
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
  avg_ticket NUMERIC,
  cash_amount NUMERIC,
  upi_amount NUMERIC,
  online_amount NUMERIC,
  card_amount NUMERIC,
  credit_amount NUMERIC,
  services_breakdown JSONB,
  daily_data JSONB,
  attendance_data JSONB
) AS $$
BEGIN
  RETURN QUERY
  WITH filtered AS (
    SELECT sh.*,
      COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) AS txn_date,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CASH')::numeric,0) WHEN sh.payment_method='CASH' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS cash_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'UPI')::numeric,0) WHEN sh.payment_method='UPI' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS upi_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'ONLINE')::numeric,0) WHEN sh.payment_method='ONLINE' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS online_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CARD')::numeric,0) WHEN sh.payment_method='CARD' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS card_amt,
      CASE WHEN sh.split_payments IS NOT NULL AND sh.split_payments::text NOT IN ('null','[]','{}','') THEN COALESCE((sh.split_payments->>'CREDIT')::numeric,0) WHEN sh.payment_method='CREDIT' THEN sh.total_amount+COALESCE(sh.tip_amount,0) ELSE 0 END AS credit_amt
    FROM service_history sh
    JOIN stores s ON s.store_id = sh.store_id
    WHERE sh.employee_id = p_staff_id AND s.business_id = p_business_id
      AND COALESCE(sh.business_date, DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed' AND sh.is_deleted = FALSE
      AND (p_store_id IS NULL OR sh.store_id = p_store_id)
  ),
  totals AS (SELECT COALESCE(SUM(total_amount),0)::NUMERIC AS tr, COUNT(*)::INT AS ts, COALESCE(SUM(tip_amount),0)::NUMERIC AS tt, COALESCE(AVG(total_amount),0)::NUMERIC AS at, COALESCE(SUM(cash_amt),0)::NUMERIC AS ca, COALESCE(SUM(upi_amt),0)::NUMERIC AS ua, COALESCE(SUM(online_amt),0)::NUMERIC AS oa, COALESCE(SUM(card_amt),0)::NUMERIC AS cda, COALESCE(SUM(credit_amt),0)::NUMERIC AS cra FROM filtered),
  svcs AS (SELECT COALESCE(jsonb_agg(jsonb_build_object('name',sa.svc_name,'count',sa.cnt,'revenue',sa.rev) ORDER BY sa.rev DESC),'[]'::jsonb) AS services_breakdown FROM (SELECT svc.value->>'name' AS svc_name, COUNT(*)::INT AS cnt, SUM(COALESCE((svc.value->>'price')::numeric,0))::NUMERIC AS rev FROM filtered f, jsonb_array_elements(f.services) AS svc(value) GROUP BY svc.value->>'name') sa),
  daily AS (SELECT COALESCE(jsonb_agg(jsonb_build_object('date',d.txn_date,'displayDate',to_char(d.txn_date, 'DD Mon'),'revenue',d.rev,'sessions',d.sess,'tips',d.tips) ORDER BY d.txn_date),'[]'::jsonb) AS daily_data FROM (SELECT f.txn_date, SUM(f.total_amount)::NUMERIC AS rev, COUNT(*)::INT AS sess, SUM(f.tip_amount)::NUMERIC AS tips FROM filtered f GROUP BY f.txn_date) d),
  attendance AS (SELECT COALESCE(jsonb_agg(jsonb_build_object('date',ecr.clock_date,'clockIn',ecr.clock_in_time,'clockOut',ecr.clock_out_time,'hours',ecr.actual_hours,'breaks',ecr.break_hours,'isLate',ecr.is_late,'lateMinutes',ecr.late_minutes) ORDER BY ecr.clock_date),'[]'::jsonb) AS attendance_data FROM employee_clock_records ecr WHERE ecr.staff_id = p_staff_id AND ecr.clock_date BETWEEN p_start_date AND p_end_date AND ecr.is_deleted = FALSE)
  SELECT t.tr, t.ts, t.tt, t.at, t.ca, t.ua, t.oa, t.cda, t.cra, s.services_breakdown, d.daily_data, a.attendance_data
  FROM totals t, svcs s, daily d, attendance a;
END;
$$ LANGUAGE plpgsql;
