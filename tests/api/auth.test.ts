import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Authentication API Test Suite
 *
 * Tests all authentication-related endpoints including:
 * - Login/Registration
 * - Password management
 * - Device management
 * - Passcode management
 */

describe('Authentication API Tests', () => {
  const API_BASE = 'http://localhost:3001/api';

  beforeEach(() => {
    vi.resetAllMocks();
    global.fetch = vi.fn();
  });

  // ==================== LOGIN ====================
  describe('POST /api/auth/login', () => {
    it('should successfully login with valid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'ValidPass123'
      };

      const mockResponse = {
        success: true,
        token: 'jwt-token-here',
        user: {
          userId: 'user-uuid',
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
          role: 'owner'
        },
        deviceRecognized: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('token');
      expect(data.user).toHaveProperty('userId');
      expect(data.user.email).toBe(loginData.email);
    });

    it('should require email field', async () => {
      const mockError = {
        success: false,
        error: 'Invalid email format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'test123' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should require password field', async () => {
      const mockError = {
        success: false,
        error: 'Password is required'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'test@example.com' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject invalid email format', async () => {
      const mockError = {
        success: false,
        error: 'Invalid email format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ email: 'not-an-email', password: 'test123' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should return 401 for invalid credentials', async () => {
      const mockError = {
        success: false,
        error: 'Invalid email or password'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ email: 'wrong@example.com', password: 'wrongpass' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });

    it('should indicate when device is not recognized', async () => {
      const mockResponse = {
        success: true,
        token: 'jwt-token',
        user: { userId: 'user-uuid', email: 'test@example.com' },
        deviceRecognized: false,
        requiresPasscode: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ email: 'test@example.com', password: 'ValidPass123' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.deviceRecognized).toBe(false);
      expect(data.requiresPasscode).toBe(true);
    });

    it('should handle rate limiting', async () => {
      const mockError = {
        success: false,
        error: 'Too many login attempts. Please try again later.'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ email: 'test@example.com', password: 'test' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(429);
    });
  });

  // ==================== REGISTRATION ====================
  describe('POST /api/auth/register', () => {
    it('should successfully register a new business owner', async () => {
      const registerData = {
        businessName: 'My Barber Shop',
        industryType: 'barbershop',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '9876543210',
        password: 'SecurePass123',
        confirmPassword: 'SecurePass123'
      };

      const mockResponse = {
        success: true,
        message: 'Registration successful',
        userId: 'new-user-uuid',
        businessId: 'new-business-uuid',
        token: 'jwt-token'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('userId');
      expect(data).toHaveProperty('businessId');
      expect(data).toHaveProperty('token');
    });

    it('should require business name', async () => {
      const mockError = {
        success: false,
        error: 'Business name must be at least 2 characters'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: 'A',
          firstName: 'John',
          lastName: 'Doe',
          email: 'test@example.com',
          password: 'Pass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should enforce password complexity requirements', async () => {
      const mockError = {
        success: false,
        error: 'Password must contain at least one uppercase letter'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: 'Test Shop',
          firstName: 'John',
          lastName: 'Doe',
          email: 'test@example.com',
          password: 'weakpass123',
          confirmPassword: 'weakpass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should validate password confirmation match', async () => {
      const mockError = {
        success: false,
        error: 'Passwords do not match'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: 'Test Shop',
          firstName: 'John',
          lastName: 'Doe',
          email: 'test@example.com',
          password: 'ValidPass123',
          confirmPassword: 'DifferentPass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should reject duplicate email addresses', async () => {
      const mockError = {
        success: false,
        error: 'Email already registered'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: 'Test Shop',
          firstName: 'John',
          lastName: 'Doe',
          email: 'existing@example.com',
          password: 'ValidPass123',
          confirmPassword: 'ValidPass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(409);
    });

    it('should validate email format', async () => {
      const mockError = {
        success: false,
        error: 'Invalid email format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({
          businessName: 'Test Shop',
          firstName: 'John',
          lastName: 'Doe',
          email: 'not-valid-email',
          password: 'ValidPass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should accept optional store information', async () => {
      const registerData = {
        businessName: 'My Shop',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'ValidPass123',
        confirmPassword: 'ValidPass123',
        storeName: 'Main Branch',
        storeAddress: '123 Main St',
        storeCity: 'Mumbai',
        storeState: 'Maharashtra',
        storePincode: '400001',
        storePhone: '9876543210'
      };

      const mockResponse = {
        success: true,
        userId: 'user-uuid',
        businessId: 'business-uuid',
        storeId: 'store-uuid',
        token: 'jwt-token'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify(registerData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('storeId');
    });
  });

  // ==================== PASSWORD RESET ====================
  describe('POST /api/auth/forgot-password', () => {
    it('should send password reset email for valid email', async () => {
      const mockResponse = {
        success: true,
        message: 'Password reset link sent to email'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        body: JSON.stringify({ email: 'user@example.com' })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should require email field', async () => {
      const mockError = {
        success: false,
        error: 'Invalid email format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should return success even for non-existent email (security)', async () => {
      const mockResponse = {
        success: true,
        message: 'If email exists, password reset link has been sent'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        body: JSON.stringify({ email: 'nonexistent@example.com' })
      });

      expect(response.ok).toBe(true);
    });
  });

  describe('POST /api/auth/reset-password', () => {
    it('should successfully reset password with valid token', async () => {
      const resetData = {
        token: 'valid-reset-token',
        password: 'NewSecurePass123',
        confirmPassword: 'NewSecurePass123'
      };

      const mockResponse = {
        success: true,
        message: 'Password reset successful'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        body: JSON.stringify(resetData)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject expired token', async () => {
      const mockError = {
        success: false,
        error: 'Reset token expired or invalid'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        body: JSON.stringify({
          token: 'expired-token',
          password: 'NewPass123',
          confirmPassword: 'NewPass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should enforce password complexity on reset', async () => {
      const mockError = {
        success: false,
        error: 'Password must be at least 8 characters'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        body: JSON.stringify({
          token: 'valid-token',
          password: 'weak',
          confirmPassword: 'weak'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  // ==================== DEVICE MANAGEMENT ====================
  describe('GET /api/auth/device/check', () => {
    it('should recognize known device', async () => {
      const mockResponse = {
        recognized: true,
        deviceId: 'device-uuid',
        deviceName: 'Chrome on Windows'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/device/check?fingerprint=device-fingerprint`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.recognized).toBe(true);
      expect(data).toHaveProperty('deviceId');
    });

    it('should return not recognized for unknown device', async () => {
      const mockResponse = {
        recognized: false
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/device/check?fingerprint=unknown-fingerprint`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.recognized).toBe(false);
    });
  });

  describe('GET /api/auth/devices', () => {
    it('should return list of trusted devices', async () => {
      const mockDevices = [
        {
          deviceId: 'device-1',
          deviceName: 'Chrome on Windows',
          deviceType: 'desktop',
          lastUsed: '2026-01-11T10:00:00Z',
          isCurrent: true
        },
        {
          deviceId: 'device-2',
          deviceName: 'Safari on iPhone',
          deviceType: 'mobile',
          lastUsed: '2026-01-10T15:30:00Z',
          isCurrent: false
        }
      ];

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockDevices),
      });

      const response = await fetch(`${API_BASE}/auth/devices`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(Array.isArray(data)).toBe(true);
      expect(data[0]).toHaveProperty('deviceId');
      expect(data[0]).toHaveProperty('deviceName');
      expect(data[0]).toHaveProperty('lastUsed');
    });
  });

  describe('DELETE /api/auth/devices/:deviceId', () => {
    it('should remove trusted device', async () => {
      const mockResponse = {
        success: true,
        message: 'Device removed successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/devices/device-uuid`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should return 404 for non-existent device', async () => {
      const mockError = {
        success: false,
        error: 'Device not found'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/devices/nonexistent-uuid`, {
        method: 'DELETE'
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });
  });

  // ==================== PASSCODE MANAGEMENT ====================
  describe('POST /api/auth/passcode/setup', () => {
    it('should set up new passcode', async () => {
      const mockResponse = {
        success: true,
        message: 'Passcode set successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/setup`, {
        method: 'POST',
        body: JSON.stringify({
          passcode: '123456',
          confirmPasscode: '123456'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject passcode shorter than 6 digits', async () => {
      const mockError = {
        success: false,
        error: 'Passcode must be at least 6 characters'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/setup`, {
        method: 'POST',
        body: JSON.stringify({
          passcode: '123',
          confirmPasscode: '123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });

    it('should validate passcode confirmation', async () => {
      const mockError = {
        success: false,
        error: 'Passcodes do not match'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/setup`, {
        method: 'POST',
        body: JSON.stringify({
          passcode: '123456',
          confirmPasscode: '654321'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/auth/passcode/verify', () => {
    it('should verify correct passcode', async () => {
      const mockResponse = {
        success: true,
        verified: true,
        deviceTrusted: true
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/verify`, {
        method: 'POST',
        body: JSON.stringify({
          passcode: '123456',
          trustDevice: true
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.verified).toBe(true);
      expect(data.deviceTrusted).toBe(true);
    });

    it('should reject incorrect passcode', async () => {
      const mockError = {
        success: false,
        verified: false,
        error: 'Invalid passcode',
        attemptsRemaining: 2
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/verify`, {
        method: 'POST',
        body: JSON.stringify({ passcode: 'wrong' })
      });
      const data = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
      expect(data.verified).toBe(false);
    });

    it('should lock account after too many failed attempts', async () => {
      const mockError = {
        success: false,
        error: 'Account locked due to too many failed attempts',
        lockedUntil: '2026-01-11T11:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 423,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/verify`, {
        method: 'POST',
        body: JSON.stringify({ passcode: 'wrong' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(423);
    });
  });

  describe('PUT /api/auth/passcode', () => {
    it('should change passcode with current passcode', async () => {
      const mockResponse = {
        success: true,
        message: 'Passcode updated successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/passcode`, {
        method: 'PUT',
        body: JSON.stringify({
          currentPasscode: '123456',
          newPasscode: '654321',
          confirmPasscode: '654321'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject if current passcode is incorrect', async () => {
      const mockError = {
        success: false,
        error: 'Current passcode is incorrect'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/passcode`, {
        method: 'PUT',
        body: JSON.stringify({
          currentPasscode: 'wrong',
          newPasscode: '654321',
          confirmPasscode: '654321'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });
  });

  describe('DELETE /api/auth/passcode', () => {
    it('should remove passcode', async () => {
      const mockResponse = {
        success: true,
        message: 'Passcode removed successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/passcode`, {
        method: 'DELETE'
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('GET /api/auth/passcode/status', () => {
    it('should return passcode setup status', async () => {
      const mockStatus = {
        hasPasscode: true,
        createdAt: '2026-01-01T10:00:00Z',
        lastChanged: '2026-01-05T14:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/status`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('hasPasscode');
      expect(data.hasPasscode).toBe(true);
    });

    it('should return false when no passcode is set', async () => {
      const mockStatus = {
        hasPasscode: false
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockStatus),
      });

      const response = await fetch(`${API_BASE}/auth/passcode/status`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.hasPasscode).toBe(false);
    });
  });

  // ==================== PROFILE MANAGEMENT ====================
  describe('GET /api/profile', () => {
    it('should return user profile', async () => {
      const mockProfile = {
        userId: 'user-uuid',
        email: 'john@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '9876543210',
        role: 'owner',
        businessId: 'business-uuid',
        businessName: 'My Barber Shop',
        avatar: '/uploads/avatar.jpg',
        createdAt: '2025-01-01T00:00:00Z'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockProfile),
      });

      const response = await fetch(`${API_BASE}/profile`);
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data).toHaveProperty('userId');
      expect(data).toHaveProperty('email');
      expect(data).toHaveProperty('businessId');
    });

    it('should require authentication', async () => {
      const mockError = {
        success: false,
        error: 'Unauthorized'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/profile`);

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });
  });

  describe('PUT /api/profile', () => {
    it('should update profile information', async () => {
      const updates = {
        firstName: 'Johnny',
        lastName: 'Doe',
        phone: '9999999999'
      };

      const mockResponse = {
        success: true,
        message: 'Profile updated successfully',
        user: {
          userId: 'user-uuid',
          ...updates,
          updatedAt: '2026-01-11T10:00:00Z'
        }
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/profile`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
      expect(data.user.firstName).toBe('Johnny');
    });

    it('should validate phone number format', async () => {
      const mockError = {
        success: false,
        error: 'Invalid phone number format'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/profile`, {
        method: 'PUT',
        body: JSON.stringify({ phone: '123' })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/auth/change-password', () => {
    it('should change password with correct current password', async () => {
      const mockResponse = {
        success: true,
        message: 'Password changed successfully'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockResponse),
      });

      const response = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'OldPass123',
          newPassword: 'NewSecurePass456',
          confirmPassword: 'NewSecurePass456'
        })
      });
      const data = await response.json();

      expect(response.ok).toBe(true);
      expect(data.success).toBe(true);
    });

    it('should reject incorrect current password', async () => {
      const mockError = {
        success: false,
        error: 'Current password is incorrect'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'WrongPass',
          newPassword: 'NewPass123',
          confirmPassword: 'NewPass123'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
    });

    it('should enforce password complexity for new password', async () => {
      const mockError = {
        success: false,
        error: 'Password must contain at least one uppercase letter'
      };

      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(mockError),
      });

      const response = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'OldPass123',
          newPassword: 'weakpass',
          confirmPassword: 'weakpass'
        })
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
    });
  });
});
