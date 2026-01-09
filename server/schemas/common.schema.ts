import { z } from 'zod';

// UUID validation
export const uuidSchema = z.string().uuid('Invalid UUID format');

// Indian phone number validation (10 digits starting with 6-9)
export const phoneSchema = z.string()
  .regex(/^[6-9]\d{9}$/, 'Phone number must be 10 digits starting with 6-9');

// Optional phone - allows empty string or valid phone
export const optionalPhoneSchema = z.string()
  .refine(val => val === '' || /^[6-9]\d{9}$/.test(val), {
    message: 'Phone number must be 10 digits starting with 6-9'
  })
  .optional()
  .or(z.literal(''));

// Email validation (optional)
export const emailSchema = z.string()
  .email('Invalid email format')
  .optional()
  .or(z.literal(''));

// Date format YYYY-MM-DD
export const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

// Time format HH:MM or HH:MM:SS
export const timeSchema = z.string()
  .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/, 'Time must be in HH:MM or HH:MM:SS format');

// Pagination schema with defaults
export const paginationSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc')
}).partial();

// Name validation
export const nameSchema = z.string()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens and apostrophes');

// Generic positive number
export const positiveNumberSchema = z.coerce.number().positive('Must be a positive number');

// Amount (money) - allows 0 and positive decimals
export const amountSchema = z.coerce.number().min(0, 'Amount cannot be negative');

// Generic ID that can be UUID or legacy numeric string
export const idSchema = z.string().min(1, 'ID is required');
