import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { seedDefaultServices } from './serviceSeedHelper.js';
import { geocodeAddress } from './geocodeHelper.js';

const SALT_ROUNDS = 12;
const EMAIL_VERIFICATION_EXPIRY_HOURS = 24;
const PASSWORD_RESET_EXPIRY_HOURS = 1;
const STAFF_INVITATION_EXPIRY_DAYS = 7;

interface User {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  userType: string;
  businessId: string | null;
  isEmailVerified: boolean;
}

interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

interface TokenResult {
  success: boolean;
  token?: string;
  error?: string;
}

export class AuthService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Hash a password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  /**
   * Compare a password with its hash
   */
  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate a secure random token
   */
  generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Hash a token for storage (SHA-256)
   */
  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Authenticate user by email or phone and password
   */
  async authenticateUser(email: string | undefined, password: string, ipAddress?: string, phone?: string): Promise<AuthResult> {
    try {
      // Build WHERE clause based on whether email or phone was provided
      let whereClause: string;
      let params: string[];
      if (email) {
        whereClause = 'LOWER(u.email) = LOWER($1)';
        params = [email];
      } else if (phone) {
        whereClause = 'u.phone = $1';
        params = [phone];
      } else {
        return { success: false, error: 'Email or phone is required' };
      }

      const result = await this.pool.query(`
        SELECT
          u.user_id as "userId",
          u.email,
          u.password_hash as "passwordHash",
          u.first_name as "firstName",
          u.last_name as "lastName",
          u.display_name as "displayName",
          u.user_type as "userType",
          u.business_id as "businessId",
          u.is_email_verified as "isEmailVerified",
          u.status,
          be.status as "businessStatus"
        FROM users u
        LEFT JOIN business_entities be ON u.business_id = be.business_id
        WHERE ${whereClause}
          AND u.status = 'active'
          AND u.is_deleted = false
      `, params);

      if (result.rows.length === 0) {
        await this.logAuthEvent(null, 'failed_login', ipAddress, false, 'User not found');
        return { success: false, error: 'Invalid credentials' };
      }

      const user = result.rows[0];

      // Check if business is suspended
      if (user.businessStatus === 'suspended') {
        await this.logAuthEvent(user.userId, 'failed_login', ipAddress, false, 'Business suspended');
        return { success: false, error: 'BUSINESS_SUSPENDED' };
      }

      // Check if password exists (might be null for legacy users)
      if (!user.passwordHash) {
        await this.logAuthEvent(user.userId, 'failed_login', ipAddress, false, 'No password set');
        return { success: false, error: 'Please reset your password' };
      }

      // Verify password
      const isValid = await this.comparePassword(password, user.passwordHash);
      if (!isValid) {
        await this.logAuthEvent(user.userId, 'failed_login', ipAddress, false, 'Invalid password');

        // Increment failed login attempts
        await this.pool.query(`
          UPDATE users
          SET failed_login_attempts = COALESCE(failed_login_attempts, 0) + 1
          WHERE user_id = $1
        `, [user.userId]);

        return { success: false, error: 'Invalid credentials' };
      }

      // Update last login
      await this.pool.query(`
        UPDATE users
        SET last_login_at = CURRENT_TIMESTAMP,
            login_count = COALESCE(login_count, 0) + 1,
            failed_login_attempts = 0
        WHERE user_id = $1
      `, [user.userId]);

      await this.logAuthEvent(user.userId, 'login', ipAddress, true);

      return {
        success: true,
        user: {
          userId: user.userId,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          displayName: user.displayName,
          userType: user.userType,
          businessId: user.businessId,
          isEmailVerified: user.isEmailVerified
        }
      };
    } catch (error) {
      console.error('Authentication error:', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  /**
   * Register a new business owner (self-service signup)
   */
  async registerBusinessOwner(data: {
    businessName: string;
    tradingName?: string;
    industryType?: string;
    businessScale?: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    storeName?: string;
    storeAddress?: string;
    storeCity?: string;
    storeState?: string;
    storePincode?: string;
    storePhone?: string;
    subscriptionChoice?: 'free_trial' | 'paid_subscription';
    numberOfStores?: string;
    numberOfEmployees?: string;
    seatCapacity?: string;
  }): Promise<{ success: boolean; userId?: string; businessId?: string; storeId?: string; error?: string }> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // Check if email already exists
      const existingUser = await client.query(
        'SELECT user_id FROM users WHERE LOWER(email) = LOWER($1)',
        [data.email]
      );

      if (existingUser.rows.length > 0) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Email already registered' };
      }

      // Hash password
      const passwordHash = await this.hashPassword(data.password);

      // Generate email verification token
      const verificationToken = this.generateToken();
      const verificationExpiry = new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_HOURS * 60 * 60 * 1000);

      // Get all pricing config values
      const pricingResult = await client.query(
        `SELECT config_key, config_value FROM pricing_config WHERE is_active = true`
      );
      const pricingConfig: Record<string, number> = {};
      pricingResult.rows.forEach((row: { config_key: string; config_value: number }) => {
        pricingConfig[row.config_key] = parseFloat(String(row.config_value));
      });

      const trialDays = pricingConfig['trial_days'] || 14;
      const pricePerStore = pricingConfig['price_per_store'] || 5000;
      const includedEmployeesPerStore = pricingConfig['included_employees_per_store'] || 5;
      const pricePerExtraEmployee = pricingConfig['price_per_extra_employee'] || 500;

      // Calculate trial end date
      const subscriptionType = data.subscriptionChoice || 'free_trial';
      const trialStartedAt = subscriptionType === 'free_trial' ? new Date() : null;
      const trialEndsAt = subscriptionType === 'free_trial'
        ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000)
        : null;

      // Calculate pricing shown to customer (store it for admin reference)
      const plannedStores = parseInt(data.numberOfStores || '1') || 1;
      const plannedEmployees = parseInt(data.numberOfEmployees || '5') || 5;
      const plannedSeatCapacity = parseInt(data.seatCapacity || '0') || 0;

      // Pricing calculation:
      // - Each store costs pricePerStore
      // - Each store includes includedEmployeesPerStore employees
      // - Extra employees beyond included cost pricePerExtraEmployee each
      const storesCost = plannedStores * pricePerStore;
      const includedEmployees = plannedStores * includedEmployeesPerStore;
      const extraEmployees = Math.max(0, plannedEmployees - includedEmployees);
      const extraEmployeesCost = extraEmployees * pricePerExtraEmployee;
      const estimatedMonthly = storesCost + extraEmployeesCost;

      const registrationPricing = {
        pricePerStore,
        includedEmployeesPerStore,
        pricePerExtraEmployee,
        plannedStores,
        plannedEmployees,
        plannedSeatCapacity,
        storesCost,
        includedEmployees,
        extraEmployees,
        extraEmployeesCost,
        estimatedMonthly,
        calculatedAt: new Date().toISOString()
      };

      const businessScale = data.businessScale || 'solo';
      const industryType = data.industryType || 'salon';

      // Create business entity with pending_approval status (requires SuperAdmin approval)
      const businessResult = await client.query(`
        INSERT INTO business_entities (
          business_name, trading_name, industry_type, primary_email, primary_phone, status,
          subscription_type, trial_started_at, trial_ends_at, planned_stores, planned_employees, planned_seat_capacity,
          registration_pricing, business_scale, onboarding_completed
        ) VALUES ($1, $2, $3, $4, $5, 'pending_approval', $6, $7, $8, $9, $10, $11, $12, $13, FALSE)
        RETURNING business_id
      `, [
        data.businessName,
        data.tradingName || null,
        industryType,
        data.email,
        data.phone || null,
        subscriptionType,
        trialStartedAt,
        trialEndsAt,
        plannedStores,
        plannedEmployees,
        plannedSeatCapacity,
        JSON.stringify(registrationPricing),
        businessScale
      ]);

      const businessId = businessResult.rows[0].business_id;

      // Create owner user
      const userResult = await client.query(`
        INSERT INTO users (
          business_id, email, phone, password_hash, first_name, last_name,
          display_name, user_type, is_email_verified,
          email_verification_token, email_verification_expires_at, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'owner', false, $8, $9, 'active')
        RETURNING user_id
      `, [
        businessId,
        data.email,
        data.phone || null,
        passwordHash,
        data.firstName,
        data.lastName,
        `${data.firstName} ${data.lastName}`,
        this.hashToken(verificationToken),
        verificationExpiry
      ]);

      const userId = userResult.rows[0].user_id;

      // Update business with owner reference
      await client.query(
        'UPDATE business_entities SET owner_user_id = $1 WHERE business_id = $2',
        [userId, businessId]
      );

      let storeId: string | undefined;

      // Create first store if provided
      if (data.storeName) {
        const storeCode = `st${Date.now()}`;
        const storeResult = await client.query(`
          INSERT INTO stores (
            business_id, store_code, store_name, address_line1, city, state, pincode, store_phone, is_active, operating_hours
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, $9)
          RETURNING store_id
        `, [
          businessId,
          storeCode,
          data.storeName,
          data.storeAddress || '',
          data.storeCity || '',
          data.storeState || '',
          data.storePincode || '',
          data.storePhone || '',
          JSON.stringify({ monday: { open: '09:00', close: '21:00', isOpen: true }, tuesday: { open: '09:00', close: '21:00', isOpen: true }, wednesday: { open: '09:00', close: '21:00', isOpen: true }, thursday: { open: '09:00', close: '21:00', isOpen: true }, friday: { open: '09:00', close: '21:00', isOpen: true }, saturday: { open: '09:00', close: '21:00', isOpen: true }, sunday: { open: '09:00', close: '21:00', isOpen: true } })
        ]);
        storeId = storeResult.rows[0].store_id;

        // Auto-geocode store address (best-effort, non-blocking to transaction)
        try {
          const coords = await geocodeAddress(
            data.storeAddress || '', data.storeCity || '', data.storeState || '', data.storePincode || ''
          );
          if (coords) {
            await client.query(
              'UPDATE stores SET latitude = $1, longitude = $2 WHERE store_id = $3',
              [coords.lat, coords.lng, storeId]
            );
          }
        } catch (geoErr) {
          // Geocoding failure is non-fatal — store is created without coordinates
          console.error('Geocoding failed (non-fatal):', geoErr);
        }
      }

      // === Auto-seed onboarding data ===
      const ownerName = `${data.firstName} ${data.lastName}`;

      // 1. Create staff record for the owner
      const employeeCode = `emp${Date.now()}`;
      const staffResult = await client.query(`
        INSERT INTO staff (
          user_id, business_id, primary_store_id, employee_code,
          designation, department, employment_type, hire_date,
          can_open_store, can_close_store, status
        ) VALUES ($1, $2, $3, $4, $5, $6, 'full_time', CURRENT_DATE, TRUE, TRUE, 'active')
        RETURNING staff_id
      `, [
        userId,
        businessId,
        storeId || null,
        employeeCode,
        businessScale === 'solo' ? 'Stylist' : 'Owner',
        'hair'
      ]);
      const staffId = staffResult.rows[0].staff_id;

      // 2. Create staff_store_assignments if a store was created
      if (storeId) {
        await client.query(`
          INSERT INTO staff_store_assignments (staff_id, store_id, is_primary, assignment_type, is_manager, status)
          VALUES ($1, $2, TRUE, 'primary', TRUE, 'active')
          ON CONFLICT (staff_id, store_id) DO NOTHING
        `, [staffId, storeId]);

        // Update store manager
        await client.query(`
          UPDATE stores SET manager_id = $1, manager_name = $2 WHERE store_id = $3
        `, [userId, ownerName, storeId]);
      }

      // 3. Business notification settings
      await client.query(`
        INSERT INTO business_notification_settings (business_id)
        VALUES ($1)
      `, [businessId]);

      // 4. Loyalty settings
      await client.query(`
        INSERT INTO loyalty_settings (business_id, is_enabled, points_per_visit, earn_mode, redemption_value, min_redemption_points, max_redemption_percentage, points_expiry_days, reminder_enabled, reminder_interval_days)
        VALUES ($1, FALSE, 10, 'per_visit', 1.0, 10, 50, 365, FALSE, 25)
        ON CONFLICT DO NOTHING
      `, [businessId]);

      // 5. Discount settings
      await client.query(`
        INSERT INTO discount_settings (business_id, is_enabled, allowed_percentages, permission_scope, require_reason, allow_custom_amount, max_discount_percentage)
        VALUES ($1, FALSE, '[5,10,15,20,25,30,40,50]'::jsonb, 'all_stores', TRUE, FALSE, 30)
        ON CONFLICT DO NOTHING
      `, [businessId]);

      // 6. Seed default services based on industry type
      if (storeId) {
        await seedDefaultServices(client, businessId, storeId, industryType);
      }

      await client.query('COMMIT');

      return {
        success: true,
        userId,
        businessId,
        storeId,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Registration error:', error);
      return { success: false, error: 'Registration failed' };
    } finally {
      client.release();
    }
  }

  /**
   * Generate password reset token
   */
  async generatePasswordResetToken(email: string): Promise<TokenResult> {
    try {
      const userResult = await this.pool.query(
        'SELECT user_id FROM users WHERE LOWER(email) = LOWER($1) AND status = $2',
        [email, 'active']
      );

      if (userResult.rows.length === 0) {
        // Return success anyway to prevent email enumeration
        return { success: true };
      }

      const userId = userResult.rows[0].user_id;
      const token = this.generateToken();
      const tokenHash = this.hashToken(token);
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_EXPIRY_HOURS * 60 * 60 * 1000);

      // Invalidate any existing tokens
      await this.pool.query(
        'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND used_at IS NULL',
        [userId]
      );

      // Create new token
      await this.pool.query(`
        INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)
      `, [userId, tokenHash, expiresAt]);

      return { success: true, token };
    } catch (error) {
      console.error('Password reset token error:', error);
      return { success: false, error: 'Failed to generate reset token' };
    }
  }

  /**
   * Reset password using token
   */
  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const tokenHash = this.hashToken(token);

      // Find valid token
      const tokenResult = await client.query(`
        SELECT user_id, expires_at
        FROM password_reset_tokens
        WHERE token_hash = $1 AND used_at IS NULL
      `, [tokenHash]);

      if (tokenResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Invalid or expired token' };
      }

      const { user_id: userId, expires_at: expiresAt } = tokenResult.rows[0];

      if (new Date(expiresAt) < new Date()) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Token has expired' };
      }

      // Hash new password
      const passwordHash = await this.hashPassword(newPassword);

      // Update user password
      await client.query(`
        UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $2
      `, [passwordHash, userId]);

      // Mark token as used
      await client.query(`
        UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP
        WHERE token_hash = $1
      `, [tokenHash]);

      await client.query('COMMIT');

      await this.logAuthEvent(userId, 'password_reset', null, true);

      return { success: true };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Password reset error:', error);
      return { success: false, error: 'Password reset failed' };
    } finally {
      client.release();
    }
  }

  /**
   * Create staff invitation
   */
  async createStaffInvitation(data: {
    businessId: string;
    storeId?: string;
    email: string;
    designation?: string;
    department?: string;
    employmentType?: string;
    invitedBy: string;
    invitedByName: string;
    invitationMessage?: string;
  }): Promise<{ success: boolean; invitationId?: string; token?: string; error?: string }> {
    try {
      // Check if invitation already exists
      const existing = await this.pool.query(`
        SELECT invitation_id FROM staff_invitations
        WHERE LOWER(email) = LOWER($1) AND business_id = $2 AND status = 'pending'
      `, [data.email, data.businessId]);

      if (existing.rows.length > 0) {
        return { success: false, error: 'Invitation already sent to this email' };
      }

      // Check if user already exists in this business
      const existingUser = await this.pool.query(`
        SELECT user_id FROM users
        WHERE LOWER(email) = LOWER($1) AND business_id = $2
      `, [data.email, data.businessId]);

      if (existingUser.rows.length > 0) {
        return { success: false, error: 'User already exists in this business' };
      }

      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + STAFF_INVITATION_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

      const result = await this.pool.query(`
        INSERT INTO staff_invitations (
          business_id, store_id, email, invitation_token, designation,
          department, employment_type, expires_at, invited_by, invited_by_name, invitation_message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING invitation_id
      `, [
        data.businessId,
        data.storeId || null,
        data.email,
        token,
        data.designation || null,
        data.department || 'hair',
        data.employmentType || 'full_time',
        expiresAt,
        data.invitedBy,
        data.invitedByName,
        data.invitationMessage || null
      ]);

      return {
        success: true,
        invitationId: result.rows[0].invitation_id,
        token
      };
    } catch (error) {
      console.error('Create invitation error:', error);
      return { success: false, error: 'Failed to create invitation' };
    }
  }

  /**
   * Get invitation details by token
   */
  async getInvitationByToken(token: string): Promise<{
    success: boolean;
    invitation?: {
      invitationId: string;
      email: string;
      businessId: string;
      businessName: string;
      storeId: string | null;
      storeName: string | null;
      designation: string | null;
      department: string;
      employmentType: string;
      invitedByName: string;
      invitationMessage: string | null;
      expiresAt: Date;
    };
    error?: string;
  }> {
    try {
      const result = await this.pool.query(`
        SELECT
          si.invitation_id as "invitationId",
          si.email,
          si.business_id as "businessId",
          be.business_name as "businessName",
          si.store_id as "storeId",
          s.store_name as "storeName",
          si.designation,
          si.department,
          si.employment_type as "employmentType",
          si.invited_by_name as "invitedByName",
          si.invitation_message as "invitationMessage",
          si.expires_at as "expiresAt",
          si.status
        FROM staff_invitations si
        JOIN business_entities be ON si.business_id = be.business_id
        LEFT JOIN stores s ON si.store_id = s.store_id
        WHERE si.invitation_token = $1
      `, [token]);

      if (result.rows.length === 0) {
        return { success: false, error: 'Invitation not found' };
      }

      const invitation = result.rows[0];

      if (invitation.status !== 'pending') {
        return { success: false, error: 'Invitation has already been used or cancelled' };
      }

      if (new Date(invitation.expiresAt) < new Date()) {
        // Mark as expired
        await this.pool.query(
          "UPDATE staff_invitations SET status = 'expired' WHERE invitation_token = $1",
          [token]
        );
        return { success: false, error: 'Invitation has expired' };
      }

      return { success: true, invitation };
    } catch (error) {
      console.error('Get invitation error:', error);
      return { success: false, error: 'Failed to get invitation' };
    }
  }

  /**
   * Accept staff invitation and create account
   */
  async acceptInvitation(data: {
    token: string;
    firstName: string;
    lastName: string;
    phone?: string;
    password: string;
  }): Promise<{ success: boolean; userId?: string; staffId?: string; error?: string }> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // Get invitation
      const invResult = await client.query(`
        SELECT
          si.invitation_id,
          si.email,
          si.business_id,
          si.store_id,
          si.designation,
          si.department,
          si.employment_type,
          si.status,
          si.expires_at
        FROM staff_invitations si
        WHERE si.invitation_token = $1
      `, [data.token]);

      if (invResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Invitation not found' };
      }

      const invitation = invResult.rows[0];

      if (invitation.status !== 'pending') {
        await client.query('ROLLBACK');
        return { success: false, error: 'Invitation has already been used or cancelled' };
      }

      if (new Date(invitation.expires_at) < new Date()) {
        await client.query('ROLLBACK');
        return { success: false, error: 'Invitation has expired' };
      }

      // Check if email already exists
      const existingUser = await client.query(
        'SELECT user_id FROM users WHERE LOWER(email) = LOWER($1)',
        [invitation.email]
      );

      if (existingUser.rows.length > 0) {
        await client.query('ROLLBACK');
        return { success: false, error: 'An account with this email already exists' };
      }

      // Hash password
      const passwordHash = await this.hashPassword(data.password);

      // Create user
      const userResult = await client.query(`
        INSERT INTO users (
          business_id, email, phone, password_hash, first_name, last_name,
          display_name, user_type, is_email_verified, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'employee', true, 'active')
        RETURNING user_id
      `, [
        invitation.business_id,
        invitation.email,
        data.phone || null,
        passwordHash,
        data.firstName,
        data.lastName,
        `${data.firstName} ${data.lastName}`
      ]);

      const userId = userResult.rows[0].user_id;

      // Create staff record
      const employeeCode = `emp${Date.now()}`;
      const staffResult = await client.query(`
        INSERT INTO staff (
          user_id, business_id, primary_store_id, employee_code,
          designation, department, employment_type, hire_date, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, 'active')
        RETURNING staff_id
      `, [
        userId,
        invitation.business_id,
        invitation.store_id,
        employeeCode,
        invitation.designation || 'Staff',
        invitation.department || 'hair',
        invitation.employment_type || 'full_time'
      ]);

      const staffId = staffResult.rows[0].staff_id;

      // If store is specified, create staff store assignment
      if (invitation.store_id) {
        await client.query(`
          INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type)
          VALUES ($1, $2, 'primary')
          ON CONFLICT (staff_id, store_id) DO NOTHING
        `, [staffId, invitation.store_id]);
      }

      // Mark invitation as accepted
      await client.query(`
        UPDATE staff_invitations
        SET status = 'accepted', accepted_at = CURRENT_TIMESTAMP
        WHERE invitation_id = $1
      `, [invitation.invitation_id]);

      await client.query('COMMIT');

      return { success: true, userId, staffId };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Accept invitation error:', error);
      return { success: false, error: 'Failed to accept invitation' };
    } finally {
      client.release();
    }
  }

  /**
   * Log auth event for audit
   */
  async logAuthEvent(
    userId: string | null,
    eventType: string,
    ipAddress?: string | null,
    success: boolean = true,
    failureReason?: string
  ): Promise<void> {
    try {
      await this.pool.query(`
        INSERT INTO auth_events (user_id, event_type, ip_address, success, failure_reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [userId, eventType, ipAddress || null, success, failureReason || null]);
    } catch (error) {
      console.error('Failed to log auth event:', error);
    }
  }

  /**
   * Get user by ID with staff details
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      const result = await this.pool.query(`
        SELECT
          u.user_id as "userId",
          u.email,
          u.first_name as "firstName",
          u.last_name as "lastName",
          u.display_name as "displayName",
          u.user_type as "userType",
          u.business_id as "businessId",
          u.is_email_verified as "isEmailVerified"
        FROM users u
        WHERE u.user_id = $1 AND u.status = 'active'
      `, [userId]);

      return result.rows[0] || null;
    } catch (error) {
      console.error('Get user error:', error);
      return null;
    }
  }
}
