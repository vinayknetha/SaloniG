import { Pool } from 'pg';

/**
 * Pagination parameters from request
 */
export interface PaginationParams {
  limit: number;
  offset: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Default pagination values
 */
export const DEFAULT_LIMIT = 20;
export const DEFAULT_OFFSET = 0;
export const MAX_LIMIT = 1000;

/**
 * Allowed sort fields by resource type
 * This prevents SQL injection through sortBy parameter
 */
export const ALLOWED_SORT_FIELDS: Record<string, string[]> = {
  stores: ['store_name', 'created_at', 'is_active', 'manager_name'],
  staff: ['display_name', 'first_name', 'last_name', 'created_at', 'hire_date', 'status'],
  appointments: ['appointment_date', 'appointment_start_time', 'created_at', 'status', 'customer_name'],
  'service-history': ['start_time', 'end_time', 'total_amount', 'created_at'],
  'cash-requests': ['created_at', 'amount', 'status'],
  'cash-ops': ['created_at', 'amount', 'direction', 'category'],
  'support-tickets': ['t.created_at', 't.updated_at', 't.priority', 't.status', 't.ticket_number']
};

/**
 * Parse pagination params with defaults
 */
export const parsePaginationParams = (query: any): PaginationParams => {
  return {
    limit: Math.min(
      Math.max(1, parseInt(query.limit) || DEFAULT_LIMIT),
      MAX_LIMIT
    ),
    offset: Math.max(0, parseInt(query.offset) || DEFAULT_OFFSET),
    sortBy: query.sortBy,
    sortOrder: query.sortOrder === 'asc' ? 'asc' : 'desc'
  };
};

/**
 * Build ORDER BY clause if sortBy is valid for the resource
 */
export const buildOrderByClause = (
  pagination: PaginationParams,
  resource: string,
  defaultSort = 'created_at'
): string => {
  const allowedFields = ALLOWED_SORT_FIELDS[resource] || [];
  const sortField = pagination.sortBy && allowedFields.includes(pagination.sortBy)
    ? pagination.sortBy
    : defaultSort;
  const sortOrder = pagination.sortOrder || 'desc';

  return `ORDER BY ${sortField} ${sortOrder.toUpperCase()}`;
};

/**
 * Build LIMIT and OFFSET clause
 */
export const buildLimitOffsetClause = (
  pagination: PaginationParams,
  params: any[]
): { clause: string; params: any[] } => {
  const newParams = [...params, pagination.limit, pagination.offset];
  const limitIndex = newParams.length - 1;
  const offsetIndex = newParams.length;

  return {
    clause: `LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params: newParams
  };
};

/**
 * Execute paginated query with count
 * Returns both data rows and total count
 */
export const executePaginatedQuery = async (
  pool: Pool,
  dataQuery: string,
  countQuery: string,
  dataParams: any[],
  countParams: any[]
): Promise<{ rows: any[]; total: number }> => {
  const [dataResult, countResult] = await Promise.all([
    pool.query(dataQuery, dataParams),
    pool.query(countQuery, countParams)
  ]);

  return {
    rows: dataResult.rows,
    total: parseInt(countResult.rows[0]?.count || '0', 10)
  };
};

/**
 * Helper to build a complete paginated query
 */
export const buildPaginatedQuery = (
  baseSelectQuery: string,
  baseCountQuery: string,
  whereClause: string,
  baseParams: any[],
  pagination: PaginationParams,
  resource: string,
  defaultSort = 'created_at'
): {
  dataQuery: string;
  countQuery: string;
  dataParams: any[];
  countParams: any[];
} => {
  const orderBy = buildOrderByClause(pagination, resource, defaultSort);

  // Build data query with ORDER BY and LIMIT/OFFSET
  const dataParams = [...baseParams, pagination.limit, pagination.offset];
  const limitOffset = `LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`;

  const dataQuery = `${baseSelectQuery} ${whereClause} ${orderBy} ${limitOffset}`;
  const countQuery = `${baseCountQuery} ${whereClause}`;

  return {
    dataQuery,
    countQuery,
    dataParams,
    countParams: baseParams
  };
};
