-- ============================================================================
-- Migration 092: Profit & Loss Report stored function
-- ============================================================================

CREATE OR REPLACE FUNCTION get_profit_loss_report(
  p_business_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_store_id UUID DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  -- Revenue
  service_revenue NUMERIC,
  product_revenue NUMERIC,
  total_tips NUMERIC,
  total_discounts NUMERIC,
  total_tax_collected NUMERIC,
  gross_revenue NUMERIC,
  net_revenue NUMERIC,
  total_sessions INT,
  -- Payment breakdown
  pay_cash NUMERIC,
  pay_upi NUMERIC,
  pay_card NUMERIC,
  pay_online NUMERIC,
  pay_credit NUMERIC,
  -- Expenses
  total_expenses NUMERIC,
  expense_count INT,
  expense_categories JSONB,
  -- COGS
  product_cogs NUMERIC,
  -- Cash flow
  total_cash_in NUMERIC,
  cash_in_count INT,
  total_cash_out NUMERIC,
  cash_out_count INT,
  avg_opening_cash NUMERIC,
  avg_closing_cash NUMERIC,
  -- Advances
  advances_disbursed NUMERIC,
  advances_disbursed_count INT,
  advances_recovered NUMERIC,
  outstanding_advances NUMERIC,
  -- Commissions
  total_commissions NUMERIC,
  commission_count INT,
  -- Profitability
  gross_profit NUMERIC,
  operating_expenses NUMERIC,
  net_profit NUMERIC,
  profit_margin NUMERIC,
  -- Previous period comparison
  prev_gross_revenue NUMERIC,
  prev_net_revenue NUMERIC,
  prev_total_expenses NUMERIC,
  prev_net_profit NUMERIC,
  -- Store breakdown
  store_breakdown JSONB,
  -- Revenue by payment method per store
  revenue_by_store JSONB,
  -- Expense category breakdown
  expense_by_store JSONB,
  -- Advance by store
  advance_by_store JSONB,
  -- Top expense categories
  top_expenses JSONB
) LANGUAGE plpgsql AS $$
DECLARE
  v_period_days INT;
  v_prev_start DATE;
  v_prev_end DATE;
