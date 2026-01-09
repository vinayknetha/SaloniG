import { Pool } from 'pg';
import { MSG91Service } from './msg91Service.js';
import { EmailService } from './emailService.js';

interface BusinessNotificationSettings {
  settingId: string;
  businessId: string | null;
  notificationsEnabled: boolean;
  customerSmsEnabled: boolean;
  customerEmailEnabled: boolean;
  customerAppointmentConfirmation: boolean;
  customerReminder1day: boolean;
  customerReminder1hour: boolean;
  customerNoshowFollowup: boolean;
  customerPromotional: boolean;
  staffSmsEnabled: boolean;
  staffEmailEnabled: boolean;
  staffScheduleUpdates: boolean;
  staffAppointmentAlerts: boolean;
  reminder1dayTime: string;
  reminder1hourEnabledHours: { start: number; end: number };
  maxSmsPerCustomerDay: number;
  maxEmailPerCustomerDay: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

interface NotificationTemplate {
  templateId: string;
  templateCode: string;
  notificationType: 'sms' | 'email' | 'both';
  templateName: string;
  subject?: string;
  bodyTemplate: string;
  msg91TemplateId?: string;
  variables: string[];
}

interface SendNotificationOptions {
  templateCode: string;
  recipientPhone?: string;
  recipientEmail?: string;
  recipientName?: string;
  variables: Record<string, string | number>;
  entityType?: string;
  entityId?: string;
  businessId?: string;
  recipientType?: 'customer' | 'staff';
  skipSettingsCheck?: boolean; // For test notifications
}

interface NotificationResult {
  success: boolean;
  smsSent?: boolean;
  emailSent?: boolean;
  smsMessageId?: string;
  emailMessageId?: string;
  errors: string[];
}

interface ScheduleNotificationOptions {
  entityType: string;
  entityId: string;
  templateCode: string;
  recipientPhone?: string;
  recipientEmail?: string;
  variables: Record<string, string | number>;
  scheduledFor: Date;
  businessId?: string;
  recipientType?: 'customer' | 'staff';
}

export class NotificationService {
  private pool: Pool;
  private smsService: MSG91Service;
  private emailService: EmailService;
  private templateCache: Map<string, NotificationTemplate> = new Map();
  private settingsCache: Map<string, { settings: BusinessNotificationSettings; expiresAt: number }> = new Map();
  private readonly SETTINGS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(pool: Pool) {
    this.pool = pool;
    this.smsService = new MSG91Service();
    this.emailService = new EmailService();
  }

  /**
   * Get business notification settings (with caching)
   */
  async getBusinessNotificationSettings(businessId?: string): Promise<BusinessNotificationSettings | null> {
    const cacheKey = businessId || 'default';
    const cached = this.settingsCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.settings;
    }

