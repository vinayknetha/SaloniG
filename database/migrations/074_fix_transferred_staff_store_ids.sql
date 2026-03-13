-- Migration 074: Fix store_id on pending cash requests for transferred staff
-- Staff who were moved to new stores still have old store_id on their pending requests

-- Update pending cash requests to match staff's current active store assignment
UPDATE cash_requests cr
SET store_id = (
  SELECT ssa.store_id
  FROM staff_store_assignments ssa
  WHERE ssa.staff_id = cr.requester_id
    AND ssa.status = 'active'
  ORDER BY ssa.is_primary DESC NULLS LAST
  LIMIT 1
)
WHERE UPPER(cr.status) = 'PENDING'
  AND cr.is_deleted = false
  AND EXISTS (
    SELECT 1 FROM staff_store_assignments ssa
    WHERE ssa.staff_id = cr.requester_id
      AND ssa.status = 'active'
      AND ssa.store_id != cr.store_id
  );

-- Re-create the advance report function with fixed store filter
CREATE OR REPLACE FUNCTION get_staff_advance_report(
  p_business_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_store_id UUID DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS TABLE (
  total_advances NUMERIC,
  total_count INT,
  approved_total NUMERIC,
  approved_count INT,
  pending_total NUMERIC,
  pending_count INT,
  rejected_total NUMERIC,
  rejected_count INT,
  staff_breakdown JSONB,
  store_breakdown JSONB,
  monthly_trend JSONB,
  recent_requests JSONB
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  WITH requests AS (
    SELECT cr.id, cr.requester_id, cr.requester_name, cr.requester_role,
           cr.store_id, cr.amount, cr.reason, cr.status,
           cr.request_date, cr.processed_by, cr.processed_at,
           (to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date AS req_date,
           s.store_name
    FROM cash_requests cr
    JOIN stores s ON cr.store_id = s.store_id
    WHERE s.business_id = p_business_id
      AND (to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE p_timezone)::date
          BETWEEN p_start_date AND p_end_date
      AND (p_store_id IS NULL
           OR cr.requester_id IN (
             SELECT ssa.staff_id FROM staff_store_assignments ssa
             WHERE ssa.store_id = p_store_id AND ssa.status = 'active'
           ))
      AND cr.is_deleted = false
  ),
  totals AS (
    SELECT
      COALESCE(SUM(amount), 0) AS t_total,
      COUNT(*)::int AS t_count,
      COALESCE(SUM(CASE WHEN UPPER(status) = 'APPROVED' THEN amount ELSE 0 END), 0) AS t_approved,
      COUNT(CASE WHEN UPPER(status) = 'APPROVED' THEN 1 END)::int AS t_approved_count,
      COALESCE(SUM(CASE WHEN LOWER(status) = 'pending' THEN amount ELSE 0 END), 0) AS t_pending,
      COUNT(CASE WHEN LOWER(status) = 'pending' THEN 1 END)::int AS t_pending_count,
      COALESCE(SUM(CASE WHEN UPPER(status) = 'REJECTED' THEN amount ELSE 0 END), 0) AS t_rejected,
      COUNT(CASE WHEN UPPER(status) = 'REJECTED' THEN 1 END)::int AS t_rejected_count
    FROM requests
  ),
  by_staff AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'requesterId', requester_id,
          'requesterName', requester_name,
          'requesterRole', COALESCE(requester_role, ''),
          'totalAmount', staff_total,
          'approvedAmount', staff_approved,
          'pendingAmount', staff_pending,
          'requestCount', staff_count,
          'approvedCount', staff_approved_count,
          'lastRequestDate', last_req
        ) ORDER BY staff_approved DESC, staff_total DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT requester_id, requester_name, requester_role,
             SUM(amount) AS staff_total,
             SUM(CASE WHEN UPPER(status) = 'APPROVED' THEN amount ELSE 0 END) AS staff_approved,
             SUM(CASE WHEN LOWER(status) = 'pending' THEN amount ELSE 0 END) AS staff_pending,
             COUNT(*)::int AS staff_count,
             COUNT(CASE WHEN UPPER(status) = 'APPROVED' THEN 1 END)::int AS staff_approved_count,
             MAX(req_date)::text AS last_req
      FROM requests
      GROUP BY requester_id, requester_name, requester_role
    ) s
  ),
  by_store AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'storeId', store_id,
          'storeName', store_name,
          'totalAmount', store_total,
          'approvedAmount', store_approved,
          'count', store_count
        ) ORDER BY store_total DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT store_id, store_name,
             SUM(amount) AS store_total,
             SUM(CASE WHEN UPPER(status) = 'APPROVED' THEN amount ELSE 0 END) AS store_approved,
             COUNT(*)::int AS store_count
      FROM requests
      GROUP BY store_id, store_name
    ) e
  ),
  by_month AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'month', TO_CHAR(month_start, 'Mon YYYY'),
          'totalAmount', month_total,
          'approvedAmount', month_approved,
          'count', month_count
        ) ORDER BY month_start ASC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT DATE_TRUNC('month', req_date) AS month_start,
             SUM(amount) AS month_total,
             SUM(CASE WHEN UPPER(status) = 'APPROVED' THEN amount ELSE 0 END) AS month_approved,
             COUNT(*)::int AS month_count
      FROM requests
      GROUP BY DATE_TRUNC('month', req_date)
    ) m
  ),
  recent AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'requesterName', r.requester_name,
          'requesterRole', COALESCE(r.requester_role, ''),
          'storeName', r.store_name,
          'amount', r.amount,
          'reason', COALESCE(r.reason, ''),
          'status', r.status,
          'requestDate', r.req_date,
          'processedBy', COALESCE(u.display_name, '')
        ) ORDER BY r.request_date DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT * FROM requests ORDER BY request_date DESC LIMIT 20
    ) r
    LEFT JOIN users u ON r.processed_by = u.user_id
  )
  SELECT t.t_total AS total_advances,
         t.t_count AS total_count,
         t.t_approved AS approved_total,
         t.t_approved_count AS approved_count,
         t.t_pending AS pending_total,
         t.t_pending_count AS pending_count,
         t.t_rejected AS rejected_total,
         t.t_rejected_count AS rejected_count,
         bs.data AS staff_breakdown,
         bst.data AS store_breakdown,
         bm.data AS monthly_trend,
         rc.data AS recent_requests
  FROM totals t
  CROSS JOIN by_staff bs
  CROSS JOIN by_store bst
  CROSS JOIN by_month bm
  CROSS JOIN recent rc;
END;
$$;
