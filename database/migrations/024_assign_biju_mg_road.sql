-- Migration: 024_assign_biju_mg_road.sql
-- Description: Assign Biju Thomas to SaloniG MG Road store
-- ============================================================================

-- Add Biju Thomas (staff_id: e1000000-0000-0000-0000-000000000011) to
-- SaloniG MG Road (store_id: 51000001-0000-0000-0000-000000000001)
-- Only if both entities exist (blank DB safe)

DO $$
BEGIN
IF EXISTS (SELECT 1 FROM staff WHERE staff_id = 'e1000000-0000-0000-0000-000000000011')
   AND EXISTS (SELECT 1 FROM stores WHERE store_id = '51000001-0000-0000-0000-000000000001') THEN
    INSERT INTO staff_store_assignments (
        staff_id, store_id, is_primary, effective_from, status, assignment_type
    ) VALUES (
        'e1000000-0000-0000-0000-000000000011',
        '51000001-0000-0000-0000-000000000001',
        FALSE, CURRENT_DATE, 'active', 'secondary'
    ) ON CONFLICT (staff_id, store_id) DO UPDATE SET
        status = 'active', updated_at = CURRENT_TIMESTAMP;
ELSE
    RAISE NOTICE 'Staff or store not found — skipping assignment';
END IF;
END $$;