    try {
      let result;
      if (businessId) {
        result = await this.pool.query(`
          SELECT
            setting_id as "settingId",
            business_id as "businessId",
            notifications_enabled as "notificationsEnabled",
            customer_sms_enabled as "customerSmsEnabled",
            customer_email_enabled as "customerEmailEnabled",
            customer_appointment_confirmation as "customerAppointmentConfirmation",
            customer_reminder_1day as "customerReminder1day",
            customer_reminder_1hour as "customerReminder1hour",
            customer_noshow_followup as "customerNoshowFollowup",
            customer_promotional as "customerPromotional",
            staff_sms_enabled as "staffSmsEnabled",
            staff_email_enabled as "staffEmailEnabled",
            staff_schedule_updates as "staffScheduleUpdates",
            staff_appointment_alerts as "staffAppointmentAlerts",
            reminder_1day_time as "reminder1dayTime",
            reminder_1hour_enabled_hours as "reminder1hourEnabledHours",
            max_sms_per_customer_day as "maxSmsPerCustomerDay",
            max_email_per_customer_day as "maxEmailPerCustomerDay",
            quiet_hours_enabled as "quietHoursEnabled",
            quiet_hours_start as "quietHoursStart",
            quiet_hours_end as "quietHoursEnd"
          FROM business_notification_settings
          WHERE business_id = $1
          LIMIT 1
        `, [businessId]);
      } else {
        // Get default settings (where business_id is null)
        result = await this.pool.query(`
          SELECT
            setting_id as "settingId",
            business_id as "businessId",
            notifications_enabled as "notificationsEnabled",
            customer_sms_enabled as "customerSmsEnabled",
            customer_email_enabled as "customerEmailEnabled",
            customer_appointment_confirmation as "customerAppointmentConfirmation",
            customer_reminder_1day as "customerReminder1day",
            customer_reminder_1hour as "customerReminder1hour",
            customer_noshow_followup as "customerNoshowFollowup",
            customer_promotional as "customerPromotional",
            staff_sms_enabled as "staffSmsEnabled",
            staff_email_enabled as "staffEmailEnabled",
            staff_schedule_updates as "staffScheduleUpdates",
            staff_appointment_alerts as "staffAppointmentAlerts",
            reminder_1day_time as "reminder1dayTime",
            reminder_1hour_enabled_hours as "reminder1hourEnabledHours",
            max_sms_per_customer_day as "maxSmsPerCustomerDay",
            max_email_per_customer_day as "maxEmailPerCustomerDay",
            quiet_hours_enabled as "quietHoursEnabled",
            quiet_hours_start as "quietHoursStart",
            quiet_hours_end as "quietHoursEnd"
          FROM business_notification_settings
          WHERE business_id IS NULL
          LIMIT 1
        `);
      }

      if (result.rows.length === 0) return null;

      const settings = result.rows[0];
      this.settingsCache.set(cacheKey, {
        settings,
        expiresAt: Date.now() + this.SETTINGS_CACHE_TTL
      });

      return settings;
    } catch (error) {
      console.error('Error fetching business notification settings:', error);
      return null;
    }
  }

  /**
   * Clear settings cache (call when settings are updated)
   */
  clearSettingsCache(businessId?: string): void {
    if (businessId) {
      this.settingsCache.delete(businessId);
    } else {
      this.settingsCache.clear();
    }
  }

  /**
   * Check if current time is within quiet hours
   */
  private isInQuietHours(settings: BusinessNotificationSettings): boolean {
    if (!settings.quietHoursEnabled) return false;

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    // Parse quiet hours times (format: HH:MM:SS)
    const [startHour, startMin] = settings.quietHoursStart.split(':').map(Number);
    const [endHour, endMin] = settings.quietHoursEnd.split(':').map(Number);

    const quietStart = startHour * 60 + startMin;
    const quietEnd = endHour * 60 + endMin;

    // Handle overnight quiet hours (e.g., 21:00 - 08:00)
    if (quietStart > quietEnd) {
      return currentMinutes >= quietStart || currentMinutes < quietEnd;
    }

    return currentMinutes >= quietStart && currentMinutes < quietEnd;
  }

  /**
   * Check if notification can be sent based on business settings
   */
  async canSendNotification(
    businessId: string | undefined,
    notificationType: 'sms' | 'email',
    recipientType: 'customer' | 'staff',
    templateCode?: string
  ): Promise<{ allowed: boolean; reason?: string }> {
    const settings = await this.getBusinessNotificationSettings(businessId);

    // If no settings found, allow by default
    if (!settings) {
      return { allowed: true };
    }

    // Check master toggle
    if (!settings.notificationsEnabled) {
      return { allowed: false, reason: 'Notifications are disabled for this business' };
    }

    // Check quiet hours
    if (this.isInQuietHours(settings)) {
      return { allowed: false, reason: 'Currently in quiet hours' };
    }

    // Check recipient type and notification type
    if (recipientType === 'customer') {
      if (notificationType === 'sms' && !settings.customerSmsEnabled) {
        return { allowed: false, reason: 'Customer SMS notifications are disabled' };
      }
      if (notificationType === 'email' && !settings.customerEmailEnabled) {
        return { allowed: false, reason: 'Customer email notifications are disabled' };
      }

      // Check specific template permissions
      if (templateCode) {
        const templateChecks: Record<string, boolean> = {
          'appointment_confirmation': settings.customerAppointmentConfirmation,
          'reminder_1day': settings.customerReminder1day,
          'reminder_1hour': settings.customerReminder1hour,
          'noshow_followup': settings.customerNoshowFollowup,
          'promotional': settings.customerPromotional
        };

        const isAllowed = templateChecks[templateCode];
        if (isAllowed === false) {
          return { allowed: false, reason: `${templateCode} notifications are disabled for customers` };
        }
      }
    } else if (recipientType === 'staff') {
      if (notificationType === 'sms' && !settings.staffSmsEnabled) {
        return { allowed: false, reason: 'Staff SMS notifications are disabled' };
      }
      if (notificationType === 'email' && !settings.staffEmailEnabled) {
        return { allowed: false, reason: 'Staff email notifications are disabled' };
      }

      // Check specific staff notification types
      if (templateCode) {
        const templateChecks: Record<string, boolean> = {
          'schedule_update': settings.staffScheduleUpdates,
          'appointment_alert': settings.staffAppointmentAlerts
        };

        const isAllowed = templateChecks[templateCode];
        if (isAllowed === false) {
          return { allowed: false, reason: `${templateCode} notifications are disabled for staff` };
        }
      }
    }

    return { allowed: true };
  }