BEGIN
  -- Calculate previous period
  v_period_days := p_end_date - p_start_date + 1;
  v_prev_end := p_start_date - 1;
  v_prev_start := v_prev_end - v_period_days + 1;

  RETURN QUERY
  WITH
  -- Filter stores
  active_stores AS (
    SELECT s.store_id, s.store_name
    FROM stores s
    WHERE s.business_id = p_business_id
      AND (p_store_id IS NULL OR s.store_id = p_store_id)
  ),

  -- SERVICE REVENUE (current period)
  svc AS (
    SELECT
      COALESCE(SUM(sh.total_amount), 0) AS rev,
      COALESCE(SUM(sh.tip_amount), 0) AS tips,
      COALESCE(SUM(COALESCE(sh.discount_adjustment, 0) + COALESCE(sh.discount_amount_checkout, 0)), 0) AS discounts,
      COUNT(*)::int AS sessions,
      sh.store_id
    FROM service_history sh
    JOIN active_stores ast ON sh.store_id = ast.store_id
    WHERE COALESCE(sh.business_date, (sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed' AND sh.is_deleted = FALSE
    GROUP BY sh.store_id
  ),
  svc_totals AS (
    SELECT COALESCE(SUM(rev), 0) AS total_rev,
           COALESCE(SUM(tips), 0) AS total_tips,
           COALESCE(SUM(discounts), 0) AS total_discounts,
           COALESCE(SUM(sessions), 0)::int AS total_sessions
    FROM svc
  ),

  -- SERVICE PAYMENT BREAKDOWN
  svc_pay AS (
    SELECT
      COALESCE(SUM(CASE WHEN sh.payment_method = 'CASH' THEN sh.total_amount ELSE 0 END), 0) AS cash,
      COALESCE(SUM(CASE WHEN sh.payment_method = 'UPI' THEN sh.total_amount ELSE 0 END), 0) AS upi,
      COALESCE(SUM(CASE WHEN sh.payment_method = 'CARD' THEN sh.total_amount ELSE 0 END), 0) AS card,
      COALESCE(SUM(CASE WHEN sh.payment_method = 'ONLINE' THEN sh.total_amount ELSE 0 END), 0) AS online,
      COALESCE(SUM(CASE WHEN sh.payment_method = 'CREDIT' THEN sh.total_amount ELSE 0 END), 0) AS credit
    FROM service_history sh
    JOIN active_stores ast ON sh.store_id = ast.store_id
    WHERE COALESCE(sh.business_date, (sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date
      AND sh.status = 'completed' AND sh.is_deleted = FALSE
  ),

  -- PRODUCT REVENUE
  prod AS (
    SELECT
      COALESCE(SUM(ps.total_amount), 0) AS rev,
      COALESCE(SUM(ps.tax_amount), 0) AS tax,
      COALESCE(SUM(ps.discount_amount), 0) AS discounts,
      ps.store_id
    FROM product_sales ps
    JOIN active_stores ast ON ps.store_id = ast.store_id
    WHERE ps.business_id = p_business_id
      AND (ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date
      AND ps.status IN ('completed', 'partially_returned')
    GROUP BY ps.store_id
  ),
  prod_totals AS (
    SELECT COALESCE(SUM(rev), 0) AS total_rev,
           COALESCE(SUM(tax), 0) AS total_tax,
           COALESCE(SUM(discounts), 0) AS total_discounts
    FROM prod
  ),

  -- PRODUCT COGS
  cogs AS (
    SELECT COALESCE(SUM(psi.quantity * COALESCE(p.cost_price, 0)), 0) AS total_cogs
    FROM product_sale_items psi
    JOIN product_sales ps ON psi.sale_id = ps.sale_id
    JOIN products p ON psi.product_id = p.product_id
    JOIN active_stores ast ON ps.store_id = ast.store_id
    WHERE ps.business_id = p_business_id
      AND (ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date
      AND ps.status IN ('completed', 'partially_returned')
  ),

  -- PRODUCT PAYMENT BREAKDOWN
  prod_pay AS (
    SELECT
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CASH' THEN ps.total_amount ELSE 0 END), 0) AS cash,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'UPI' THEN ps.total_amount ELSE 0 END), 0) AS upi,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CARD' THEN ps.total_amount ELSE 0 END), 0) AS card,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'ONLINE' THEN ps.total_amount ELSE 0 END), 0) AS online,
      COALESCE(SUM(CASE WHEN ps.payment_method = 'CREDIT' THEN ps.total_amount ELSE 0 END), 0) AS credit
    FROM product_sales ps
    JOIN active_stores ast ON ps.store_id = ast.store_id
    WHERE ps.business_id = p_business_id
      AND (ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date
      AND ps.status IN ('completed', 'partially_returned')
  ),

  -- EXPENSES (cash_ops type OUT)
  exp AS (
    SELECT
      COALESCE(SUM(co.amount), 0) AS total,
      COUNT(*)::int AS cnt,
      co.store_id
    FROM cash_ops co
    JOIN active_stores ast ON co.store_id = ast.store_id
    WHERE co.type = 'OUT'
      AND co.date BETWEEN p_start_date AND p_end_date
    GROUP BY co.store_id
  ),
  exp_totals AS (
    SELECT COALESCE(SUM(total), 0) AS total_exp,
           COALESCE(SUM(cnt), 0)::int AS total_cnt
    FROM exp
  ),

  -- EXPENSE CATEGORY BREAKDOWN
  exp_cats AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'category', cat_name,
          'amount', cat_total,
          'count', cat_count
        ) ORDER BY cat_total DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT COALESCE(ec.name, co.category, 'Uncategorized') AS cat_name,
             SUM(co.amount) AS cat_total,
             COUNT(*)::int AS cat_count
      FROM cash_ops co
      JOIN active_stores ast ON co.store_id = ast.store_id
      LEFT JOIN expense_categories ec ON co.category_id = ec.category_id
      WHERE co.type = 'OUT'
        AND co.date BETWEEN p_start_date AND p_end_date
      GROUP BY COALESCE(ec.name, co.category, 'Uncategorized')
    ) cats
  ),

  -- TOP 5 EXPENSE CATEGORIES
  top_exp AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object('category', cat_name, 'amount', cat_total, 'count', cat_count)
        ORDER BY cat_total DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT COALESCE(ec.name, co.category, 'Uncategorized') AS cat_name,
             SUM(co.amount) AS cat_total,
             COUNT(*)::int AS cat_count
      FROM cash_ops co
      JOIN active_stores ast ON co.store_id = ast.store_id
      LEFT JOIN expense_categories ec ON co.category_id = ec.category_id
      WHERE co.type = 'OUT'
        AND co.date BETWEEN p_start_date AND p_end_date
      GROUP BY COALESCE(ec.name, co.category, 'Uncategorized')
      ORDER BY cat_total DESC
      LIMIT 5
    ) t
  ),

  -- CASH FLOW (cash_ops IN and OUT)
  cashflow AS (
    SELECT
      COALESCE(SUM(CASE WHEN co.type = 'IN' THEN co.amount ELSE 0 END), 0) AS ci_total,
      COUNT(CASE WHEN co.type = 'IN' THEN 1 END)::int AS ci_count,
      COALESCE(SUM(CASE WHEN co.type = 'OUT' THEN co.amount ELSE 0 END), 0) AS co_total,
      COUNT(CASE WHEN co.type = 'OUT' THEN 1 END)::int AS co_count
    FROM cash_ops co
    JOIN active_stores ast ON co.store_id = ast.store_id
    WHERE co.date BETWEEN p_start_date AND p_end_date
  ),

  -- STORE DAILY OPS (opening/closing cash averages)
  store_cash AS (
    SELECT
      COALESCE(AVG(sdo.opening_cash), 0) AS avg_open,
      COALESCE(AVG(sdo.closing_cash), 0) AS avg_close
    FROM store_daily_operations sdo
    JOIN active_stores ast ON sdo.store_id = ast.store_id
    WHERE sdo.operation_date BETWEEN p_start_date AND p_end_date
      AND sdo.opening_cash IS NOT NULL
  ),

  -- ADVANCES
  adv AS (
    SELECT
      COALESCE(SUM(cr.amount), 0) AS disbursed,
      COUNT(*)::int AS disbursed_count
    FROM cash_requests cr
    JOIN stores s ON cr.store_id = s.store_id
    WHERE s.business_id = p_business_id
      AND UPPER(cr.status) = 'APPROVED'
      AND (to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date
          BETWEEN p_start_date AND p_end_date
      AND cr.is_deleted = false
      AND (p_store_id IS NULL OR cr.store_id = p_store_id)
  ),
  adv_outstanding AS (
    SELECT COALESCE(SUM(eb.advance_balance), 0) AS outstanding
    FROM employee_balances eb
    JOIN staff st ON eb.staff_id = st.staff_id
    WHERE st.business_id = p_business_id
      AND eb.advance_balance > 0
  ),
  adv_recovered AS (
    SELECT COALESCE(SUM(ea.amount_repaid), 0) AS recovered
    FROM employee_advances ea
    WHERE ea.business_id = p_business_id
      AND ea.status IN ('partially_repaid', 'repaid')
  ),

  -- COMMISSIONS
  comm AS (
    SELECT
      COALESCE(SUM(ce.commission_amount), 0) AS total_comm,
      COUNT(*)::int AS comm_count
    FROM commission_entries ce
    JOIN active_stores ast ON ce.store_id = ast.store_id
    WHERE ce.entry_date BETWEEN p_start_date AND p_end_date
      AND ce.status IN ('pending', 'approved', 'paid')
  ),

  -- PREVIOUS PERIOD
  prev_svc AS (
    SELECT COALESCE(SUM(sh.total_amount), 0) AS rev,
           COALESCE(SUM(sh.tip_amount), 0) AS tips,
           COALESCE(SUM(COALESCE(sh.discount_adjustment, 0) + COALESCE(sh.discount_amount_checkout, 0)), 0) AS discounts
    FROM service_history sh
    JOIN active_stores ast ON sh.store_id = ast.store_id
    WHERE COALESCE(sh.business_date, (sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN v_prev_start AND v_prev_end
      AND sh.status = 'completed' AND sh.is_deleted = FALSE
  ),
  prev_prod AS (
    SELECT COALESCE(SUM(ps.total_amount), 0) AS rev,
           COALESCE(SUM(ps.discount_amount), 0) AS discounts
    FROM product_sales ps
    JOIN active_stores ast ON ps.store_id = ast.store_id
    WHERE ps.business_id = p_business_id
      AND (ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN v_prev_start AND v_prev_end
      AND ps.status IN ('completed', 'partially_returned')
  ),
  prev_exp AS (
    SELECT COALESCE(SUM(co.amount), 0) AS total
    FROM cash_ops co
    JOIN active_stores ast ON co.store_id = ast.store_id
    WHERE co.type = 'OUT'
      AND co.date BETWEEN v_prev_start AND v_prev_end
  ),
  prev_cogs AS (
    SELECT COALESCE(SUM(psi.quantity * COALESCE(p.cost_price, 0)), 0) AS total
    FROM product_sale_items psi
    JOIN product_sales ps ON psi.sale_id = ps.sale_id
    JOIN products p ON psi.product_id = p.product_id
    JOIN active_stores ast ON ps.store_id = ast.store_id
    WHERE ps.business_id = p_business_id
      AND (ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN v_prev_start AND v_prev_end
      AND ps.status IN ('completed', 'partially_returned')
  ),
  prev_adv AS (
    SELECT COALESCE(SUM(cr.amount), 0) AS disbursed
    FROM cash_requests cr
    JOIN stores s ON cr.store_id = s.store_id
    WHERE s.business_id = p_business_id
      AND UPPER(cr.status) = 'APPROVED'
      AND (to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date
          BETWEEN v_prev_start AND v_prev_end
      AND cr.is_deleted = false
      AND (p_store_id IS NULL OR cr.store_id = p_store_id)
  ),
  prev_comm AS (
    SELECT COALESCE(SUM(ce.commission_amount), 0) AS total
    FROM commission_entries ce
    JOIN active_stores ast ON ce.store_id = ast.store_id
    WHERE ce.entry_date BETWEEN v_prev_start AND v_prev_end
      AND ce.status IN ('pending', 'approved', 'paid')
  ),

  -- STORE BREAKDOWN
  store_bk AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'storeId', sb.store_id,
          'storeName', sb.store_name,
          'serviceRevenue', sb.svc_rev,
          'productRevenue', sb.prod_rev,
          'tips', sb.tips,
          'discounts', sb.discounts,
          'revenue', sb.total_rev,
          'expenses', sb.expenses,
          'cogs', sb.cogs_val,
          'advances', sb.advances_val,
          'commissions', sb.comm_val,
          'netProfit', sb.total_rev - sb.discounts - sb.cogs_val - sb.expenses - sb.comm_val - sb.advances_val,
          'margin', CASE WHEN sb.total_rev > 0 THEN ROUND(((sb.total_rev - sb.discounts - sb.cogs_val - sb.expenses - sb.comm_val - sb.advances_val) / sb.total_rev) * 100, 1) ELSE 0 END
        ) ORDER BY sb.total_rev DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT
        ast.store_id,
        ast.store_name,
        COALESCE((SELECT SUM(sh2.total_amount) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0) AS svc_rev,
        COALESCE((SELECT SUM(ps2.total_amount) FROM product_sales ps2 WHERE ps2.store_id = ast.store_id AND ps2.business_id = p_business_id AND (ps2.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND ps2.status IN ('completed', 'partially_returned')), 0) AS prod_rev,
        COALESCE((SELECT SUM(sh2.tip_amount) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0) AS tips,
        COALESCE((SELECT SUM(COALESCE(sh2.discount_adjustment, 0) + COALESCE(sh2.discount_amount_checkout, 0)) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0)
        + COALESCE((SELECT SUM(ps2.discount_amount) FROM product_sales ps2 WHERE ps2.store_id = ast.store_id AND ps2.business_id = p_business_id AND (ps2.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND ps2.status IN ('completed', 'partially_returned')), 0) AS discounts,
        COALESCE((SELECT SUM(sh2.total_amount) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0)
        + COALESCE((SELECT SUM(ps2.total_amount) FROM product_sales ps2 WHERE ps2.store_id = ast.store_id AND ps2.business_id = p_business_id AND (ps2.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND ps2.status IN ('completed', 'partially_returned')), 0) AS total_rev,
        COALESCE((SELECT SUM(co2.amount) FROM cash_ops co2 WHERE co2.store_id = ast.store_id AND co2.type = 'OUT' AND co2.date BETWEEN p_start_date AND p_end_date), 0) AS expenses,
        COALESCE((SELECT SUM(psi2.quantity * COALESCE(pr2.cost_price, 0)) FROM product_sale_items psi2 JOIN product_sales ps3 ON psi2.sale_id = ps3.sale_id JOIN products pr2 ON psi2.product_id = pr2.product_id WHERE ps3.store_id = ast.store_id AND ps3.business_id = p_business_id AND (ps3.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND ps3.status IN ('completed', 'partially_returned')), 0) AS cogs_val,
        COALESCE((SELECT SUM(cr2.amount) FROM cash_requests cr2 WHERE cr2.store_id = ast.store_id AND UPPER(cr2.status) = 'APPROVED' AND (to_timestamp(cr2.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND cr2.is_deleted = false), 0) AS advances_val,
        COALESCE((SELECT SUM(ce2.commission_amount) FROM commission_entries ce2 WHERE ce2.store_id = ast.store_id AND ce2.entry_date BETWEEN p_start_date AND p_end_date AND ce2.status IN ('pending', 'approved', 'paid')), 0) AS comm_val
      FROM active_stores ast
    ) sb
  ),

  -- EXPENSE BY STORE
  exp_store AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object('storeId', store_id, 'storeName', store_name, 'amount', exp_total, 'count', exp_cnt)
        ORDER BY exp_total DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT ast.store_id, ast.store_name,
             COALESCE(SUM(co.amount), 0) AS exp_total,
             COUNT(co.id)::int AS exp_cnt
      FROM active_stores ast
      LEFT JOIN cash_ops co ON co.store_id = ast.store_id AND co.type = 'OUT' AND co.date BETWEEN p_start_date AND p_end_date
      GROUP BY ast.store_id, ast.store_name
    ) es
  ),

  -- ADVANCE BY STORE
  adv_store AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object('storeId', store_id, 'storeName', store_name, 'disbursed', adv_total, 'count', adv_cnt)
        ORDER BY adv_total DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT ast.store_id, ast.store_name,
             COALESCE(SUM(cr.amount), 0) AS adv_total,
             COUNT(cr.id)::int AS adv_cnt
      FROM active_stores ast
      LEFT JOIN cash_requests cr ON cr.store_id = ast.store_id AND UPPER(cr.status) = 'APPROVED'
        AND (to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date
        AND cr.is_deleted = false
      GROUP BY ast.store_id, ast.store_name
    ) avs
  ),

  -- REVENUE BY STORE
  rev_store AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object('storeId', store_id, 'storeName', store_name,
          'serviceRevenue', svc_r, 'productRevenue', prod_r, 'tips', tip_r, 'total', svc_r + prod_r)
        ORDER BY (svc_r + prod_r) DESC
      ), '[]'::jsonb
    ) AS data
    FROM (
      SELECT ast.store_id, ast.store_name,
             COALESCE((SELECT SUM(sh2.total_amount) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0) AS svc_r,
             COALESCE((SELECT SUM(ps2.total_amount) FROM product_sales ps2 WHERE ps2.store_id = ast.store_id AND ps2.business_id = p_business_id AND (ps2.sale_date AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date BETWEEN p_start_date AND p_end_date AND ps2.status IN ('completed', 'partially_returned')), 0) AS prod_r,
             COALESCE((SELECT SUM(sh2.tip_amount) FROM service_history sh2 WHERE sh2.store_id = ast.store_id AND COALESCE(sh2.business_date, (sh2.end_time AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date) BETWEEN p_start_date AND p_end_date AND sh2.status = 'completed' AND sh2.is_deleted = FALSE), 0) AS tip_r
      FROM active_stores ast
    ) rs
  )

  -- FINAL SELECT
  SELECT
    -- Revenue
    st.total_rev AS service_revenue,
    pt.total_rev AS product_revenue,
    st.total_tips AS total_tips,
    (st.total_discounts + pt.total_discounts) AS total_discounts,
    pt.total_tax AS total_tax_collected,
    (st.total_rev + pt.total_rev + st.total_tips) AS gross_revenue,
    (st.total_rev + pt.total_rev + st.total_tips - st.total_discounts - pt.total_discounts) AS net_revenue,
    st.total_sessions,
    -- Payment breakdown
    (sp.cash + pp.cash) AS pay_cash,
    (sp.upi + pp.upi) AS pay_upi,
    (sp.card + pp.card) AS pay_card,
    (sp.online + pp.online) AS pay_online,
    (sp.credit + pp.credit) AS pay_credit,
    -- Expenses
    et.total_exp AS total_expenses,
    et.total_cnt AS expense_count,
    ec.data AS expense_categories,
    -- COGS
    cg.total_cogs AS product_cogs,
    -- Cash flow
    cf.ci_total AS total_cash_in,
    cf.ci_count AS cash_in_count,
    cf.co_total AS total_cash_out,
    cf.co_count AS cash_out_count,
    sc.avg_open AS avg_opening_cash,
    sc.avg_close AS avg_closing_cash,
    -- Advances
    av.disbursed AS advances_disbursed,
    av.disbursed_count AS advances_disbursed_count,
    ar.recovered AS advances_recovered,
    ao.outstanding AS outstanding_advances,
    -- Commissions
    cm.total_comm AS total_commissions,
    cm.comm_count AS commission_count,
    -- Profitability
    (st.total_rev + pt.total_rev + st.total_tips - st.total_discounts - pt.total_discounts - cg.total_cogs) AS gross_profit,
    (et.total_exp + cm.total_comm + av.disbursed) AS operating_expenses,
    (st.total_rev + pt.total_rev + st.total_tips - st.total_discounts - pt.total_discounts - cg.total_cogs - et.total_exp - cm.total_comm - av.disbursed) AS net_profit,
    CASE WHEN (st.total_rev + pt.total_rev + st.total_tips) > 0
      THEN ROUND(((st.total_rev + pt.total_rev + st.total_tips - st.total_discounts - pt.total_discounts - cg.total_cogs - et.total_exp - cm.total_comm - av.disbursed) / (st.total_rev + pt.total_rev + st.total_tips)) * 100, 1)
      ELSE 0
    END AS profit_margin,
    -- Previous period
    (ps.rev + pp2.rev + ps.tips) AS prev_gross_revenue,
    (ps.rev + pp2.rev + ps.tips - ps.discounts - pp2.discounts) AS prev_net_revenue,
    pe.total AS prev_total_expenses,
    (ps.rev + pp2.rev + ps.tips - ps.discounts - pp2.discounts - pcg.total - pe.total - pcm.total - pa.disbursed) AS prev_net_profit,
    -- Breakdowns
    sbk.data AS store_breakdown,
    rs2.data AS revenue_by_store,
    es2.data AS expense_by_store,
    as2.data AS advance_by_store,
    te.data AS top_expenses
  FROM svc_totals st
  CROSS JOIN prod_totals pt
  CROSS JOIN svc_pay sp
  CROSS JOIN prod_pay pp
  CROSS JOIN exp_totals et
  CROSS JOIN exp_cats ec
  CROSS JOIN cogs cg
  CROSS JOIN cashflow cf
  CROSS JOIN store_cash sc
  CROSS JOIN adv av
  CROSS JOIN adv_outstanding ao
  CROSS JOIN adv_recovered ar
  CROSS JOIN comm cm
  CROSS JOIN prev_svc ps
  CROSS JOIN prev_prod pp2
  CROSS JOIN prev_exp pe
  CROSS JOIN prev_cogs pcg
  CROSS JOIN prev_adv pa
  CROSS JOIN prev_comm pcm
  CROSS JOIN store_bk sbk
  CROSS JOIN exp_store es2
  CROSS JOIN adv_store as2
  CROSS JOIN rev_store rs2
  CROSS JOIN top_exp te;
END;
$$;
