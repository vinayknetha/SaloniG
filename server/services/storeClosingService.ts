import { Pool } from 'pg';
import { NotificationService } from './notificationService.js';

interface StoreClosingConfig {
  storeClosingReminderEnabled: boolean;
  storeClosingReminderMinutes: number;
  ownerReminderEnabled: boolean;
  ownerReminderIntervalMinutes: number;
  autoCloseEnabled: boolean;
  autoCloseAfterMinutes: number;
}

interface OpenStore {
  storeId: string;
  storeName: string;
  closingTime: string;
  openingTime?: string;
  operationId: string;
  operationDate: string;
  closingReminderSentAt: Date | null;
  ownerRemindersSent: number;
  lastOwnerReminderAt: Date | null;
  autoCloseEnabled: boolean;
  autoCloseAfterMinutes: number;
}

interface StaffContact {
  staffId: string;
  name: string;
  phone?: string;
  email?: string;
}

interface ProcessResult {
  processed: number;
  staffRemindersSent: number;
  ownerRemindersSent: number;
  autoClosed: number;
  errors: string[];
}

export class StoreClosingService {
  private pool: Pool;
  private notificationService: NotificationService;

  constructor(pool: Pool, notificationService: NotificationService) {
    this.pool = pool;
    this.notificationService = notificationService;
  }

  /**
   * Get store closing configuration from business settings
   */
  async getConfig(): Promise<StoreClosingConfig> {
    try {
      const result = await this.pool.query(`
        SELECT
          COALESCE(store_closing_reminder_enabled, TRUE) as "storeClosingReminderEnabled",
          COALESCE(store_closing_reminder_minutes, 15) as "storeClosingReminderMinutes",
          COALESCE(owner_reminder_enabled, TRUE) as "ownerReminderEnabled",
          COALESCE(owner_reminder_interval_minutes, 15) as "ownerReminderIntervalMinutes",
          COALESCE(auto_close_enabled, TRUE) as "autoCloseEnabled",
          COALESCE(auto_close_after_minutes, 120) as "autoCloseAfterMinutes"
        FROM business_notification_settings
        LIMIT 1
      `);

      if (result.rows.length > 0) {
        return result.rows[0];
      }

      // Return defaults if no settings found
      return {
        storeClosingReminderEnabled: true,
        storeClosingReminderMinutes: 15,
        ownerReminderEnabled: true,
        ownerReminderIntervalMinutes: 15,
        autoCloseEnabled: true,
        autoCloseAfterMinutes: 120
      };
    } catch (error) {
      console.error('Error fetching store closing config:', error);
      return {
        storeClosingReminderEnabled: true,
        storeClosingReminderMinutes: 15,
        ownerReminderEnabled: true,
        ownerReminderIntervalMinutes: 15,
        autoCloseEnabled: true,
        autoCloseAfterMinutes: 120
      };
    }
  }

  /**
   * Get all stores that are currently open today
   */
  async getOpenStores(): Promise<OpenStore[]> {
    try {
      // Find all currently open stores — includes today's sessions AND
      // previous-day sessions that may still be open (cross-midnight)
      const result = await this.pool.query(`
        SELECT
          s.store_id as "storeId",
          s.store_name as "storeName",
          s.closing_time as "closingTime",
          s.opening_time as "openingTime",
          sdo.operation_id as "operationId",
          sdo.operation_date as "operationDate",
          sdo.closing_reminder_sent_at as "closingReminderSentAt",
          COALESCE(sdo.owner_reminders_sent, 0) as "ownerRemindersSent",
          sdo.last_owner_reminder_at as "lastOwnerReminderAt",
          COALESCE(s.auto_close_enabled, TRUE) as "autoCloseEnabled",
          COALESCE(s.auto_close_after_minutes, 120) as "autoCloseAfterMinutes"
        FROM store_daily_operations sdo
        JOIN stores s ON s.store_id = sdo.store_id
        WHERE sdo.status = 'opened'
          AND sdo.opened_at IS NOT NULL
          AND sdo.closed_at IS NULL
          AND s.is_active = TRUE
          AND s.closing_time IS NOT NULL
      `);

      return result.rows;
    } catch (error) {
      console.error('Error fetching open stores:', error);
      return [];
    }
  }

