import { z } from 'zod';
import { uuidSchema } from './common.schema.js';

// 4-digit passcode validation
export const passcodeSchema = z.string()
  .length(4, 'Passcode must be exactly 4 digits')
  .regex(/^\d{4}$/, 'Passcode must contain only digits');

// Device fingerprint validation (SHA-256 hash = 64 hex characters)
export const deviceFingerprintSchema = z.string()
  .length(64, 'Invalid device fingerprint')
  .regex(/^[a-f0-9]{64}$/i, 'Invalid device fingerprint format');

// Device info schema
export const deviceInfoSchema = z.object({
  deviceName: z.string().max(255).optional(),
  browserFamily: z.string().max(100).optional(),
  osFamily: z.string().max(100).optional()
});

// Setup passcode schema
export const setupPasscodeSchema = z.object({
  passcode: passcodeSchema,
  confirmPasscode: passcodeSchema,
  deviceFingerprint: deviceFingerprintSchema,
  deviceInfo: deviceInfoSchema.optional()
}).refine(data => data.passcode === data.confirmPasscode, {
  message: 'Passcodes do not match',
  path: ['confirmPasscode']
});

// Verify passcode schema
export const verifyPasscodeSchema = z.object({
  userId: uuidSchema,
  passcode: passcodeSchema,
  deviceFingerprint: deviceFingerprintSchema
});

// Change passcode schema
export const changePasscodeSchema = z.object({
  oldPasscode: passcodeSchema,
  newPasscode: passcodeSchema,
  confirmNewPasscode: passcodeSchema
}).refine(data => data.newPasscode === data.confirmNewPasscode, {
  message: 'New passcodes do not match',
  path: ['confirmNewPasscode']
}).refine(data => data.oldPasscode !== data.newPasscode, {
  message: 'New passcode must be different from old passcode',
  path: ['newPasscode']
});

// Device check schema
export const deviceCheckSchema = z.object({
  fingerprint: deviceFingerprintSchema
});

// Skip passcode setup schema
export const skipPasscodeSchema = z.object({
  deviceFingerprint: deviceFingerprintSchema
});

// Register device schema (after password login)
export const registerDeviceSchema = z.object({
  deviceFingerprint: deviceFingerprintSchema,
  deviceInfo: deviceInfoSchema.optional()
});

// Revoke device param schema
export const revokeDeviceParamSchema = z.object({
  deviceId: uuidSchema
});

// Export types
export type SetupPasscodeInput = z.infer<typeof setupPasscodeSchema>;
export type VerifyPasscodeInput = z.infer<typeof verifyPasscodeSchema>;
export type ChangePasscodeInput = z.infer<typeof changePasscodeSchema>;
export type DeviceCheckInput = z.infer<typeof deviceCheckSchema>;
export type SkipPasscodeInput = z.infer<typeof skipPasscodeSchema>;
export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
export type DeviceInfo = z.infer<typeof deviceInfoSchema>;
