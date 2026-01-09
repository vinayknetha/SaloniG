import { z } from 'zod';
import { uuidSchema, paginationSchema } from './common.schema.js';

// Day of week enum
const dayOfWeekSchema = z.enum([
  'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'
]);

// Recurrence type
const recurrenceTypeSchema = z.enum(['weekly', 'biweekly', 'monthly', 'custom']);

// End type
const endTypeSchema = z.enum(['never', 'after_occurrences', 'on_date']);

// Series status
const seriesStatusSchema = z.enum(['active', 'paused', 'cancelled', 'completed']);

// Exception type
const exceptionTypeSchema = z.enum(['skip', 'modify', 'cancel']);

// Service item in recurring series
const recurringServiceSchema = z.object({
  serviceId: z.string().optional(),
  serviceName: z.string().min(1).max(200),
  price: z.number().min(0).optional(),
  duration: z.number().int().positive().optional()
});

// Create recurring series
export const createRecurringSeriesSchema = z.object({
  storeId: uuidSchema,
  customerName: z.string().min(1).max(200),
  customerPhone: z.string().min(10).max(20).optional(),
  customerEmail: z.string().email().optional(),
  preferredStaffId: uuidSchema.optional(),

  // Recurrence pattern
  recurrenceType: recurrenceTypeSchema,
  recurrenceInterval: z.number().int().min(1).max(12).default(1),
  recurrenceDaysOfWeek: z.array(dayOfWeekSchema).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),

  // Timing
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  appointmentTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Time must be HH:MM or HH:MM:SS'),
  durationMinutes: z.number().int().min(15).max(480).default(60),

  // End conditions
  endType: endTypeSchema.default('never'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  maxOccurrences: z.number().int().min(1).max(365).optional(),

  // Services
  services: z.array(recurringServiceSchema).optional(),
  estimatedAmount: z.number().min(0).optional(),

  // Settings
  autoCreateDaysAhead: z.number().int().min(7).max(90).default(30),

  // Notes
  notes: z.string().max(1000).optional()
}).refine(
  data => {
    // Validate end conditions
    if (data.endType === 'after_occurrences' && !data.maxOccurrences) {
      return false;
    }
    if (data.endType === 'on_date' && !data.endDate) {
      return false;
    }
    return true;
  },
  { message: 'maxOccurrences required for after_occurrences, endDate required for on_date' }
).refine(
  data => {
    // Weekly/biweekly/custom require days of week
    if (['weekly', 'biweekly', 'custom'].includes(data.recurrenceType)) {
      return data.recurrenceDaysOfWeek && data.recurrenceDaysOfWeek.length > 0;
    }
    return true;
  },
  { message: 'recurrenceDaysOfWeek required for weekly, biweekly, or custom recurrence' }
).refine(
  data => {
    // Monthly requires day of month
    if (data.recurrenceType === 'monthly') {
      return data.dayOfMonth !== undefined;
    }
    return true;
  },
  { message: 'dayOfMonth required for monthly recurrence' }
);

// Update recurring series
export const updateRecurringSeriesSchema = z.object({
  preferredStaffId: uuidSchema.optional().nullable(),
  appointmentTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  durationMinutes: z.number().int().min(15).max(480).optional(),
  endType: endTypeSchema.optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  maxOccurrences: z.number().int().min(1).max(365).optional().nullable(),
  services: z.array(recurringServiceSchema).optional(),
  estimatedAmount: z.number().min(0).optional(),
  autoCreateDaysAhead: z.number().int().min(7).max(90).optional(),
  notes: z.string().max(1000).optional().nullable(),
  status: seriesStatusSchema.optional()
});

// Generate occurrences request
export const generateOccurrencesSchema = z.object({
  count: z.number().int().min(1).max(52).default(10),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

// Check conflicts request
export const checkConflictsSchema = z.object({
  storeId: uuidSchema,
  staffId: uuidSchema.optional(),
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  durationMinutes: z.number().int().min(15).max(480)
});

// Add exception to series
export const addExceptionSchema = z.object({
  exceptionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  exceptionType: exceptionTypeSchema,
  newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  newTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  newStaffId: uuidSchema.optional(),
  newDuration: z.number().int().min(15).max(480).optional(),
  reason: z.string().max(500).optional()
}).refine(
  data => {
    // Modify requires at least one change
    if (data.exceptionType === 'modify') {
      return data.newDate || data.newTime || data.newStaffId || data.newDuration;
    }
    return true;
  },
  { message: 'At least one modification (newDate, newTime, newStaffId, newDuration) required for modify exception' }
);

// Skip occurrence request
export const skipOccurrenceSchema = z.object({
  reason: z.string().max(500).optional()
});

// Query recurring series
export const recurringSeriesQuerySchema = paginationSchema.extend({
  storeId: uuidSchema.optional(),
  status: seriesStatusSchema.optional(),
  staffId: uuidSchema.optional(),
  customerPhone: z.string().max(20).optional(),
  startDateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startDateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

// ID params
export const seriesIdParamSchema = z.object({
  seriesId: uuidSchema
});

export const recurringAppointmentIdParamSchema = z.object({
  appointmentId: uuidSchema
});

// Calculate next dates request
export const calculateNextDatesSchema = z.object({
  recurrenceType: recurrenceTypeSchema,
  recurrenceInterval: z.number().int().min(1).max(12).default(1),
  recurrenceDaysOfWeek: z.array(dayOfWeekSchema).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  count: z.number().int().min(1).max(52).default(10),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

// Type exports
export type CreateRecurringSeriesInput = z.infer<typeof createRecurringSeriesSchema>;
export type UpdateRecurringSeriesInput = z.infer<typeof updateRecurringSeriesSchema>;
export type GenerateOccurrencesInput = z.infer<typeof generateOccurrencesSchema>;
export type CheckConflictsInput = z.infer<typeof checkConflictsSchema>;
export type AddExceptionInput = z.infer<typeof addExceptionSchema>;
export type SkipOccurrenceInput = z.infer<typeof skipOccurrenceSchema>;
export type RecurringSeriesQueryInput = z.infer<typeof recurringSeriesQuerySchema>;
export type CalculateNextDatesInput = z.infer<typeof calculateNextDatesSchema>;