  /**
   * Get clocked-in staff for a store
   * Includes both: staff who clocked in at this store AND staff currently working here (multi-store employees)
   */
  async getClockedInStaff(storeId: string): Promise<StaffContact[]> {
    try {
      const result = await this.pool.query(`
        SELECT DISTINCT
          s.staff_id as "staffId",
          u.display_name as name,
          u.phone,
          u.email
        FROM employee_clock_records ecr
        JOIN staff s ON s.staff_id = ecr.staff_id
        JOIN users u ON s.user_id = u.user_id
        WHERE (ecr.store_id = $1 OR ecr.current_working_store_id = $1)
          AND ecr.status = 'clocked_in'
          AND ecr.clock_in_time IS NOT NULL
          AND ecr.clock_out_time IS NULL
          AND s.status = 'active'
          AND s.is_deleted = FALSE
      `, [storeId]);

      return result.rows;
    } catch (error) {
      console.error('Error fetching clocked-in staff:', error);
      return [];
    }
  }

  /**
   * Get owner contacts for a store
   */
  async getOwnerContacts(storeId: string): Promise<StaffContact[]> {
    try {
      const result = await this.pool.query(`
        SELECT DISTINCT
          s.staff_id as "staffId",
          u.display_name as name,
          u.phone,
          u.email
        FROM staff s
        JOIN users u ON s.user_id = u.user_id
        WHERE (s.primary_store_id = $1 OR s.primary_store_id IS NULL)
          AND s.designation = 'Owner'
          AND s.status = 'active'
          AND s.is_deleted = FALSE
      `, [storeId]);

      return result.rows;
    } catch (error) {
      console.error('Error fetching owner contacts:', error);
      return [];
    }
  }