  /**
   * Get template by code (with caching)
   */
  async getTemplate(templateCode: string): Promise<NotificationTemplate | null> {
    // Check cache first
    if (this.templateCache.has(templateCode)) {
      return this.templateCache.get(templateCode)!;
    }

    try {
      const result = await this.pool.query(`
        SELECT
          template_id as "templateId",
          template_code as "templateCode",
          notification_type as "notificationType",
          template_name as "templateName",
          subject,
          body_template as "bodyTemplate",
          msg91_template_id as "msg91TemplateId",
          variables
        FROM notification_templates
        WHERE template_code = $1 AND is_active = true
        LIMIT 1
      `, [templateCode]);

      if (result.rows.length === 0) return null;

      const template = {
        ...result.rows[0],
        variables: result.rows[0].variables || []
      };

      // Cache the template
      this.templateCache.set(templateCode, template);
      return template;
    } catch (error) {
      console.error('Error fetching template:', error);
      return null;
    }
  }

  /**
   * Clear template cache
   */
  clearTemplateCache(): void {
    this.templateCache.clear();
  }

  /**
   * Replace variables in template text
   */
  private replaceVariables(
    text: string,
    variables: Record<string, string | number>
  ): string {
    let result = text;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      result = result.replace(regex, String(value ?? ''));
    }
    return result;
  }

  /**
   * Log notification attempt
   */
  private async logNotification(
    type: 'sms' | 'email',
    options: {
      entityType?: string;
      entityId?: string;
      templateCode?: string;
      recipientName?: string;
      recipientPhone?: string;
      recipientEmail?: string;
      subject?: string;
      messageBody?: string;
      status: string;
      provider: string;
      providerMessageId?: string;
      providerResponse?: any;
      errorMessage?: string;
    }
  ): Promise<string> {
    try {
      const result = await this.pool.query(`
        INSERT INTO notification_logs (
          entity_type, entity_id, notification_type, template_code,
          recipient_name, recipient_phone, recipient_email,
          subject, message_body, status, provider,
          provider_message_id, provider_response, error_message,
          sent_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING log_id
      `, [
        options.entityType,
        options.entityId,
        type,
        options.templateCode,
        options.recipientName,
        options.recipientPhone,
        options.recipientEmail,
        options.subject,
        options.messageBody,
        options.status,
        options.provider,
        options.providerMessageId,
        options.providerResponse ? JSON.stringify(options.providerResponse) : null,
        options.errorMessage,
        options.status === 'sent' ? new Date() : null
      ]);
      return result.rows[0].log_id;
    } catch (error) {
      console.error('Error logging notification:', error);
      return '';
    }
  }

  /**
   * Send notification using template
   */
  async sendNotification(options: SendNotificationOptions): Promise<NotificationResult> {
    const result: NotificationResult = {
      success: false,
      errors: []
    };

    // Get template
    const template = await this.getTemplate(options.templateCode);
    if (!template) {
      result.errors.push(`Template '${options.templateCode}' not found`);
      return result;
    }

    // Process template
    const messageBody = this.replaceVariables(template.bodyTemplate, options.variables);
    const subject = template.subject
      ? this.replaceVariables(template.subject, options.variables)
      : undefined;

    // Determine recipient type (default to customer if not specified)
    const recipientType = options.recipientType || 'customer';

    // Send SMS if applicable
    if (
      (template.notificationType === 'sms' || template.notificationType === 'both') &&
      options.recipientPhone
    ) {
      // Check business settings for SMS (unless skipSettingsCheck is true)
      if (!options.skipSettingsCheck) {
        const smsCheck = await this.canSendNotification(
          options.businessId,
          'sms',
          recipientType,
          options.templateCode
        );

        if (!smsCheck.allowed) {
          result.errors.push(`SMS blocked: ${smsCheck.reason}`);
          await this.logNotification('sms', {
            entityType: options.entityType,
            entityId: options.entityId,
            templateCode: options.templateCode,
            recipientPhone: options.recipientPhone,
            messageBody,
            status: 'blocked',
            provider: 'msg91',
            errorMessage: smsCheck.reason
          });
        }
      }

      // Only send if not blocked
      if (!result.errors.some(e => e.startsWith('SMS blocked:'))) {
        try {
          const smsResult = await this.smsService.sendSMS({
          mobile: options.recipientPhone,
          message: messageBody,
          templateId: template.msg91TemplateId
        });

        result.smsSent = smsResult.success;
        result.smsMessageId = smsResult.messageId;

        await this.logNotification('sms', {
          entityType: options.entityType,
          entityId: options.entityId,
          templateCode: options.templateCode,
          recipientName: options.recipientName,
          recipientPhone: options.recipientPhone,
          messageBody,
          status: smsResult.success ? 'sent' : 'failed',
          provider: 'msg91',
          providerMessageId: smsResult.messageId,
          providerResponse: smsResult.rawResponse,
          errorMessage: smsResult.error
        });

        if (!smsResult.success) {
          result.errors.push(`SMS failed: ${smsResult.error}`);
        }
      } catch (error: any) {
          result.errors.push(`SMS error: ${error.message}`);
          await this.logNotification('sms', {
            entityType: options.entityType,
            entityId: options.entityId,
            templateCode: options.templateCode,
            recipientPhone: options.recipientPhone,
            messageBody,
            status: 'failed',
            provider: 'msg91',
            errorMessage: error.message
          });
        }
      }
    }

    // Send Email if applicable
    if (
      (template.notificationType === 'email' || template.notificationType === 'both') &&
      options.recipientEmail
    ) {
      // Check business settings for Email (unless skipSettingsCheck is true)
      let emailBlocked = false;
      if (!options.skipSettingsCheck) {
        const emailCheck = await this.canSendNotification(
          options.businessId,
          'email',
          recipientType,
          options.templateCode
        );

        if (!emailCheck.allowed) {
          emailBlocked = true;
          result.errors.push(`Email blocked: ${emailCheck.reason}`);
          await this.logNotification('email', {
            entityType: options.entityType,
            entityId: options.entityId,
            templateCode: options.templateCode,
            recipientEmail: options.recipientEmail,
            subject,
            messageBody,
            status: 'blocked',
            provider: 'smtp',
            errorMessage: emailCheck.reason
          });
        }
      }

      // Only send if not blocked
      if (!emailBlocked) {
        try {
          const emailResult = await this.emailService.sendTemplatedEmail(
            options.recipientEmail,
            subject || 'Notification from SalonMate',
            template.bodyTemplate,
            options.variables as Record<string, string>
          );

          result.emailSent = emailResult.success;
          result.emailMessageId = emailResult.messageId;

          await this.logNotification('email', {
            entityType: options.entityType,
            entityId: options.entityId,
            templateCode: options.templateCode,
            recipientName: options.recipientName,
            recipientEmail: options.recipientEmail,
            subject,
            messageBody,
            status: emailResult.success ? 'sent' : 'failed',
            provider: 'smtp',
            providerMessageId: emailResult.messageId,
            providerResponse: emailResult.rawResponse,
            errorMessage: emailResult.error
          });

          if (!emailResult.success) {
            result.errors.push(`Email failed: ${emailResult.error}`);
          }
        } catch (error: any) {
          result.errors.push(`Email error: ${error.message}`);
          await this.logNotification('email', {
            entityType: options.entityType,
            entityId: options.entityId,
            templateCode: options.templateCode,
            recipientEmail: options.recipientEmail,
            subject,
            messageBody,
            status: 'failed',
            provider: 'smtp',
            errorMessage: error.message
          });
        }
      }
    }

    result.success = result.smsSent || result.emailSent || false;
    return result;
  }

  /**
   * Schedule a notification for later
   */
  async scheduleNotification(options: ScheduleNotificationOptions): Promise<string> {
    const template = await this.getTemplate(options.templateCode);
    if (!template) {
      throw new Error(`Template '${options.templateCode}' not found`);
    }

    const result = await this.pool.query(`
      INSERT INTO scheduled_notifications (
        entity_type, entity_id, notification_type, template_code,
        recipient_phone, recipient_email, variables, scheduled_for, status,
        business_id, recipient_type
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9, $10)
      RETURNING schedule_id
    `, [
      options.entityType,
      options.entityId,
      template.notificationType,
      options.templateCode,
      options.recipientPhone,
      options.recipientEmail,
      JSON.stringify(options.variables),
      options.scheduledFor,
      options.businessId || null,
      options.recipientType || 'customer'
    ]);

    return result.rows[0].schedule_id;
  }

  /**
   * Process scheduled notifications (called by cron job)
   */
  async processScheduledNotifications(): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;

    try {
      // Get pending notifications that are due
      const result = await this.pool.query(`
        SELECT
          schedule_id as "scheduleId",
          entity_type as "entityType",
          entity_id as "entityId",
          notification_type as "notificationType",
          template_code as "templateCode",
          recipient_phone as "recipientPhone",
          recipient_email as "recipientEmail",
          variables,
          business_id as "businessId",
          recipient_type as "recipientType"
        FROM scheduled_notifications
        WHERE status = 'pending'
          AND scheduled_for <= NOW()
          AND attempts < 3
        ORDER BY scheduled_for ASC
        LIMIT 50
      `);

      for (const notification of result.rows) {
        // Mark as processing
        await this.pool.query(`
          UPDATE scheduled_notifications
          SET status = 'processing', attempts = attempts + 1, last_attempt_at = NOW()
          WHERE schedule_id = $1
        `, [notification.scheduleId]);

        try {
          const sendResult = await this.sendNotification({
            templateCode: notification.templateCode,
            recipientPhone: notification.recipientPhone,
            recipientEmail: notification.recipientEmail,
            variables: notification.variables,
            entityType: notification.entityType,
            entityId: notification.entityId,
            businessId: notification.businessId,
            recipientType: notification.recipientType || 'customer'
          });

          if (sendResult.success) {
            await this.pool.query(`
              UPDATE scheduled_notifications
              SET status = 'sent', updated_at = NOW()
              WHERE schedule_id = $1
            `, [notification.scheduleId]);
            processed++;
          } else {
            await this.pool.query(`
              UPDATE scheduled_notifications
              SET status = 'pending', error_message = $2, updated_at = NOW()
              WHERE schedule_id = $1
            `, [notification.scheduleId, sendResult.errors.join('; ')]);
            failed++;
          }
        } catch (error: any) {
          await this.pool.query(`
            UPDATE scheduled_notifications
            SET status = 'failed', error_message = $2, updated_at = NOW()
            WHERE schedule_id = $1
          `, [notification.scheduleId, error.message]);
          failed++;
        }
      }
    } catch (error) {
      console.error('Error processing scheduled notifications:', error);
    }

    return { processed, failed };
  }

  /**
   * Schedule appointment reminders
   */
  async scheduleAppointmentReminders(appointmentId: string): Promise<void> {
    try {
      // Get appointment details including business_id
      const result = await this.pool.query(`
        SELECT
          a.appointment_id,
          a.customer_name as "customerName",
          a.customer_phone as "customerPhone",
          a.customer_email as "customerEmail",
          a.appointment_date as "appointmentDate",
          a.appointment_start_time as "appointmentStartTime",
          s.store_name as "storeName",
          s.store_phone as "storePhone",
          s.address_line1 as "storeAddress",
          s.business_id as "businessId"
        FROM appointments a
        JOIN stores s ON a.store_id = s.store_id
        WHERE a.appointment_id = $1
      `, [appointmentId]);

      if (result.rows.length === 0) return;

      const apt = result.rows[0];
      const appointmentDateTime = new Date(`${apt.appointmentDate}T${apt.appointmentStartTime}`);
      const formattedDate = new Date(apt.appointmentDate).toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
      });
      const formattedTime = apt.appointmentStartTime.slice(0, 5);

      const variables = {
        customerName: apt.customerName,
        storeName: apt.storeName,
        storePhone: apt.storePhone || '',
        storeAddress: apt.storeAddress || '',
        date: formattedDate,
        time: formattedTime,
        appointmentNumber: appointmentId.slice(-8)
      };

      // Check if reminders are enabled for this business
      const settings = await this.getBusinessNotificationSettings(apt.businessId);

      // Schedule 1-day reminder (9 AM the day before) if enabled
      const oneDayBefore = new Date(appointmentDateTime);
      oneDayBefore.setDate(oneDayBefore.getDate() - 1);
      oneDayBefore.setHours(9, 0, 0, 0);

      if (oneDayBefore > new Date() && (!settings || settings.customerReminder1day)) {
        await this.scheduleNotification({
          entityType: 'appointment',
          entityId: appointmentId,
          templateCode: 'reminder_1day',
          recipientPhone: apt.customerPhone,
          recipientEmail: apt.customerEmail,
          variables,
          scheduledFor: oneDayBefore,
          businessId: apt.businessId,
          recipientType: 'customer'
        });
      }

      // Schedule 1-hour reminder if enabled
      const oneHourBefore = new Date(appointmentDateTime);
      oneHourBefore.setHours(oneHourBefore.getHours() - 1);

      if (oneHourBefore > new Date() && (!settings || settings.customerReminder1hour)) {
        await this.scheduleNotification({
          entityType: 'appointment',
          entityId: appointmentId,
          templateCode: 'reminder_1hour',
          recipientPhone: apt.customerPhone,
          recipientEmail: apt.customerEmail,
          variables,
          scheduledFor: oneHourBefore,
          businessId: apt.businessId,
          recipientType: 'customer'
        });
      }

      console.log(`Scheduled reminders for appointment ${appointmentId}`);
    } catch (error) {
      console.error('Error scheduling appointment reminders:', error);
    }
  }

  /**
   * Send appointment confirmation
   */
  async sendAppointmentConfirmation(appointmentId: string): Promise<NotificationResult> {
    const result = await this.pool.query(`
      SELECT
        a.appointment_id,
        a.customer_name as "customerName",
        a.customer_phone as "customerPhone",
        a.customer_email as "customerEmail",
        a.appointment_date as "appointmentDate",
        a.appointment_start_time as "appointmentStartTime",
        a.appointment_number as "appointmentNumber",
        s.store_name as "storeName",
        s.store_phone as "storePhone",
        s.address_line1 as "storeAddress",
        s.business_id as "businessId"
      FROM appointments a
      JOIN stores s ON a.store_id = s.store_id
      WHERE a.appointment_id = $1
    `, [appointmentId]);

    if (result.rows.length === 0) {
      return { success: false, errors: ['Appointment not found'] };
    }

    const apt = result.rows[0];

    // Check if confirmations are enabled for this business
    const settings = await this.getBusinessNotificationSettings(apt.businessId);
    if (settings && !settings.customerAppointmentConfirmation) {
      return { success: false, errors: ['Appointment confirmations are disabled for this business'] };
    }

    const formattedDate = new Date(apt.appointmentDate).toLocaleDateString('en-IN', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    });

    const notificationResult = await this.sendNotification({
      templateCode: 'appointment_confirmation',
      recipientPhone: apt.customerPhone,
      recipientEmail: apt.customerEmail,
      recipientName: apt.customerName,
      variables: {
        customerName: apt.customerName,
        storeName: apt.storeName,
        storeAddress: apt.storeAddress || '',
        storePhone: apt.storePhone || '',
        date: formattedDate,
        time: apt.appointmentStartTime.slice(0, 5),
        appointmentNumber: apt.appointmentNumber
      },
      entityType: 'appointment',
      entityId: appointmentId,
      businessId: apt.businessId,
      recipientType: 'customer'
    });

    // Update appointment tracking
    if (notificationResult.success) {
      await this.pool.query(`
        UPDATE appointments SET confirmation_sent_at = NOW() WHERE appointment_id = $1
      `, [appointmentId]);

      // Schedule reminders
      await this.scheduleAppointmentReminders(appointmentId);
    }

    return notificationResult;
  }

  /**
   * Send no-show follow-up
   */
  async sendNoShowFollowup(appointmentId: string): Promise<NotificationResult> {
    const result = await this.pool.query(`
      SELECT
        a.appointment_id,
        a.customer_name as "customerName",
        a.customer_phone as "customerPhone",
        a.customer_email as "customerEmail",
        a.appointment_date as "appointmentDate",
        s.store_name as "storeName",
        s.store_phone as "storePhone",
        s.business_id as "businessId"
      FROM appointments a
      JOIN stores s ON a.store_id = s.store_id
      WHERE a.appointment_id = $1 AND a.status = 'no_show'
    `, [appointmentId]);

    if (result.rows.length === 0) {
      return { success: false, errors: ['Appointment not found or not a no-show'] };
    }

    const apt = result.rows[0];

    // Check if no-show follow-ups are enabled for this business
    const settings = await this.getBusinessNotificationSettings(apt.businessId);
    if (settings && !settings.customerNoshowFollowup) {
      return { success: false, errors: ['No-show follow-up notifications are disabled for this business'] };
    }

    const formattedDate = new Date(apt.appointmentDate).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric'
    });

    const notificationResult = await this.sendNotification({
      templateCode: 'noshow_followup',
      recipientPhone: apt.customerPhone,
      recipientEmail: apt.customerEmail,
      recipientName: apt.customerName,
      variables: {
        customerName: apt.customerName,
        storeName: apt.storeName,
        storePhone: apt.storePhone || '',
        date: formattedDate
      },
      entityType: 'appointment',
      entityId: appointmentId,
      businessId: apt.businessId,
      recipientType: 'customer'
    });

    if (notificationResult.success) {
      await this.pool.query(`
        UPDATE appointments SET noshow_followup_sent_at = NOW() WHERE appointment_id = $1
      `, [appointmentId]);
    }

    return notificationResult;
  }

  /**
   * Cancel scheduled notifications for an entity
   */
  async cancelScheduledNotifications(entityType: string, entityId: string): Promise<number> {
    const result = await this.pool.query(`
      UPDATE scheduled_notifications
      SET status = 'cancelled', updated_at = NOW()
      WHERE entity_type = $1 AND entity_id = $2 AND status = 'pending'
    `, [entityType, entityId]);

    return result.rowCount || 0;
  }

  /**
   * Get notification logs for an entity
   */
  async getNotificationLogs(
    entityType: string,
    entityId: string
  ): Promise<any[]> {
    const result = await this.pool.query(`
      SELECT
        log_id as "logId",
        notification_type as "notificationType",
        template_code as "templateCode",
        recipient_phone as "recipientPhone",
        recipient_email as "recipientEmail",
        status,
        sent_at as "sentAt",
        error_message as "errorMessage",
        created_at as "createdAt"
      FROM notification_logs
      WHERE entity_type = $1 AND entity_id = $2
      ORDER BY created_at DESC
    `, [entityType, entityId]);

    return result.rows;
  }
}

export default NotificationService;
