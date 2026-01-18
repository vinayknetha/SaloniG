import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 3;
const LOCKOUT_DURATION_MINUTES = 15;

interface PasscodeResult {
  success: boolean;
  error?: string;
  locked?: boolean;
  remainingAttempts?: number;
}

interface UserInfo {
  userId: string;
  displayName: string;
  email: string;
  businessId: string;
  storeId: string | null;
  storeName: string | null;
}

export class PasscodeService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Hash a passcode using bcrypt
   */
  async hashPasscode(passcode: string): Promise<string> {
    return bcrypt.hash(passcode, SALT_ROUNDS);
  }

  /**
   * Compare a passcode with its hash
   */
  async comparePasscode(passcode: string, hash: string): Promise<boolean> {
    return bcrypt.compare(passcode, hash);
  }

  /**
   * Set up a new passcode for a user
   */
  async setupPasscode(userId: string, passcode: string): Promise<PasscodeResult> {
    try {
      const passcodeHash = await this.hashPasscode(passcode);

      // Upsert - insert or update if exists
      await this.pool.query(`
        INSERT INTO user_passcodes (user_id, passcode_hash, is_active, failed_attempts)
        VALUES ($1, $2, true, 0)
        ON CONFLICT (user_id) DO UPDATE SET
          passcode_hash = $2,
          is_active = true,
          failed_attempts = 0,
          locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP
      `, [userId, passcodeHash]);

      return { success: true };
    } catch (error) {
      console.error('Setup passcode error:', error);
      return { success: false, error: 'Failed to set up passcode' };
    }
  }

  /**
   * Verify a passcode and track attempts
   */
  async verifyPasscode(
    userId: string,
    passcode: string,
    deviceFingerprint: string,
    ipAddress?: string
  ): Promise<PasscodeResult & { user?: UserInfo }> {
    try {
      console.log('[PasscodeVerify] Starting verification for userId:', userId);

      // Get passcode record
      const passcodeResult = await this.pool.query(`
        SELECT passcode_hash, is_active, failed_attempts, locked_until
        FROM user_passcodes
        WHERE user_id = $1
      `, [userId]);

      console.log('[PasscodeVerify] Query result rows:', passcodeResult.rows.length);

      if (passcodeResult.rows.length === 0) {
        await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'No passcode set');
        return { success: false, error: 'Passcode not set up' };
      }

      const passcodeRecord = passcodeResult.rows[0];
      console.log('[PasscodeVerify] Hash length:', passcodeRecord.passcode_hash?.length, 'is_active:', passcodeRecord.is_active);

      // Check if passcode is active
      if (!passcodeRecord.is_active) {
        await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'Passcode disabled');
        return { success: false, error: 'Passcode login is disabled' };
      }

      // Check if locked
      if (passcodeRecord.locked_until && new Date(passcodeRecord.locked_until) > new Date()) {
        await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'Account locked');
        return { success: false, error: 'Too many failed attempts. Please use your password.', locked: true };
      }

      // Verify passcode
      console.log('[PasscodeVerify] Comparing passcode...');
      const isValid = await this.comparePasscode(passcode, passcodeRecord.passcode_hash);
      console.log('[PasscodeVerify] Comparison result:', isValid);

      if (!isValid) {
        const newFailedAttempts = passcodeRecord.failed_attempts + 1;
        const remainingAttempts = MAX_FAILED_ATTEMPTS - newFailedAttempts;

        if (newFailedAttempts >= MAX_FAILED_ATTEMPTS) {
          // Lock the passcode
          const lockUntil = new Date(Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000);
          await this.pool.query(`
            UPDATE user_passcodes
            SET failed_attempts = $1, locked_until = $2, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = $3
          `, [newFailedAttempts, lockUntil, userId]);

          await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'Max attempts reached');
          return {
            success: false,
            error: 'Too many failed attempts. Please use your password.',
            locked: true,
            remainingAttempts: 0
          };
        }

        // Increment failed attempts
        await this.pool.query(`
          UPDATE user_passcodes
          SET failed_attempts = $1, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = $2
        `, [newFailedAttempts, userId]);

        await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'Invalid passcode');
        return {
          success: false,
          error: 'Invalid passcode',
          remainingAttempts
        };
      }

      // Success - reset failed attempts
      await this.pool.query(`
        UPDATE user_passcodes
        SET failed_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
      `, [userId]);

      // Get user info for session
      const userResult = await this.pool.query(`
        SELECT
          u.user_id as "userId",
          u.display_name as "displayName",
          u.email,
          u.business_id as "businessId",
          s.store_id as "storeId",
          st.store_name as "storeName"
        FROM users u
        LEFT JOIN staff s ON u.user_id = s.user_id
        LEFT JOIN stores st ON s.primary_store_id = st.store_id
        WHERE u.user_id = $1 AND u.status = 'active'
      `, [userId]);

      if (userResult.rows.length === 0) {
        await this.logAttempt(userId, deviceFingerprint, ipAddress, false, 'User not found');
        return { success: false, error: 'User not found' };
      }

      await this.logAttempt(userId, deviceFingerprint, ipAddress, true);

      return {
        success: true,
        user: userResult.rows[0]
      };
    } catch (error: any) {
      console.error('Verify passcode error:', error?.message || error);
      console.error('Verify passcode stack:', error?.stack);
      return { success: false, error: 'Verification failed' };
    }
  }

  /**
   * Check if user has a passcode set up
   */
  async hasPasscode(userId: string): Promise<boolean> {
    try {
      const result = await this.pool.query(`
        SELECT 1 FROM user_passcodes
        WHERE user_id = $1 AND is_active = true
      `, [userId]);
      return result.rows.length > 0;
    } catch (error) {
      console.error('Has passcode check error:', error);
      return false;
    }
  }

  /**
   * Reset failed attempts after successful password login
   */
  async resetFailedAttempts(userId: string): Promise<void> {
    try {
      await this.pool.query(`
        UPDATE user_passcodes
        SET failed_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
      `, [userId]);
    } catch (error) {
      console.error('Reset failed attempts error:', error);
    }
  }

  /**
   * Change passcode
   */
  async changePasscode(userId: string, oldPasscode: string, newPasscode: string): Promise<PasscodeResult> {
    try {
      // Get current passcode
      const result = await this.pool.query(`
        SELECT passcode_hash FROM user_passcodes
        WHERE user_id = $1 AND is_active = true
      `, [userId]);

      if (result.rows.length === 0) {
        return { success: false, error: 'No passcode set up' };
      }

      // Verify old passcode
      const isValid = await this.comparePasscode(oldPasscode, result.rows[0].passcode_hash);
      if (!isValid) {
        return { success: false, error: 'Current passcode is incorrect' };
      }

      // Set new passcode
      const newHash = await this.hashPasscode(newPasscode);
      await this.pool.query(`
        UPDATE user_passcodes
        SET passcode_hash = $1, failed_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $2
      `, [newHash, userId]);

      return { success: true };
    } catch (error) {
      console.error('Change passcode error:', error);
      return { success: false, error: 'Failed to change passcode' };
    }
  }

  /**
   * Remove passcode for a user
   */
  async removePasscode(userId: string): Promise<PasscodeResult> {
    try {
      await this.pool.query(`
        UPDATE user_passcodes
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
      `, [userId]);

      return { success: true };
    } catch (error) {
      console.error('Remove passcode error:', error);
      return { success: false, error: 'Failed to remove passcode' };
    }
  }

  /**
   * Log passcode attempt for audit
   */
  private async logAttempt(
    userId: string,
    deviceFingerprint: string,
    ipAddress: string | undefined,
    success: boolean,
    failureReason?: string
  ): Promise<void> {
    try {
      await this.pool.query(`
        INSERT INTO passcode_attempts (user_id, device_fingerprint, ip_address, success, failure_reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [userId, deviceFingerprint, ipAddress || null, success, failureReason || null]);
    } catch (error) {
      console.error('Failed to log passcode attempt:', error);
    }
  }
}