  /**
   * Calculate the closing datetime in UTC for a given operation date and closing time.
   * Handles cross-midnight closes (e.g., closing_time = "01:00" means 1 AM next day).
   * Always calculates in IST (Asia/Kolkata) and converts to UTC for comparison.
   */
  private getClosingDateTime(operationDate: string, closingTime: string, openingTime?: string): Date {
    const [closeHours, closeMinutes] = closingTime.split(':').map(Number);
    const [openHours] = (openingTime || '09:00').split(':').map(Number);

    // Detect cross-midnight: closing time is less than opening time (e.g., 01:00 < 09:00)
    const crossesMidnight = closeHours < openHours;

    // Parse operation_date as a date string (YYYY-MM-DD)
    const dateStr = operationDate.split('T')[0]; // Handle both "2026-03-18" and "2026-03-18T..." formats
    const [year, month, day] = dateStr.split('-').map(Number);

    // Target date: same day if not crossing midnight, next day if crossing
    let targetDay = day;
    let targetMonth = month;
    let targetYear = year;
    if (crossesMidnight) {
      // Move to next calendar day
      const nextDate = new Date(year, month - 1, day + 1);
      targetDay = nextDate.getDate();
      targetMonth = nextDate.getMonth() + 1;
      targetYear = nextDate.getFullYear();
    }

    // Build IST datetime string and convert to UTC
    // IST = UTC + 5:30
    const istDateStr = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}T${String(closeHours).padStart(2, '0')}:${String(closeMinutes).padStart(2, '0')}:00+05:30`;
    return new Date(istDateStr);
  }

  /**
   * Check if owner reminder should be sent
   */
  private shouldSendOwnerReminder(
    store: OpenStore,
    minutesPastClose: number,
    reminderIntervalMinutes: number
  ): boolean {
    // Don't send if within first interval period
    if (minutesPastClose < reminderIntervalMinutes) {
      return false;
    }

    // If no reminder sent yet, send one
    if (!store.lastOwnerReminderAt) {
      return true;
    }

    // Check if enough time has passed since last reminder
    const timeSinceLastReminder = (Date.now() - new Date(store.lastOwnerReminderAt).getTime()) / (1000 * 60);
    return timeSinceLastReminder >= reminderIntervalMinutes;
  }

  /**
   * Send closing reminder to all clocked-in staff
   */
  async sendStaffClosingReminder(store: OpenStore): Promise<number> {
    const staff = await this.getClockedInStaff(store.storeId);
    let sentCount = 0;

    for (const member of staff) {
      if (member.phone) {
        try {
          await this.notificationService.sendNotification({
            templateCode: 'store_closing_reminder',
            recipientPhone: member.phone,
            recipientName: member.name,
            variables: {
              storeName: store.storeName,
              minutesRemaining: '15',
              closingTime: store.closingTime
            },
            entityType: 'store_closing',
            entityId: store.operationId,
            recipientType: 'staff',
            skipSettingsCheck: true // Always send closing reminders
          });
          sentCount++;

          // Log the reminder
          await this.logReminder(store, 'staff_closing', 'staff', member.staffId, member.phone);
        } catch (error) {
          console.error(`Error sending closing reminder to ${member.name}:`, error);
        }
      }
    }

    // Update operation record
    await this.pool.query(`
      UPDATE store_daily_operations
      SET closing_reminder_sent_at = CURRENT_TIMESTAMP
      WHERE operation_id = $1
    `, [store.operationId]);

    return sentCount;
  }

  /**
   * Send reminder to owner about unclosed store
   */
  async sendOwnerReminder(store: OpenStore, minutesPastClose: number): Promise<number> {
    const owners = await this.getOwnerContacts(store.storeId);
    let sentCount = 0;

    for (const owner of owners) {
      if (owner.phone) {
        try {
          await this.notificationService.sendNotification({
            templateCode: 'owner_store_not_closed',
            recipientPhone: owner.phone,
            recipientName: owner.name,
            variables: {
              storeName: store.storeName,
              closingTime: store.closingTime,
              minutesPastClosing: Math.round(minutesPastClose).toString()
            },
            entityType: 'store_closing',
            entityId: store.operationId,
            recipientType: 'staff',
            skipSettingsCheck: true
          });
          sentCount++;

          await this.logReminder(store, 'owner_reminder', 'owner', owner.staffId, owner.phone);
        } catch (error) {
          console.error(`Error sending owner reminder to ${owner.name}:`, error);
        }
      }
    }

    // Update operation record
    await this.pool.query(`
      UPDATE store_daily_operations
      SET owner_reminders_sent = owner_reminders_sent + 1,
          last_owner_reminder_at = CURRENT_TIMESTAMP
      WHERE operation_id = $1
    `, [store.operationId]);

    return sentCount;
  }

  /**
   * Force close the store
   */
  async forceCloseStore(store: OpenStore, minutesPastClose: number): Promise<void> {
    const now = new Date();

    // Update operation record to closed
    await this.pool.query(`
      UPDATE store_daily_operations
      SET status = 'closed',
          closed_at = CURRENT_TIMESTAMP,
          auto_closed = TRUE,
          auto_closed_at = CURRENT_TIMESTAMP,
          closing_notes = 'Auto-closed by system - store was not closed on time',
          closing_responsibility_accepted = FALSE
      WHERE operation_id = $1
    `, [store.operationId]);

    // Update stores table with last_closed_at
    await this.pool.query(
      'UPDATE stores SET last_closed_at = CURRENT_TIMESTAMP, operational_status = $1, updated_at = CURRENT_TIMESTAMP WHERE store_id = $2',
      ['closed', store.storeId]
    );

    // Notify owners about auto-close
    const owners = await this.getOwnerContacts(store.storeId);
    for (const owner of owners) {
      if (owner.phone) {
        try {
          await this.notificationService.sendNotification({
            templateCode: 'store_auto_closed',
            recipientPhone: owner.phone,
            recipientName: owner.name,
            variables: {
              storeName: store.storeName,
              closingTime: store.closingTime,
              autoCloseTime: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
              minutesPastClosing: Math.round(minutesPastClose).toString()
            },
            entityType: 'store_closing',
            entityId: store.operationId,
            recipientType: 'staff',
            skipSettingsCheck: true
          });

          await this.logReminder(store, 'auto_close', 'owner', owner.staffId, owner.phone);
        } catch (error) {
          console.error(`Error sending auto-close notification to ${owner.name}:`, error);
        }
      }
    }

    console.log(`Store ${store.storeName} auto-closed after ${Math.round(minutesPastClose)} minutes past closing time`);
  }

  /**
   * Log reminder to store_closing_reminder_logs
   */
  private async logReminder(
    store: OpenStore,
    reminderType: string,
    recipientType: string,
    recipientId?: string,
    recipientPhone?: string
  ): Promise<void> {
    try {
      await this.pool.query(`
        INSERT INTO store_closing_reminder_logs (
          store_id, operation_date, reminder_type, recipient_type,
          recipient_id, recipient_phone
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `, [store.storeId, store.operationDate, reminderType, recipientType, recipientId, recipientPhone]);
    } catch (error) {
      console.error('Error logging store closing reminder:', error);
    }
  }

  /**
   * Main processing function - called by cron job
   */
  async processClosingReminders(): Promise<ProcessResult> {
    const result: ProcessResult = {
      processed: 0,
      staffRemindersSent: 0,
      ownerRemindersSent: 0,
      autoClosed: 0,
      errors: []
    };

    try {
      const config = await this.getConfig();
      const openStores = await this.getOpenStores();
      const now = new Date();

      result.processed = openStores.length;

      for (const store of openStores) {
        try {
          const closingDateTime = this.getClosingDateTime(store.operationDate, store.closingTime, store.openingTime);
          const minutesToClose = (closingDateTime.getTime() - now.getTime()) / (1000 * 60);
          const minutesPastClose = -minutesToClose;

          // 15 minutes before closing - staff reminder
          if (
            config.storeClosingReminderEnabled &&
            minutesToClose > 0 &&
            minutesToClose <= config.storeClosingReminderMinutes &&
            !store.closingReminderSentAt
          ) {
            const sent = await this.sendStaffClosingReminder(store);
            result.staffRemindersSent += sent;
            console.log(`Sent closing reminder to ${sent} staff at ${store.storeName}`);
          }

          // Past closing time - owner reminders (use global config for reminders)
          // Use per-store auto-close setting for the threshold
          const storeAutoCloseMinutes = store.autoCloseAfterMinutes || config.autoCloseAfterMinutes;
          if (
            config.ownerReminderEnabled &&
            minutesPastClose > 0 &&
            minutesPastClose < storeAutoCloseMinutes
          ) {
            if (this.shouldSendOwnerReminder(store, minutesPastClose, config.ownerReminderIntervalMinutes)) {
              const sent = await this.sendOwnerReminder(store, minutesPastClose);
              result.ownerRemindersSent += sent;
              console.log(`Sent owner reminder for ${store.storeName} (${Math.round(minutesPastClose)} min past closing)`);
            }
          }

          // Note: Auto-close is disabled. Stores must be closed manually by staff.
          // The system only sends reminders to staff and owners when closing time approaches/passes.
        } catch (error: any) {
          result.errors.push(`Error processing ${store.storeName}: ${error.message}`);
          console.error(`Error processing store ${store.storeName}:`, error);
        }
      }
    } catch (error: any) {
      result.errors.push(`General error: ${error.message}`);
      console.error('Error in processClosingReminders:', error);
    }

    return result;
  }

  /**
   * Auto-close stale store operations from previous days that were never closed.
   * Only affects stores where auto_close_enabled is true (per-store setting).
   * This prevents stores from being stuck in "open" state indefinitely.
   * Same-day closing always remains manual — only reminders are sent.
   *
   * ⚠️  CAUTION: operation_date is the business timezone date (e.g. IST).
   * We must compare against the store's timezone-aware "today", NOT CURRENT_DATE (which is UTC).
   * Using CURRENT_DATE here caused a bug where today's IST records (e.g. '2026-03-10')
   * were auto-closed because UTC CURRENT_DATE was already '2026-03-11'.
   */
  async closePastUnclosedSessions(): Promise<number> {
    try {
      // Use store's timezone to determine "today" for each store
      // Falls back to Asia/Kolkata if no timezone is set
      const result = await this.pool.query(`
        UPDATE store_daily_operations sdo
        SET status = 'closed',
            closed_at = sdo.opened_at + INTERVAL '12 hours',
            auto_closed = TRUE,
            auto_closed_at = NOW(),
            closing_notes = COALESCE(sdo.closing_notes, '') || ' [Auto-closed: store was not closed on ' || TO_CHAR(sdo.operation_date, 'YYYY-MM-DD') || ']',
            closing_responsibility_accepted = FALSE,
            updated_at = NOW()
        FROM stores s
        WHERE s.store_id = sdo.store_id
          AND sdo.status = 'opened'
          AND sdo.closed_at IS NULL
          AND sdo.operation_date < (NOW() AT TIME ZONE COALESCE(s.timezone, 'Asia/Kolkata'))::date
          AND COALESCE(s.auto_close_enabled, TRUE) = TRUE
        RETURNING sdo.store_id, sdo.operation_date, s.store_name
      `);

      if (result.rowCount && result.rowCount > 0) {
        const storeIds = [...new Set(result.rows.map((r: any) => r.store_id))];
        await this.pool.query(`
          UPDATE stores SET operational_status = 'closed', updated_at = NOW()
          WHERE store_id = ANY($1) AND operational_status = 'open'
        `, [storeIds]);

        console.log(`[Midnight Cleanup] Auto-closed ${result.rowCount} stale store operations:`,
          result.rows.map((r: any) => `${r.store_name} on ${r.operation_date}`).join(', '));

        // Notify owners about auto-closed stores
        for (const row of result.rows) {
          try {
            const owners = await this.getOwnerContacts(row.store_id);
            for (const owner of owners) {
              if (owner.phone) {
                await this.notificationService.sendNotification({
                  templateCode: 'store_auto_closed',
                  recipientPhone: owner.phone,
                  recipientName: owner.name,
                  variables: {
                    storeName: row.store_name,
                    closingTime: 'N/A',
                    autoCloseTime: 'Midnight',
                    minutesPastClosing: 'overnight'
                  },
                  entityType: 'store_closing',
                  entityId: row.store_id,
                  recipientType: 'staff',
                  skipSettingsCheck: true
                });
              }
            }
          } catch (err) {
            console.error(`Error notifying owners about auto-close for ${row.store_name}:`, err);
          }
        }
      }

      return result.rowCount || 0;
    } catch (error) {
      console.error('Error closing past unclosed sessions:', error);
      return 0;
    }
  }

  /**
   * Auto clock-out orphaned clock records older than 48 hours
   * Staff who forgot to clock out will be auto-clocked out with a note
   * Clock-out time is set to 12 hours after clock-in (standard shift)
   */
  async closeOrphanedClockRecords(): Promise<number> {
    try {
      const result = await this.pool.query(`
        UPDATE employee_clock_records
        SET status = 'clocked_out',
            clock_out_time = clock_in_time + INTERVAL '12 hours',
            clock_out_method = 'auto',
            actual_hours = 12.0,
            clock_out_notes = COALESCE(clock_out_notes || ' | ', '') || 'Auto clock-out: shift exceeded 48 hours without clock-out'
        WHERE status = 'clocked_in'
          AND clock_out_time IS NULL
          AND is_deleted = false
          AND clock_in_time < NOW() - INTERVAL '48 hours'
        RETURNING clock_id, staff_id, clock_date
      `);

      if (result.rowCount && result.rowCount > 0) {
        console.log(`Auto clocked-out ${result.rowCount} orphaned clock records:`,
          result.rows.map(r => `${r.staff_id} on ${r.clock_date}`).join(', '));
      }

      return result.rowCount || 0;
    } catch (error) {
      console.error('Error closing orphaned clock records:', error);
      return 0;
    }
  }
}
