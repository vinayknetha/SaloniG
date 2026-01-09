import cors from 'cors';

// Allowed origins for CORS
// In production, set FRONTEND_URL environment variable to restrict origins
const ALLOWED_ORIGINS = [
  'http://localhost:5173',   // Vite dev server
  'http://localhost:3000',   // Alternative dev port
  'http://localhost:4173',   // Vite preview
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  process.env.FRONTEND_URL,  // Production URL from environment
].filter(Boolean) as string[];

const isProduction = process.env.NODE_ENV === 'production';

/**
 * CORS configuration
 * - In development: Allow all origins for easier testing
 * - In production: Restrict to whitelisted origins
 */
export const corsConfig = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman, etc.)
    if (!origin) {
      return callback(null, true);
    }

    // In development, allow all origins
    if (!isProduction) {
      return callback(null, true);
    }

    // In production, check against whitelist
    if (ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked request from origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-ID',
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
  maxAge: 86400, // Cache preflight for 24 hours
});

/**
 * Simple CORS for development (allows all)
 */
export const devCors = cors({
  origin: true,
  credentials: true
});
