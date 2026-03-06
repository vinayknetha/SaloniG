import { z } from 'zod';
import { uuidSchema, paginationSchema, amountSchema, dateSchema } from './common.schema.js';

// Commission source types
const commissionSourceTypeSchema = z.enum([
  'service_history', 'manual_adjustment', 'bonus', 'deduction'
]);

// Commission calculation types
const commissionTypeSchema = z.enum([
  'percentage', 'flat', 'tiered', 'hybrid'
]);

// Commission entry status
const commissionStatusSchema = z.enum([
  'pending', 'approved', 'paid', 'cancelled'
]);

// Payout status
const payoutStatusSchema = z.enum([
  'draft', 'approved', 'paid', 'cancelled'
]);

// Payment methods
const paymentMethodSchema = z.enum([
  'cash', 'bank_transfer', 'upi', 'cheque'
]);

// Period types for earnings summary
const periodTypeSchema = z.enum([
  'daily', 'weekly', 'monthly', 'custom'
]);

// Tier structure for tiered commissions
const tierSchema = z.object({
  min: z.number().min(0),
  max: z.number().min(0).optional(),
  rate: z.number().min(0).max(100)
});

// Calculate commission request
export const calculateCommissionSchema = z.object({
  staffId: uuidSchema,
  storeId: uuidSchema,
  dateFrom: dateSchema,
  dateTo: dateSchema,
  includeProcessed: z.boolean().optional().default(false),
  businessId: uuidSchema
});

// Create commission entry
export const createCommissionEntrySchema = z.object({
  staffId: uuidSchema,
  storeId: uuidSchema,
  sourceType: commissionSourceTypeSchema,
  sourceId: z.string().optional(),
  serviceAmount: amountSchema.optional().default(0),
  tipAmount: amountSchema.optional().default(0),
  commissionType: commissionTypeSchema,
  commissionRate: z.number().min(0).max(100).optional(),
  commissionAmount: amountSchema.refine(val => val !== 0, 'Commission amount cannot be zero'),
  entryDate: dateSchema.optional(),
  description: z.string().max(500).optional(),
  status: commissionStatusSchema.optional().default('pending'),
  businessId: uuidSchema
});

// Update commission entry status
export const updateCommissionStatusSchema = z.object({
  status: commissionStatusSchema,
  approvedBy: uuidSchema.optional()
});

// Commission entry query params
export const commissionQuerySchema = paginationSchema.extend({
  staffId: uuidSchema.optional(),
  storeId: uuidSchema.optional(),
  status: commissionStatusSchema.optional(),
  sourceType: commissionSourceTypeSchema.optional(),
  dateFrom: dateSchema.optional(),
  dateTo: dateSchema.optional(),
  payoutId: uuidSchema.optional()
});

// Earnings summary query
export const earningsSummarySchema = z.object({
  staffId: uuidSchema,
  period: periodTypeSchema.optional().default('monthly'),
  date: dateSchema.optional(), // Reference date for period calculation
  dateFrom: dateSchema.optional(), // For custom period
  dateTo: dateSchema.optional() // For custom period
});

// Create commission payout
export const createPayoutSchema = z.object({
  staffId: uuidSchema,
  storeId: uuidSchema.optional(),
  periodStart: dateSchema,
  periodEnd: dateSchema,
  includeEntryIds: z.array(uuidSchema).optional(), // Specific entries to include
  excludeEntryIds: z.array(uuidSchema).optional(), // Entries to exclude
  deductions: amountSchema.optional().default(0),
  bonuses: amountSchema.optional().default(0),
  paymentMethod: paymentMethodSchema.optional(),
  notes: z.string().max(1000).optional(),
  businessId: uuidSchema
});

// Process payout (approve/pay)
export const processPayoutSchema = z.object({
  status: z.enum(['approved', 'paid', 'cancelled']),
  processedBy: uuidSchema,
  paymentMethod: paymentMethodSchema.optional(),
  paymentReference: z.string().max(100).optional(),
  notes: z.string().max(500).optional()
});

// Payout query params
export const payoutQuerySchema = paginationSchema.extend({
  staffId: uuidSchema.optional(),
  storeId: uuidSchema.optional(),
  status: payoutStatusSchema.optional(),
  periodFrom: dateSchema.optional(),
  periodTo: dateSchema.optional()
});

// Commission rule creation
export const createCommissionRuleSchema = z.object({
  staffId: uuidSchema.optional(), // NULL = applies to all
  storeId: uuidSchema.optional(), // NULL = applies to all stores
  ruleName: z.string().min(2).max(100),
  commissionType: commissionTypeSchema,
  basePercentage: z.number().min(0).max(100).optional(),
  flatAmount: amountSchema.optional(),
  minServiceAmount: amountSchema.optional(),
  tierStructure: z.array(tierSchema).optional(),
  tipSharePercentage: z.number().min(0).max(100).optional().default(100),
  effectiveFrom: dateSchema.optional(),
  effectiveTo: dateSchema.optional(),
  priority: z.number().int().min(0).optional().default(0)
});

// Export payroll (CSV/Excel)
export const exportPayrollSchema = z.object({
  storeId: uuidSchema.optional(),
  periodStart: dateSchema,
  periodEnd: dateSchema,
  format: z.enum(['csv', 'xlsx']).default('csv'),
  includeUnpaid: z.boolean().optional().default(true)
});

// ID params
export const commissionIdParamSchema = z.object({
  id: uuidSchema
});

export const payoutIdParamSchema = z.object({
  id: uuidSchema
});

// Type exports
export type CalculateCommissionInput = z.infer<typeof calculateCommissionSchema>;
export type CreateCommissionEntryInput = z.infer<typeof createCommissionEntrySchema>;
export type UpdateCommissionStatusInput = z.infer<typeof updateCommissionStatusSchema>;
export type CommissionQueryInput = z.infer<typeof commissionQuerySchema>;
export type EarningsSummaryInput = z.infer<typeof earningsSummarySchema>;
export type CreatePayoutInput = z.infer<typeof createPayoutSchema>;
export type ProcessPayoutInput = z.infer<typeof processPayoutSchema>;
export type PayoutQueryInput = z.infer<typeof payoutQuerySchema>;
export type CreateCommissionRuleInput = z.infer<typeof createCommissionRuleSchema>;
export type ExportPayrollInput = z.infer<typeof exportPayrollSchema>;
