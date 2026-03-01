-- ============================================================================
-- Migration 063: Expenses Report stored procedure
-- ============================================================================

CREATE OR REPLACE FUNCTION get_expenses_report(
  p_business_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_store_id UUID DEFAULT NULL
)
RETURNS TABLE (
  total_expenses NUMERIC,
  total_count INT,
  category_breakdown JSONB,
  store_breakdown JSONB,
  daily_trend JSONB,
  recent_entries JSONB
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  WITH expenses AS (
    SELECT co.id, co.store_id, co.category, co.amount, co.description,
           co.recorded_by, co.date, co.created_at,
           s.store_name
    FROM cash_ops co
    JOIN stores s ON co.store_id = s.store_id
    WHERE s.business_id = p_business_id
      AND co.type = 'OUT'
      AND co.date BETWEEN p_start_date AND p_end_date
      AND (p_store_id IS NULL OR co.store_id = p_store_id)
  ),
  totals AS (
    SELECT COALESCE(SUM(amount), 0) AS t_total,
           COUNT(*)::int AS t_count
    FROM expenses
  ),
  by_category AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'category', cat_name,
          'amount', cat_total,
          'count', cat_count,
          'percentage', CASE WHEN t.t_total > 0
            THEN ROUND((cat_total / t.t_total) * 100, 1)
            ELSE 0 END
        ) ORDER BY cat_total DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized') AS cat_name,
             SUM(amount) AS cat_total,
             COUNT(*)::int AS cat_count
      FROM expenses
      GROUP BY COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized')
    ) cats
    CROSS JOIN totals t
  ),
  by_store AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'storeId', e.store_id,
          'storeName', e.store_name,
          'amount', store_total,
          'count', store_count
        ) ORDER BY store_total DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT store_id, store_name,
             SUM(amount) AS store_total,
             COUNT(*)::int AS store_count
      FROM expenses
      GROUP BY store_id, store_name
    ) e
  ),
  by_day AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'date', d.date,
          'amount', day_total,
          'count', day_count
        ) ORDER BY d.date ASC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT date,
             SUM(amount) AS day_total,
             COUNT(*)::int AS day_count
      FROM expenses
      GROUP BY date
    ) d
  ),
  recent AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'storeName', e.store_name,
          'category', COALESCE(NULLIF(TRIM(e.category), ''), 'Uncategorized'),
          'amount', e.amount,
          'description', e.description,
          'date', e.date,
          'recordedBy', COALESCE(u.display_name, 'Unknown')
        ) ORDER BY e.date DESC, e.created_at DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT * FROM expenses ORDER BY date DESC, created_at DESC LIMIT 20
    ) e
    LEFT JOIN staff st ON e.recorded_by = st.staff_id
    LEFT JOIN users u ON st.user_id = u.user_id
  )
  SELECT t.t_total AS total_expenses,
         t.t_count AS total_count,
         bc.data AS category_breakdown,
         bs.data AS store_breakdown,
         bd.data AS daily_trend,
         r.data AS recent_entries
  FROM totals t
  CROSS JOIN by_category bc
  CROSS JOIN by_store bs
  CROSS JOIN by_day bd
  CROSS JOIN recent r;
END;
$$;
