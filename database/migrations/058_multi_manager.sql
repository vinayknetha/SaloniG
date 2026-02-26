-- Migration 058: Multi-manager support per store
-- Adds is_manager flag to staff_store_assignments instead of relying solely on stores.manager_id

ALTER TABLE staff_store_assignments
  ADD COLUMN IF NOT EXISTS is_manager BOOLEAN DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_ssa_is_manager
  ON staff_store_assignments(store_id, is_manager)
  WHERE is_manager = TRUE AND status = 'active';

-- Migrate existing single-manager data
UPDATE staff_store_assignments ssa
SET is_manager = TRUE
FROM stores s
JOIN staff st ON st.user_id = s.manager_id
WHERE ssa.staff_id = st.staff_id
  AND ssa.store_id = s.store_id
  AND ssa.status = 'active'
  AND s.manager_id IS NOT NULL;
