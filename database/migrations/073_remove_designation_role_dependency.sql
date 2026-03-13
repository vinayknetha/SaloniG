-- Migration: Remove dependency on staff designation for role resolution
-- Roles are now determined purely by users.user_type + staff_store_assignments.is_manager
-- Designation remains as a display-only label (e.g., "Hairstylist", "Cleaning Staff")

-- Update Nibah: currently user_type='employee' but has is_manager=true and "Shop Incharge" designation
-- She should be user_type='shop_incharge' so role resolution works without designation sniffing
UPDATE users
SET user_type = 'shop_incharge', updated_at = NOW()
WHERE user_id = (
  SELECT u.user_id FROM users u
  JOIN staff s ON s.user_id = u.user_id
  WHERE u.user_type = 'employee'
    AND s.designation ILIKE '%shop incharge%'
    AND EXISTS (
      SELECT 1 FROM staff_store_assignments ssa
      WHERE ssa.staff_id = s.staff_id AND ssa.is_manager = TRUE AND ssa.status = 'active'
    )
);

-- Safety: Ensure all users with is_manager=true who are currently 'employee' 
-- get upgraded to 'manager' if they don't already have a higher role
UPDATE users
SET user_type = 'manager', updated_at = NOW()
WHERE user_type = 'employee'
  AND user_id IN (
    SELECT s.user_id FROM staff s
    JOIN staff_store_assignments ssa ON ssa.staff_id = s.staff_id
    WHERE ssa.is_manager = TRUE AND ssa.status = 'active'
  )
  AND user_type NOT IN ('owner', 'superadmin', 'shop_incharge', 'accountant', 'manager');
