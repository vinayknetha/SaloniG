-- ============================================================================
-- Migration 069: Expense Categories & Sub-Categories
-- Structured categories for store expenses with optional sub-categories
-- ============================================================================

-- 1a. Create expense_categories table
CREATE TABLE IF NOT EXISTS expense_categories (
  category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES business_entities(business_id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(50) DEFAULT 'Tag',
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_business ON expense_categories(business_id);

-- 1b. Create expense_sub_categories table
CREATE TABLE IF NOT EXISTS expense_sub_categories (
  sub_category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES expense_categories(category_id) ON DELETE CASCADE,
  business_id UUID REFERENCES business_entities(business_id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_sub_categories_category ON expense_sub_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_expense_sub_categories_business ON expense_sub_categories(business_id);

-- 1c. Seed default global categories (business_id = NULL) with deterministic UUIDs
INSERT INTO expense_categories (category_id, business_id, name, icon, sort_order) VALUES
  ('a0000000-0000-0000-0000-000000000001', NULL, 'Rent',              'Home',        1),
  ('a0000000-0000-0000-0000-000000000002', NULL, 'Utilities',         'Zap',         2),
  ('a0000000-0000-0000-0000-000000000003', NULL, 'Supplies',          'Package',     3),
  ('a0000000-0000-0000-0000-000000000004', NULL, 'Salaries',          'Users',       4),
  ('a0000000-0000-0000-0000-000000000005', NULL, 'Donations',         'Heart',       5),
  ('a0000000-0000-0000-0000-000000000006', NULL, 'Maintenance',       'Wrench',      6),
  ('a0000000-0000-0000-0000-000000000007', NULL, 'Food & Beverages',  'Coffee',      7),
  ('a0000000-0000-0000-0000-000000000008', NULL, 'Transport',         'Truck',       8),
  ('a0000000-0000-0000-0000-000000000009', NULL, 'Miscellaneous',     'Tag',         9)
ON CONFLICT (category_id) DO NOTHING;

-- Seed default sub-categories
-- Utilities sub-categories
INSERT INTO expense_sub_categories (sub_category_id, category_id, business_id, name, sort_order) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', NULL, 'Electricity',       1),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', NULL, 'Water Bill',        2),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', NULL, 'Internet',          3),
  ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', NULL, 'Gas',               4)
ON CONFLICT (sub_category_id) DO NOTHING;

-- Supplies sub-categories
INSERT INTO expense_sub_categories (sub_category_id, category_id, business_id, name, sort_order) VALUES
  ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', NULL, 'Salon Products',     1),
  ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', NULL, 'Cleaning Supplies',  2),
  ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', NULL, 'Office Supplies',    3)
ON CONFLICT (sub_category_id) DO NOTHING;

-- Donations sub-categories
INSERT INTO expense_sub_categories (sub_category_id, category_id, business_id, name, sort_order) VALUES
  ('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', NULL, 'Temple Donations',   1),
  ('b0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000005', NULL, 'Charity',            2)
ON CONFLICT (sub_category_id) DO NOTHING;

-- Maintenance sub-categories
INSERT INTO expense_sub_categories (sub_category_id, category_id, business_id, name, sort_order) VALUES
  ('b0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000006', NULL, 'Repairs',            1),
  ('b0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000006', NULL, 'Equipment',          2)
ON CONFLICT (sub_category_id) DO NOTHING;

-- Food & Beverages sub-categories
INSERT INTO expense_sub_categories (sub_category_id, category_id, business_id, name, sort_order) VALUES
  ('b0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000007', NULL, 'Snacks',             1),
  ('b0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000007', NULL, 'Tea/Coffee',         2),
  ('b0000000-0000-0000-0000-000000000014', 'a0000000-0000-0000-0000-000000000007', NULL, 'Meals',              3)
ON CONFLICT (sub_category_id) DO NOTHING;

-- 1d. Alter cash_ops — add nullable FK columns
ALTER TABLE cash_ops ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES expense_categories(category_id);
ALTER TABLE cash_ops ADD COLUMN IF NOT EXISTS sub_category_id UUID REFERENCES expense_sub_categories(sub_category_id);

CREATE INDEX IF NOT EXISTS idx_cash_ops_category_id ON cash_ops(category_id);
CREATE INDEX IF NOT EXISTS idx_cash_ops_sub_category_id ON cash_ops(sub_category_id);

-- 1e. Backfill existing rows (best-effort text match)
UPDATE cash_ops co
SET category_id = ec.category_id
FROM expense_categories ec
WHERE ec.business_id IS NULL
  AND co.category_id IS NULL
  AND co.type = 'OUT'
  AND LOWER(TRIM(co.category)) = LOWER(ec.name);

-- 1f. Update get_expenses_report() to JOIN expense_categories for category names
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
    SELECT co.id, co.store_id, co.category, co.category_id, co.sub_category_id,
           co.amount, co.description,
           co.recorded_by, co.date, co.created_at,
           s.store_name,
           ec.name AS ec_name,
           esc.name AS esc_name
    FROM cash_ops co
    JOIN stores s ON co.store_id = s.store_id
    LEFT JOIN expense_categories ec ON co.category_id = ec.category_id
    LEFT JOIN expense_sub_categories esc ON co.sub_category_id = esc.sub_category_id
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
      SELECT COALESCE(ec_name, NULLIF(TRIM(category), ''), 'Uncategorized') AS cat_name,
             SUM(amount) AS cat_total,
             COUNT(*)::int AS cat_count
      FROM expenses
      GROUP BY COALESCE(ec_name, NULLIF(TRIM(category), ''), 'Uncategorized')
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
          'category', COALESCE(e.ec_name, NULLIF(TRIM(e.category), ''), 'Uncategorized'),
          'subCategory', e.esc_name,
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
