import { z } from 'zod';
import { optionalPhoneSchema, paginationSchema } from './common.schema.js';

// Create store schema
export const createStoreSchema = z.object({
  name: z.string()
    .min(2, 'Store name must be at least 2 characters')
    .max(100, 'Store name must be less than 100 characters'),
  address: z.string()
    .min(5, 'Address must be at least 5 characters')
    .max(200, 'Address must be less than 200 characters'),
  phone: optionalPhoneSchema,
  isActive: z.boolean().default(true),
  managerName: z.string().max(100, 'Manager name must be less than 100 characters').optional(),
  // Location fields
  latitude: z.union([z.number(), z.string().transform(Number)]).pipe(z.number().min(-90).max(90)).optional().nullable(),
  longitude: z.union([z.number(), z.string().transform(Number)]).pipe(z.number().min(-180).max(180)).optional().nullable(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  pincode: z.string().max(20).optional(),
  businessId: z.string().uuid('Invalid business ID')
});

// Update store schema (all fields optional, passthrough extra fields from frontend)
export const updateStoreSchema = createStoreSchema.partial().passthrough();

// Store query params
export const storeQuerySchema = paginationSchema.extend({
  isActive: z.enum(['true', 'false']).transform(val => val === 'true').optional()
});

// Store ID param
export const storeIdParamSchema = z.object({
  id: z.string().min(1, 'Store ID is required')
});

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
export type StoreQueryInput = z.infer<typeof storeQuerySchema>;
