import { z } from 'zod';
import { paginationSchema, optionalPhoneSchema } from './common.schema.js';

// Create tenant schema (SuperAdmin creates tenant + owner account)
export const createTenantSchema = z.object({
  // Business info
  businessName: z.string()
    .min(2, 'Business name must be at least 2 characters')
    .max(255, 'Business name must be less than 255 characters'),
  tradingName: z.string().max(255).optional(),
  industryType: z.enum(['salon', 'barbershop', 'spa', 'beauty_parlor']).default('salon'),
  businessType: z.enum(['proprietorship', 'partnership', 'pvt_ltd', 'llp', 'other']).default('pvt_ltd'),

  // Business contact
  primaryEmail: z.string().email('Invalid email format').optional(),
  primaryPhone: optionalPhoneSchema,

  // Business address
  registeredAddressLine1: z.string().max(255).optional(),
  registeredAddressLine2: z.string().max(255).optional(),
  registeredCity: z.string().max(100).optional(),
  registeredState: z.string().max(100).optional(),
  registeredPincode: z.string().max(10).optional(),

  // Owner info (creates user account)
  ownerFirstName: z.string()
    .min(2, 'First name must be at least 2 characters')
    .max(100, 'First name must be less than 100 characters'),
  ownerLastName: z.string()
    .min(2, 'Last name must be at least 2 characters')
    .max(100, 'Last name must be less than 100 characters'),
  ownerEmail: z.string().email('Invalid email format'),
  ownerPhone: optionalPhoneSchema,

  // Optional first store
  createStore: z.boolean().default(false),
  storeName: z.string().max(255).optional(),
  storeAddress: z.string().max(255).optional(),
  storeCity: z.string().max(100).optional(),
  storeState: z.string().max(100).optional(),
  storePincode: z.string().max(10).optional(),
  storePhone: optionalPhoneSchema,

  // Subscription
  subscriptionPlan: z.enum(['basic', 'pro', 'enterprise', 'start', 'grow', 'expand', 'starter', 'professional']).default('basic'),
  status: z.enum(['active', 'inactive', 'suspended', 'trial']).default('active')
});

// Update tenant schema
export const updateTenantSchema = z.object({
  businessName: z.string()
    .min(2, 'Business name must be at least 2 characters')
    .max(255, 'Business name must be less than 255 characters')
    .optional(),
  tradingName: z.string().max(255).optional(),
  industryType: z.enum(['salon', 'barbershop', 'spa', 'beauty_parlor']).optional(),
  businessType: z.enum(['proprietorship', 'partnership', 'pvt_ltd', 'llp', 'other']).optional(),

  primaryEmail: z.string().email('Invalid email format').optional(),
  primaryPhone: optionalPhoneSchema,

  registeredAddressLine1: z.string().max(255).optional(),
  registeredAddressLine2: z.string().max(255).optional(),
  registeredCity: z.string().max(100).optional(),
  registeredState: z.string().max(100).optional(),
  registeredPincode: z.string().max(10).optional(),

  subscriptionPlan: z.enum(['basic', 'pro', 'enterprise', 'start', 'grow', 'expand', 'starter', 'professional']).optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'trial']).optional(),
  suspensionReason: z.string().max(500, 'Suspension reason must be less than 500 characters').optional()
});

// Tenant query schema
export const tenantQuerySchema = paginationSchema.extend({
  status: z.enum(['active', 'inactive', 'suspended', 'trial']).optional(),
  subscriptionPlan: z.enum(['basic', 'pro', 'enterprise', 'start', 'grow', 'expand', 'starter', 'professional']).optional(),
  search: z.string().optional()
});

// Tenant ID param schema
export const tenantIdParamSchema = z.object({
  id: z.string().uuid('Invalid tenant ID')
});

// Export types
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type TenantQueryInput = z.infer<typeof tenantQuerySchema>;
