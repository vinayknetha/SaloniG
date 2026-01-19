-- Migration: Assign Incharge staff as managers to their stores
-- This migration updates stores to set manager_id for staff designated as "Incharge"

-- Update stores where staff with "Incharge" designation is assigned
-- Using primary_store_id from staff table to link to stores
-- Note: users table has first_name, last_name, display_name; staff table has full_name

UPDATE stores s
SET
    manager_id = st.user_id,
    manager_name = COALESCE(st.full_name, u.display_name, CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))),
    updated_at = CURRENT_TIMESTAMP
FROM staff st
JOIN users u ON u.user_id = st.user_id
WHERE
    st.designation ILIKE '%incharge%'
    AND st.primary_store_id = s.store_id
    AND s.manager_id IS NULL  -- Only update if no manager is assigned
    AND st.status = 'active'
    AND st.is_deleted = false;

-- Also check staff_store_assignments for staff with Incharge designation
-- who might not have primary_store_id set but are assigned via assignments table
UPDATE stores s
SET
    manager_id = st.user_id,
    manager_name = COALESCE(st.full_name, u.display_name, CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))),
    updated_at = CURRENT_TIMESTAMP
FROM staff st
JOIN users u ON u.user_id = st.user_id
JOIN staff_store_assignments ssa ON ssa.staff_id = st.staff_id
WHERE
    st.designation ILIKE '%incharge%'
    AND ssa.store_id = s.store_id
    AND ssa.status = 'active'
    AND s.manager_id IS NULL  -- Only update if no manager is assigned
    AND st.status = 'active'
    AND st.is_deleted = false;
