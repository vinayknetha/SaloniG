import { z } from 'zod';

// Time format validation (HH:MM or HH:MM:SS)
const timeSchema = z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/);

// Business notification settings schema
export const updateNotificationSettingsSchema = z.object({
  // Global toggle
  notificationsEnabled: z.boolean().optional(),

  // Customer settings
  customerSmsEnabled: z.boolean().optional(),
  customerEmailEnabled: z.boolean().optional(),
  customerAppointmentConfirmation: z.boolean().optional(),
  customerReminder1day: z.boolean().optional(),
  customerReminder1hour: z.boolean().optional(),
  customerNoshowFollowup: z.boolean().optional(),
  customerPromotional: z.boolean().optional(),

  // Staff settings
  staffSmsEnabled: z.boolean().optional(),
  staffEmailEnabled: z.boolean().optional(),
  staffScheduleUpdates: z.boolean().optional(),
  staffAppointmentAlerts: z.boolean().optional(),

  // Timing settings
  reminder1dayTime: timeSchema.optional(),
  reminder1hourEnabledHours: z.object({
    start: z.number().int().min(0).max(23),
    end: z.number().int().min(0).max(23)
  }).optional(),

  // Rate limits
  maxSmsPerCustomerDay: z.number().int().min(1).max(10).optional(),
  maxEmailPerCustomerDay: z.number().int().min(1).max(20).optional(),

  // Quiet hours
  quietHoursEnabled: z.boolean().optional(),
  quietHoursStart: timeSchema.optional(),
  quietHoursEnd: timeSchema.optional(),

  // Geofence settings
  geofenceRequiredForStoreOpen: z.boolean().optional(),
  geofenceRequiredForClockIn: z.boolean().optional(),

  // Store closing settings
  storeClosingReminderEnabled: z.boolean().optional(),
  storeClosingReminderMinutes: z.number().int().min(5).max(60).optional(),
  ownerReminderEnabled: z.boolean().optional(),
  ownerReminderIntervalMinutes: z.number().int().min(5).max(60).optional(),
  autoCloseEnabled: z.boolean().optional(),
  autoCloseAfterMinutes: z.number().int().min(30).max(240).optional()
});

// Response type for notification settings
export const notificationSettingsResponseSchema = z.object({
  settingId: z.string().uuid(),
  businessId: z.string().uuid().nullable(),

  notificationsEnabled: z.boolean(),

  customerSmsEnabled: z.boolean(),
  customerEmailEnabled: z.boolean(),
  customerAppointmentConfirmation: z.boolean(),
  customerReminder1day: z.boolean(),
  customerReminder1hour: z.boolean(),
  customerNoshowFollowup: z.boolean(),
  customerPromotional: z.boolean(),

  staffSmsEnabled: z.boolean(),
  staffEmailEnabled: z.boolean(),
  staffScheduleUpdates: z.boolean(),
  staffAppointmentAlerts: z.boolean(),

  reminder1dayTime: z.string(),
  reminder1hourEnabledHours: z.object({
    start: z.number(),
    end: z.number()
  }),

  maxSmsPerCustomerDay: z.number(),
  maxEmailPerCustomerDay: z.number(),

  quietHoursEnabled: z.boolean(),
  quietHoursStart: z.string(),
  quietHoursEnd: z.string(),

  geofenceRequiredForStoreOpen: z.boolean(),
  geofenceRequiredForClockIn: z.boolean(),

  // Store closing settings
  storeClosingReminderEnabled: z.boolean(),
  storeClosingReminderMinutes: z.number(),
  ownerReminderEnabled: z.boolean(),
  ownerReminderIntervalMinutes: z.number(),
  autoCloseEnabled: z.boolean(),
  autoCloseAfterMinutes: z.number(),

  updatedAt: z.string()
});

// Type exports
export type UpdateNotificationSettingsInput = z.infer<typeof updateNotificationSettingsSchema>;
export type NotificationSettingsResponse = z.infer<typeof notificationSettingsResponseSchema>;
