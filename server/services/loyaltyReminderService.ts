import { Pool } from 'pg';
import { NotificationService } from './notificationService.js';

interface LoyaltyReminderConfig {
  businessId: string;
  reminderEnabled: boolean;
  reminderIntervalDays: number;
  reminderMessageTemplate: string | null;
  redemptionValue: number;
}

interface ReminderCandidate {
  clientPhone: string;
  clientName: string;
  loyaltyPoints: number;
  lastVisitDate: Date | null;
  lastReminderSentAt: Date | null;
  businessId: string;
}

interface ProcessResult {
  processed: number;
  remindersSent: number;
  errors: string[];
}

export class LoyaltyReminderService {
  private pool: Pool;
  private notificationService: NotificationService;

  constructor(pool: Pool, notificationService: NotificationService) {
    this.pool = pool;
    this.notificationService = notificationService;
  }

  /**
   * Get all businesses with loyalty reminders enabled
   */
  private async getEnabledBusinesses(): Promise<LoyaltyReminderConfig[]> {
    try {
      const result = await this.pool.query(`
        SELECT
          business_id as "businessId",
          reminder_enabled as "reminderEnabled",
          COALESCE(reminder_interval_days, 25) as "reminderIntervalDays",
          reminder_message_template as "reminderMessageTemplate",
          COALESCE(redemption_value, 1.0) as "redemptionValue"
        FROM loyalty_settings
        WHERE is_enabled = TRUE AND reminder_enabled = TRUE
      `);
      return result.rows;
    } catch (error) {
      console.error('[LoyaltyReminder] Error fetching enabled businesses:', error);
      return [];
    }
  }

  /**
   * Find clients eligible for a reminder for a specific business
   */
  private async findEligibleClients(config: LoyaltyReminderConfig): Promise<ReminderCandidate[]> {
    try {
      const result = await this.pool.query(`
        SELECT
          client_phone as "clientPhone",
          client_name as "clientName",
          COALESCE(loyalty_points, 0) as "loyaltyPoints",
          last_visit_date as "lastVisitDate",
          last_reminder_sent_at as "lastReminderSentAt",
          business_id as "businessId"
        FROM client_profiles
        WHERE business_id = $1
          AND client_phone IS NOT NULL
          AND COALESCE(opt_in_marketing, TRUE) = TRUE
          AND COALESCE(loyalty_points, 0) > 0
          AND (
            last_visit_date IS NULL
            OR last_visit_date < CURRENT_DATE - $2::INTEGER
          )
          AND (
            last_reminder_sent_at IS NULL
            OR last_reminder_sent_at < CURRENT_TIMESTAMP - ($2 || ' days')::INTERVAL
          )
        ORDER BY loyalty_points DESC
        LIMIT 100
      `, [config.businessId, config.reminderIntervalDays]);
      return result.rows;
    } catch (error) {
      console.error('[LoyaltyReminder] Error finding eligible clients:', error);
      return [];
    }
  }

  /**
   * Send a reminder to a client about their rewards balance
   */
  private async sendReminder(
    client: ReminderCandidate,
    config: LoyaltyReminderConfig
  ): Promise<boolean> {
    try {
      const pointsValue = Math.floor(client.loyaltyPoints * config.redemptionValue);
      const message = config.reminderMessageTemplate
        ? config.reminderMessageTemplate
            .replace('{name}', client.clientName || 'Customer')
            .replace('{points}', String(client.loyaltyPoints))
            .replace('{value}', String(pointsValue))
        : `Hi ${client.clientName || 'Customer'}! You have ${client.loyaltyPoints} reward points (worth Rs ${pointsValue}) waiting for you. Visit us to redeem your rewards!`;

      // Try to send via notification service
      const result = await this.notificationService.sendNotification({
        templateCode: 'loyalty_reminder',
        recipientPhone: client.clientPhone,
        recipientName: client.clientName || 'Customer',
        variables: {
          name: client.clientName || 'Customer',
          points: client.loyaltyPoints,
          value: pointsValue
        },
        entityType: 'loyalty_reminder',
        entityId: client.clientPhone,
        businessId: config.businessId,
        recipientType: 'customer'
      });

      // Update last reminder sent timestamp
      await this.pool.query(
        'UPDATE client_profiles SET last_reminder_sent_at = CURRENT_TIMESTAMP WHERE client_phone = $1 AND business_id = $2',
        [client.clientPhone, config.businessId]
      );

      return result.success;
    } catch (error) {
      console.error(`[LoyaltyReminder] Error sending reminder to ${client.clientPhone}:`, error);
      return false;
    }
  }

  /**
   * Main processing method - called by cron job
   */
  async processRecurringReminders(): Promise<ProcessResult> {
    const result: ProcessResult = {
      processed: 0,
      remindersSent: 0,
      errors: []
    };

    try {
      const businesses = await this.getEnabledBusinesses();

      for (const config of businesses) {
        const clients = await this.findEligibleClients(config);
        result.processed += clients.length;

        for (const client of clients) {
          const sent = await this.sendReminder(client, config);
          if (sent) {
            result.remindersSent++;
          } else {
            result.errors.push(`Failed to send reminder to ${client.clientPhone}`);
          }
        }
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[LoyaltyReminder] Error processing reminders:', error);
      result.errors.push(errorMsg);
    }

    return result;
  }
}
