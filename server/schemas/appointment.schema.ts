import { z } from 'zod';
import { uuidSchema, phoneSchema, emailSchema, dateSchema, timeSchema, paginationSchema, amountSchema } from './common.schema.js';

// Appointment status
const appointmentStatusSchema = z.enum([
  'pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show'
]);

// Booking source
const bookingSourceSchema = z.enum([
  'online_website', 'walk_in', 'phone', 'marketplace', 'app'
]).default('online_website');

// Gender
const genderSchema = z.enum(['male', 'female', 'other']).optional();

// Service item in appointment
const appointmentServiceSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Service name is required'),
  price: amountSchema,
  duration: z.coerce.number().int().min(5, 'Duration must be at least 5 minutes')
});

// Create appointment schema
export const createAppointmentSchema = z.object({
  customerName: z.string()
    .min(2, 'Customer name must be at least 2 characters')
    .max(100, 'Customer name must be less than 100 characters'),
  customerPhone: phoneSchema,
  customerEmail: emailSchema,
  customerGender: genderSchema,
  storeId: uuidSchema,
  preferredStaffId: uuidSchema.optional().nullable(),
  assignedStaffId: uuidSchema.optional().nullable(),
  bookingSource: bookingSourceSchema,
  appointmentDate: dateSchema,
  appointmentStartTime: timeSchema,
  appointmentEndTime: timeSchema.optional(),
  totalDurationMinutes: z.coerce.number().int().min(15).max(480).default(30),
  estimatedAmount: amountSchema.optional(),
  services: z.array(appointmentServiceSchema).optional(),
  customerNotes: z.string().max(500).optional(),
  specialRequests: z.string().max(500).optional(),
  staffPreference: z.enum(['any', 'preferred', 'specific']).optional(),
  autoConfirm: z.boolean().optional(),
  confirmedBy: uuidSchema.optional()
});

// Update appointment status schema
export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusSchema,
  assignedStaffId: uuidSchema.optional(),
  confirmedBy: uuidSchema.optional(),
  cancellationReason: z.string().max(500).optional()
});

// Appointment query params
export const appointmentQuerySchema = paginationSchema.extend({
  storeId: uuidSchema.optional(),
  status: appointmentStatusSchema.optional(),
  statusIn: z.string().optional(), // Comma-separated statuses
  date: dateSchema.optional(),
  dateFrom: dateSchema.optional(),
  dateTo: dateSchema.optional(),
  assignedStaffId: uuidSchema.optional(),
  customerId: z.string().optional(),
  customerPhone: z.string().optional()
});

// Appointment ID param
export const appointmentIdParamSchema = z.object({
  id: z.string().min(1, 'Appointment ID is required')
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type AppointmentQueryInput = z.infer<typeof appointmentQuerySchema>;
