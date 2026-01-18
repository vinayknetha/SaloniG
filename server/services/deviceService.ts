import { Pool } from 'pg';

interface DeviceInfo {
  deviceName?: string;
  browserFamily?: string;
  osFamily?: string;
}

interface TrustedDevice {
  deviceId: string;
  deviceFingerprint: string;
  deviceName: string | null;
  browserFamily: string | null;
  osFamily: string | null;
  lastIpAddress: string | null;
  lastUsedAt: Date;
  isActive: boolean;
  createdAt: Date;
  isCurrent?: boolean;
}

interface RecognizedUser {
  userId: string;
  displayName: string;
  email: string;
  businessId: string;
  storeId: string | null;
  storeName: string | null;
  hasPasscode: boolean;
}

interface DeviceRecognitionResult {
  recognized: boolean;
  reason?: 'unknown' | 'expired' | 'no_passcode' | 'locked';
  user?: {
    userId: string;
    displayName: string;
    email: string;
    avatar?: string;
    lastLogin: Date;
  };
}

export class DeviceService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Register a new trusted device for a user
   */
  async registerDevice(
    userId: string,
    fingerprint: string,
    deviceInfo?: DeviceInfo,
    ipAddress?: string
  ): Promise<{ success: boolean; deviceId?: string; error?: string }> {
    try {
      const result = await this.pool.query(`
        INSERT INTO trusted_devices (
          user_id, device_fingerprint, device_name, browser_family, os_family, last_ip_address, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, true)
        ON CONFLICT (user_id, device_fingerprint) DO UPDATE SET
          device_name = COALESCE($3, trusted_devices.device_name),
          browser_family = COALESCE($4, trusted_devices.browser_family),
          os_family = COALESCE($5, trusted_devices.os_family),
          last_ip_address = $6,
          last_used_at = CURRENT_TIMESTAMP,
          is_active = true
        RETURNING device_id
      `, [
        userId,
        fingerprint,
        deviceInfo?.deviceName || null,
        deviceInfo?.browserFamily || null,
        deviceInfo?.osFamily || null,
        ipAddress || null
      ]);

      return { success: true, deviceId: result.rows[0].device_id };
    } catch (error) {
      console.error('Register device error:', error);
      return { success: false, error: 'Failed to register device' };
    }
  }

  /**
   * Check if a device is trusted for a specific user
   */
  async isDeviceTrusted(userId: string, fingerprint: string): Promise<boolean> {
    try {
      const result = await this.pool.query(`
        SELECT 1 FROM trusted_devices
        WHERE user_id = $1 AND device_fingerprint = $2 AND is_active = true
      `, [userId, fingerprint]);
      return result.rows.length > 0;
    } catch (error) {
      console.error('Check device trust error:', error);
      return false;
    }
  }

  /**
   * Look up a user by their device fingerprint for quick login
   */
  async getUserByDeviceFingerprint(fingerprint: string): Promise<RecognizedUser | null> {
    try {
      const result = await this.pool.query(`
        SELECT
          u.user_id as "userId",
          u.display_name as "displayName",
          u.email,
          u.business_id as "businessId",
          s.primary_store_id as "storeId",
          st.store_name as "storeName",
          CASE WHEN up.passcode_id IS NOT NULL AND up.is_active = true THEN true ELSE false END as "hasPasscode"
        FROM trusted_devices td
        JOIN users u ON td.user_id = u.user_id
        LEFT JOIN staff s ON u.user_id = s.user_id
        LEFT JOIN stores st ON s.primary_store_id = st.store_id
        LEFT JOIN user_passcodes up ON u.user_id = up.user_id
        WHERE td.device_fingerprint = $1
          AND td.is_active = true
          AND u.status = 'active'
        ORDER BY td.last_used_at DESC
        LIMIT 1
      `, [fingerprint]);

      if (result.rows.length === 0) {
        return null;
      }

      // Update last used timestamp
      await this.pool.query(`
        UPDATE trusted_devices
        SET last_used_at = CURRENT_TIMESTAMP
        WHERE device_fingerprint = $1 AND is_active = true
      `, [fingerprint]);

      return result.rows[0];
    } catch (error) {
      console.error('Get user by fingerprint error:', error);
      return null;
    }
  }

  /**
   * Get all trusted devices for a user
   */
  async getUserDevices(userId: string, currentFingerprint?: string): Promise<TrustedDevice[]> {
    try {
      const result = await this.pool.query(`
        SELECT
          device_id as "deviceId",
          device_fingerprint as "deviceFingerprint",
          device_name as "deviceName",
          browser_family as "browserFamily",
          os_family as "osFamily",
          last_ip_address as "lastIpAddress",
          last_used_at as "lastUsedAt",
          is_active as "isActive",
          created_at as "createdAt"
        FROM trusted_devices
        WHERE user_id = $1 AND is_active = true
        ORDER BY last_used_at DESC
      `, [userId]);

      return result.rows.map(device => ({
        ...device,
        isCurrent: currentFingerprint ? device.deviceFingerprint === currentFingerprint : false
      }));
    } catch (error) {
      console.error('Get user devices error:', error);
      return [];
    }
  }

  /**
   * Revoke trust for a specific device
   */
  async revokeDevice(userId: string, deviceId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const result = await this.pool.query(`
        UPDATE trusted_devices
        SET is_active = false
        WHERE device_id = $1 AND user_id = $2
        RETURNING device_id
      `, [deviceId, userId]);

      if (result.rows.length === 0) {
        return { success: false, error: 'Device not found' };
      }

      return { success: true };
    } catch (error) {
      console.error('Revoke device error:', error);
      return { success: false, error: 'Failed to revoke device' };
    }
  }

  /**
   * Revoke all devices for a user except the current one
   */
  async revokeAllDevices(userId: string, exceptFingerprint?: string): Promise<{ success: boolean; count: number; error?: string }> {
    try {
      let query = `
        UPDATE trusted_devices
        SET is_active = false
        WHERE user_id = $1
      `;
      const params: (string)[] = [userId];

      if (exceptFingerprint) {
        query += ` AND device_fingerprint != $2`;
        params.push(exceptFingerprint);
      }

      const result = await this.pool.query(query + ' RETURNING device_id', params);

      return { success: true, count: result.rowCount || 0 };
    } catch (error) {
      console.error('Revoke all devices error:', error);
      return { success: false, count: 0, error: 'Failed to revoke devices' };
    }
  }

  /**
   * Update device's last used timestamp and IP
   */
  async updateDeviceUsage(fingerprint: string, ipAddress?: string): Promise<void> {
    try {
      await this.pool.query(`
        UPDATE trusted_devices
        SET last_used_at = CURRENT_TIMESTAMP, last_ip_address = COALESCE($2, last_ip_address)
        WHERE device_fingerprint = $1 AND is_active = true
      `, [fingerprint, ipAddress || null]);
    } catch (error) {
      console.error('Update device usage error:', error);
    }
  }

  /**
   * Recognize a device for quick login
   * Returns user info if device is trusted and last used within 7 days
   */
  async recognizeDevice(fingerprint: string): Promise<DeviceRecognitionResult> {
    const EXPIRY_DAYS = 7;

    try {
      // Look up device and associated user
      const result = await this.pool.query(`
        SELECT
          u.user_id as "userId",
          u.display_name as "displayName",
          u.email,
          u.profile_photo_url as "avatar",
          td.last_used_at as "lastLogin",
          up.is_active as "hasPasscode",
          up.locked_until as "lockedUntil"
        FROM trusted_devices td
        JOIN users u ON td.user_id = u.user_id
        LEFT JOIN user_passcodes up ON u.user_id = up.user_id
        WHERE td.device_fingerprint = $1
          AND td.is_active = true
          AND u.status = 'active'
        ORDER BY td.last_used_at DESC
        LIMIT 1
      `, [fingerprint]);

      // Device not found
      if (result.rows.length === 0) {
        return { recognized: false, reason: 'unknown' };
      }

      const record = result.rows[0];

      // Check if last login is within 7 days
      const lastLogin = new Date(record.lastLogin);
      const daysSinceLastLogin = (Date.now() - lastLogin.getTime()) / (1000 * 60 * 60 * 24);

      if (daysSinceLastLogin > EXPIRY_DAYS) {
        return { recognized: false, reason: 'expired' };
      }

      // Check if user has an active passcode
      if (!record.hasPasscode) {
        return { recognized: false, reason: 'no_passcode' };
      }

      // Check if passcode is locked
      if (record.lockedUntil && new Date(record.lockedUntil) > new Date()) {
        return { recognized: false, reason: 'locked' };
      }

      // Device recognized - return user info
      return {
        recognized: true,
        user: {
          userId: record.userId,
          displayName: record.displayName,
          email: record.email,
          avatar: record.avatar || undefined,
          lastLogin: lastLogin
        }
      };
    } catch (error) {
      console.error('Recognize device error:', error);
      return { recognized: false, reason: 'unknown' };
    }
  }
}
