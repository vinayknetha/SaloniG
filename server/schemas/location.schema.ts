import { z } from 'zod';
import { uuidSchema, paginationSchema } from './common.schema.js';

// Location update from device
export const locationUpdateSchema = z.object({
  storeId: uuidSchema,
  latitude: z.coerce.number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z.coerce.number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
  accuracy: z.coerce.number().min(0).optional(),
  altitude: z.coerce.number().optional(),
  heading: z.coerce.number().min(0).max(360).optional(),
  speed: z.coerce.number().min(0).optional(),
  deviceId: z.string().max(255).optional(),
  deviceType: z.enum(['android', 'ios', 'web']).optional(),
  batteryLevel: z.coerce.number().min(0).max(100).optional(),
  isMockLocation: z.boolean().optional()
});

// Start tracking session
export const startTrackingSchema = z.object({
  storeId: uuidSchema,
  reason: z.enum(['clock_in', 'store_opening_duty', 'manual']),
  clockRecordId: uuidSchema.optional(),
  scheduledShiftStart: z.string().datetime().optional()
});

// End tracking session
export const endTrackingSchema = z.object({
  reason: z.enum(['clock_out', 'store_closed', 'shift_ended', 'manual'])
});

// Geofence check
export const geofenceCheckSchema = z.object({
  storeId: uuidSchema,
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180)
});

// Store opening duty assignment
export const storeOpeningDutySchema = z.object({
  staffId: uuidSchema,
  storeId: uuidSchema,
  dayOfWeek: z.coerce.number().min(0).max(6),
  preShiftMinutes: z.coerce.number().min(15).max(180).default(60)
});

// Tracking config update
export const trackingConfigSchema = z.object({
  geofenceRadiusMeters: z.coerce.number().min(10).max(5000).optional(),
  geofenceBufferMeters: z.coerce.number().min(0).max(100).optional(),
  locationUpdateIntervalSeconds: z.coerce.number().min(30).max(3600).optional(),
  preShiftTrackingEnabled: z.boolean().optional(),
  preShiftTrackingMinutes: z.coerce.number().min(15).max(180).optional(),
  stopTrackingOnClockOut: z.boolean().optional(),
  stopTrackingOnStoreClose: z.boolean().optional(),
  gracePeriodAfterShiftMinutes: z.coerce.number().min(0).max(60).optional(),
  notifyOnGeofenceExit: z.boolean().optional(),
  violationThresholdMinutes: z.coerce.number().min(1).max(60).optional()
});

// Location history query
export const locationHistoryQuerySchema = paginationSchema.extend({
  staffId: uuidSchema,
  startDate: z.string().datetime(),
  endDate: z.string().datetime()
});

// Violation query
export const violationQuerySchema = paginationSchema.extend({
  staffId: uuidSchema.optional(),
  storeId: uuidSchema.optional(),
  status: z.enum(['active', 'resolved', 'excused']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional()
});

// Acknowledge violation
export const acknowledgeViolationSchema = z.object({
  explanation: z.string().max(500).optional()
});
