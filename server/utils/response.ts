import { Response } from 'express';

/**
 * Pagination info structure
 */
export interface PaginationInfo {
  limit: number;
  offset: number;
  total: number;
  hasMore?: boolean;
}

/**
 * Standard API response structure
 */
export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
  pagination?: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
    page: number;
    totalPages: number;
  };
}

/**
 * Standard API error response structure
 */
export interface ApiErrorResponse {
  success: false;
  error: string;
  message: string;
  details?: Array<{ field: string; message: string }>;
}

/**
 * Send success response with optional pagination
 */
export const sendSuccess = <T>(
  res: Response,
  data: T,
  message?: string,
  pagination?: PaginationInfo
): Response => {
  const response: ApiResponse<T> = {
    success: true,
    data,
    ...(message && { message })
  };

  if (pagination) {
    const totalPages = Math.ceil(pagination.total / pagination.limit);
    const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;

    response.pagination = {
      limit: pagination.limit,
      offset: pagination.offset,
      total: pagination.total,
      hasMore: pagination.offset + pagination.limit < pagination.total,
      page: currentPage,
      totalPages
    };

    // Also set headers for clients that prefer them
    res.setHeader('X-Total-Count', pagination.total.toString());
    res.setHeader('X-Page-Count', totalPages.toString());
  }

  return res.json(response);
};

/**
 * Send created response (201)
 */
export const sendCreated = <T>(
  res: Response,
  data: T,
  message = 'Created successfully'
): Response => {
  return res.status(201).json({
    success: true,
    data,
    message
  });
};

/**
 * Send error response
 */
export const sendError = (
  res: Response,
  statusCode: number,
  error: string,
  message: string,
  details?: Array<{ field: string; message: string }>
): Response => {
  return res.status(statusCode).json({
    success: false,
    error,
    message,
    ...(details && { details })
  });
};

/**
 * Send not found error
 */
export const sendNotFound = (
  res: Response,
  resource = 'Resource'
): Response => {
  return sendError(res, 404, 'NOT_FOUND', `${resource} not found`);
};

/**
 * Send bad request error
 */
export const sendBadRequest = (
  res: Response,
  message: string,
  details?: Array<{ field: string; message: string }>
): Response => {
  return sendError(res, 400, 'BAD_REQUEST', message, details);
};

/**
 * Send internal server error
 */
export const sendInternalError = (
  res: Response,
  message = 'An unexpected error occurred'
): Response => {
  return sendError(res, 500, 'INTERNAL_ERROR', message);
};

/**
 * Send conflict error (409)
 */
export const sendConflict = (
  res: Response,
  message: string
): Response => {
  return sendError(res, 409, 'CONFLICT', message);
};

/**
 * Send no content response (204)
 */
export const sendNoContent = (res: Response): Response => {
  return res.status(204).send();
};
