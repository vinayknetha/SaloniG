-- Migration: 061_payment_report.sql
-- PostgreSQL function to compute payment breakdown report for a business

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
  prod_cash NUMERIC,
  prod_upi NUMERIC,
  prod_online NUMERIC,
  prod_card NUMERIC,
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
      END AS card_amt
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
      END AS card_amt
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
      COALESCE(SUM(card_amt), 0)::NUMERIC AS s_card
    FROM svc
  ),
  prod_totals AS (
    SELECT
      COALESCE(SUM(total_amount), 0)::NUMERIC AS revenue,
      COALESCE(SUM(cash_amt), 0)::NUMERIC AS p_cash,
      COALESCE(SUM(upi_amt), 0)::NUMERIC AS p_upi,
      COALESCE(SUM(online_amt), 0)::NUMERIC AS p_online,
      COALESCE(SUM(card_amt), 0)::NUMERIC AS p_card
    FROM prod
  ),
  combined AS (
    SELECT store_id, store_name, txn_date, cash_amt, upi_amt, online_amt, card_amt,
           total_amount AS row_total
    FROM svc
    UNION ALL
    SELECT store_id, store_name, txn_date, cash_amt, upi_amt, online_amt, card_amt,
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
    pt.p_cash AS prod_cash,
    pt.p_upi AS prod_upi,
    pt.p_online AS prod_online,
    pt.p_card AS prod_card,
    bs.store_breakdown,
    bd.daily_trend
  FROM svc_totals st, prod_totals pt, by_store bs, by_day bd;
END;
$$ LANGUAGE plpgsql;
