import { z } from 'zod';
import { uuidSchema, paginationSchema, dateSchema } from './common.schema.js';

// Notification types
const notificationTypeSchema = z.enum(['sms', 'email', 'both']);

// Notification status
const notificationStatusSchema = z.enum([
  'queued', 'sending', 'sent', 'delivered', 'failed', 'cancelled'
]);

// Scheduled notification status
const scheduledStatusSchema = z.enum([
  'pending', 'processing', 'sent', 'failed', 'cancelled'
]);

// Send notification request
export const sendNotificationSchema = z.object({
  templateCode: z.string().min(1).max(50),
  recipientPhone: z.string().min(10).max(20).optional(),
  recipientEmail: z.string().email().optional(),
  recipientName: z.string().max(200).optional(),
  variables: z.record(z.string(), z.union([z.string(), z.number()])),
  entityType: z.string().max(50).optional(),
  entityId: z.string().max(100).optional()
}).refine(
  data => data.recipientPhone || data.recipientEmail,
  'Either recipientPhone or recipientEmail is required'
);

// Send test notification
export const sendTestNotificationSchema = z.object({
  templateCode: z.string().min(1).max(50),
  recipientPhone: z.string().min(10).max(20).optional(),
  recipientEmail: z.string().email().optional()
}).refine(
  data => data.recipientPhone || data.recipientEmail,
  'Either recipientPhone or recipientEmail is required'
);

// Schedule notification
export const scheduleNotificationSchema = z.object({
  entityType: z.string().min(1).max(50),
  entityId: z.string().min(1).max(100),
  templateCode: z.string().min(1).max(50),
  recipientPhone: z.string().min(10).max(20).optional(),
  recipientEmail: z.string().email().optional(),
  variables: z.record(z.string(), z.union([z.string(), z.number()])),
  scheduledFor: z.string().datetime()
}).refine(
  data => data.recipientPhone || data.recipientEmail,
  'Either recipientPhone or recipientEmail is required'
);

// Create/Update notification template
export const createTemplateSchema = z.object({
  templateCode: z.string().min(1).max(50),
  notificationType: notificationTypeSchema,
  templateName: z.string().min(1).max(100),
  subject: z.string().max(255).optional(),
  bodyTemplate: z.string().min(1).max(2000),
  msg91TemplateId: z.string().max(100).optional(),
  variables: z.array(z.string()).optional()
});

export const updateTemplateSchema = createTemplateSchema.partial().extend({
  isActive: z.boolean().optional()
});

// Notification log query
export const notificationLogQuerySchema = paginationSchema.extend({
  entityType: z.string().max(50).optional(),
  entityId: z.string().max(100).optional(),
  notificationType: notificationTypeSchema.optional(),
  status: notificationStatusSchema.optional(),
  dateFrom: dateSchema.optional(),
  dateTo: dateSchema.optional(),
  recipientPhone: z.string().max(20).optional(),
  recipientEmail: z.string().max(255).optional()
});

// Scheduled notification query
export const scheduledNotificationQuerySchema = paginationSchema.extend({
  entityType: z.string().max(50).optional(),
  entityId: z.string().max(100).optional(),
  status: scheduledStatusSchema.optional(),
  scheduledFrom: z.string().datetime().optional(),
  scheduledTo: z.string().datetime().optional()
});

// Template query
export const templateQuerySchema = z.object({
  notificationType: notificationTypeSchema.optional(),
  activeOnly: z.enum(['true', 'false']).optional()
});

// Notification preferences
export const updatePreferencesSchema = z.object({
  entityType: z.enum(['customer', 'staff']),
  entityId: z.string().min(1).max(100),
  smsEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  reminder1day: z.boolean().optional(),
  reminder1hour: z.boolean().optional(),
  promotional: z.boolean().optional()
});

// ID params
export const notificationIdParamSchema = z.object({
  id: uuidSchema
});

export const templateIdParamSchema = z.object({
  id: uuidSchema
});

// Type exports
export type SendNotificationInput = z.infer<typeof sendNotificationSchema>;
export type SendTestNotificationInput = z.infer<typeof sendTestNotificationSchema>;
export type ScheduleNotificationInput = z.infer<typeof scheduleNotificationSchema>;
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type NotificationLogQueryInput = z.infer<typeof notificationLogQuerySchema>;
export type ScheduledNotificationQueryInput = z.infer<typeof scheduledNotificationQuerySchema>;
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
