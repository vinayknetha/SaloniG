import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

/**
 * Validation middleware factory
 * Validates request body, query, or params against a Zod schema
 */
export const validate = (
  schema: ZodSchema,
  source: 'body' | 'query' | 'params' = 'body'
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
      const result = schema.safeParse(data);

      if (!result.success) {
        const errors = result.error.issues.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code
        }));

        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: errors
        });
      }

      // Replace with validated/transformed data
      if (source === 'body') {
        req.body = result.data;
      } else if (source === 'query') {
        (req as any).validatedQuery = result.data;
      } else {
        (req as any).validatedParams = result.data;
      }

      next();
    } catch (error) {
      console.error('Validation middleware error:', error);
      return res.status(500).json({
        success: false,
        error: 'VALIDATION_INTERNAL_ERROR',
        message: 'An error occurred during validation'
      });
    }
  };
};

/**
 * Validate multiple sources at once
 */
export const validateMultiple = (schemas: {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: Array<{ source: string; field: string; message: string }> = [];

    for (const [source, schema] of Object.entries(schemas)) {
      if (!schema) continue;

      const data = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
      const result = schema.safeParse(data);

      if (!result.success) {
        result.error.issues.forEach(err => {
          errors.push({
            source,
            field: err.path.join('.'),
            message: err.message
          });
        });
      } else {
        // Store validated data
        if (source === 'body') {
          req.body = result.data;
        } else if (source === 'query') {
          (req as any).validatedQuery = result.data;
        } else {
          (req as any).validatedParams = result.data;
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: errors
      });
    }

    next();
  };
};
