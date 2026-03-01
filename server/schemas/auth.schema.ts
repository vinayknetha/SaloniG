import { z } from 'zod';
import { emailSchema, optionalPhoneSchema } from './common.schema.js';

// Password validation - at least 8 chars, 1 uppercase, 1 lowercase, 1 number
const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Login schema
export const loginSchema = z.object({
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional(),
  password: z.string().min(1, 'Password is required')
}).refine(data => data.email || data.phone, {
  message: 'Email or phone number is required',
  path: ['email']
});

// Registration schema (self-service business owner signup)
export const registerSchema = z.object({
  // Business info
  businessName: z.string()
    .min(2, 'Business name must be at least 2 characters')
    .max(255, 'Business name must be less than 255 characters'),
  tradingName: z.string().max(255).optional(),
  industryType: z.enum(['salon', 'barbershop', 'spa', 'beauty_parlor']).default('salon'),
  businessScale: z.enum(['solo', 'small_team', 'multi_store']).default('solo'),

  // Owner info
  firstName: z.string()
    .min(2, 'First name must be at least 2 characters')
    .max(100, 'First name must be less than 100 characters'),
  lastName: z.string()
    .min(2, 'Last name must be at least 2 characters')
    .max(100, 'Last name must be less than 100 characters'),
  email: z.string().email('Invalid email format'),
  phone: optionalPhoneSchema,
  password: passwordSchema,
  confirmPassword: z.string(),

  // Optional first store
  storeName: z.string().max(255).optional(),
  storeAddress: z.string().max(255).optional(),
  storeCity: z.string().max(100).optional(),
  storeState: z.string().max(100).optional(),
  storePincode: z.string().max(10).optional(),
  storePhone: optionalPhoneSchema,

  // Setup info
  numberOfStores: z.string().optional(),
  numberOfEmployees: z.string().optional(),
  seatCapacity: z.string().optional(),
  subscriptionChoice: z.enum(['free_trial', 'paid_subscription']).default('free_trial')
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

// Forgot password schema
export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email format')
});

// Reset password schema
export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: passwordSchema,
  confirmPassword: z.string()
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

// Staff invite schema
export const staffInviteSchema = z.object({
  email: z.string().email('Invalid email format'),
  businessId: z.string().uuid('Invalid business ID'),
  storeId: z.string().uuid('Invalid store ID').optional(),
  invitedBy: z.string().uuid('Invalid inviter ID'),
  invitedByName: z.string().max(200).optional(),
  designation: z.string().max(100).optional(),
  department: z.enum(['hair', 'beauty', 'spa', 'nails', 'reception', 'management', 'other']).default('hair'),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'intern']).default('full_time'),
  invitationMessage: z.string().max(500).optional()
});

// Accept invitation schema
export const acceptInviteSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  firstName: z.string()
    .min(2, 'First name must be at least 2 characters')
    .max(100, 'First name must be less than 100 characters'),
  lastName: z.string()
    .min(2, 'Last name must be at least 2 characters')
    .max(100, 'Last name must be less than 100 characters'),
  phone: optionalPhoneSchema,
  password: passwordSchema,
  confirmPassword: z.string()
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

// Token param schema
export const tokenParamSchema = z.object({
  token: z.string().min(1, 'Token is required')
});

// Export types
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type StaffInviteInput = z.infer<typeof staffInviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
