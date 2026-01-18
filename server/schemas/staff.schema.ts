import { z } from 'zod';
import { uuidSchema, phoneSchema, emailSchema, paginationSchema, optionalPhoneSchema } from './common.schema.js';

// Employment types
const employmentTypeSchema = z.enum([
  'full_time', 'part_time', 'contract', 'freelance', 'intern', 'trainee'
]).optional();

// Skill levels
const skillLevelSchema = z.enum([
  'learning', 'basic', 'intermediate', 'advanced', 'expert', 'master'
]).optional();

// Staff status
const staffStatusSchema = z.enum([
  'active', 'inactive', 'on_leave', 'suspended', 'terminated', 'probation'
]).optional();

// Create staff schema
export const createStaffSchema = z.object({
  firstName: z.string()
    .min(2, 'First name must be at least 2 characters')
    .max(50, 'First name must be less than 50 characters'),
  lastName: z.string()
    .min(1, 'Last name is required')
    .max(50, 'Last name must be less than 50 characters'),
  displayName: z.string().max(100).optional(),
  phone: optionalPhoneSchema,
  email: emailSchema,
  designation: z.string().max(50).optional(),
  department: z.string().max(50).optional(),
  employmentType: employmentTypeSchema,
  skillLevel: skillLevelSchema,
  status: staffStatusSchema.default('active'),
  storeId: uuidSchema.optional(),
  baseSalary: z.coerce.number().min(0).optional(),
  hireDate: z.string().optional(),
  emergencyContact: z.string().max(100).optional(),
  emergencyPhone: optionalPhoneSchema,
  notes: z.string().max(500).optional(),
  // Optional password for Quick Add mode
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .optional(),
  // Flag to trigger invitation instead of direct creation
  sendInvite: z.boolean().optional()
});

// Update staff schema (all fields optional)
export const updateStaffSchema = createStaffSchema.partial();

// Staff query params
export const staffQuerySchema = paginationSchema.extend({
  storeId: uuidSchema.optional(),
  status: staffStatusSchema,
  designation: z.string().optional(),
  search: z.string().max(100).optional()
});

// Staff ID param
export const staffIdParamSchema = z.object({
  id: z.string().min(1, 'Staff ID is required')
});

// Staff availability query
export const staffAvailabilityQuerySchema = z.object({
  storeId: uuidSchema,
  date: z.string().optional(),
  serviceIds: z.string().optional() // Comma-separated
});

// Staff store assignment schema
export const staffStoreAssignmentSchema = z.object({
  storeId: uuidSchema.nullable().optional() // null or undefined means unassign
});

export const staffStoreAssignmentParamSchema = z.object({
  id: uuidSchema
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
export type StaffQueryInput = z.infer<typeof staffQuerySchema>;
