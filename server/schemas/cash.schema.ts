import { z } from 'zod';
import { uuidSchema, paginationSchema, amountSchema, dateSchema } from './common.schema.js';

// Cash request types
const cashRequestTypeSchema = z.enum([
  'salary_advance', 'emergency', 'festival', 'medical', 'other'
]).default('salary_advance');

// Cash request status
const cashRequestStatusSchema = z.enum([
  'requested', 'approved', 'rejected', 'disbursed', 'fully_repaid'
]);

// Cash operation categories
const cashOpCategorySchema = z.enum([
  'opening_balance', 'cash_sales', 'tips_received', 'expenses',
  'advance_given', 'advance_repayment', 'closing_adjustment', 'other'
]);

// Cash operation direction
const cashOpDirectionSchema = z.enum(['in', 'out']);

// Create cash request schema
export const createCashRequestSchema = z.object({
  employeeId: uuidSchema,
  storeId: uuidSchema,
  amount: amountSchema.refine(val => val > 0, 'Amount must be greater than 0'),
  reason: z.string()
    .min(5, 'Reason must be at least 5 characters')
    .max(500, 'Reason must be less than 500 characters'),
  requestType: cashRequestTypeSchema,
  repaymentMethod: z.enum(['salary_deduction', 'cash', 'installment']).optional(),
  notes: z.string().max(500).optional()
});

// Process cash request schema (approve/reject)
export const processCashRequestSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  processedBy: uuidSchema,
  rejectionReason: z.string().max(500).optional(),
  approvedAmount: amountSchema.optional() // Can approve partial amount
});

// Cash request query params
export const cashRequestQuerySchema = paginationSchema.extend({
  storeId: uuidSchema.optional(),
  employeeId: uuidSchema.optional(),
  status: cashRequestStatusSchema.optional(),
  dateFrom: dateSchema.optional(),
  dateTo: dateSchema.optional()
});

// Create cash operation schema
export const createCashOpSchema = z.object({
  storeId: uuidSchema,
  amount: amountSchema.refine(val => val > 0, 'Amount must be greater than 0'),
  direction: cashOpDirectionSchema,
  category: cashOpCategorySchema,
  description: z.string()
    .min(2, 'Description must be at least 2 characters')
    .max(200, 'Description must be less than 200 characters'),
  employeeId: uuidSchema.optional(),
  recordedBy: uuidSchema.optional(),
  referenceId: z.string().optional(), // Link to session, advance, etc.
  notes: z.string().max(500).optional()
});

// Cash operation query params
export const cashOpQuerySchema = paginationSchema.extend({
  storeId: uuidSchema.optional(),
  date: dateSchema.optional(),
  dateFrom: dateSchema.optional(),
  dateTo: dateSchema.optional(),
  category: cashOpCategorySchema.optional(),
  direction: cashOpDirectionSchema.optional()
});

// Cash request ID param
export const cashRequestIdParamSchema = z.object({
  id: z.string().min(1, 'Cash request ID is required')
});

export type CreateCashRequestInput = z.infer<typeof createCashRequestSchema>;
export type ProcessCashRequestInput = z.infer<typeof processCashRequestSchema>;
export type CreateCashOpInput = z.infer<typeof createCashOpSchema>;
export type CashRequestQueryInput = z.infer<typeof cashRequestQuerySchema>;
export type CashOpQueryInput = z.infer<typeof cashOpQuerySchema>;
