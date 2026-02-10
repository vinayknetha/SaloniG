import { z } from 'zod';

/**
 * Environment variable validation schema
 * Ensures all required configuration is present at startup
 */
const envSchema = z.object({
  // Required variables
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid PostgreSQL connection string'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Optional with defaults
  PORT: z.string().default('3001'),
  
  // Optional API keys (graceful fallback if missing)
  GEMINI_API_KEY: z.string().optional(),
  
  // Optional email/SMS configuration
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().email().optional(),
  
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),
  
  // Optional security configuration
  JWT_SECRET: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  
  // Optional rate limiting
  RATE_LIMIT_WINDOW_MS: z.string().optional(),
  RATE_LIMIT_MAX_REQUESTS: z.string().optional(),
  
  // Optional logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional().default('info'),
  
  // Optional CORS
  FRONTEND_URL: z.string().url().optional(),
  BACKEND_URL: z.string().url().optional(),
});

/**
 * Validated environment variables
 */
export type Env = z.infer<typeof envSchema>;

/**
 * Validate and parse environment variables
 * Throws error with detailed message if validation fails
 */
export function validateEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors
        .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
        .join('\n');
      
      console.error('❌ Environment variable validation failed:\n');
      console.error(missingVars);
      console.error('\n💡 Copy .env.example to .env and fill in the required values.\n');
      
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Get validated environment variables
 * Call this after validateEnv() at startup
 */
export const env: Env = validateEnv();

/**
 * Check if optional feature is enabled
 */
export const isFeatureEnabled = {
  geminiAI: () => !!env.GEMINI_API_KEY,
  email: () => !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
  sms: () => !!(env.MSG91_AUTH_KEY && env.MSG91_TEMPLATE_ID),
};
