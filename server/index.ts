// Force UTC so pg serializes Date objects consistently with our type parser.
// The TIMESTAMP WITHOUT TZ type parser (OID 1114) below appends '+00' on READ,
// so writes must also be in UTC — otherwise the offset shifts by the local TZ.
process.env.TZ = 'UTC';

import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { Pool, types } from 'pg';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import * as bcrypt from 'bcrypt';
import multer from 'multer';
import * as XLSX from 'xlsx';

// Middleware imports
import { corsConfig } from './middleware/corsConfig.js';
import { apiLimiter, writeLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { validate } from './middleware/validation.js';

// Schema imports
import {
  createStoreSchema,
  updateStoreSchema,
  storeQuerySchema
} from './schemas/store.schema.js';
import {
  createStaffSchema,
  updateStaffSchema,
  staffQuerySchema,
  staffAvailabilityQuerySchema
} from './schemas/staff.schema.js';
import {
  createAppointmentSchema,
  updateAppointmentStatusSchema,
  appointmentQuerySchema
} from './schemas/appointment.schema.js';
import {
  createCashRequestSchema,
  processCashRequestSchema,
  cashRequestQuerySchema,
  createCashOpSchema,
  cashOpQuerySchema
} from './schemas/cash.schema.js';
import {
  calculateCommissionSchema,
  createCommissionEntrySchema,
  updateCommissionStatusSchema,
  commissionQuerySchema,
  earningsSummarySchema,
  createPayoutSchema,
  processPayoutSchema,
  payoutQuerySchema
} from './schemas/commission.schema.js';
import {
  sendNotificationSchema,
  sendTestNotificationSchema,
  scheduleNotificationSchema,
  createTemplateSchema,
  updateTemplateSchema,
  notificationLogQuerySchema,
  updatePreferencesSchema
} from './schemas/notification.schema.js';
import {
  createRecurringSeriesSchema,
  updateRecurringSeriesSchema,
  generateOccurrencesSchema,
  checkConflictsSchema,
  addExceptionSchema,
  skipOccurrenceSchema,
  recurringSeriesQuerySchema,
  calculateNextDatesSchema
} from './schemas/recurring.schema.js';
import {
  updateNotificationSettingsSchema
} from './schemas/businessSettings.schema.js';
import { paginationSchema, uuidSchema } from './schemas/common.schema.js';
import { staffStoreAssignmentSchema, staffStoreAssignmentParamSchema } from './schemas/staff.schema.js';
import {
  locationUpdateSchema,
  startTrackingSchema,
  endTrackingSchema,
  geofenceCheckSchema,
  storeOpeningDutySchema,
  trackingConfigSchema,
  locationHistoryQuerySchema,
  violationQuerySchema,
  acknowledgeViolationSchema
} from './schemas/location.schema.js';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  staffInviteSchema,
  acceptInviteSchema,
  tokenParamSchema
} from './schemas/auth.schema.js';
import {
  setupPasscodeSchema,
  verifyPasscodeSchema,
  changePasscodeSchema,
  deviceCheckSchema,
  skipPasscodeSchema,
  revokeDeviceParamSchema
} from './schemas/passcode.schema.js';
import {
  createTenantSchema,
  updateTenantSchema,
  tenantQuerySchema,
  tenantIdParamSchema
} from './schemas/tenant.schema.js';

// Service imports
import { CommissionService } from './services/commissionService.js';
import { NotificationService } from './services/notificationService.js';
import { RecurringAppointmentService } from './services/recurringAppointmentService.js';
import { LocationTrackingService } from './services/locationTrackingService.js';
import { StoreClosingService } from './services/storeClosingService.js';
import { LoyaltyReminderService } from './services/loyaltyReminderService.js';
import { AuthService } from './services/authService.js';
import { EmailService } from './services/emailService.js';
import { PasscodeService } from './services/passcodeService.js';
import { DeviceService } from './services/deviceService.js';
import { TimezoneService } from './services/timezoneService.js';
import { InsightsEngine } from './services/InsightsEngine.js';

// Utility imports
import {
  sendSuccess,
  sendCreated,
  sendError,
  sendNotFound,
  sendBadRequest,
  sendInternalError
} from './utils/response.js';
import {
  parsePaginationParams,
  buildOrderByClause,
  executePaginatedQuery,
  DEFAULT_LIMIT
} from './utils/pagination.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const port = parseInt(process.env.PORT || (isProduction ? '5000' : '7000'), 10);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: isProduction ? undefined : false // Disable CSP in dev for hot reload
}));
app.use(corsConfig);
app.use(express.json({ limit: '10mb' }));

// Rate limiting
app.use('/api/', apiLimiter);

// Static files in production
if (isProduction) {
  app.use(express.static(path.join(__dirname, '../client')));
}

// Serve uploaded files
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(path.join(uploadsDir, 'photos'))) {
  fs.mkdirSync(path.join(uploadsDir, 'photos'), { recursive: true });
}
if (!fs.existsSync(path.join(uploadsDir, 'documents'))) {
  fs.mkdirSync(path.join(uploadsDir, 'documents'), { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Multer configuration for file uploads
const photoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(uploadsDir, 'photos'));
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `photo-${uniqueSuffix}${ext}`);
  }
});

const documentStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(uploadsDir, 'documents'));
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `doc-${uniqueSuffix}${ext}`);
  }
});

const photoFileFilter = (_req: express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
  }
};

const documentFileFilter = (_req: express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images (JPEG, PNG, GIF, WebP) and PDF files are allowed.'));
  }
};

const uploadPhoto = multer({
  storage: photoStorage,
  fileFilter: photoFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

const uploadDocument = multer({
  storage: documentStorage,
  fileFilter: documentFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Multer config for spreadsheet uploads (in memory)
const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req: express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only .xlsx, .xls, and .csv files are allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Fix timezone handling: parse TIMESTAMP WITHOUT TIME ZONE as UTC
// Neon DB stores UTC times in TIMESTAMP columns via CURRENT_TIMESTAMP.
// The pg driver defaults to interpreting these as local time (wrong on non-UTC servers).
// By appending '+00' we ensure they're correctly treated as UTC.
// Frontend then converts to store timezone via toLocaleString({ timeZone }).
// See TimezoneService for centralized timezone logic.
const TIMESTAMP_OID = 1114; // TIMESTAMP WITHOUT TIME ZONE
const TIMESTAMPTZ_OID = 1184; // TIMESTAMP WITH TIME ZONE
types.setTypeParser(TIMESTAMP_OID, (val: string) => val ? new Date(val + '+00') : null);
types.setTypeParser(TIMESTAMPTZ_OID, (val: string) => val ? new Date(val) : null);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
});

// Test database connection and ensure schema is up to date
pool.query('SELECT 1').then(async () => {
  console.log('✓ Database connected successfully');

  // Self-healing: ensure critical columns exist (fixes broken migration history)
  try {
    const cols = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'business_entities' AND column_name = 'subscription_type'
    `);
    if (cols.rows.length === 0) {
      console.log('⚠ Missing schema columns detected. Applying fixes...');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Migration 038 - pricing_config
        await client.query(`
          CREATE TABLE IF NOT EXISTS pricing_config (
            config_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            config_key VARCHAR(100) UNIQUE NOT NULL,
            config_value DECIMAL(12, 2) NOT NULL,
            description TEXT,
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);
        await client.query(`
          INSERT INTO pricing_config (config_key, config_value, description) VALUES
            ('price_per_store', 5000.00, 'Monthly price per store in INR'),
            ('included_employees_per_store', 5, 'Number of employees included per store'),
            ('price_per_extra_employee', 500.00, 'Monthly price per additional employee in INR'),
            ('trial_days', 14, 'Number of free trial days')
          ON CONFLICT (config_key) DO NOTHING
        `);
        // Migration 039 - tenant approval
        await client.query(`
          ALTER TABLE business_entities
          ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS approved_by UUID,
          ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
          ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS rejected_by UUID
        `);
        // Migration 040 - subscription choice
        await client.query(`
          ALTER TABLE business_entities
          ADD COLUMN IF NOT EXISTS subscription_type VARCHAR(50) DEFAULT 'free_trial',
          ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP,
          ADD COLUMN IF NOT EXISTS planned_stores INTEGER DEFAULT 1,
          ADD COLUMN IF NOT EXISTS planned_employees INTEGER DEFAULT 5
        `);
        // Migration 041 - seat capacity
        await client.query(`
          ALTER TABLE business_entities
          ADD COLUMN IF NOT EXISTS planned_seat_capacity INTEGER DEFAULT 0
        `);
        // Migration 042 - registration pricing
        await client.query(`
          ALTER TABLE business_entities
          ADD COLUMN IF NOT EXISTS registration_pricing JSONB
        `);
        // Migration 043 - rewards system v2
        await client.query(`
          ALTER TABLE loyalty_settings
          ADD COLUMN IF NOT EXISTS points_per_visit INTEGER DEFAULT 10,
          ADD COLUMN IF NOT EXISTS earn_mode VARCHAR(20) DEFAULT 'per_visit',
          ADD COLUMN IF NOT EXISTS reminder_interval_days INTEGER DEFAULT 25,
          ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT FALSE,
          ADD COLUMN IF NOT EXISTS reminder_message_template TEXT
        `);
        await client.query(`
          ALTER TABLE client_profiles
          ADD COLUMN IF NOT EXISTS last_reminder_sent_at TIMESTAMP
        `);
        await client.query('COMMIT');
        console.log('✓ Schema fixes applied successfully');
      } catch (schemaErr: any) {
        await client.query('ROLLBACK');
        console.error('✗ Schema fix failed:', schemaErr.message);
      } finally {
        client.release();
      }
    }
  } catch (checkErr: any) {
    console.error('Schema check error:', checkErr.message);
  }

  // Self-healing: ensure rewards columns exist (migration 043)
  try {
    const rewardsCols = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'loyalty_settings' AND column_name = 'points_per_visit'
    `);
    if (rewardsCols.rows.length === 0) {
      console.log('⚠ Missing rewards columns detected. Applying fixes...');
      await pool.query(`
        ALTER TABLE loyalty_settings
        ADD COLUMN IF NOT EXISTS points_per_visit INTEGER DEFAULT 10,
        ADD COLUMN IF NOT EXISTS earn_mode VARCHAR(20) DEFAULT 'per_visit',
        ADD COLUMN IF NOT EXISTS reminder_interval_days INTEGER DEFAULT 25,
        ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS reminder_message_template TEXT
      `);
      await pool.query(`
        ALTER TABLE client_profiles
        ADD COLUMN IF NOT EXISTS last_reminder_sent_at TIMESTAMP
      `);
      console.log('✓ Rewards schema fixes applied');
    }
  } catch (rewardsErr: any) {
    console.error('Rewards schema check error:', rewardsErr.message);
  }

  // Self-healing: ensure support_tickets table exists (migration 044)
  try {
    const ticketsTable = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_name = 'support_tickets'
    `);
    if (ticketsTable.rows.length === 0) {
      console.log('⚠ Missing support_tickets table detected. Creating...');
      await pool.query(`
        CREATE TABLE IF NOT EXISTS support_tickets (
          ticket_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          business_id UUID NOT NULL,
          created_by_user_id UUID NOT NULL,
          subject VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          priority VARCHAR(20) DEFAULT 'medium',
          status VARCHAR(20) DEFAULT 'open',
          category VARCHAR(50),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          resolved_at TIMESTAMP WITH TIME ZONE,
          closed_at TIMESTAMP WITH TIME ZONE,
          last_reply_at TIMESTAMP WITH TIME ZONE,
          last_reply_by VARCHAR(50)
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS support_ticket_replies (
          reply_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          ticket_id UUID NOT NULL REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
          user_id UUID NOT NULL,
          message TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_business_id ON support_tickets(business_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON support_tickets(created_at DESC)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_ticket_replies_ticket_id ON support_ticket_replies(ticket_id)`);
      console.log('✓ Support tickets schema created');
    }

    // Self-healing: ensure ticket enhancement columns exist (migration 045)
    const ticketTypeCols = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'support_tickets' AND column_name = 'ticket_type'
    `);
    if (ticketTypeCols.rows.length === 0) {
      console.log('⚠ Missing ticket enhancement columns. Adding...');
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS ticket_number SERIAL`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS ticket_type VARCHAR(50) DEFAULT 'question'`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_name VARCHAR(200)`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_email VARCHAR(200)`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS requester_phone VARCHAR(20)`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID`);
      await pool.query(`ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE support_ticket_replies ADD COLUMN IF NOT EXISTS is_internal_note BOOLEAN DEFAULT FALSE`);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS support_ticket_attachments (
          attachment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          ticket_id UUID NOT NULL REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
          reply_id UUID REFERENCES support_ticket_replies(reply_id) ON DELETE SET NULL,
          file_name VARCHAR(500) NOT NULL,
          file_url TEXT NOT NULL,
          file_type VARCHAR(100),
          file_size INTEGER,
          uploaded_by_user_id UUID,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS support_ticket_activity (
          activity_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          ticket_id UUID NOT NULL REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
          actor_id UUID,
          actor_name VARCHAR(200),
          action VARCHAR(100) NOT NULL,
          old_value TEXT,
          new_value TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_ticket_attachments_ticket_id ON support_ticket_attachments(ticket_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_ticket_activity_ticket_id ON support_ticket_activity(ticket_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_ticket_type ON support_tickets(ticket_type)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON support_tickets(assigned_to_user_id)`);
      console.log('✓ Ticket enhancement columns and tables created');
    }
  } catch (ticketsErr: any) {
    console.error('Support tickets schema check error:', ticketsErr.message);
  }

  // Self-healing: Knowledge Base tables (migration 046)
  try {
    const kbCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'kb_categories') as exists
    `);
    if (!kbCheck.rows[0].exists) {
      console.log('⚠ Missing Knowledge Base tables. Creating...');
      await pool.query(`
        CREATE TABLE IF NOT EXISTS kb_categories (
          category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(200) NOT NULL,
          slug VARCHAR(200) NOT NULL UNIQUE,
          description TEXT,
          icon VARCHAR(50) DEFAULT 'HelpCircle',
          sort_order INT DEFAULT 0,
          is_visible BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS kb_folders (
          folder_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          category_id UUID NOT NULL REFERENCES kb_categories(category_id) ON DELETE CASCADE,
          name VARCHAR(200) NOT NULL,
          slug VARCHAR(200) NOT NULL UNIQUE,
          description TEXT,
          sort_order INT DEFAULT 0,
          is_visible BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS kb_articles (
          article_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          folder_id UUID NOT NULL REFERENCES kb_folders(folder_id) ON DELETE CASCADE,
          title VARCHAR(500) NOT NULL,
          slug VARCHAR(500) NOT NULL UNIQUE,
          content TEXT NOT NULL DEFAULT '',
          excerpt TEXT,
          author_name VARCHAR(200) DEFAULT 'SalonMate Support',
          status VARCHAR(20) DEFAULT 'draft',
          view_count INT DEFAULT 0,
          helpful_yes INT DEFAULT 0,
          helpful_no INT DEFAULT 0,
          tags TEXT[],
          video_url TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          published_at TIMESTAMPTZ
        )
      `);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_articles_folder_id ON kb_articles(folder_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_articles_status ON kb_articles(status)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_articles_slug ON kb_articles(slug)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_folders_category_id ON kb_folders(category_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_folders_slug ON kb_folders(slug)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_categories_slug ON kb_categories(slug)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_kb_articles_fts ON kb_articles USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')))`);
      console.log('✓ Knowledge Base tables created');
    }

    // Seed KB data if empty
    const kbArticleCount = await pool.query(`SELECT COUNT(*) FROM kb_articles`);
    if (parseInt(kbArticleCount.rows[0].count) === 0) {
      console.log('⚠ No KB articles found. Seeding starter content...');
      // Insert categories
      await pool.query(`
        INSERT INTO kb_categories (name, slug, description, icon, sort_order) VALUES
          ('Getting Started', 'getting-started', 'New to SalonMate? Start here to learn the basics.', 'Rocket', 0),
          ('Appointments & Scheduling', 'appointments-scheduling', 'Manage bookings, recurring appointments, and your calendar.', 'Calendar', 1),
          ('Billing & Payments', 'billing-payments', 'Understand invoicing, payment methods, and cash management.', 'CreditCard', 2),
          ('Staff & Store Management', 'staff-store-management', 'Manage employees, stores, roles, and permissions.', 'Users', 3),
          ('Loyalty & Rewards', 'loyalty-rewards', 'Set up and manage your customer loyalty program.', 'Star', 4)
        ON CONFLICT (slug) DO NOTHING
      `);
      // Insert folders
      await pool.query(`
        INSERT INTO kb_folders (category_id, name, slug, description, sort_order) VALUES
          ((SELECT category_id FROM kb_categories WHERE slug = 'getting-started'), 'Quick Start Guide', 'quick-start-guide', 'Essential steps to get up and running', 0),
          ((SELECT category_id FROM kb_categories WHERE slug = 'getting-started'), 'Account Setup', 'account-setup', 'Configure your account and profile', 1),
          ((SELECT category_id FROM kb_categories WHERE slug = 'appointments-scheduling'), 'Managing Appointments', 'managing-appointments', 'Create, edit, and track appointments', 0),
          ((SELECT category_id FROM kb_categories WHERE slug = 'appointments-scheduling'), 'Recurring Appointments', 'recurring-appointments', 'Set up and manage recurring bookings', 1),
          ((SELECT category_id FROM kb_categories WHERE slug = 'billing-payments'), 'Payment Methods', 'payment-methods', 'Supported payment types and configuration', 0),
          ((SELECT category_id FROM kb_categories WHERE slug = 'billing-payments'), 'Cash Management', 'cash-management', 'Track cash flow, advances, and daily operations', 1),
          ((SELECT category_id FROM kb_categories WHERE slug = 'staff-store-management'), 'Staff Roles & Permissions', 'staff-roles-permissions', 'Understand user roles and what they can do', 0),
          ((SELECT category_id FROM kb_categories WHERE slug = 'loyalty-rewards'), 'Setting Up Rewards', 'setting-up-rewards', 'Configure your loyalty program', 0)
        ON CONFLICT (slug) DO NOTHING
      `);
      // Insert a welcome article
      await pool.query(`
        INSERT INTO kb_articles (folder_id, title, slug, content, excerpt, status, tags, published_at) VALUES
        (
          (SELECT folder_id FROM kb_folders WHERE slug = 'quick-start-guide'),
          'Welcome to SalonMate',
          'welcome-to-salonmate',
          '## Welcome to SalonMate!\n\nSalonMate is an all-in-one salon management platform.\n\n### What you can do:\n- **Manage Appointments** — Book, reschedule, and track visits\n- **Track Staff** — Clock-in/out, roles, and locations\n- **Handle Payments** — Multiple payment methods and cash flow\n- **Loyalty Program** — Reward regular customers\n- **Store Operations** — Open/close stores, manage daily ops\n\nBrowse our help center to learn more!',
          'Get started with SalonMate — your all-in-one salon management platform.',
          'published',
          ARRAY['getting-started', 'welcome'],
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (slug) DO NOTHING
      `);
      console.log('✓ Knowledge Base seed data inserted');
    }
  } catch (kbErr: any) {
    console.error('Knowledge Base schema check error:', kbErr.message);
  }

  // Self-healing: Website Content tables (migration 078)
  try {
    const wcCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'website_pricing_plans') as exists
    `);
    if (!wcCheck.rows[0].exists) {
      console.log('⚠ Missing Website Content tables. Creating...');
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_pricing_plans (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(100) NOT NULL,
          slug VARCHAR(100) UNIQUE NOT NULL,
          monthly_price INTEGER NOT NULL,
          staff_limit VARCHAR(50) NOT NULL,
          description TEXT,
          features JSONB NOT NULL DEFAULT '[]',
          is_highlighted BOOLEAN DEFAULT FALSE,
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_pricing_comparison (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          category VARCHAR(100) NOT NULL,
          feature_name VARCHAR(200) NOT NULL,
          starter_value VARCHAR(50) NOT NULL DEFAULT 'false',
          professional_value VARCHAR(50) NOT NULL DEFAULT 'false',
          enterprise_value VARCHAR(50) NOT NULL DEFAULT 'false',
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_addons (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(200) NOT NULL,
          price_label VARCHAR(100) NOT NULL,
          description TEXT,
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_faqs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          page VARCHAR(20) NOT NULL DEFAULT 'pricing',
          question TEXT NOT NULL,
          answer TEXT NOT NULL,
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_features (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          feature_id VARCHAR(100) UNIQUE NOT NULL,
          label VARCHAR(200) NOT NULL,
          icon VARCHAR(50) NOT NULL,
          category VARCHAR(100) NOT NULL,
          short_desc TEXT,
          headline TEXT,
          description TEXT,
          highlights JSONB NOT NULL DEFAULT '[]',
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS website_settings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          setting_key VARCHAR(100) UNIQUE NOT NULL,
          setting_value JSONB NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log('✓ Website Content tables created');
    }

    // Seed website content if empty
    const planCount = await pool.query(`SELECT COUNT(*) FROM website_pricing_plans`);
    if (parseInt(planCount.rows[0].count) === 0) {
      console.log('⚠ No website pricing plans found. Seeding...');
      await pool.query(`
        INSERT INTO website_pricing_plans (name, slug, monthly_price, staff_limit, description, features, is_highlighted, sort_order) VALUES
        ('Start', 'start', 749, 'Unlimited Users', 'Individuals and small teams', '["1 Register SimplePOS", "1 Branch", "Unlimited Users", "Unlimited POS Transactions", "Inventory Management", "Sales Management", "Customer Management", "Vendor Management", "Reports and Dashboards", "SMS and WhatsApp Support", "Counter Billing Apps: Windows, iOS, Android", "Offline Billing and Data Sync", "Track Expenses", "GST Reports and Filing", "Cloud-Based Data Backup & Recovery", "Till Opening and Closing Management", "Pocket Mobile App for Owners and Managers", "Item/SKU Up to 2000", "Email and WhatsApp Chat Support"]', false, 1),
        ('Grow', 'grow', 1499, 'Unlimited Users', 'Growing businesses', '["Everything in Start", "Appointments & Scheduling", "eBill on SMS and WhatsApp", "Wallet / Prepaid Card and Advances", "Job Card and KOT", "Offer Management", "Notifications Day Summary on WhatsApp", "Attendance Management", "Services Package Management", "Membership Management", "Membership Wallet Management", "Track Employee Sales and Incentives", "Stock Management", "Coupon Management", "Birthday/Anniversary Notifications", "Customer Document and Photo Management", "Services and Product Reminder Notifications", "Text SMS and WhatsApp Marketing", "Feedback and Review Management", "Customer Behavior Marketing", "Item/SKU Up to 7000", "Barcode Printing", "Users Rights Management", "Telephone and Priority Support"]', true, 2),
        ('Expand', 'expand', 2499, 'Unlimited Users', 'Advanced companies', '["Everything in Start and Grow", "Loyalty Point Program Management", "Control Negative Feedback", "Manage Google 5-Star Ratings Review", "Customer Refer-a-Friend Management", "Online Booking Management", "Lead Management", "Digital Catalog and QR", "Centralized Custom Dashboard", "Centralized Customer Database", "Centralized Package and Membership Wallet", "Multi-Store Inventory", "Multi-Store Transfer Employee", "Bill of Materials - Consumption", "Gift Card Management", "Employee Payout Management", "Item/SKU Up to 10,000", "Centralized Item Price Management", "Export for Tally", "Dedicated Account Manager Support"]', false, 3),
        ('Enterprise', 'enterprise', 0, 'Unlimited Users', 'For large volume and growing business', '["Everything in Start, Grow, and Expand", "Item/SKU Up to 20,000", "Customized Solution", "White Label", "Automated Tally Integration", "ZohoBooks Integration", "SAP ECC Integration", "SAP Business One Integration", "SAP S/4 HANA Integration", "Microsoft Dynamics AX Integration", "Microsoft Dynamics NAV Integration", "E-Invoicing Integration", "ClearTax Integration", "Order Management"]', false, 4)
        ON CONFLICT (slug) DO NOTHING
      `);
      await pool.query(`
        INSERT INTO website_pricing_comparison (category, feature_name, starter_value, professional_value, enterprise_value, sort_order) VALUES
        ('Scheduling', 'Calendar & Scheduling', 'true', 'true', 'true', 1),
        ('Scheduling', 'Online Booking', 'false', 'true', 'true', 2),
        ('Scheduling', 'Express Booking', 'false', 'true', 'true', 3),
        ('Scheduling', 'Automated Reminders', 'true', 'true', 'true', 4),
        ('Scheduling', 'Mobile App Access', 'true', 'true', 'true', 5),
        ('Payments', 'Point of Sale', 'true', 'true', 'true', 6),
        ('Payments', 'Card-on-File', 'false', 'true', 'true', 7),
        ('Payments', 'Self-Checkout', 'false', 'true', 'true', 8),
        ('Payments', 'Gift Cards', 'false', 'true', 'true', 9),
        ('Client Management', 'Client Profiles', 'true', 'true', 'true', 10),
        ('Client Management', 'Forms & Charting', 'false', 'true', 'true', 11),
        ('Client Management', 'Memberships & Packages', 'false', 'true', 'true', 12),
        ('Client Management', 'Loyalty Program', 'false', 'true', 'true', 13),
        ('Marketing', 'Campaigns', 'false', 'true', 'true', 14),
        ('Marketing', 'Automated Flows', 'false', 'true', 'true', 15),
        ('Marketing', 'Offers & Discounts', 'true', 'true', 'true', 16),
        ('Marketing', 'Virtual Waiting Room', 'false', 'true', 'true', 17),
        ('Management', 'Staff Management', 'Up to 4', 'Up to 10', 'Unlimited', 18),
        ('Management', 'Reporting', 'Basic', 'Advanced', 'Advanced', 19),
        ('Management', 'Inventory Management', 'false', 'true', 'true', 20),
        ('Management', 'Multi-Location', 'false', 'false', 'true', 21),
        ('Management', 'Payroll Processing', 'false', 'false', 'true', 22),
        ('Support', 'Email Support', 'true', 'true', 'true', 23),
        ('Support', 'Priority Support', 'false', 'true', 'true', 24),
        ('Support', 'Dedicated Account Manager', 'false', 'false', 'true', 25)
      `);
      await pool.query(`
        INSERT INTO website_addons (name, price_label, description, sort_order) VALUES
        ('SMS Pack (5,000 credits)', '₹999/mo', 'Additional SMS credits for reminders and campaigns', 1),
        ('Extra Location', '₹1,999/mo', 'Add another salon location to your account', 2),
        ('WhatsApp Integration', '₹1,499/mo', 'Send booking confirmations and reminders via WhatsApp', 3),
        ('Advanced Analytics', '₹799/mo', 'Deep insights with custom dashboards and export', 4)
      `);
      await pool.query(`
        INSERT INTO website_faqs (page, question, answer, sort_order) VALUES
        ('pricing', 'Can I change plans later?', 'Yes! You can upgrade or downgrade your plan at any time. When upgrading, you''ll get immediate access to new features. When downgrading, the change takes effect at the start of your next billing cycle.', 1),
        ('pricing', 'Is there a free trial?', 'Yes, all plans come with a 14-day free trial. No credit card required to start. You''ll have full access to all features in your chosen plan during the trial period.', 2),
        ('pricing', 'What payment methods do you accept?', 'We accept all major credit and debit cards, UPI, net banking, and wallet payments. For annual plans, we also support bank transfers.', 3),
        ('pricing', 'Are there any setup fees?', 'No, there are no setup fees or hidden charges. You only pay for your chosen plan and any optional add-ons.', 4),
        ('pricing', 'Can I cancel anytime?', 'Absolutely. There are no long-term contracts. You can cancel your subscription at any time, and you''ll continue to have access until the end of your current billing period.', 5),
        ('pricing', 'Do you offer discounts for annual billing?', 'Yes! When you choose annual billing, you save 20% compared to monthly billing. That''s like getting over 2 months free.', 6)
      `);
      await pool.query(`
        INSERT INTO website_features (feature_id, label, icon, category, short_desc, headline, description, highlights, sort_order) VALUES
        ('calendar-scheduling', 'Calendar & Scheduling', 'Calendar', 'Scheduling & Payments', 'Single-screen calendar & checkout', 'Your Entire Day, One Beautiful Screen', 'Manage your entire appointment book from a single, intuitive calendar view. Drag-and-drop scheduling, automated confirmations, reminders, and cancellation notifications via email and text keep your day running smoothly.', '["Drag-and-drop appointment scheduling", "Automated email & SMS confirmations", "Smart reminders reduce no-shows by up to 40%", "Cancellation notifications sent instantly", "Color-coded by service type and stylist", "Real-time availability updates across all channels"]', 1),
        ('payments-pos', 'Payments & POS', 'CreditCard', 'Scheduling & Payments', 'Contactless checkout & card-on-file', 'Faster Checkout, Happier Clients', 'Accept payments seamlessly with card-on-file, contactless checkout, and self-checkout via text.', '["Card-on-file for instant repeat payments", "Contactless tap-to-pay support", "Self-checkout via text message link", "Clients tip and sign on their own device", "Automatic receipt generation and emailing", "Support for split payments and gift cards"]', 2),
        ('online-booking', 'Online Booking', 'Globe', 'Scheduling & Payments', 'No-account booking from your website', 'Book 24/7, No Account Required', 'Let clients book directly from your website without creating an account.', '["No-account-needed booking experience", "Embed directly on your website", "Auto-collect deposits or full payments", "Sell gift cards & memberships online", "Real-time availability sync", "Custom booking rules per service"]', 3),
        ('express-booking', 'Express Booking', 'Zap', 'Scheduling & Payments', 'Pre-arrival client onboarding via text', 'New Clients Ready Before They Arrive', 'Text a link to new clients to complete their details before they walk in.', '["One-tap text link to onboard new clients", "Collect credit card before arrival", "Digital policy acceptance and signatures", "Photo uploads for consultation prep", "Pre-filled profiles save front-desk time"]', 4),
        ('mobile-apps', 'Mobile Apps', 'Smartphone', 'Scheduling & Payments', 'Run your salon from your phone', 'Your Salon in Your Pocket', 'Manage schedules, update staff availability, complete checkouts, and run reports from your phone.', '["Full schedule management on mobile", "Complete checkouts from anywhere", "Push notifications for new bookings", "Staff schedule updates in real-time", "Run reports and view dashboards"]', 5),
        ('client-management', 'Client Management', 'Users', 'Client Relationships', 'Complete client profiles & history', 'Know Every Client Like a Regular', 'Securely store client details, sales history, payment methods, and purchase history.', '["Detailed client profiles with photos", "Complete service and purchase history", "Color formulas and treatment notes", "Birthday and anniversary tracking", "Allergy and sensitivity alerts", "Secure payment method storage"]', 6),
        ('call-text-chat', 'Call / Text / Chat', 'MessageSquare', 'Client Relationships', 'Real-time SMS & in-app messaging', 'Stay Connected, Build Loyalty', 'Real-time SMS messaging, appointment reminders, media sharing, and desktop-to-mobile chat.', '["Two-way SMS messaging with clients", "Share photos and media in-chat", "Desktop and mobile chat sync", "Automated appointment reminders", "Quick-reply templates for common questions"]', 7),
        ('memberships-packages', 'Memberships & Packages', 'Package', 'Client Relationships', 'Recurring revenue with flexible plans', 'Predictable Revenue, Loyal Clients', 'Build recurring revenue with flexible memberships and service packages.', '["Flexible membership tiers and pricing", "Auto-applied member discounts at checkout", "Recurring billing with smart retry", "Service packages with visit tracking", "Member-only booking perks", "Churn analytics and retention tools"]', 8),
        ('forms-charting', 'Forms & Charting', 'FileText', 'Client Relationships', 'Custom intake forms & visual charting', 'Capture Every Detail, Every Visit', 'Create customizable intake forms, track client responses, and collect digital signatures.', '["Customizable digital intake forms", "Visual charting with body templates", "Photo uploads and image annotations", "Digital signature collection", "Form responses linked to client profiles", "Automatic form reminders before visits"]', 9),
        ('gift-cards', 'Gift Cards', 'Gift', 'Client Relationships', 'Branded digital gift cards', 'Turn Clients Into Gift-Givers', 'Sell branded digital gift cards with custom amounts directly on your website.', '["Branded digital gift cards", "Custom amounts and designs", "Sell directly from your website", "Automatic balance tracking", "Email delivery with custom messages"]', 10),
        ('automated-flows', 'Automated Flows', 'RefreshCw', 'Marketing & Automation', 'Trigger-based email & text sequences', 'Set It and Forget It Marketing', 'Trigger curated emails and texts on bookings, form submissions, sales, and key events.', '["Event-triggered email and SMS sequences", "Conditional logic and branching", "Timing delays and scheduling", "Goal tracking and conversion metrics", "Pre-built templates for common flows", "A/B testing for message optimization"]', 11),
        ('campaigns', 'Campaigns', 'Megaphone', 'Marketing & Automation', 'Drag-and-drop email builder', 'Beautiful Emails in Minutes', 'Build stunning announcement emails and newsletters with a drag-and-drop builder.', '["Drag-and-drop email builder", "Custom audience segmentation", "Pre-designed templates for salons", "Open and click tracking analytics", "Schedule campaigns in advance"]', 12),
        ('offers-discounts', 'Offers & Discounts', 'Tag', 'Marketing & Automation', 'Smart discounts & promotions', 'The Right Offer at the Right Time', 'Auto-apply exclusive discounts for members at checkout and create targeted promotional offers.', '["Auto-applied member-exclusive discounts", "Time-limited promotional offers", "Targeted win-back campaigns", "Slow-day booking incentives", "Discount usage tracking and ROI"]', 13),
        ('virtual-waiting-room', 'Virtual Waiting Room', 'Clock', 'Marketing & Automation', 'Digital check-in & wait time updates', 'No More Crowded Lobbies', 'Digital check-in with real-time wait time updates and walk-in queue management.', '["Digital check-in via phone or tablet", "Real-time wait time estimates", "Walk-in queue management", "Text notification when ready", "Reduce lobby crowding"]', 14),
        ('retail-inventory', 'Retail & Inventory', 'ShoppingBag', 'Management', 'Real-time inventory tracking', 'Never Miss a Sale', 'Real-time inventory tracking with easy reorder points to maximize retail sales.', '["Real-time stock level tracking", "Low-stock alerts and auto-reorder points", "Product performance analytics", "Barcode scanning for quick checkout", "Supplier management and purchase orders"]', 15),
        ('staff-management', 'Staff Management', 'UserCog', 'Management', 'Schedules, permissions & performance', 'Empower Your Team', 'Manage staff schedules, set granular permissions, track performance, and configure commission structures.', '["Flexible staff scheduling", "Role-based permissions and access control", "Performance tracking and goals", "Commission and tip management", "Time clock with attendance tracking", "Staff profile pages for online booking"]', 16),
        ('reporting', 'Reporting', 'BarChart3', 'Management', 'Comprehensive business analytics', 'Data-Driven Decisions', 'Detailed reports on staff performance, sales, payments, and inventory.', '["Staff performance and productivity reports", "Sales and revenue analytics", "Payment and tip breakdowns", "Pre-booking and retention rates", "Average ticket value tracking", "Revenue forecasting and trends"]', 17),
        ('multi-location', 'Multi-Location', 'Building2', 'Management', 'Manage all locations from one dashboard', 'Scale Without the Chaos', 'Manage multiple salon locations from a single dashboard with consolidated reporting.', '["Unified dashboard for all locations", "Consolidated reporting and analytics", "Standardized services and pricing", "Per-location staff and schedule management", "Cross-location client profiles"]', 18),
        ('payroll-processing', 'Payroll Processing', 'DollarSign', 'Management', 'Integrated full-service payroll', 'Payroll in Minutes, Not Hours', 'Integrated full-service payroll that pulls directly from your commission and time tracking data.', '["Full-service payroll processing", "Auto-calculated commissions and tips", "Direct deposit support", "Tax filing and compliance", "Payroll reports and history"]', 19)
        ON CONFLICT (feature_id) DO NOTHING
      `);
      await pool.query(`
        INSERT INTO website_settings (setting_key, setting_value, description) VALUES
        ('annual_discount_percent', '20', 'Annual billing discount percentage'),
        ('pricing_hero_title', '"Simple, Transparent Pricing"', 'Pricing page hero title'),
        ('pricing_hero_subtitle', '"Choose the plan that fits your salon. No hidden fees, no surprises. Start free for 14 days."', 'Pricing page hero subtitle'),
        ('pricing_cta_title', '"Start Your Free Trial"', 'Pricing page CTA title'),
        ('pricing_cta_subtitle', '"14 days free. No credit card required. Cancel anytime."', 'Pricing page CTA subtitle'),
        ('features_hero_title', '"Everything You Need to Run Your Salon"', 'Features page hero title'),
        ('features_hero_subtitle', '"Powerful tools designed specifically for salons, spas, and barbershops. Click any feature to learn more."', 'Features page hero subtitle')
        ON CONFLICT (setting_key) DO NOTHING
      `);
      console.log('✓ Website content seeded');
    }
  } catch (wcErr: any) {
    console.error('Website Content schema check error:', wcErr.message);
  }

  // Self-healing: 4-tier pricing expand_value column (migration 080)
  try {
    const evCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'website_pricing_comparison' AND column_name = 'expand_value') as exists
    `);
    if (!evCheck.rows[0].exists) {
      console.log('⚠ Missing expand_value column. Adding...');
      await pool.query(`ALTER TABLE website_pricing_comparison ADD COLUMN IF NOT EXISTS expand_value VARCHAR(50) NOT NULL DEFAULT 'false'`);
      console.log('✓ expand_value column added');
    }
  } catch (evErr: any) {
    console.error('expand_value column check error:', evErr.message);
  }

  // Self-healing: Subscription plan columns (migration 079)
  try {
    const spCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'business_entities' AND column_name = 'subscription_plan') as exists
    `);
    if (!spCheck.rows[0].exists) {
      console.log('⚠ Missing subscription_plan columns. Adding...');
      await pool.query(`
        ALTER TABLE business_entities
        ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(50) DEFAULT 'starter',
        ADD COLUMN IF NOT EXISTS custom_monthly_price INTEGER,
        ADD COLUMN IF NOT EXISTS custom_price_reason TEXT,
        ADD COLUMN IF NOT EXISTS custom_price_set_by UUID,
        ADD COLUMN IF NOT EXISTS custom_price_expires_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS plan_changed_at TIMESTAMP
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS plan_change_history (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          business_id UUID NOT NULL REFERENCES business_entities(business_id),
          old_plan VARCHAR(50),
          new_plan VARCHAR(50),
          old_price INTEGER,
          new_price INTEGER,
          custom_price INTEGER,
          changed_by UUID,
          changed_by_role VARCHAR(20) NOT NULL DEFAULT 'superadmin',
          reason TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_plan_change_history_business ON plan_change_history(business_id, created_at DESC)`);
      console.log('✓ Subscription plan columns and history table created');
    }
  } catch (spErr: any) {
    console.error('Subscription plan schema check error:', spErr.message);
  }

  // Self-healing: Campaign templates (migration 083)
  try {
    const ctCheck = await pool.query(`SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'campaign_templates') as exists`);
    if (!ctCheck.rows[0].exists) {
      console.log('⚠ Missing campaign tables. Creating...');
      await pool.query(`CREATE TABLE IF NOT EXISTS campaign_templates (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), business_id UUID, template_name VARCHAR(200) NOT NULL, campaign_type VARCHAR(50) NOT NULL, channel VARCHAR(50) DEFAULT 'sms', subject TEXT, message_content TEXT NOT NULL, cta_text VARCHAR(100), cta_link VARCHAR(500), image_url TEXT, is_system BOOLEAN DEFAULT FALSE, sort_order INTEGER DEFAULT 0, is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS festival_library (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), festival_name VARCHAR(200) NOT NULL, month INTEGER, day INTEGER, region VARCHAR(50) DEFAULT 'india', default_message TEXT, default_discount INTEGER DEFAULT 20, default_services TEXT, image_url TEXT, is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
      console.log('✓ Campaign tables created');
    }
    // Seed templates if empty
    const tmplCount = await pool.query(`SELECT COUNT(*) FROM campaign_templates`);
    if (parseInt(tmplCount.rows[0].count) === 0) {
      await pool.query(`INSERT INTO campaign_templates (template_name, campaign_type, channel, message_content, cta_text, is_system, sort_order) VALUES ('Rewards Reminder', 'rewards_reminder', 'sms', 'Hi {Customer Name}, you have {Reward Points} reward points at {Business Name}. Visit before {Offer Expiry Date} to redeem. Call {Phone Number}.', 'Book Now', true, 1), ('Festival Offer', 'festival_offer', 'sms', 'Celebrate {Festival Name} with {Business Name}! {Discount Value}% off on {Eligible Services} until {Offer Expiry Date}.', 'Book Now', true, 2), ('Discount Campaign', 'discount_promotion', 'sms', 'Special from {Business Name}! {Discount Value}% off on {Service Name} until {Offer Expiry Date}. Book now.', 'Claim Offer', true, 3), ('Service Due Reminder', 'service_due', 'sms', 'Hi {Customer Name}, time for your next {Service Name} at {Business Name}. Book before {Offer Expiry Date}.', 'Book Now', true, 4), ('Inactive Re-engagement', 'inactive_reengagement', 'sms', 'We miss you at {Business Name}! Enjoy {Offer Details}. Valid until {Offer Expiry Date}.', 'Come Back', true, 5), ('Birthday Wishes', 'birthday_anniversary', 'sms', 'Happy Birthday {Customer Name}! {Discount Value}% off at {Business Name}. Valid until {Offer Expiry Date}.', 'Book Now', true, 6), ('New Service Launch', 'new_service', 'sms', 'New at {Business Name}! Try {Service Name} — {Discount Value}% introductory discount.', 'Try Now', true, 7), ('Referral Campaign', 'referral', 'sms', 'Love {Business Name}? Refer a friend — both get {Discount Value}% off. Valid until {Offer Expiry Date}.', 'Refer Now', true, 8) ON CONFLICT DO NOTHING`);
      console.log('✓ Campaign templates seeded');
    }
  } catch (ctErr: any) {
    console.error('Campaign tables check error:', ctErr.message);
  }

  // Self-healing: Cross-midnight support columns (migration 081)
  try {
    const cmCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'service_history' AND column_name = 'business_date') as exists
    `);
    if (!cmCheck.rows[0].exists) {
      console.log('⚠ Missing cross-midnight columns. Adding...');
      await pool.query(`ALTER TABLE stores ADD COLUMN IF NOT EXISTS close_day_offset INTEGER DEFAULT 0`);
      await pool.query(`ALTER TABLE service_history ADD COLUMN IF NOT EXISTS business_date DATE`);
      await pool.query(`ALTER TABLE employee_clock_records ADD COLUMN IF NOT EXISTS session_operation_date DATE`);
      await pool.query(`ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS scheduled_close_at TIMESTAMPTZ`);
      await pool.query(`ALTER TABLE store_daily_operations ADD COLUMN IF NOT EXISTS closes_next_day BOOLEAN DEFAULT FALSE`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_service_history_business_date ON service_history(business_date)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_clock_records_session_op_date ON employee_clock_records(session_operation_date)`);
      console.log('✓ Cross-midnight columns added');
      // Backfill in background (non-blocking)
      // Step 1: Set business_date from matching store session (cross-midnight aware)
      pool.query(`
        UPDATE service_history sh
        SET business_date = sdo.operation_date
        FROM store_daily_operations sdo
        WHERE sh.store_id = sdo.store_id
          AND sh.business_date IS NULL
          AND sh.end_time IS NOT NULL
          AND sdo.opened_at IS NOT NULL
          AND sh.end_time >= sdo.opened_at
          AND (sdo.closed_at IS NULL OR sh.end_time <= sdo.closed_at)
      `).then(() => {
        // Step 2: Fallback for records with no matching session
        return pool.query(`UPDATE service_history SET business_date = DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') WHERE business_date IS NULL AND end_time IS NOT NULL`);
      }).then(() => console.log('✓ Backfilled service_history.business_date')).catch(() => {});
      pool.query(`UPDATE employee_clock_records SET session_operation_date = clock_date WHERE session_operation_date IS NULL AND clock_date IS NOT NULL`).then(() => console.log('✓ Backfilled clock_records.session_operation_date')).catch(() => {});
    }
  } catch (cmErr: any) {
    console.error('Cross-midnight schema check error:', cmErr.message);
  }
}).catch((err) => {
  console.error('✗ Database connection failed:', err.message);
});

// Initialize services
const commissionService = new CommissionService(pool);
const notificationService = new NotificationService(pool);
const recurringService = new RecurringAppointmentService(pool);
const locationTrackingService = new LocationTrackingService(pool);
const storeClosingService = new StoreClosingService(pool, notificationService);
const loyaltyReminderService = new LoyaltyReminderService(pool, notificationService);
const authService = new AuthService(pool);
const emailService = new EmailService();
const passcodeService = new PasscodeService(pool);
const deviceService = new DeviceService(pool);
const timezoneService = new TimezoneService(pool);

import { FiscalPeriodService } from './services/fiscalPeriodService.js';
const fiscalPeriodService = new FiscalPeriodService(pool);

const isValidUUID = (str: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

const resolveStaffId = async (actorId?: string | null): Promise<string | null> => {
  if (!actorId || !isValidUUID(actorId)) {
    return null;
  }

  const byStaffId = await pool.query(
    'SELECT staff_id FROM staff WHERE staff_id = $1 LIMIT 1',
    [actorId]
  );
  if (byStaffId.rows.length > 0) {
    return byStaffId.rows[0].staff_id;
  }

  const byUserId = await pool.query(
    `SELECT staff_id
     FROM staff
     WHERE user_id = $1
     ORDER BY CASE WHEN status = 'active' THEN 1 ELSE 0 END DESC, created_at DESC
     LIMIT 1`,
    [actorId]
  );
  if (byUserId.rows.length > 0) {
    return byUserId.rows[0].staff_id;
  }

  return null;
};

const validateBusinessId = async (businessId: string, res: express.Response): Promise<boolean> => {
  const result = await pool.query(
    'SELECT business_id, status FROM business_entities WHERE business_id = $1',
    [businessId]
  );
  if (result.rows.length === 0) {
    res.status(400).json({ error: 'Invalid businessId' });
    return false;
  }
  if (result.rows[0].status === 'suspended') {
    res.status(403).json({ error: 'BUSINESS_SUSPENDED', message: 'Business account is suspended' });
    return false;
  }
  return true;
};

// ============================================================================
// HELPER: Resolve staff member's current assigned store
// ============================================================================
// Store closure check — returns true if the store is closed for the given business date
// Used to block financial operations after store closure
// ============================================================================
async function isStoreClosed(storeId: string): Promise<{ closed: boolean; operationDate?: string }> {
  try {
    // Get the most recent operation for this store
    const result = await pool.query(`
      SELECT operation_date, status, closed_at
      FROM store_daily_operations
      WHERE store_id = $1
      ORDER BY operation_date DESC
      LIMIT 1
    `, [storeId]);
    if (result.rows.length === 0) return { closed: false };
    const row = result.rows[0];
    if (row.status === 'closed' && row.closed_at) {
      return { closed: true, operationDate: row.operation_date };
    }
    return { closed: false };
  } catch {
    return { closed: false }; // Fail open to avoid blocking on DB errors
  }
}

const STORE_CLOSED_MSG = 'Store is closed for the day. Reverse store closure to perform this action.';

// After a store transfer, the frontend may still send the old storeId.
// This helper returns the staff's active primary assignment store if one exists.
// ============================================================================
async function resolveStaffStore(staffId: string, fallbackStoreId: string): Promise<string> {
  try {
    const result = await pool.query(
      `SELECT store_id FROM staff_store_assignments
       WHERE staff_id = $1 AND status = 'active' AND assignment_type = 'primary'
       ORDER BY updated_at DESC LIMIT 1`,
      [staffId]
    );
    if (result.rows.length > 0) {
      return result.rows[0].store_id;
    }
  } catch { /* fallback */ }
  return fallbackStoreId;
}

// Increment session_version to signal stale frontend sessions
async function bumpSessionVersion(userId: string): Promise<void> {
  try {
    await pool.query('UPDATE users SET session_version = COALESCE(session_version, 0) + 1 WHERE user_id = $1', [userId]);
  } catch (err) {
    console.error('Failed to bump session_version:', err);
  }
}

// Look up actual current role for a staff member from DB (not trusting frontend)
async function resolveStaffRole(staffId: string): Promise<string> {
  try {
    // Try staff table first, fall back to users table (owners may not have a staff record)
    let result = await pool.query(`
      SELECT u.user_type, s.designation, COALESCE(ssa.is_manager, false) as is_manager
      FROM staff s
      JOIN users u ON u.user_id = s.user_id
      LEFT JOIN staff_store_assignments ssa ON ssa.staff_id = s.staff_id AND ssa.status = 'active'
      WHERE s.staff_id = $1
      ORDER BY ssa.is_manager DESC NULLS LAST LIMIT 1
    `, [staffId]);
    if (result.rows.length === 0) {
      // staffId might be a user_id (owners without staff record)
      const userResult = await pool.query(`SELECT user_type, NULL as designation, false as is_manager FROM users WHERE user_id = $1`, [staffId]);
      if (userResult.rows.length > 0) result = userResult;
      else return 'Barber';
    }
    const { user_type, designation, is_manager } = result.rows[0];
    const desig = (designation || '').toLowerCase();
    if (user_type === 'owner' || desig.includes('owner')) return 'Owner';
    if (user_type === 'shop_incharge' || desig.includes('shop_incharge') || desig.includes('shopincharge') || desig.includes('incharge')) return 'Manager';
    if (user_type === 'manager' || is_manager || desig.includes('manager')) return 'Manager';
    if (user_type === 'accountant' || desig.includes('accountant')) return 'Accountant';
    if (user_type === 'receptionist' || desig.includes('receptionist')) return 'Receptionist';
    return 'Barber';
  } catch { return 'Barber'; }
}

// Helper: compute the galla (running cash) balance for a store on a given date
// This is the expected closing balance: opening + cash_in - cash_out
async function computeGallaBalance(storeId: string, operationDate: string): Promise<number> {
  try {
    const bizRow = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [storeId]);
    const businessId = bizRow.rows[0]?.business_id;
    const btz = businessId
      ? await timezoneService.getBusinessTimezone(businessId)
      : 'Asia/Kolkata';

    const [opsResult, serviceCashResult, productCashResult, cashInResult, cashOutResult, advancesResult] = await Promise.all([
      pool.query(`SELECT opening_cash FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2`, [storeId, operationDate]),
      pool.query(`
        SELECT COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL THEN COALESCE((split_payments->>'CASH')::numeric, 0)
            WHEN payment_method = 'CASH' THEN total_amount + COALESCE(tip_amount, 0)
            ELSE 0
          END
        ), 0) as total_cash
        FROM service_history
        WHERE store_id = $1 AND business_date = $2::date AND is_deleted = false
      `, [storeId, operationDate]),
      pool.query(`
        SELECT COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL THEN COALESCE((split_payments->>'CASH')::numeric, 0)
            WHEN payment_method = 'CASH' THEN total_amount
            ELSE 0
          END
        ), 0) as total_cash
        FROM product_sales
        WHERE store_id = $1 AND DATE(sale_date AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date AND status != 'voided'
      `, [storeId, operationDate, btz]),
      pool.query(`SELECT COALESCE(SUM(amount), 0) as total FROM cash_ops WHERE store_id = $1 AND type = 'IN' AND date = $2`, [storeId, operationDate]),
      pool.query(`SELECT COALESCE(SUM(amount), 0) as total FROM cash_ops WHERE store_id = $1 AND type = 'OUT' AND date = $2`, [storeId, operationDate]),
      pool.query(`
        SELECT COALESCE(SUM(cr.amount), 0) as total
        FROM cash_requests cr
        LEFT JOIN store_daily_operations sdo ON sdo.store_id = cr.store_id
          AND sdo.opened_at IS NOT NULL
          AND to_timestamp(cr.processed_at / 1000) >= sdo.opened_at
          AND (sdo.closed_at IS NULL OR to_timestamp(cr.processed_at / 1000) <= sdo.closed_at)
        WHERE cr.store_id = $1 AND cr.status = 'APPROVED'
          AND COALESCE(sdo.operation_date, DATE(to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE $3)) = $2::date
      `, [storeId, operationDate, btz]),
    ]);

    const openingCash = parseFloat(opsResult.rows[0]?.opening_cash || 0);
    const serviceCash = parseFloat(serviceCashResult.rows[0]?.total_cash || 0);
    const productCash = parseFloat(productCashResult.rows[0]?.total_cash || 0);
    const cashIn = parseFloat(cashInResult.rows[0]?.total || 0);
    const cashOut = parseFloat(cashOutResult.rows[0]?.total || 0);
    const advances = parseFloat(advancesResult.rows[0]?.total || 0);

    return openingCash + serviceCash + productCash + cashIn - cashOut - advances;
  } catch (error) {
    console.error('computeGallaBalance error:', error);
    // Fallback: return -1 to signal failure so callers can use COALESCE
    return -1;
  }
}

// ============================================================================
// DEBUG TEST ENDPOINT
// ============================================================================
app.get('/api/test-db', async (req, res) => {
  console.error('[DEBUG] /api/test-db called');
  try {
    const result = await pool.query('SELECT COUNT(*) FROM stores');
    console.error('[DEBUG] DB query result:', result.rows);
    res.json({ success: true, count: result.rows[0].count });
  } catch (error: any) {
    console.error('[DEBUG] DB test error:', error.message);
    console.error('[DEBUG] Full error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// AUTHENTICATION
// ============================================================================

// Login endpoint - database-backed authentication
app.post('/api/auth/login', writeLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { email, phone, password } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress;

    // First, try database authentication
    const authResult = await authService.authenticateUser(email, password, ipAddress, phone);

    if (authResult.success && authResult.user) {
      // User authenticated via database - fetch staff details
      const result = await pool.query(`
        SELECT
          u.user_id as "userId",
          COALESCE(s.staff_id, u.user_id) as "staffId",
          COALESCE(s.staff_id, u.user_id) as "id",
          u.display_name as "displayName",
          u.display_name as "name",
          u.email,
          u.phone,
          u.user_type as "userType",
          COALESCE(u.business_id, s.business_id) as "businessId",
          s.designation,
          s.photo_url as "photoUrl",
          COALESCE(s.can_open_store, FALSE) as "canOpenStore",
          COALESCE(s.can_close_store, FALSE) as "canCloseStore",
          COALESCE(ssa.is_manager, FALSE) as "isStoreManager",
          COALESCE(ssa.store_id, (SELECT store_id FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeId",
          COALESCE(st.store_name, (SELECT store_name FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeName",
          COALESCE(be.onboarding_completed, TRUE) as "onboardingCompleted",
          be.business_scale as "businessScale",
          COALESCE(u.session_version, 0) as "sessionVersion"
        FROM users u
        LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
        LEFT JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id AND ssa.status = 'active'
        LEFT JOIN stores st ON ssa.store_id = st.store_id
        LEFT JOIN business_entities be ON be.business_id = COALESCE(u.business_id, s.business_id)
        WHERE u.user_id = $1
        LIMIT 1
      `, [authResult.user.userId]);

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: 'UNAUTHORIZED',
          message: 'User account not properly configured'
        });
      }

      const userData = result.rows[0];
      const userType = userData.userType || 'employee';

      // Backfill business_id on users table if missing (for legacy records)
      if (userData.businessId) {
        pool.query('UPDATE users SET business_id = $1 WHERE user_id = $2 AND business_id IS NULL', [userData.businessId, userData.userId]).catch(() => {});
      }

      // Determine role from user_type and designation (designation is a fallback for misconfigured user_type)
      const designationLower = (userData.designation || '').toLowerCase();
      let role = 'Barber';
      let roles = ['Barber'];
      let canOpenStore = userData.canOpenStore || false;
      let canCloseStore = userData.canCloseStore || false;
      let canViewOpeningCash = false;
      let canApproveAdvances = false;
      let canViewAllStores = false;
      let canConfirmClosing = false;

      if (userType === 'owner' || designationLower.includes('owner')) {
        role = 'Owner';
        roles = ['Owner', 'Manager', 'Barber'];
        canOpenStore = true;
        canCloseStore = true;
        canViewOpeningCash = true;
        canApproveAdvances = true;
        canViewAllStores = true;
        canConfirmClosing = true;
      } else if (userType === 'superadmin') {
        role = 'SuperAdmin';
        roles = ['SuperAdmin'];
        canViewAllStores = true;
      } else if (userType === 'accountant') {
        role = 'Accountant';
        roles = ['Accountant'];
        canViewOpeningCash = true;
        canConfirmClosing = true;
        canViewAllStores = true;
        canApproveAdvances = false;
      } else if (userType === 'shop_incharge') {
        role = 'Manager';
        roles = ['Manager', 'Barber'];
        canOpenStore = true;
        canCloseStore = true;
        canViewOpeningCash = true;
        canConfirmClosing = true;
        canViewAllStores = false; // Only own store
        canApproveAdvances = true;
      } else if (userType === 'manager' || userData.isStoreManager === true) {
        // user_type=manager OR is_manager flag in staff_store_assignments
        role = 'Manager';
        roles = ['Manager', 'Barber'];
        canOpenStore = true;
        canCloseStore = true;
        canViewOpeningCash = true;
        canApproveAdvances = true;
        canViewAllStores = false;
        canConfirmClosing = true;
      } else if (userType === 'receptionist') {
        role = 'Receptionist';
        roles = ['Receptionist'];
      } else {
        // Default: employee/barber
        role = 'Barber';
        roles = ['Barber'];
      }

      return sendSuccess(res, {
        ...userData,
        businessId: userData.businessId || authResult.user?.businessId,
        role,
        roles,
        canOpenStore,
        canCloseStore,
        canViewOpeningCash,
        canApproveAdvances,
        canViewAllStores,
        canConfirmClosing,
        name: userData.displayName || `${authResult.user.firstName} ${authResult.user.lastName}`,
        sessionVersion: userData.sessionVersion || 0
      }, 'Login successful');
    }

    // Database auth failed - return error
    if (authResult.error === 'BUSINESS_SUSPENDED') {
      return res.status(403).json({
        success: false,
        error: 'BUSINESS_SUSPENDED',
        message: 'Your business account has been suspended. Please contact support.'
      });
    }
    return res.status(401).json({
      success: false,
      error: 'UNAUTHORIZED',
      message: authResult.error || 'Invalid email or password'
    });
  } catch (error) {
    console.error('Login error:', error);
    sendInternalError(res, 'Login failed');
  }
});

// Session check — lightweight poll to detect role/store changes without full login
app.get('/api/auth/session-check', async (req, res) => {
  try {
    const { staffId, version } = req.query;
    if (!staffId) return sendBadRequest(res, 'staffId is required');

    const versionNum = parseInt(version as string) || 0;

    // Quick check — just compare version number
    const quickCheck = await pool.query(
      'SELECT u.session_version FROM users u JOIN staff s ON s.user_id = u.user_id WHERE s.staff_id = $1 AND s.status = \'active\' LIMIT 1',
      [staffId]
    );

    if (quickCheck.rows.length === 0) {
      return sendSuccess(res, { changed: false });
    }

    const currentVersion = quickCheck.rows[0].session_version || 0;
    if (currentVersion === versionNum) {
      return sendSuccess(res, { changed: false });
    }

    // Version changed — re-compute full user data (same logic as login)
    const result = await pool.query(`
      SELECT
        u.user_id as "userId",
        COALESCE(s.staff_id, u.user_id) as "staffId",
        COALESCE(s.staff_id, u.user_id) as "id",
        u.display_name as "displayName",
        u.display_name as "name",
        u.email, u.phone,
        u.user_type as "userType",
        COALESCE(u.business_id, s.business_id) as "businessId",
        s.designation,
        s.photo_url as "photoUrl",
        COALESCE(s.can_open_store, FALSE) as "canOpenStore",
        COALESCE(s.can_close_store, FALSE) as "canCloseStore",
        COALESCE(ssa.is_manager, FALSE) as "isStoreManager",
        COALESCE(ssa.store_id, (SELECT store_id FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeId",
        COALESCE(st.store_name, (SELECT store_name FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeName",
        COALESCE(u.session_version, 0) as "sessionVersion"
      FROM users u
      LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
      LEFT JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id AND ssa.status = 'active'
      LEFT JOIN stores st ON ssa.store_id = st.store_id
      WHERE s.staff_id = $1
      LIMIT 1
    `, [staffId]);

    if (result.rows.length === 0) {
      return sendSuccess(res, { changed: false });
    }

    const userData = result.rows[0];
    const userType = userData.userType || 'employee';
    const isStoreManager = userData.isStoreManager;

    const desigLower = (userData.designation || '').toLowerCase();
    let role = 'Barber';
    let roles: string[] = ['Barber'];
    let canOpenStore = userData.canOpenStore || false;
    let canCloseStore = userData.canCloseStore || false;

    if (userType === 'owner' || desigLower.includes('owner')) { role = 'Owner'; roles = ['Owner', 'Manager', 'Barber']; canOpenStore = true; canCloseStore = true; }
    else if (userType === 'shop_incharge' || desigLower.includes('incharge')) { role = 'Manager'; roles = ['Manager', 'Barber']; canOpenStore = true; canCloseStore = true; }
    else if (userType === 'manager' || isStoreManager || desigLower.includes('manager')) { role = 'Manager'; roles = ['Manager', 'Barber']; canOpenStore = true; canCloseStore = true; }
    else if (userType === 'accountant' || desigLower.includes('accountant')) { role = 'Accountant'; roles = ['Accountant']; }
    else if (userType === 'receptionist' || desigLower.includes('receptionist')) { role = 'Receptionist'; roles = ['Receptionist']; }

    sendSuccess(res, {
      changed: true,
      ...userData,
      role, roles, canOpenStore, canCloseStore,
      sessionVersion: currentVersion
    });
  } catch (error) {
    console.error('Error checking session:', error);
    sendSuccess(res, { changed: false }); // Fail silently — don't break the user's session
  }
});

// Register endpoint - self-service business owner signup
// Check business name uniqueness (normalized: stripped spaces, lowercase)
app.get('/api/auth/check-business-name', async (req, res) => {
  try {
    const { name } = req.query;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.json({ available: true });
    }
    const normalized = `LOWER(REPLACE(REPLACE(REPLACE($1, ' ', ''), '-', ''), '''', ''))`;
    const normalizedCol = (col: string) => `LOWER(REPLACE(REPLACE(REPLACE(${col}, ' ', ''), '-', ''), '''', ''))`;
    // Check both business_entities AND stores tables
    const bizResult = await pool.query(
      `SELECT business_name as name FROM business_entities WHERE ${normalizedCol('business_name')} = ${normalized} AND status != 'rejected' LIMIT 1`,
      [name.trim()]
    );
    if (bizResult.rows.length > 0) {
      return res.json({ available: false, existing: bizResult.rows[0].name });
    }
    const storeResult = await pool.query(
      `SELECT store_name as name FROM stores WHERE ${normalizedCol('store_name')} = ${normalized} AND is_active = true LIMIT 1`,
      [name.trim()]
    );
    res.json({ available: storeResult.rows.length === 0, existing: storeResult.rows[0]?.name || null });
  } catch (error) {
    console.error('Error checking business name:', error);
    res.json({ available: true });
  }
});

// Check store name uniqueness
app.get('/api/auth/check-store-name', async (req, res) => {
  try {
    const { name } = req.query;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.json({ available: true });
    }
    const result = await pool.query(
      `SELECT store_name FROM stores
       WHERE LOWER(REPLACE(REPLACE(REPLACE(store_name, ' ', ''), '-', ''), '''', ''))
           = LOWER(REPLACE(REPLACE(REPLACE($1, ' ', ''), '-', ''), '''', ''))
       AND is_active = true
       LIMIT 1`,
      [name.trim()]
    );
    res.json({ available: result.rows.length === 0, existing: result.rows[0]?.store_name || null });
  } catch (error) {
    console.error('Error checking store name:', error);
    res.json({ available: true });
  }
});

app.post('/api/auth/register', writeLimiter, validate(registerSchema), async (req, res) => {
  try {
    const result = await authService.registerBusinessOwner({
      businessName: req.body.businessName,
      tradingName: req.body.tradingName,
      industryType: req.body.industryType,
      businessScale: req.body.businessScale,
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      email: req.body.email,
      phone: req.body.phone,
      password: req.body.password,
      storeName: req.body.storeName,
      storeAddress: req.body.storeAddress,
      storeCity: req.body.storeCity,
      storeState: req.body.storeState,
      storePincode: req.body.storePincode,
      storePhone: req.body.storePhone,
      subscriptionChoice: req.body.subscriptionChoice,
      numberOfStores: req.body.numberOfStores,
      numberOfEmployees: req.body.numberOfEmployees,
      seatCapacity: req.body.seatCapacity
    });

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Registration failed');
    }

    sendCreated(res, {
      userId: result.userId,
      businessId: result.businessId,
      storeId: result.storeId
    }, 'Registration submitted successfully. Your application is pending approval.');
  } catch (error) {
    console.error('Registration error:', error);
    sendInternalError(res, 'Registration failed');
  }
});

// Mark onboarding as complete
app.put('/api/onboarding/complete', async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }
    await pool.query(
      'UPDATE business_entities SET onboarding_completed = TRUE WHERE business_id = $1',
      [businessId]
    );
    sendSuccess(res, { onboardingCompleted: true }, 'Onboarding completed');
  } catch (error) {
    console.error('Onboarding complete error:', error);
    sendInternalError(res, 'Failed to complete onboarding');
  }
});

// Forgot password endpoint
app.post('/api/auth/forgot-password', writeLimiter, validate(forgotPasswordSchema), async (req, res) => {
  try {
    const { email } = req.body;
    const result = await authService.generatePasswordResetToken(email);

    // Always return success to prevent email enumeration
    // In a real app, send the email with the token here
    if (result.token) {
      console.log(`Password reset token for ${email}: ${result.token}`);
      // TODO: Send email with reset link containing token
    }

    sendSuccess(res, null, 'If an account exists with this email, you will receive a password reset link.');
  } catch (error) {
    console.error('Forgot password error:', error);
    sendInternalError(res, 'Failed to process request');
  }
});

// Reset password endpoint
app.post('/api/auth/reset-password', writeLimiter, validate(resetPasswordSchema), async (req, res) => {
  try {
    const { token, password } = req.body;
    const result = await authService.resetPassword(token, password);

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Password reset failed');
    }

    sendSuccess(res, null, 'Password has been reset successfully. You can now login with your new password.');
  } catch (error) {
    console.error('Reset password error:', error);
    sendInternalError(res, 'Password reset failed');
  }
});

// ============================================================================
// QUICK PASSCODE LOGIN
// ============================================================================

// Check if device is recognized (for quick login)
app.get('/api/auth/device/check', async (req, res) => {
  try {
    const fingerprint = req.query.fingerprint as string;

    if (!fingerprint || fingerprint.length !== 64) {
      return sendBadRequest(res, 'Invalid device fingerprint');
    }

    const user = await deviceService.getUserByDeviceFingerprint(fingerprint);

    if (!user) {
      return sendSuccess(res, { recognized: false });
    }

    sendSuccess(res, {
      recognized: true,
      userId: user.userId,
      displayName: user.displayName,
      hasPasscode: user.hasPasscode
    });
  } catch (error) {
    console.error('Device check error:', error);
    sendInternalError(res, 'Device check failed');
  }
});

// Recognize device for quick login (checks 7-day expiry)
app.get('/api/auth/device/recognize', async (req, res) => {
  try {
    const fingerprint = req.query.fingerprint as string;

    if (!fingerprint || fingerprint.length !== 64 || !/^[a-f0-9]{64}$/i.test(fingerprint)) {
      return sendBadRequest(res, 'Invalid device fingerprint');
    }

    const result = await deviceService.recognizeDevice(fingerprint);

    sendSuccess(res, result);
  } catch (error) {
    console.error('Device recognize error:', error);
    sendInternalError(res, 'Device recognition failed');
  }
});

// Set up passcode + register device
app.post('/api/auth/passcode/setup', writeLimiter, validate(setupPasscodeSchema), async (req, res) => {
  try {
    const { userId } = req.query;
    const { passcode, deviceFingerprint, deviceInfo } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    // Set up passcode
    const passcodeResult = await passcodeService.setupPasscode(userId, passcode);
    if (!passcodeResult.success) {
      return sendBadRequest(res, passcodeResult.error || 'Failed to set up passcode');
    }

    // Register device
    const deviceResult = await deviceService.registerDevice(userId, deviceFingerprint, deviceInfo, ipAddress);
    if (!deviceResult.success) {
      return sendBadRequest(res, deviceResult.error || 'Failed to register device');
    }

    sendCreated(res, {
      success: true,
      deviceId: deviceResult.deviceId
    }, 'Passcode set up successfully');
  } catch (error) {
    console.error('Passcode setup error:', error);
    sendInternalError(res, 'Failed to set up passcode');
  }
});

// Quick login with passcode
app.post('/api/auth/passcode/verify', writeLimiter, validate(verifyPasscodeSchema), async (req, res) => {
  try {
    const { userId, passcode, deviceFingerprint } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress;

    // Check if device is trusted
    const isTrusted = await deviceService.isDeviceTrusted(userId, deviceFingerprint);
    if (!isTrusted) {
      return sendBadRequest(res, 'Device not recognized. Please login with password.');
    }

    // Verify passcode
    const result = await passcodeService.verifyPasscode(userId, passcode, deviceFingerprint, ipAddress);

    if (!result.success) {
      return res.status(401).json({
        error: result.error,
        locked: result.locked || false,
        remainingAttempts: result.remainingAttempts
      });
    }

    // Update device last used
    await deviceService.updateDeviceUsage(deviceFingerprint, ipAddress);

    // Get full user details for session
    const staffResult = await pool.query(`
      SELECT
        u.user_id as "userId",
        COALESCE(s.staff_id, u.user_id) as "staffId",
        u.display_name as "displayName",
        u.email,
        s.designation,
        s.photo_url as "photoUrl",
        u.user_type as "userType",
        COALESCE(s.can_open_store, FALSE) as "canOpenStore",
        COALESCE(s.can_close_store, FALSE) as "canCloseStore",
        COALESCE(ssa.is_manager, FALSE) as "isStoreManager",
        COALESCE(ssa.store_id, s.primary_store_id, (SELECT store_id FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeId",
        COALESCE(st2.store_name, st.store_name, (SELECT store_name FROM stores WHERE business_id = COALESCE(u.business_id, s.business_id) LIMIT 1)) as "storeName",
        COALESCE(u.business_id, s.business_id) as "businessId"
      FROM users u
      LEFT JOIN staff s ON u.user_id = s.user_id AND s.status = 'active'
      LEFT JOIN stores st ON s.primary_store_id = st.store_id
      LEFT JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id AND ssa.status = 'active'
      LEFT JOIN stores st2 ON ssa.store_id = st2.store_id
      WHERE u.user_id = $1 AND u.status = 'active'
      LIMIT 1
    `, [userId]);

    if (staffResult.rows.length === 0) {
      return sendBadRequest(res, 'User not found');
    }

    const user = staffResult.rows[0];
    const userType = user.userType || 'employee';
    const isStoreManager = user.isStoreManager === true;

    // Determine role from user_type + is_manager flag (no designation sniffing)
    let role = 'Barber';
    let roles: string[] = ['Barber'];
    let canOpenStore = user.canOpenStore || false;
    let canCloseStore = user.canCloseStore || false;

    if (userType === 'owner') {
      role = 'Owner';
      roles = ['Owner', 'Manager', 'Barber'];
      canOpenStore = true;
      canCloseStore = true;
    } else if (userType === 'superadmin') {
      role = 'SuperAdmin';
      roles = ['SuperAdmin'];
    } else if (userType === 'accountant') {
      role = 'Accountant';
      roles = ['Accountant'];
    } else if (userType === 'shop_incharge') {
      role = 'Manager';
      roles = ['Manager', 'Barber'];
      canOpenStore = true;
      canCloseStore = true;
    } else if (userType === 'manager' || isStoreManager) {
      role = 'Manager';
      roles = ['Manager', 'Barber'];
      canOpenStore = true;
      canCloseStore = true;
    } else if (userType === 'receptionist') {
      role = 'Receptionist';
      roles = ['Receptionist'];
    } else {
      role = 'Barber';
      roles = ['Barber'];
    }

    sendSuccess(res, {
      id: user.staffId,
      staffId: user.staffId,
      userId: user.userId,
      name: user.displayName,
      displayName: user.displayName,
      email: user.email,
      role,
      roles,
      designation: user.designation,
      photoUrl: user.photoUrl,
      storeId: user.storeId,
      storeName: user.storeName,
      businessId: user.businessId,
      canOpenStore,
      canCloseStore
    }, 'Login successful');
  } catch (error) {
    console.error('Passcode verify error:', error);
    sendInternalError(res, 'Verification failed');
  }
});

// Skip passcode setup (register device only)
app.post('/api/auth/passcode/skip', writeLimiter, validate(skipPasscodeSchema), async (req, res) => {
  try {
    const { userId } = req.query;
    const { deviceFingerprint } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    // Register device anyway so we can recognize user later
    await deviceService.registerDevice(userId, deviceFingerprint, undefined, ipAddress);

    sendSuccess(res, { success: true }, 'Setup skipped');
  } catch (error) {
    console.error('Skip passcode error:', error);
    sendInternalError(res, 'Failed to skip setup');
  }
});

// List user's trusted devices
app.get('/api/auth/devices', async (req, res) => {
  try {
    const { userId, currentFingerprint } = req.query;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    const devices = await deviceService.getUserDevices(
      userId,
      typeof currentFingerprint === 'string' ? currentFingerprint : undefined
    );

    sendSuccess(res, devices);
  } catch (error) {
    console.error('Get devices error:', error);
    sendInternalError(res, 'Failed to get devices');
  }
});

// Revoke a trusted device
app.delete('/api/auth/devices/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    const result = await deviceService.revokeDevice(userId, deviceId);

    if (!result.success) {
      return sendNotFound(res, result.error || 'Device not found');
    }

    sendSuccess(res, null, 'Device revoked successfully');
  } catch (error) {
    console.error('Revoke device error:', error);
    sendInternalError(res, 'Failed to revoke device');
  }
});

// Change passcode
app.put('/api/auth/passcode', writeLimiter, validate(changePasscodeSchema), async (req, res) => {
  try {
    const { userId } = req.query;
    const { oldPasscode, newPasscode } = req.body;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    const result = await passcodeService.changePasscode(userId, oldPasscode, newPasscode);

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Failed to change passcode');
    }

    sendSuccess(res, null, 'Passcode changed successfully');
  } catch (error) {
    console.error('Change passcode error:', error);
    sendInternalError(res, 'Failed to change passcode');
  }
});

// Remove passcode
app.delete('/api/auth/passcode', async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    const result = await passcodeService.removePasscode(userId);

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Failed to remove passcode');
    }

    sendSuccess(res, null, 'Passcode removed successfully');
  } catch (error) {
    console.error('Remove passcode error:', error);
    sendInternalError(res, 'Failed to remove passcode');
  }
});

// Check if user has passcode
app.get('/api/auth/passcode/status', async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    const hasPasscode = await passcodeService.hasPasscode(userId);

    sendSuccess(res, { hasPasscode });
  } catch (error) {
    console.error('Passcode status error:', error);
    sendInternalError(res, 'Failed to check passcode status');
  }
});

// ============================================================================
// USER PROFILE
// ============================================================================

// Get current user profile
app.get('/api/profile', async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return sendBadRequest(res, 'userId query parameter is required');
    }

    let result = await pool.query(`
      SELECT
        u.user_id as "userId",
        u.email,
        u.first_name as "firstName",
        u.last_name as "lastName",
        u.display_name as "displayName",
        u.phone,
        u.user_type as "userType",
        u.business_id as "businessId",
        s.employee_code as "employeeCode",
        s.designation as "role",
        COALESCE(s.photo_url, u.profile_photo_url) as "photoUrl",
        st.store_name as "storeName"
      FROM users u
      LEFT JOIN staff s ON u.user_id = s.user_id
      LEFT JOIN stores st ON s.primary_store_id = st.store_id
      WHERE u.user_id = $1
        AND u.status = 'active'
        AND u.is_deleted = false
    `, [userId]);

    // Fallback: try looking up by staff_id (frontend may pass staffId instead of userId)
    if (result.rows.length === 0) {
      result = await pool.query(`
        SELECT
          u.user_id as "userId",
          u.email,
          u.first_name as "firstName",
          u.last_name as "lastName",
          u.display_name as "displayName",
          u.phone,
          u.user_type as "userType",
          u.business_id as "businessId",
          s.employee_code as "employeeCode",
          s.designation as "role",
          COALESCE(s.photo_url, u.profile_photo_url) as "photoUrl",
          st.store_name as "storeName"
        FROM staff s
        JOIN users u ON s.user_id = u.user_id
        LEFT JOIN stores st ON s.primary_store_id = st.store_id
        WHERE s.staff_id = $1
          AND u.status = 'active'
          AND u.is_deleted = false
      `, [userId]);
    }

    if (result.rows.length === 0) {
      return sendNotFound(res, 'User not found');
    }

    sendSuccess(res, result.rows[0]);
  } catch (error) {
    console.error('Get profile error:', error);
    sendInternalError(res, 'Failed to get profile');
  }
});

// Update user profile
app.put('/api/profile', writeLimiter, async (req, res) => {
  try {
    const { userId, firstName, lastName, phone, photoUrl } = req.body;

    if (!userId) {
      return sendBadRequest(res, 'userId is required');
    }

    // Validate firstName and lastName
    if (firstName !== undefined && (typeof firstName !== 'string' || firstName.length < 1 || firstName.length > 100)) {
      return sendBadRequest(res, 'First name must be between 1 and 100 characters');
    }
    if (lastName !== undefined && (typeof lastName !== 'string' || lastName.length < 1 || lastName.length > 100)) {
      return sendBadRequest(res, 'Last name must be between 1 and 100 characters');
    }

    // Build display name
    const displayName = `${firstName || ''} ${lastName || ''}`.trim();

    // Resolve actual user_id (userId param might be a staff_id)
    let actualUserId = userId;
    const userCheck = await pool.query('SELECT user_id FROM users WHERE user_id = $1 AND status = \'active\'', [userId]);
    if (userCheck.rows.length === 0) {
      // Try looking up by staff_id
      const staffCheck = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1 AND status = \'active\'', [userId]);
      if (staffCheck.rows.length > 0) {
        actualUserId = staffCheck.rows[0].user_id;
      }
    }

    // Update user table (including profile_photo_url for users without staff records)
    await pool.query(`
      UPDATE users
      SET
        first_name = COALESCE($1, first_name),
        last_name = COALESCE($2, last_name),
        display_name = COALESCE(NULLIF($3, ''), display_name),
        phone = COALESCE($4, phone),
        profile_photo_url = COALESCE($6, profile_photo_url),
        updated_at = NOW()
      WHERE user_id = $5
        AND status = 'active'
        AND is_deleted = false
    `, [firstName, lastName, displayName, phone, actualUserId, photoUrl]);

    // Also update staff table if exists (including photo_url)
    // Staff table uses full_name instead of first_name/last_name
    await pool.query(`
      UPDATE staff
      SET
        full_name = COALESCE(NULLIF($1, ''), full_name),
        photo_url = COALESCE($2, photo_url),
        updated_at = NOW()
      WHERE user_id = $3
        AND status = 'active'
    `, [displayName, photoUrl, userId]);

    sendSuccess(res, null, 'Profile updated successfully');
  } catch (error) {
    console.error('Update profile error:', error);
    sendInternalError(res, 'Failed to update profile');
  }
});

// Update language preference
app.put('/api/profile/language', writeLimiter, async (req, res) => {
  try {
    const { userId, language } = req.body;

    // Support both logged-in users (with userId) and guests (just store in response)
    // Supported languages: en (English), hi (Hindi), ml (Malayalam)
    if (!language || !['en', 'hi', 'ml'].includes(language)) {
      return sendBadRequest(res, 'Valid language (en, hi, or ml) is required');
    }

    // If userId provided, update in database
    if (userId) {
      await pool.query(`
        UPDATE users
        SET
          preferred_language = $1,
          updated_at = NOW()
        WHERE user_id = $2
          AND status = 'active'
          AND is_deleted = false
      `, [language, userId]);
    }

    sendSuccess(res, { language }, 'Language preference updated');
  } catch (error) {
    console.error('Update language preference error:', error);
    sendInternalError(res, 'Failed to update language preference');
  }
});

// Change password (requires current password)
app.post('/api/auth/change-password', writeLimiter, async (req, res) => {
  try {
    const { userId, currentPassword, newPassword, confirmPassword } = req.body;

    if (!userId || !currentPassword || !newPassword || !confirmPassword) {
      return sendBadRequest(res, 'All fields are required');
    }

    // Validate new password
    if (newPassword.length < 8) {
      return sendBadRequest(res, 'Password must be at least 8 characters');
    }
    if (!/[A-Z]/.test(newPassword)) {
      return sendBadRequest(res, 'Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(newPassword)) {
      return sendBadRequest(res, 'Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(newPassword)) {
      return sendBadRequest(res, 'Password must contain at least one number');
    }

    if (newPassword !== confirmPassword) {
      return sendBadRequest(res, 'New passwords do not match');
    }

    // Get current password hash
    const userResult = await pool.query(`
      SELECT password_hash as "passwordHash"
      FROM users
      WHERE user_id = $1
        AND status = 'active'
        AND is_deleted = false
    `, [userId]);

    if (userResult.rows.length === 0) {
      return sendNotFound(res, 'User not found');
    }

    const { passwordHash } = userResult.rows[0];

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, passwordHash);
    if (!isValid) {
      return sendBadRequest(res, 'Current password is incorrect');
    }

    // Check if new password is same as current
    const isSame = await bcrypt.compare(newPassword, passwordHash);
    if (isSame) {
      return sendBadRequest(res, 'New password must be different from current password');
    }

    // Hash new password and update
    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.query(`
      UPDATE users
      SET
        password_hash = $1,
        updated_at = NOW()
      WHERE user_id = $2
    `, [newHash, userId]);

    sendSuccess(res, null, 'Password changed successfully');
  } catch (error) {
    console.error('Change password error:', error);
    sendInternalError(res, 'Failed to change password');
  }
});

// ============================================================================
// STAFF INVITATIONS
// ============================================================================

// Send staff invitation
app.post('/api/staff/invite', writeLimiter, validate(staffInviteSchema), async (req, res) => {
  try {
    const { email, storeId, designation, department, employmentType, invitationMessage, businessId, invitedBy, invitedByName } = req.body;

    const result = await authService.createStaffInvitation({
      businessId,
      storeId,
      email,
      designation,
      department,
      employmentType,
      invitedBy,
      invitedByName: invitedByName || 'Manager',
      invitationMessage
    });

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Failed to send invitation');
    }

    // Generate invite URL
    const appUrl = process.env.APP_URL || 'http://localhost:5000';
    const inviteUrl = `${appUrl}?invite-token=${result.token}`;

    // In a real app, send email with invitation link here
    console.log(`Staff invitation token for ${email}: ${result.token}`);
    console.log(`Invite URL: ${inviteUrl}`);

    sendCreated(res, {
      invitationId: result.invitationId,
      token: result.token,
      inviteUrl
    }, 'Invitation sent successfully');
  } catch (error) {
    console.error('Staff invitation error:', error);
    sendInternalError(res, 'Failed to send invitation');
  }
});

// Get invitation details by token
app.get('/api/staff/invite/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const result = await authService.getInvitationByToken(token);

    if (!result.success) {
      return sendNotFound(res, result.error || 'Invitation not found');
    }

    sendSuccess(res, result.invitation);
  } catch (error) {
    console.error('Get invitation error:', error);
    sendInternalError(res, 'Failed to get invitation');
  }
});

// Accept invitation and create staff account
app.post('/api/staff/accept-invite', writeLimiter, validate(acceptInviteSchema), async (req, res) => {
  try {
    const { token, firstName, lastName, phone, password } = req.body;

    const result = await authService.acceptInvitation({
      token,
      firstName,
      lastName,
      phone,
      password
    });

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Failed to accept invitation');
    }

    sendCreated(res, {
      userId: result.userId,
      staffId: result.staffId
    }, 'Account created successfully. You can now login.');
  } catch (error) {
    console.error('Accept invitation error:', error);
    sendInternalError(res, 'Failed to accept invitation');
  }
});

// List pending invitations for a business
app.get('/api/staff/invitations', async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId || typeof businessId !== 'string') {
      return sendBadRequest(res, 'businessId query parameter is required');
    }

    const result = await pool.query(`
      SELECT
        si.invitation_id as id,
        si.email,
        si.designation,
        si.department,
        si.employment_type as "employmentType",
        si.status,
        si.invited_by as "invitedBy",
        si.invited_by_name as "invitedByName",
        si.invitation_token as token,
        si.created_at as "createdAt",
        si.expires_at as "expiresAt",
        s.store_id as "storeId",
        s.store_name as "storeName"
      FROM staff_invitations si
      LEFT JOIN stores s ON si.store_id = s.store_id
      WHERE si.business_id = $1
        AND si.status = 'pending'
        AND si.expires_at > NOW()
      ORDER BY si.created_at DESC
    `, [businessId]);

    sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Error fetching invitations:', error);
    sendInternalError(res, 'Failed to fetch invitations');
  }
});

// Cancel a pending invitation
app.delete('/api/staff/invitations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.query;

    if (!businessId || typeof businessId !== 'string') {
      return sendBadRequest(res, 'businessId query parameter is required');
    }

    const result = await pool.query(`
      UPDATE staff_invitations
      SET status = 'cancelled', updated_at = NOW()
      WHERE invitation_id = $1 AND business_id = $2 AND status = 'pending'
      RETURNING invitation_id
    `, [id, businessId]);

    if (result.rowCount === 0) {
      return sendNotFound(res, 'Invitation not found or already processed');
    }

    sendSuccess(res, { cancelled: true }, 'Invitation cancelled successfully');
  } catch (error) {
    console.error('Error cancelling invitation:', error);
    sendInternalError(res, 'Failed to cancel invitation');
  }
});

// Resend an invitation (generates new token)
app.post('/api/staff/invitations/:id/resend', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.body;

    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    // Get the existing invitation details
    const existing = await pool.query(`
      SELECT email, store_id, designation, department, employment_type, invited_by, invited_by_name
      FROM staff_invitations
      WHERE invitation_id = $1 AND business_id = $2 AND status = 'pending'
    `, [id, businessId]);

    if (existing.rowCount === 0) {
      return sendNotFound(res, 'Invitation not found or already processed');
    }

    const inv = existing.rows[0];

    // Create new invitation with same details
    const result = await authService.createStaffInvitation({
      businessId,
      storeId: inv.store_id,
      email: inv.email,
      designation: inv.designation,
      department: inv.department,
      employmentType: inv.employment_type,
      invitedBy: inv.invited_by,
      invitedByName: inv.invited_by_name
    });

    if (!result.success) {
      return sendBadRequest(res, result.error || 'Failed to resend invitation');
    }

    // Cancel the old invitation
    await pool.query(`
      UPDATE staff_invitations
      SET status = 'cancelled', updated_at = NOW()
      WHERE invitation_id = $1
    `, [id]);

    const appUrl = process.env.APP_URL || 'http://localhost:5000';
    const inviteUrl = `${appUrl}?invite-token=${result.token}`;

    console.log(`Resent invitation for ${inv.email}: ${result.token}`);

    sendCreated(res, {
      invitationId: result.invitationId,
      token: result.token,
      inviteUrl
    }, 'Invitation resent successfully');
  } catch (error) {
    console.error('Error resending invitation:', error);
    sendInternalError(res, 'Failed to resend invitation');
  }
});

// ============================================================================
// TENANT MANAGEMENT (SuperAdmin)
// ============================================================================

// List all tenants
app.get('/api/tenants', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { status, subscriptionPlan, search } = req.query;

    let whereClause = "WHERE be.is_deleted = false";
    const params: any[] = [];

    if (status) {
      params.push(status);
      whereClause += ` AND be.status = $${params.length}`;
    }

    // Note: subscriptionPlan would need to be added to business_entities table
    // For now, we'll skip this filter

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (be.business_name ILIKE $${params.length} OR be.trading_name ILIKE $${params.length})`;
    }

    const orderBy = buildOrderByClause(pagination, 'business_entities', 'business_name');

    const dataQuery = `
      SELECT
        be.business_id as "id",
        be.business_name as "name",
        be.trading_name as "tradingName",
        be.industry_type as "industryType",
        be.primary_email as "contactEmail",
        be.primary_phone as "contactPhone",
        be.status,
        be.created_at as "joinedAt",
        be.subscription_type as "subscriptionType",
        be.trial_ends_at as "trialEndsAt",
        be.planned_stores as "plannedStores",
        be.planned_employees as "plannedEmployees",
        u.display_name as "ownerName",
        u.email as "ownerEmail",
        (SELECT COUNT(*) FROM stores WHERE business_id = be.business_id AND is_deleted = false) as "storeCount",
        (SELECT COUNT(*) FROM staff WHERE business_id = be.business_id AND is_deleted = false) as "staffCount"
      FROM business_entities be
      LEFT JOIN users u ON be.owner_user_id = u.user_id
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `SELECT COUNT(*) FROM business_entities be ${whereClause}`;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching tenants:', error);
    sendInternalError(res, 'Failed to fetch tenants');
  }
});

// Get tenant by ID
app.get('/api/tenants/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid tenant ID');
    }

    const result = await pool.query(`
      SELECT
        be.business_id as "id",
        be.business_name as "name",
        be.trading_name as "tradingName",
        be.business_type as "businessType",
        be.industry_type as "industryType",
        be.registration_number as "registrationNumber",
        be.gstin,
        be.pan_number as "panNumber",
        be.registered_address_line1 as "addressLine1",
        be.registered_address_line2 as "addressLine2",
        be.registered_city as "city",
        be.registered_state as "state",
        be.registered_pincode as "pincode",
        be.primary_email as "contactEmail",
        be.primary_phone as "contactPhone",
        be.status,
        be.suspension_reason as "suspensionReason",
        be.suspended_at as "suspendedAt",
        be.created_at as "joinedAt",
        be.subscription_type as "subscriptionType",
        be.trial_started_at as "trialStartedAt",
        be.trial_ends_at as "trialEndsAt",
        be.planned_stores as "plannedStores",
        be.planned_employees as "plannedEmployees",
        be.planned_seat_capacity as "plannedSeatCapacity",
        be.registration_pricing as "registrationPricing",
        be.subscription_plan as "subscriptionPlan",
        be.custom_monthly_price as "customMonthlyPrice",
        be.custom_price_reason as "customPriceReason",
        be.custom_price_expires_at as "customPriceExpiresAt",
        be.plan_changed_at as "planChangedAt",
        be.approved_at as "approvedAt",
        be.rejected_at as "rejectedAt",
        be.rejection_reason as "rejectionReason",
        u.user_id as "ownerId",
        u.display_name as "ownerName",
        u.email as "ownerEmail",
        u.phone as "ownerPhone",
        approver.display_name as "approvedByName",
        (SELECT COUNT(*) FROM stores WHERE business_id = be.business_id AND is_deleted = false) as "storeCount",
        (SELECT COUNT(*) FROM staff WHERE business_id = be.business_id AND is_deleted = false) as "staffCount"
      FROM business_entities be
      LEFT JOIN users u ON be.owner_user_id = u.user_id
      LEFT JOIN users approver ON be.approved_by = approver.user_id
      WHERE be.business_id = $1 AND be.is_deleted = false
    `, [id]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Tenant not found');
    }

    const tenant = result.rows[0];

    // Use stored registration pricing if available, otherwise calculate (for older records)
    let pricing = tenant.registrationPricing;

    // Check if stored pricing has all required fields (older records may have partial data)
    const requiredPricingFields = ['pricePerStore', 'storesCost', 'includedEmployees', 'includedEmployeesPerStore', 'estimatedMonthly'];
    const isPricingComplete = pricing && typeof pricing === 'object' &&
      requiredPricingFields.every((field: string) => pricing[field] !== undefined && pricing[field] !== null);

    if (!isPricingComplete) {
      // Calculate pricing for records that don't have stored pricing or have incomplete data
      const pricingResult = await pool.query(`
        SELECT config_key, config_value FROM pricing_config WHERE is_active = true
      `);
      const pricingConfig: Record<string, number> = {};
      pricingResult.rows.forEach((row: { config_key: string; config_value: number }) => {
        pricingConfig[row.config_key] = parseFloat(String(row.config_value));
      });

      const pricePerStore = pricingConfig['price_per_store'] || 5000;
      const includedEmployeesPerStore = pricingConfig['included_employees_per_store'] || 5;
      const pricePerExtraEmployee = pricingConfig['price_per_extra_employee'] || 500;

      const plannedStores = tenant.plannedStores || 1;
      const plannedEmployees = tenant.plannedEmployees || 0;
      const plannedSeatCapacity = tenant.plannedSeatCapacity || 0;

      const storesCost = plannedStores * pricePerStore;
      const includedEmployees = plannedStores * includedEmployeesPerStore;
      const extraEmployees = Math.max(0, plannedEmployees - includedEmployees);
      const extraEmployeesCost = extraEmployees * pricePerExtraEmployee;
      const estimatedMonthly = storesCost + extraEmployeesCost;

      pricing = {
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
        isCalculated: true // Flag to indicate this was calculated, not stored
      };
    }

    // Remove registrationPricing from response (already included as pricing)
    const { registrationPricing, ...tenantData } = tenant;

    sendSuccess(res, {
      ...tenantData,
      pricing
    });
  } catch (error) {
    console.error('Error fetching tenant:', error);
    sendInternalError(res, 'Failed to fetch tenant');
  }
});

// Create new tenant (SuperAdmin)
app.post('/api/tenants', writeLimiter, validate(createTenantSchema), async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const data = req.body;

    // Check if owner email already exists
    const existingUser = await client.query(
      'SELECT user_id FROM users WHERE LOWER(email) = LOWER($1)',
      [data.ownerEmail]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return sendBadRequest(res, 'An account with this email already exists');
    }

    // Create business entity
    const businessResult = await client.query(`
      INSERT INTO business_entities (
        business_name, trading_name, business_type, industry_type,
        primary_email, primary_phone,
        registered_address_line1, registered_address_line2,
        registered_city, registered_state, registered_pincode,
        status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING business_id
    `, [
      data.businessName,
      data.tradingName || null,
      data.businessType || 'pvt_ltd',
      data.industryType || 'salon',
      data.primaryEmail || data.ownerEmail,
      data.primaryPhone || data.ownerPhone || null,
      data.registeredAddressLine1 || null,
      data.registeredAddressLine2 || null,
      data.registeredCity || null,
      data.registeredState || null,
      data.registeredPincode || null,
      data.status || 'active'
    ]);

    const businessId = businessResult.rows[0].business_id;

    // Generate a temporary password for the owner
    const tempPassword = Math.random().toString(36).slice(-8) + 'A1!';
    const passwordHash = await authService.hashPassword(tempPassword);

    // Create owner user
    const userResult = await client.query(`
      INSERT INTO users (
        business_id, email, phone, password_hash,
        first_name, last_name, display_name,
        user_type, is_email_verified, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'owner', false, 'active')
      RETURNING user_id
    `, [
      businessId,
      data.ownerEmail,
      data.ownerPhone || null,
      passwordHash,
      data.ownerFirstName,
      data.ownerLastName,
      `${data.ownerFirstName} ${data.ownerLastName}`
    ]);

    const userId = userResult.rows[0].user_id;

    // Update business with owner reference
    await client.query(
      'UPDATE business_entities SET owner_user_id = $1 WHERE business_id = $2',
      [userId, businessId]
    );

    let storeId: string | undefined;

    // Create first store if requested
    if (data.createStore && data.storeName) {
      const storeCode = `st${Date.now()}`;
      const storeResult = await client.query(`
        INSERT INTO stores (
          business_id, store_code, store_name, address_line1,
          city, state, pincode, store_phone, is_active, operating_hours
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
    }

    await client.query('COMMIT');

    // In production, send email with temp password
    console.log(`Tenant created. Owner temp password for ${data.ownerEmail}: ${tempPassword}`);

    sendCreated(res, {
      businessId,
      userId,
      storeId,
      tempPassword // Remove in production - send via email instead
    }, 'Tenant created successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating tenant:', error);
    sendInternalError(res, 'Failed to create tenant');
  } finally {
    client.release();
  }
});

// Update tenant
app.put('/api/tenants/:id', writeLimiter, validate(updateTenantSchema), async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid tenant ID');
    }

    const data = req.body;

    // Get current status before update (for suspension notification)
    const currentBusiness = await pool.query(
      'SELECT status, business_name, primary_email FROM business_entities WHERE business_id = $1',
      [id]
    );
    const previousStatus = currentBusiness.rows[0]?.status;

    // Build dynamic update query
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 0;

    if (data.businessName !== undefined) {
      paramCount++;
      updates.push(`business_name = $${paramCount}`);
      values.push(data.businessName);
    }
    if (data.tradingName !== undefined) {
      paramCount++;
      updates.push(`trading_name = $${paramCount}`);
      values.push(data.tradingName);
    }
    if (data.industryType !== undefined) {
      paramCount++;
      updates.push(`industry_type = $${paramCount}`);
      values.push(data.industryType);
    }
    if (data.businessType !== undefined) {
      paramCount++;
      updates.push(`business_type = $${paramCount}`);
      values.push(data.businessType);
    }
    if (data.primaryEmail !== undefined) {
      paramCount++;
      updates.push(`primary_email = $${paramCount}`);
      values.push(data.primaryEmail);
    }
    if (data.primaryPhone !== undefined) {
      paramCount++;
      updates.push(`primary_phone = $${paramCount}`);
      values.push(data.primaryPhone);
    }
    if (data.subscriptionPlan !== undefined) {
      paramCount++;
      updates.push(`subscription_plan = $${paramCount}`);
      values.push(data.subscriptionPlan);
      updates.push(`plan_changed_at = CURRENT_TIMESTAMP`);
    }
    if (data.status !== undefined) {
      paramCount++;
      updates.push(`status = $${paramCount}`);
      values.push(data.status);

      // Handle suspension-specific fields
      if (data.status === 'suspended') {
        paramCount++;
        updates.push(`suspension_reason = $${paramCount}`);
        values.push(data.suspensionReason || null);
        paramCount++;
        updates.push(`suspended_at = $${paramCount}`);
        values.push(new Date());
      } else if (data.status === 'active' && previousStatus === 'suspended') {
        // Clear suspension fields when reactivating
        updates.push(`suspension_reason = NULL`);
        updates.push(`suspended_at = NULL`);
      }
    }

    if (updates.length === 0) {
      return sendBadRequest(res, 'No fields to update');
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const result = await pool.query(`
      UPDATE business_entities
      SET ${updates.join(', ')}
      WHERE business_id = $${paramCount + 1} AND is_deleted = false
      RETURNING business_id as "id", business_name as "name", status, primary_email as "primaryEmail", suspension_reason as "suspensionReason", suspended_at as "suspendedAt"
    `, values);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Tenant not found');
    }

    const updatedBusiness = result.rows[0];

    // Send suspension email if status changed to 'suspended'
    if (data.status === 'suspended' && previousStatus !== 'suspended') {
      // Get owner email from users table if primary_email not set
      let ownerEmail = updatedBusiness.primaryEmail;
      if (!ownerEmail) {
        const ownerResult = await pool.query(
          `SELECT email FROM users WHERE business_id = $1 AND user_type = 'owner' LIMIT 1`,
          [id]
        );
        ownerEmail = ownerResult.rows[0]?.email;
      }

      if (ownerEmail) {
        const reasonHtml = updatedBusiness.suspensionReason
          ? `<p><strong>Reason:</strong> ${updatedBusiness.suspensionReason}</p>`
          : '';
        const reasonText = updatedBusiness.suspensionReason
          ? `\n\nReason: ${updatedBusiness.suspensionReason}`
          : '';

        const suspensionEmail = await emailService.sendEmail({
          to: ownerEmail,
          subject: `Your Business Account Has Been Suspended - ${updatedBusiness.name}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background: #dc2626; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">Account Suspended</h1>
              </div>
              <div style="padding: 30px; background: #f9fafb; border: 1px solid #e5e7eb;">
                <p>Dear Business Owner,</p>
                <p>Your business account <strong>${updatedBusiness.name}</strong> has been suspended.</p>
                ${reasonHtml}
                <p>While suspended:</p>
                <ul>
                  <li>Users cannot log in to the system</li>
                  <li>API operations are blocked</li>
                  <li>Existing appointments remain in the system</li>
                </ul>
                <p>If you believe this is an error or would like to discuss reactivation, please contact our support team.</p>
                <p style="margin-top: 30px;">
                  <a href="mailto:support@salonmate.com" style="background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">Contact Support</a>
                </p>
              </div>
              <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
                <p>This is an automated message from SalonMate.</p>
              </div>
            </div>
          `,
          text: `Your business account ${updatedBusiness.name} has been suspended.${reasonText}\n\nWhile suspended:\n- Users cannot log in to the system\n- API operations are blocked\n- Existing appointments remain in the system\n\nIf you believe this is an error or would like to discuss reactivation, please contact our support team at support@salonmate.com.`
        });

        if (!suspensionEmail.success) {
          console.error('Failed to send suspension email:', suspensionEmail.error);
        }
      }
    }

    // Send reactivation email if status changed from 'suspended' to 'active'
    if (data.status === 'active' && previousStatus === 'suspended') {
      let ownerEmail = updatedBusiness.primaryEmail;
      if (!ownerEmail) {
        const ownerResult = await pool.query(
          `SELECT email FROM users WHERE business_id = $1 AND user_type = 'owner' LIMIT 1`,
          [id]
        );
        ownerEmail = ownerResult.rows[0]?.email;
      }

      if (ownerEmail) {
        const reactivationEmail = await emailService.sendEmail({
          to: ownerEmail,
          subject: `Your Business Account Has Been Reactivated - ${updatedBusiness.name}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background: #16a34a; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">Account Reactivated</h1>
              </div>
              <div style="padding: 30px; background: #f9fafb; border: 1px solid #e5e7eb;">
                <p>Dear Business Owner,</p>
                <p>Great news! Your business account <strong>${updatedBusiness.name}</strong> has been reactivated.</p>
                <p>You now have full access to:</p>
                <ul>
                  <li>Log in to the system</li>
                  <li>Manage appointments and bookings</li>
                  <li>Access all platform features</li>
                </ul>
                <p>Thank you for your patience. We're glad to have you back!</p>
                <p style="margin-top: 30px;">
                  <a href="https://salonmate.com/login" style="background: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">Log In Now</a>
                </p>
              </div>
              <div style="text-align: center; padding: 20px; color: #6b7280; font-size: 12px;">
                <p>This is an automated message from SalonMate.</p>
              </div>
            </div>
          `,
          text: `Great news! Your business account ${updatedBusiness.name} has been reactivated.\n\nYou now have full access to:\n- Log in to the system\n- Manage appointments and bookings\n- Access all platform features\n\nThank you for your patience. We're glad to have you back!\n\nLog in at: https://salonmate.com/login`
        });

        if (!reactivationEmail.success) {
          console.error('Failed to send reactivation email:', reactivationEmail.error);
        }
      }
    }

    const responseData: any = { id: updatedBusiness.id, name: updatedBusiness.name, status: updatedBusiness.status };
    if (updatedBusiness.status === 'suspended') {
      responseData.suspensionReason = updatedBusiness.suspensionReason;
      responseData.suspendedAt = updatedBusiness.suspendedAt;
    }
    sendSuccess(res, responseData, 'Tenant updated successfully');
  } catch (error) {
    console.error('Error updating tenant:', error);
    sendInternalError(res, 'Failed to update tenant');
  }
});

// ============================================================================
// TENANT APPROVAL WORKFLOW (SuperAdmin)
// ============================================================================

// Approve a pending tenant
app.post('/api/tenants/:id/approve', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { approvedBy } = req.body;

    if (!isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid tenant ID');
    }

    // Check if tenant exists and is pending
    const tenantCheck = await pool.query(
      'SELECT status FROM business_entities WHERE business_id = $1 AND is_deleted = false',
      [id]
    );

    if (tenantCheck.rows.length === 0) {
      return sendNotFound(res, 'Tenant not found');
    }

    if (tenantCheck.rows[0].status !== 'pending_approval') {
      return sendBadRequest(res, 'Tenant is not pending approval');
    }

    // Approve the tenant
    await pool.query(`
      UPDATE business_entities
      SET status = 'active',
          approved_at = CURRENT_TIMESTAMP,
          approved_by = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE business_id = $1
    `, [id, approvedBy || null]);

    // Also activate the owner user account
    await pool.query(`
      UPDATE users
      SET status = 'active'
      WHERE business_id = $1 AND user_type = 'owner'
    `, [id]);

    sendSuccess(res, { id, status: 'active' }, 'Tenant approved successfully');
  } catch (error) {
    console.error('Error approving tenant:', error);
    sendInternalError(res, 'Failed to approve tenant');
  }
});

// Reject a pending tenant
app.post('/api/tenants/:id/reject', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectedBy, reason } = req.body;

    if (!isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid tenant ID');
    }

    // Check if tenant exists and is pending
    const tenantCheck = await pool.query(
      'SELECT status FROM business_entities WHERE business_id = $1 AND is_deleted = false',
      [id]
    );

    if (tenantCheck.rows.length === 0) {
      return sendNotFound(res, 'Tenant not found');
    }

    if (tenantCheck.rows[0].status !== 'pending_approval') {
      return sendBadRequest(res, 'Tenant is not pending approval');
    }

    // Reject the tenant
    await pool.query(`
      UPDATE business_entities
      SET status = 'rejected',
          rejected_at = CURRENT_TIMESTAMP,
          rejected_by = $2,
          rejection_reason = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE business_id = $1
    `, [id, rejectedBy || null, reason || null]);

    // Also deactivate the owner user account
    await pool.query(`
      UPDATE users
      SET status = 'inactive'
      WHERE business_id = $1 AND user_type = 'owner'
    `, [id]);

    sendSuccess(res, { id, status: 'rejected' }, 'Tenant rejected');
  } catch (error) {
    console.error('Error rejecting tenant:', error);
    sendInternalError(res, 'Failed to reject tenant');
  }
});

// Extend free trial for a tenant
app.post('/api/tenants/:id/extend-trial', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { days } = req.body;

    if (!isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid tenant ID');
    }

    const daysToAdd = parseInt(days) || 7;
    if (daysToAdd < 1 || daysToAdd > 365) {
      return sendBadRequest(res, 'Days must be between 1 and 365');
    }

    // Check if tenant exists and is on free trial
    const tenantCheck = await pool.query(
      `SELECT subscription_type, trial_ends_at FROM business_entities WHERE business_id = $1 AND is_deleted = false`,
      [id]
    );

    if (tenantCheck.rows.length === 0) {
      return sendNotFound(res, 'Tenant not found');
    }

    if (tenantCheck.rows[0].subscription_type !== 'free_trial') {
      return sendBadRequest(res, 'Tenant is not on free trial');
    }

    // Calculate new trial end date (extend from current end or from now if expired)
    const currentEnd = tenantCheck.rows[0].trial_ends_at
      ? new Date(tenantCheck.rows[0].trial_ends_at)
      : new Date();
    const baseDate = currentEnd > new Date() ? currentEnd : new Date();
    const newEndDate = new Date(baseDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

    // Update trial end date
    await pool.query(`
      UPDATE business_entities
      SET trial_ends_at = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE business_id = $1
    `, [id, newEndDate]);

    sendSuccess(res, {
      id,
      trialEndsAt: newEndDate.toISOString(),
      daysAdded: daysToAdd
    }, `Trial extended by ${daysToAdd} days`);
  } catch (error) {
    console.error('Error extending trial:', error);
    sendInternalError(res, 'Failed to extend trial');
  }
});

// ============================================================================
// SUPERADMIN USER IMPERSONATION
// ============================================================================

// List all users across tenants (for SuperAdmin)
app.get('/api/superadmin/users', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { search, businessId, status, role } = req.query;

    let whereClause = "WHERE u.is_deleted = false AND u.user_type != 'superadmin'";
    const params: any[] = [];

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (u.display_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`;
    }

    if (businessId && isValidUUID(businessId as string)) {
      params.push(businessId);
      whereClause += ` AND u.business_id = $${params.length}`;
    }

    if (status) {
      params.push(status);
      whereClause += ` AND u.status = $${params.length}`;
    }

    if (role) {
      params.push(role);
      whereClause += ` AND (u.user_type = $${params.length} OR s.designation ILIKE $${params.length})`;
    }

    const orderBy = buildOrderByClause(pagination, 'users', 'display_name');

    const dataQuery = `
      SELECT
        u.user_id as "userId",
        u.display_name as "displayName",
        u.email,
        u.phone,
        u.user_type as "userType",
        u.status,
        u.business_id as "businessId",
        be.business_name as "businessName",
        s.staff_id as "staffId",
        s.designation,
        st.store_id as "storeId",
        st.store_name as "storeName",
        u.last_login_at as "lastLoginAt",
        u.created_at as "createdAt"
      FROM users u
      LEFT JOIN business_entities be ON u.business_id = be.business_id
      LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
      LEFT JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id AND ssa.status = 'active'
      LEFT JOIN stores st ON ssa.store_id = st.store_id
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(DISTINCT u.user_id)
      FROM users u
      LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
      ${whereClause}
    `;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching users for SuperAdmin:', error);
    sendInternalError(res, 'Failed to fetch users');
  }
});

// Get pricing configuration (public - for registration page)
app.get('/api/pricing', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT config_key as "key", config_value as "value", description
      FROM pricing_config
      WHERE is_active = true
    `);

    // Convert to key-value object
    const pricing: Record<string, number> = {};
    result.rows.forEach(row => {
      pricing[row.key] = parseFloat(row.value);
    });

    res.json({
      pricePerStore: pricing['price_per_store'] || 5000,
      includedEmployeesPerStore: pricing['included_employees_per_store'] || 5,
      pricePerExtraEmployee: pricing['price_per_extra_employee'] || 500,
      trialDays: pricing['trial_days'] || 14
    });
  } catch (error) {
    console.error('Error fetching pricing:', error);
    // Return defaults on error
    res.json({
      pricePerStore: 5000,
      includedEmployeesPerStore: 5,
      pricePerExtraEmployee: 500,
      trialDays: 14
    });
  }
});

// Get all pricing config (SuperAdmin only)
app.get('/api/superadmin/pricing', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        config_id as "configId",
        config_key as "key",
        config_value as "value",
        description,
        is_active as "isActive",
        updated_at as "updatedAt"
      FROM pricing_config
      ORDER BY config_key
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching pricing config:', error);
    sendInternalError(res, 'Failed to fetch pricing configuration');
  }
});

// Update pricing config (SuperAdmin only)
app.patch('/api/superadmin/pricing/:key', writeLimiter, async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    if (value === undefined || value === null) {
      return sendBadRequest(res, 'Value is required');
    }

    const result = await pool.query(`
      UPDATE pricing_config
      SET config_value = $1, updated_at = CURRENT_TIMESTAMP
      WHERE config_key = $2
      RETURNING config_id as "configId", config_key as "key", config_value as "value", description
    `, [value, key]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Pricing config not found');
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error updating pricing config:', error);
    sendInternalError(res, 'Failed to update pricing configuration');
  }
});

// ============================================
// STORE BUSYNESS ENDPOINTS
// ============================================

// Helper: calculate busyness for a single store
async function calculateStoreBusyness(storeId: string, today: string, nowUtc: Date) {
  // 1. Check if store is open today
  const opsResult = await pool.query(
    `SELECT status, opened_at, closed_at FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2 LIMIT 1`,
    [storeId, today]
  );
  const ops = opsResult.rows[0];
  if (!ops || ops.status !== 'opened' || ops.closed_at) {
    return { status: 'closed', label: 'Closed', waitMinutes: 0, totalStaff: 0, busyStaff: 0, freeStaff: 0, nextFreeAt: null, summary: 'Store is closed', updatedAt: nowUtc.toISOString() };
  }

  // 2. Get on-duty staff (clocked in, not out)
  const dutyResult = await pool.query(`
    SELECT DISTINCT ecr.staff_id
    FROM employee_clock_records ecr
    JOIN staff_store_assignments ssa ON ssa.staff_id = ecr.staff_id AND ssa.store_id = $1 AND ssa.status = 'active'
    WHERE ecr.clock_in_time IS NOT NULL AND ecr.clock_out_time IS NULL
      AND ecr.clock_date = $2
      AND (ecr.current_working_store_id = $1 OR ecr.store_id = $1)
      AND ecr.break_start_time IS NULL OR ecr.break_end_time IS NOT NULL
  `, [storeId, today]);

  let totalStaff = dutyResult.rows.length;

  // Fallback: if no clock records, use assigned staff count
  if (totalStaff === 0) {
    const assignedResult = await pool.query(
      `SELECT count(DISTINCT staff_id)::int as c FROM staff_store_assignments WHERE store_id = $1 AND status = 'active'`,
      [storeId]
    );
    totalStaff = assignedResult.rows[0]?.c || 0;
  }

  if (totalStaff === 0) {
    return { status: 'available', label: 'Available', waitMinutes: 0, totalStaff: 0, busyStaff: 0, freeStaff: 0, nextFreeAt: null, summary: 'Check availability', updatedAt: nowUtc.toISOString() };
  }

  const onDutyIds = dutyResult.rows.map((r: any) => r.staff_id);

  // 3. Get busy staff from active_sessions
  const sessionsResult = await pool.query(`
    SELECT staff_id, start_time,
      COALESCE((services->0->>'duration')::int, 30) as est_mins
    FROM active_sessions WHERE store_id = $1
  `, [storeId]);

  // 4. Get busy staff from in-progress appointments
  const apptResult = await pool.query(`
    SELECT assigned_staff_id as staff_id,
      ($2::date + appointment_start_time)::timestamp as start_time,
      COALESCE(total_duration_minutes, 30) as est_mins
    FROM appointments
    WHERE store_id = $1 AND appointment_date = $2
      AND status = 'in_progress' AND is_deleted = false
  `, [storeId, today]);

  // Merge busy staff (deduplicate)
  const busyStaffMap = new Map<string, { startTime: Date; estMins: number }>();
  for (const r of sessionsResult.rows) {
    busyStaffMap.set(r.staff_id, { startTime: new Date(r.start_time), estMins: parseInt(r.est_mins) || 30 });
  }
  for (const r of apptResult.rows) {
    if (!busyStaffMap.has(r.staff_id)) {
      busyStaffMap.set(r.staff_id, { startTime: new Date(r.start_time), estMins: parseInt(r.est_mins) || 30 });
    }
  }

  const busyStaff = busyStaffMap.size;
  const freeStaff = Math.max(0, totalStaff - busyStaff);

  // 5. Calculate wait time & next free
  let waitMinutes = 0;
  let nextFreeAt: string | null = null;

  if (freeStaff === 0 && busyStaff > 0) {
    // Find earliest completion
    let earliestEnd = Infinity;
    for (const [, info] of busyStaffMap) {
      const elapsed = (nowUtc.getTime() - info.startTime.getTime()) / 60000;
      const remaining = Math.max(0, info.estMins - elapsed);
      if (remaining < earliestEnd) earliestEnd = remaining;
    }
    waitMinutes = Math.round(earliestEnd);
    const nextFreeDate = new Date(nowUtc.getTime() + earliestEnd * 60000);
    nextFreeAt = nextFreeDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  }

  // 6. Determine status
  let status: string;
  let label: string;
  if (freeStaff > 0 && busyStaff === 0) {
    status = 'no_wait'; label = 'No Waiting Time';
  } else if (freeStaff > 0) {
    status = 'available'; label = 'Available Now';
  } else if (busyStaff > 0 && waitMinutes === 0) {
    // All staff busy but can't estimate wait — show as medium
    status = 'medium'; label = 'Moderately Busy';
  } else if (waitMinutes <= 10) {
    status = 'available'; label = `Available · ~${waitMinutes} min`;
  } else if (waitMinutes <= 25) {
    status = 'medium'; label = `Moderately Busy · ~${waitMinutes} min wait`;
  } else {
    status = 'busy'; label = `Busy · ~${waitMinutes} min wait`;
  }

  const summary = freeStaff > 0
    ? `${freeStaff} of ${totalStaff} stylists free`
    : `All ${totalStaff} stylists occupied`;

  // Count active offers
  const offersResult = await pool.query(
    `SELECT count(*)::int as c FROM store_page_offers WHERE store_id = $1 AND is_active = true AND (valid_until IS NULL OR valid_until >= CURRENT_DATE)`,
    [storeId]
  );
  const offerCount = offersResult.rows[0]?.c || 0;

  return { status, label, waitMinutes, totalStaff, busyStaff, freeStaff, nextFreeAt, summary, offerCount, updatedAt: nowUtc.toISOString() };
}

// Public: Get busyness for a single store
// Public: Batch busyness for multiple stores (landing page) — MUST be before :storeId
app.get('/api/store-busyness/batch', async (req, res) => {
  try {
    const storeIdsParam = req.query.storeIds as string;
    if (!storeIdsParam) return res.json({});
    const storeIds = storeIdsParam.split(',').filter(Boolean).slice(0, 50);
    const results: Record<string, any> = {};
    const now = new Date();
    await Promise.all(storeIds.map(async (storeId) => {
      try {
        const bizDate = await timezoneService.getBusinessDateAndNow(storeId);
        results[storeId] = await calculateStoreBusyness(storeId, bizDate.today, now);
      } catch {
        results[storeId] = { status: 'available', label: 'Check availability', waitMinutes: 0, totalStaff: 0, busyStaff: 0, freeStaff: 0, nextFreeAt: null, summary: '', updatedAt: now.toISOString() };
      }
    }));
    res.json(results);
  } catch (error) {
    console.error('Error batch calculating busyness:', error);
    res.json({});
  }
});

app.get('/api/store-busyness/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const bizDate = await timezoneService.getBusinessDateAndNow(storeId);
    const result = await calculateStoreBusyness(storeId, bizDate.today, new Date());
    res.json(result);
  } catch (error) {
    console.error('Error calculating store busyness:', error);
    res.json({ status: 'available', label: 'Check availability', waitMinutes: 0, totalStaff: 0, busyStaff: 0, freeStaff: 0, nextFreeAt: null, summary: '', updatedAt: new Date().toISOString() });
  }
});

// ============================================
// STORE PAGE ENDPOINTS
// ============================================

// Public: Get store page data (aggregated)
// Resolve store by city + store slug (for public URLs like /Kozhikode/LikeMeTower)
app.get('/api/store-page/resolve/:city/:storeSlug', async (req, res) => {
  try {
    const { city, storeSlug } = req.params;
    // Match by normalizing: remove spaces/special chars, case-insensitive
    const result = await pool.query(`
      SELECT store_id as "storeId", store_name as "name", city
      FROM stores
      WHERE is_active = true
        AND LOWER(REPLACE(REPLACE(city, ' ', ''), '-', '')) = LOWER(REPLACE(REPLACE($1, ' ', ''), '-', ''))
        AND LOWER(REPLACE(REPLACE(REPLACE(store_name, ' ', ''), '-', ''), '''', '')) = LOWER(REPLACE(REPLACE(REPLACE($2, ' ', ''), '-', ''), '''', ''))
      LIMIT 1
    `, [city, storeSlug]);
    if (result.rows.length === 0) return sendNotFound(res, 'Store not found');
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error resolving store:', error);
    sendInternalError(res, 'Failed to resolve store');
  }
});

app.get('/api/store-page/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;

    // Get store basic info
    const storeResult = await pool.query(`
      SELECT s.store_id as "storeId", s.store_name as "name", s.address_line1 as "address", s.city, s.state, s.pincode,
        s.store_phone as "phone", s.whatsapp_number as "whatsapp", s.operating_hours as "operatingHours",
        s.latitude, s.longitude, s.accepts_walkins as "acceptsWalkins", s.accepts_online_booking as "acceptsOnlineBooking",
        be.business_name as "businessName", be.logo_url as "businessLogo"
      FROM stores s
      LEFT JOIN business_entities be ON be.business_id = s.business_id
      WHERE s.store_id = $1 AND s.is_active = true
    `, [storeId]);

    if (storeResult.rows.length === 0) return sendNotFound(res, 'Store not found');
    const store = storeResult.rows[0];

    // Get store page config (may not exist yet — auto-generate fallback)
    const pageResult = await pool.query(`SELECT * FROM store_pages WHERE store_id = $1`, [storeId]);
    const page = pageResult.rows[0] || null;

    // Get gallery
    const gallery = await pool.query(`SELECT id, media_type as "mediaType", media_data as "mediaData", caption, sort_order as "sortOrder" FROM store_page_gallery WHERE store_id = $1 AND is_active = true ORDER BY sort_order`, [storeId]);

    // Get highlights
    const highlights = await pool.query(`SELECT id, icon, title, description, sort_order as "sortOrder" FROM store_page_highlights WHERE store_id = $1 AND is_active = true ORDER BY sort_order`, [storeId]);

    // Get team (join staff + users for name, photo, rating)
    const team = await pool.query(`
      SELECT tf.id, tf.staff_id as "staffId", tf.bio, tf.badge, tf.is_featured as "isFeatured", tf.sort_order as "sortOrder",
        u.first_name || ' ' || u.last_name as "name", u.profile_photo_url as "photo",
        st.designation, st.specializations, st.skill_level as "skillLevel",
        st.rating, st.total_reviews as "totalReviews", st.total_services_completed as "totalServices"
      FROM store_page_team_features tf
      JOIN staff st ON st.staff_id = tf.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE tf.store_id = $1
      ORDER BY tf.sort_order
    `, [storeId]);

    // Get active offers
    const offers = await pool.query(`
      SELECT id, title, description, discount_text as "discountText", valid_from as "validFrom", valid_until as "validUntil", image, sort_order as "sortOrder"
      FROM store_page_offers WHERE store_id = $1 AND is_active = true
      AND (valid_until IS NULL OR valid_until >= CURRENT_DATE)
      ORDER BY sort_order
    `, [storeId]);

    // Get social links
    const socialLinks = await pool.query(`SELECT id, platform, url, sort_order as "sortOrder" FROM store_page_social_links WHERE store_id = $1 ORDER BY sort_order`, [storeId]);

    // Get section visibility
    const sections = await pool.query(`SELECT section_key as "key", is_visible as "isVisible", sort_order as "sortOrder" FROM store_page_sections WHERE store_id = $1 ORDER BY sort_order`, [storeId]);

    // Get top services (limited preview)
    const services = await pool.query(`
      SELECT sv.service_id as "serviceId", sv.service_name as "name", sv.service_description as "description",
        sv.image_url as "imageUrl", sv.duration_minutes as "duration", sv.gender_applicable as "gender",
        COALESCE(ss.custom_price, sv.base_price) as "price",
        sc.category_name as "category"
      FROM store_services ss
      JOIN services sv ON sv.service_id = ss.service_id
      LEFT JOIN service_categories sc ON sc.category_id = sv.category_id
      WHERE ss.store_id = $1 AND ss.is_available = true AND sv.status = 'active'
      ORDER BY ss.display_order, sv.display_order
      LIMIT 12
    `, [storeId]);

    // Get staff list (auto-generated team if no team_features configured)
    let autoTeam: any[] = [];
    if (team.rows.length === 0) {
      const staffResult = await pool.query(`
        SELECT st.staff_id as "staffId", u.first_name || ' ' || u.last_name as "name", u.profile_photo_url as "photo",
          st.designation, st.specializations, st.rating, st.total_reviews as "totalReviews"
        FROM staff st
        JOIN users u ON u.user_id = st.user_id
        WHERE st.primary_store_id = $1 AND st.status = 'active' AND st.is_deleted = false
        ORDER BY st.rating DESC NULLS LAST
        LIMIT 10
      `, [storeId]);
      autoTeam = staffResult.rows;
    }

    res.json({
      store,
      page: page ? {
        tagline: page.tagline,
        aboutText: page.about_text,
        brandStory: page.brand_story,
        yearsInBusiness: page.years_in_business,
        coverImage: page.cover_image,
        logoImage: page.logo_image,
        themeColor: page.theme_color,
        isPublished: page.is_published,
      } : null,
      gallery: gallery.rows,
      highlights: highlights.rows,
      team: team.rows.length > 0 ? team.rows : autoTeam,
      isAutoTeam: team.rows.length === 0,
      offers: offers.rows,
      socialLinks: socialLinks.rows,
      sections: sections.rows,
      services: services.rows,
    });
  } catch (error) {
    console.error('Error fetching store page:', error);
    sendInternalError(res, 'Failed to fetch store page');
  }
});

// Manage: Get store page data for editing
app.get('/api/store-page/:storeId/manage', async (req, res) => {
  try {
    const { storeId } = req.params;

    const page = await pool.query(`SELECT * FROM store_pages WHERE store_id = $1`, [storeId]);
    const gallery = await pool.query(`SELECT id, media_type as "mediaType", media_data as "mediaData", caption, sort_order as "sortOrder", is_active as "isActive" FROM store_page_gallery WHERE store_id = $1 ORDER BY sort_order`, [storeId]);
    const highlights = await pool.query(`SELECT id, icon, title, description, sort_order as "sortOrder", is_active as "isActive" FROM store_page_highlights WHERE store_id = $1 ORDER BY sort_order`, [storeId]);
    const teamFeatures = await pool.query(`
      SELECT tf.id, tf.staff_id as "staffId", tf.bio, tf.badge, tf.is_featured as "isFeatured", tf.sort_order as "sortOrder",
        u.first_name || ' ' || u.last_name as "name", u.profile_photo_url as "photo", st.designation
      FROM store_page_team_features tf
      JOIN staff st ON st.staff_id = tf.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE tf.store_id = $1 ORDER BY tf.sort_order
    `, [storeId]);
    const offers = await pool.query(`SELECT id, title, description, discount_text as "discountText", valid_from as "validFrom", valid_until as "validUntil", image, sort_order as "sortOrder", is_active as "isActive" FROM store_page_offers WHERE store_id = $1 ORDER BY sort_order`, [storeId]);
    const socialLinks = await pool.query(`SELECT id, platform, url, sort_order as "sortOrder" FROM store_page_social_links WHERE store_id = $1 ORDER BY sort_order`, [storeId]);
    const sections = await pool.query(`SELECT section_key as "key", is_visible as "isVisible", sort_order as "sortOrder" FROM store_page_sections WHERE store_id = $1 ORDER BY sort_order`, [storeId]);

    // Available staff for team feature selection
    const availableStaff = await pool.query(`
      SELECT st.staff_id as "staffId", u.first_name || ' ' || u.last_name as "name", u.profile_photo_url as "photo", st.designation
      FROM staff st JOIN users u ON u.user_id = st.user_id
      WHERE st.primary_store_id = $1 AND st.status = 'active' AND st.is_deleted = false
      ORDER BY u.first_name
    `, [storeId]);

    const p = page.rows[0];
    res.json({
      page: p ? {
        tagline: p.tagline, aboutText: p.about_text, brandStory: p.brand_story,
        yearsInBusiness: p.years_in_business, coverImage: p.cover_image, logoImage: p.logo_image,
        themeColor: p.theme_color, isPublished: p.is_published,
      } : null,
      gallery: gallery.rows,
      highlights: highlights.rows,
      teamFeatures: teamFeatures.rows,
      offers: offers.rows,
      socialLinks: socialLinks.rows,
      sections: sections.rows,
      availableStaff: availableStaff.rows,
    });
  } catch (error) {
    console.error('Error fetching store page manage:', error);
    sendInternalError(res, 'Failed to fetch store page data');
  }
});

// Update store page config
app.put('/api/store-page/:storeId', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { tagline, aboutText, brandStory, yearsInBusiness, coverImage, logoImage, themeColor, isPublished, sections } = req.body;

    // Get business_id from store
    const storeCheck = await pool.query(`SELECT business_id FROM stores WHERE store_id = $1`, [storeId]);
    if (storeCheck.rows.length === 0) return sendNotFound(res, 'Store not found');
    const businessId = storeCheck.rows[0].business_id;

    // Upsert store_pages
    await pool.query(`
      INSERT INTO store_pages (store_id, business_id, tagline, about_text, brand_story, years_in_business, cover_image, logo_image, theme_color, is_published)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (store_id) DO UPDATE SET
        tagline = COALESCE($3, store_pages.tagline),
        about_text = COALESCE($4, store_pages.about_text),
        brand_story = COALESCE($5, store_pages.brand_story),
        years_in_business = COALESCE($6, store_pages.years_in_business),
        cover_image = COALESCE($7, store_pages.cover_image),
        logo_image = COALESCE($8, store_pages.logo_image),
        theme_color = COALESCE($9, store_pages.theme_color),
        is_published = COALESCE($10, store_pages.is_published),
        updated_at = CURRENT_TIMESTAMP
    `, [storeId, businessId, tagline, aboutText, brandStory, yearsInBusiness, coverImage, logoImage, themeColor, isPublished]);

    // Upsert sections visibility if provided
    if (Array.isArray(sections)) {
      for (const s of sections) {
        await pool.query(`
          INSERT INTO store_page_sections (store_id, section_key, is_visible, sort_order)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (store_id, section_key) DO UPDATE SET is_visible = $3, sort_order = $4
        `, [storeId, s.key, s.isVisible, s.sortOrder || 0]);
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating store page:', error);
    sendInternalError(res, 'Failed to update store page');
  }
});

// Gallery CRUD
app.post('/api/store-page/:storeId/gallery', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { mediaType, mediaData, caption, sortOrder } = req.body;
    if (!mediaData) return sendBadRequest(res, 'mediaData is required');
    // Check gallery limit
    const count = await pool.query(`SELECT count(*) as c FROM store_page_gallery WHERE store_id = $1`, [storeId]);
    if (parseInt(count.rows[0].c) >= 20) return sendBadRequest(res, 'Maximum 20 gallery items per store');
    const result = await pool.query(
      `INSERT INTO store_page_gallery (store_id, media_type, media_data, caption, sort_order) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [storeId, mediaType || 'image', mediaData, caption, sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error adding gallery item:', error);
    sendInternalError(res, 'Failed to add gallery item');
  }
});

app.put('/api/store-page/:storeId/gallery/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { caption, sortOrder, isActive } = req.body;
    await pool.query(`UPDATE store_page_gallery SET caption = COALESCE($1, caption), sort_order = COALESCE($2, sort_order), is_active = COALESCE($3, is_active) WHERE id = $4`, [caption, sortOrder, isActive, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating gallery item:', error);
    sendInternalError(res, 'Failed to update gallery item');
  }
});

app.delete('/api/store-page/:storeId/gallery/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`DELETE FROM store_page_gallery WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting gallery item:', error);
    sendInternalError(res, 'Failed to delete gallery item');
  }
});

// Highlights bulk upsert
app.put('/api/store-page/:storeId/highlights', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { items } = req.body;
    if (!Array.isArray(items)) return sendBadRequest(res, 'items array required');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM store_page_highlights WHERE store_id = $1`, [storeId]);
      for (const item of items) {
        await client.query(
          `INSERT INTO store_page_highlights (store_id, icon, title, description, sort_order) VALUES ($1, $2, $3, $4, $5)`,
          [storeId, item.icon, item.title, item.description || '', item.sortOrder || 0]
        );
      }
      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating highlights:', error);
    sendInternalError(res, 'Failed to update highlights');
  }
});

// Team features bulk upsert
app.put('/api/store-page/:storeId/team-features', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { items } = req.body;
    if (!Array.isArray(items)) return sendBadRequest(res, 'items array required');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM store_page_team_features WHERE store_id = $1`, [storeId]);
      for (const item of items) {
        await client.query(
          `INSERT INTO store_page_team_features (store_id, staff_id, bio, badge, is_featured, sort_order) VALUES ($1, $2, $3, $4, $5, $6)`,
          [storeId, item.staffId, item.bio || '', item.badge || '', item.isFeatured !== false, item.sortOrder || 0]
        );
      }
      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating team features:', error);
    sendInternalError(res, 'Failed to update team features');
  }
});

// Offers CRUD
app.post('/api/store-page/:storeId/offers', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { title, description, discountText, validFrom, validUntil, image, sortOrder } = req.body;
    if (!title) return sendBadRequest(res, 'title is required');
    const result = await pool.query(
      `INSERT INTO store_page_offers (store_id, title, description, discount_text, valid_from, valid_until, image, sort_order) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [storeId, title, description, discountText, validFrom, validUntil, image, sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating offer:', error);
    sendInternalError(res, 'Failed to create offer');
  }
});

app.put('/api/store-page/:storeId/offers/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, discountText, validFrom, validUntil, image, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE store_page_offers SET title = COALESCE($1, title), description = COALESCE($2, description), discount_text = COALESCE($3, discount_text), valid_from = COALESCE($4, valid_from), valid_until = COALESCE($5, valid_until), image = COALESCE($6, image), sort_order = COALESCE($7, sort_order), is_active = COALESCE($8, is_active) WHERE id = $9`,
      [title, description, discountText, validFrom, validUntil, image, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating offer:', error);
    sendInternalError(res, 'Failed to update offer');
  }
});

app.delete('/api/store-page/:storeId/offers/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`DELETE FROM store_page_offers WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting offer:', error);
    sendInternalError(res, 'Failed to delete offer');
  }
});

// Social links bulk upsert
app.put('/api/store-page/:storeId/social-links', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { items } = req.body;
    if (!Array.isArray(items)) return sendBadRequest(res, 'items array required');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM store_page_social_links WHERE store_id = $1`, [storeId]);
      for (const item of items) {
        if (item.platform && item.url) {
          await client.query(
            `INSERT INTO store_page_social_links (store_id, platform, url, sort_order) VALUES ($1, $2, $3, $4)`,
            [storeId, item.platform, item.url, item.sortOrder || 0]
          );
        }
      }
      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating social links:', error);
    sendInternalError(res, 'Failed to update social links');
  }
});

// Copy store page from another store
app.post('/api/store-page/:storeId/copy-from/:sourceStoreId', writeLimiter, async (req, res) => {
  try {
    const { storeId, sourceStoreId } = req.params;
    const storeCheck = await pool.query(`SELECT business_id FROM stores WHERE store_id = $1`, [storeId]);
    if (storeCheck.rows.length === 0) return sendNotFound(res, 'Target store not found');
    const businessId = storeCheck.rows[0].business_id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Copy page config
      const sourcePage = await client.query(`SELECT * FROM store_pages WHERE store_id = $1`, [sourceStoreId]);
      if (sourcePage.rows.length > 0) {
        const sp = sourcePage.rows[0];
        await client.query(`
          INSERT INTO store_pages (store_id, business_id, tagline, about_text, brand_story, years_in_business, cover_image, logo_image, theme_color, is_published)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false)
          ON CONFLICT (store_id) DO UPDATE SET tagline=$3, about_text=$4, brand_story=$5, years_in_business=$6, cover_image=$7, logo_image=$8, theme_color=$9, is_published=false, updated_at=CURRENT_TIMESTAMP
        `, [storeId, businessId, sp.tagline, sp.about_text, sp.brand_story, sp.years_in_business, sp.cover_image, sp.logo_image, sp.theme_color]);
      }

      // Copy gallery
      await client.query(`DELETE FROM store_page_gallery WHERE store_id = $1`, [storeId]);
      await client.query(`INSERT INTO store_page_gallery (store_id, media_type, media_data, caption, sort_order) SELECT $1, media_type, media_data, caption, sort_order FROM store_page_gallery WHERE store_id = $2 AND is_active = true`, [storeId, sourceStoreId]);

      // Copy highlights
      await client.query(`DELETE FROM store_page_highlights WHERE store_id = $1`, [storeId]);
      await client.query(`INSERT INTO store_page_highlights (store_id, icon, title, description, sort_order) SELECT $1, icon, title, description, sort_order FROM store_page_highlights WHERE store_id = $2 AND is_active = true`, [storeId, sourceStoreId]);

      // Copy offers
      await client.query(`DELETE FROM store_page_offers WHERE store_id = $1`, [storeId]);
      await client.query(`INSERT INTO store_page_offers (store_id, title, description, discount_text, valid_from, valid_until, image, sort_order) SELECT $1, title, description, discount_text, valid_from, valid_until, image, sort_order FROM store_page_offers WHERE store_id = $2 AND is_active = true`, [storeId, sourceStoreId]);

      // Copy social links
      await client.query(`DELETE FROM store_page_social_links WHERE store_id = $1`, [storeId]);
      await client.query(`INSERT INTO store_page_social_links (store_id, platform, url, sort_order) SELECT $1, platform, url, sort_order FROM store_page_social_links WHERE store_id = $2`, [storeId, sourceStoreId]);

      // Copy sections
      await client.query(`DELETE FROM store_page_sections WHERE store_id = $1`, [storeId]);
      await client.query(`INSERT INTO store_page_sections (store_id, section_key, is_visible, sort_order) SELECT $1, section_key, is_visible, sort_order FROM store_page_sections WHERE store_id = $2`, [storeId, sourceStoreId]);

      // Note: team_features NOT copied (staff IDs are store-specific)

      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
    res.json({ success: true, message: 'Store page copied successfully. Team features not copied (staff may differ between stores).' });
  } catch (error) {
    console.error('Error copying store page:', error);
    sendInternalError(res, 'Failed to copy store page');
  }
});

// ============================================
// PUBLIC WEBSITE CONTENT ENDPOINTS
// ============================================

// Get all pricing page content (public, no auth)
app.get('/api/website/pricing', async (req, res) => {
  try {
    const [plans, comparison, addons, faqs, settings] = await Promise.all([
      pool.query(`SELECT id, name, slug, monthly_price as "monthlyPrice", staff_limit as "staffLimit", description, features, is_highlighted as "isHighlighted", sort_order as "sortOrder" FROM website_pricing_plans WHERE is_active = true ORDER BY sort_order`),
      pool.query(`SELECT id, category, feature_name as "featureName", starter_value as "startValue", professional_value as "growValue", enterprise_value as "enterpriseValue", expand_value as "expandValue", sort_order as "sortOrder" FROM website_pricing_comparison WHERE is_active = true ORDER BY sort_order`),
      pool.query(`SELECT id, name, price_label as "priceLabel", description, sort_order as "sortOrder" FROM website_addons WHERE is_active = true ORDER BY sort_order`),
      pool.query(`SELECT id, question, answer, sort_order as "sortOrder" FROM website_faqs WHERE is_active = true AND page = 'pricing' ORDER BY sort_order`),
      pool.query(`SELECT setting_key as "key", setting_value as "value" FROM website_settings`),
    ]);

    const settingsMap: Record<string, any> = {};
    settings.rows.forEach((r: any) => { settingsMap[r.key] = r.value; });

    res.json({
      plans: plans.rows,
      comparison: comparison.rows,
      addons: addons.rows,
      faqs: faqs.rows,
      settings: settingsMap,
    });
  } catch (error) {
    console.error('Error fetching website pricing:', error);
    sendInternalError(res, 'Failed to fetch pricing content');
  }
});

// Get all features page content (public, no auth)
app.get('/api/website/features', async (req, res) => {
  try {
    const [features, settings] = await Promise.all([
      pool.query(`SELECT id, feature_id as "featureId", label, icon, category, short_desc as "shortDesc", headline, description, highlights, sort_order as "sortOrder" FROM website_features WHERE is_active = true ORDER BY sort_order`),
      pool.query(`SELECT setting_key as "key", setting_value as "value" FROM website_settings`),
    ]);

    const settingsMap: Record<string, any> = {};
    settings.rows.forEach((r: any) => { settingsMap[r.key] = r.value; });

    res.json({
      features: features.rows,
      settings: settingsMap,
    });
  } catch (error) {
    console.error('Error fetching website features:', error);
    sendInternalError(res, 'Failed to fetch features content');
  }
});

// ============================================
// SUPERADMIN WEBSITE CONTENT MANAGEMENT
// ============================================

// --- Plans ---
app.get('/api/superadmin/website/plans', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, name, slug, monthly_price as "monthlyPrice", staff_limit as "staffLimit", description, features, is_highlighted as "isHighlighted", sort_order as "sortOrder", is_active as "isActive" FROM website_pricing_plans ORDER BY sort_order`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching plans:', error);
    sendInternalError(res, 'Failed to fetch plans');
  }
});

app.post('/api/superadmin/website/plans', writeLimiter, async (req, res) => {
  try {
    const { name, slug, monthlyPrice, staffLimit, description, features, isHighlighted, sortOrder } = req.body;
    if (!name || !slug || monthlyPrice === undefined) return sendBadRequest(res, 'name, slug, and monthlyPrice are required');
    const result = await pool.query(
      `INSERT INTO website_pricing_plans (name, slug, monthly_price, staff_limit, description, features, is_highlighted, sort_order) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [name, slug, monthlyPrice, staffLimit || '', description || '', JSON.stringify(features || []), isHighlighted || false, sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating plan:', error);
    sendInternalError(res, 'Failed to create plan');
  }
});

app.put('/api/superadmin/website/plans/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, monthlyPrice, staffLimit, description, features, isHighlighted, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_pricing_plans SET name = COALESCE($1, name), slug = COALESCE($2, slug), monthly_price = COALESCE($3, monthly_price), staff_limit = COALESCE($4, staff_limit), description = COALESCE($5, description), features = COALESCE($6, features), is_highlighted = COALESCE($7, is_highlighted), sort_order = COALESCE($8, sort_order), is_active = COALESCE($9, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $10`,
      [name, slug, monthlyPrice, staffLimit, description, features ? JSON.stringify(features) : null, isHighlighted, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating plan:', error);
    sendInternalError(res, 'Failed to update plan');
  }
});

app.delete('/api/superadmin/website/plans/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE website_pricing_plans SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting plan:', error);
    sendInternalError(res, 'Failed to delete plan');
  }
});

// --- Plan Features (unified feature list with plan assignments) ---
app.get('/api/superadmin/website/plan-features', async (req, res) => {
  try {
    const features = await pool.query(`SELECT id, label, sort_order as "sortOrder", is_active as "isActive" FROM website_plan_features ORDER BY sort_order`);
    const assignments = await pool.query(`SELECT feature_id as "featureId", plan_id as "planId" FROM website_plan_feature_assignments`);
    const assignmentMap: Record<string, string[]> = {};
    assignments.rows.forEach((a: any) => {
      if (!assignmentMap[a.featureId]) assignmentMap[a.featureId] = [];
      assignmentMap[a.featureId].push(a.planId);
    });
    res.json(features.rows.map((f: any) => ({ ...f, planIds: assignmentMap[f.id] || [] })));
  } catch (error) {
    console.error('Error fetching plan features:', error);
    sendInternalError(res, 'Failed to fetch plan features');
  }
});

app.post('/api/superadmin/website/plan-features', writeLimiter, async (req, res) => {
  try {
    const { label, sortOrder } = req.body;
    if (!label) return sendBadRequest(res, 'label is required');
    const result = await pool.query(`INSERT INTO website_plan_features (label, sort_order) VALUES ($1, $2) RETURNING id`, [label, sortOrder || 0]);
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating plan feature:', error);
    sendInternalError(res, 'Failed to create plan feature');
  }
});

app.post('/api/superadmin/website/plan-features/reorder', writeLimiter, async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items)) return sendBadRequest(res, 'items must be an array of {id, sortOrder}');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const item of items) {
        await client.query(`UPDATE website_plan_features SET sort_order = $1 WHERE id = $2`, [item.sortOrder, item.id]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error reordering plan features:', error);
    sendInternalError(res, 'Failed to reorder');
  }
});

app.put('/api/superadmin/website/plan-features/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { label, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_plan_features SET label = COALESCE($1, label), sort_order = COALESCE($2, sort_order), is_active = COALESCE($3, is_active) WHERE id = $4`,
      [label, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating plan feature:', error);
    sendInternalError(res, 'Failed to update plan feature');
  }
});

app.delete('/api/superadmin/website/plan-features/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`DELETE FROM website_plan_features WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting plan feature:', error);
    sendInternalError(res, 'Failed to delete plan feature');
  }
});

app.put('/api/superadmin/website/plan-features/:id/assignments', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { planIds } = req.body;
    if (!Array.isArray(planIds)) return sendBadRequest(res, 'planIds must be an array');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`DELETE FROM website_plan_feature_assignments WHERE feature_id = $1`, [id]);
      for (const planId of planIds) {
        await client.query(`INSERT INTO website_plan_feature_assignments (feature_id, plan_id) VALUES ($1, $2)`, [id, planId]);
      }
      // Sync JSONB features column on affected plans
      const allPlans = await client.query(`SELECT id FROM website_pricing_plans`);
      for (const plan of allPlans.rows) {
        const featResult = await client.query(
          `SELECT f.label FROM website_plan_features f JOIN website_plan_feature_assignments a ON a.feature_id = f.id WHERE a.plan_id = $1 AND f.is_active = true ORDER BY f.sort_order`,
          [plan.id]
        );
        await client.query(`UPDATE website_pricing_plans SET features = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [JSON.stringify(featResult.rows.map((r: any) => r.label)), plan.id]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating plan feature assignments:', error);
    sendInternalError(res, 'Failed to update assignments');
  }
});

// --- Comparison ---
app.get('/api/superadmin/website/comparison', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, category, feature_name as "featureName", starter_value as "startValue", professional_value as "growValue", enterprise_value as "enterpriseValue", expand_value as "expandValue", sort_order as "sortOrder", is_active as "isActive" FROM website_pricing_comparison ORDER BY sort_order`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching comparison:', error);
    sendInternalError(res, 'Failed to fetch comparison');
  }
});

app.post('/api/superadmin/website/comparison', writeLimiter, async (req, res) => {
  try {
    const { category, featureName, startValue, growValue, expandValue, enterpriseValue, sortOrder } = req.body;
    if (!category || !featureName) return sendBadRequest(res, 'category and featureName are required');
    const result = await pool.query(
      `INSERT INTO website_pricing_comparison (category, feature_name, starter_value, professional_value, expand_value, enterprise_value, sort_order) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [category, featureName, startValue || 'false', growValue || 'false', expandValue || 'false', enterpriseValue || 'false', sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating comparison:', error);
    sendInternalError(res, 'Failed to create comparison row');
  }
});

app.put('/api/superadmin/website/comparison/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { category, featureName, startValue, growValue, expandValue, enterpriseValue, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_pricing_comparison SET category = COALESCE($1, category), feature_name = COALESCE($2, feature_name), starter_value = COALESCE($3, starter_value), professional_value = COALESCE($4, professional_value), expand_value = COALESCE($5, expand_value), enterprise_value = COALESCE($6, enterprise_value), sort_order = COALESCE($7, sort_order), is_active = COALESCE($8, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $9`,
      [category, featureName, startValue, growValue, expandValue, enterpriseValue, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating comparison:', error);
    sendInternalError(res, 'Failed to update comparison');
  }
});

app.delete('/api/superadmin/website/comparison/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE website_pricing_comparison SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting comparison:', error);
    sendInternalError(res, 'Failed to delete comparison');
  }
});

// --- Add-ons ---
app.get('/api/superadmin/website/addons', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, name, price_label as "priceLabel", description, sort_order as "sortOrder", is_active as "isActive" FROM website_addons ORDER BY sort_order`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching addons:', error);
    sendInternalError(res, 'Failed to fetch addons');
  }
});

app.post('/api/superadmin/website/addons', writeLimiter, async (req, res) => {
  try {
    const { name, priceLabel, description, sortOrder } = req.body;
    if (!name || !priceLabel) return sendBadRequest(res, 'name and priceLabel are required');
    const result = await pool.query(
      `INSERT INTO website_addons (name, price_label, description, sort_order) VALUES ($1, $2, $3, $4) RETURNING id`,
      [name, priceLabel, description || '', sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating addon:', error);
    sendInternalError(res, 'Failed to create addon');
  }
});

app.put('/api/superadmin/website/addons/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, priceLabel, description, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_addons SET name = COALESCE($1, name), price_label = COALESCE($2, price_label), description = COALESCE($3, description), sort_order = COALESCE($4, sort_order), is_active = COALESCE($5, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $6`,
      [name, priceLabel, description, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating addon:', error);
    sendInternalError(res, 'Failed to update addon');
  }
});

app.delete('/api/superadmin/website/addons/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE website_addons SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting addon:', error);
    sendInternalError(res, 'Failed to delete addon');
  }
});

// --- FAQs ---
app.get('/api/superadmin/website/faqs', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, page, question, answer, sort_order as "sortOrder", is_active as "isActive" FROM website_faqs ORDER BY page, sort_order`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching faqs:', error);
    sendInternalError(res, 'Failed to fetch faqs');
  }
});

app.post('/api/superadmin/website/faqs', writeLimiter, async (req, res) => {
  try {
    const { page, question, answer, sortOrder } = req.body;
    if (!question || !answer) return sendBadRequest(res, 'question and answer are required');
    const result = await pool.query(
      `INSERT INTO website_faqs (page, question, answer, sort_order) VALUES ($1, $2, $3, $4) RETURNING id`,
      [page || 'pricing', question, answer, sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating faq:', error);
    sendInternalError(res, 'Failed to create faq');
  }
});

app.put('/api/superadmin/website/faqs/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { page, question, answer, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_faqs SET page = COALESCE($1, page), question = COALESCE($2, question), answer = COALESCE($3, answer), sort_order = COALESCE($4, sort_order), is_active = COALESCE($5, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $6`,
      [page, question, answer, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating faq:', error);
    sendInternalError(res, 'Failed to update faq');
  }
});

app.delete('/api/superadmin/website/faqs/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE website_faqs SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting faq:', error);
    sendInternalError(res, 'Failed to delete faq');
  }
});

// --- Features ---
app.get('/api/superadmin/website/features', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, feature_id as "featureId", label, icon, category, short_desc as "shortDesc", headline, description, highlights, sort_order as "sortOrder", is_active as "isActive" FROM website_features ORDER BY sort_order`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching features:', error);
    sendInternalError(res, 'Failed to fetch features');
  }
});

app.post('/api/superadmin/website/features', writeLimiter, async (req, res) => {
  try {
    const { featureId, label, icon, category, shortDesc, headline, description, highlights, sortOrder } = req.body;
    if (!featureId || !label || !icon || !category) return sendBadRequest(res, 'featureId, label, icon, and category are required');
    const result = await pool.query(
      `INSERT INTO website_features (feature_id, label, icon, category, short_desc, headline, description, highlights, sort_order) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [featureId, label, icon, category, shortDesc || '', headline || '', description || '', JSON.stringify(highlights || []), sortOrder || 0]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating feature:', error);
    sendInternalError(res, 'Failed to create feature');
  }
});

app.put('/api/superadmin/website/features/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { featureId, label, icon, category, shortDesc, headline, description, highlights, sortOrder, isActive } = req.body;
    await pool.query(
      `UPDATE website_features SET feature_id = COALESCE($1, feature_id), label = COALESCE($2, label), icon = COALESCE($3, icon), category = COALESCE($4, category), short_desc = COALESCE($5, short_desc), headline = COALESCE($6, headline), description = COALESCE($7, description), highlights = COALESCE($8, highlights), sort_order = COALESCE($9, sort_order), is_active = COALESCE($10, is_active), updated_at = CURRENT_TIMESTAMP WHERE id = $11`,
      [featureId, label, icon, category, shortDesc, headline, description, highlights ? JSON.stringify(highlights) : null, sortOrder, isActive, id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating feature:', error);
    sendInternalError(res, 'Failed to update feature');
  }
});

app.delete('/api/superadmin/website/features/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE website_features SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting feature:', error);
    sendInternalError(res, 'Failed to delete feature');
  }
});

// --- Website Settings ---
app.get('/api/superadmin/website/settings', async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, setting_key as "key", setting_value as "value", description FROM website_settings ORDER BY setting_key`);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching website settings:', error);
    sendInternalError(res, 'Failed to fetch website settings');
  }
});

app.put('/api/superadmin/website/settings/:key', writeLimiter, async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    if (value === undefined) return sendBadRequest(res, 'value is required');
    const result = await pool.query(
      `UPDATE website_settings SET setting_value = $1, updated_at = CURRENT_TIMESTAMP WHERE setting_key = $2 RETURNING id`,
      [JSON.stringify(value), key]
    );
    if (result.rows.length === 0) {
      await pool.query(
        `INSERT INTO website_settings (setting_key, setting_value) VALUES ($1, $2)`,
        [key, JSON.stringify(value)]
      );
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating website setting:', error);
    sendInternalError(res, 'Failed to update website setting');
  }
});

// ============================================
// SUBSCRIPTION PLAN & CUSTOM PRICING
// ============================================

// Change plan + set custom pricing (SuperAdmin)
app.put('/api/superadmin/tenants/:id/plan', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) return sendBadRequest(res, 'Invalid tenant ID');

    const { plan, customPrice, reason, expiresAt, changedBy } = req.body;
    if (!plan || !['start', 'starter', 'grow', 'professional', 'expand', 'enterprise'].includes(plan)) {
      return sendBadRequest(res, 'Valid plan required: starter, professional, enterprise');
    }

    // Get current plan info
    const current = await pool.query(
      `SELECT subscription_plan, custom_monthly_price FROM business_entities WHERE business_id = $1`,
      [id]
    );
    if (current.rows.length === 0) return sendNotFound(res, 'Tenant not found');

    const oldPlan = current.rows[0].subscription_plan || 'starter';
    const oldPrice = current.rows[0].custom_monthly_price;

    // Get standard price for the new plan
    const planPriceResult = await pool.query(
      `SELECT monthly_price FROM website_pricing_plans WHERE slug = $1 AND is_active = true`,
      [plan]
    );
    const standardPrice = planPriceResult.rows[0]?.monthly_price || null;

    // Update business entity
    const updateFields: string[] = [
      'subscription_plan = $1',
      'plan_changed_at = CURRENT_TIMESTAMP',
    ];
    const updateValues: any[] = [plan];
    let paramIdx = 1;

    if (customPrice !== undefined) {
      paramIdx++;
      updateFields.push(`custom_monthly_price = $${paramIdx}`);
      updateValues.push(customPrice || null);
    }
    if (reason !== undefined) {
      paramIdx++;
      updateFields.push(`custom_price_reason = $${paramIdx}`);
      updateValues.push(reason || null);
    }
    if (changedBy) {
      paramIdx++;
      updateFields.push(`custom_price_set_by = $${paramIdx}`);
      updateValues.push(changedBy);
    }
    if (expiresAt !== undefined) {
      paramIdx++;
      updateFields.push(`custom_price_expires_at = $${paramIdx}`);
      updateValues.push(expiresAt || null);
    }

    paramIdx++;
    updateValues.push(id);

    await pool.query(
      `UPDATE business_entities SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE business_id = $${paramIdx}`,
      updateValues
    );

    // Log to history
    await pool.query(
      `INSERT INTO plan_change_history (business_id, old_plan, new_plan, old_price, new_price, custom_price, changed_by, changed_by_role, reason) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, oldPlan, plan, oldPrice, standardPrice, customPrice || null, changedBy || null, 'superadmin', reason || null]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error changing plan:', error);
    sendInternalError(res, 'Failed to change plan');
  }
});

// Get plan change history (SuperAdmin)
app.get('/api/superadmin/tenants/:id/plan-history', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) return sendBadRequest(res, 'Invalid tenant ID');

    const result = await pool.query(`
      SELECT
        pch.id, pch.old_plan as "oldPlan", pch.new_plan as "newPlan",
        pch.old_price as "oldPrice", pch.new_price as "newPrice",
        pch.custom_price as "customPrice",
        pch.changed_by_role as "changedByRole", pch.reason,
        pch.created_at as "changedAt",
        u.display_name as "changedByName"
      FROM plan_change_history pch
      LEFT JOIN users u ON pch.changed_by = u.user_id
      WHERE pch.business_id = $1
      ORDER BY pch.created_at DESC
      LIMIT 50
    `, [id]);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching plan history:', error);
    sendInternalError(res, 'Failed to fetch plan history');
  }
});

// Get subscription info for owner
app.get('/api/account/subscription', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId || !isValidUUID(businessId as string)) return sendBadRequest(res, 'businessId required');

    // Check if subscription_plan column exists
    const colCheck = await pool.query(`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'business_entities' AND column_name = 'subscription_plan') as exists
    `);

    let result;
    if (colCheck.rows[0].exists) {
      result = await pool.query(`
        SELECT
          be.subscription_plan as "plan",
          be.subscription_type as "subscriptionType",
          be.custom_monthly_price as "customPrice",
          be.custom_price_reason as "customPriceReason",
          be.custom_price_expires_at as "customPriceExpiresAt",
          be.trial_started_at as "trialStartedAt",
          be.trial_ends_at as "trialEndsAt",
          be.plan_changed_at as "planChangedAt"
        FROM business_entities be
        WHERE be.business_id = $1 AND be.is_deleted = false
      `, [businessId]);
    } else {
      result = await pool.query(`
        SELECT
          'starter' as "plan",
          be.subscription_type as "subscriptionType",
          NULL::integer as "customPrice",
          NULL::text as "customPriceReason",
          NULL::timestamp as "customPriceExpiresAt",
          be.trial_started_at as "trialStartedAt",
          be.trial_ends_at as "trialEndsAt",
          NULL::timestamp as "planChangedAt"
        FROM business_entities be
        WHERE be.business_id = $1 AND be.is_deleted = false
      `, [businessId]);
    }

    if (result.rows.length === 0) return sendNotFound(res, 'Business not found');

    const sub = result.rows[0];

    // Check if custom price has expired
    if (sub.customPriceExpiresAt && new Date(sub.customPriceExpiresAt) < new Date()) {
      sub.customPrice = null;
      sub.customPriceReason = null;
    }

    // Get plan details from website_pricing_plans (if table exists)
    let planDetails = null;
    let allPlansRows: any[] = [];
    try {
      const planResult = await pool.query(
        `SELECT name, slug, monthly_price as "monthlyPrice", staff_limit as "staffLimit", description, features FROM website_pricing_plans WHERE slug = $1 AND is_active = true`,
        [sub.plan || 'starter']
      );
      planDetails = planResult.rows[0] || null;

      const allPlans = await pool.query(
        `SELECT name, slug, monthly_price as "monthlyPrice", staff_limit as "staffLimit", description, features, is_highlighted as "isHighlighted" FROM website_pricing_plans WHERE is_active = true ORDER BY sort_order`
      );
      allPlansRows = allPlans.rows;
    } catch (e) {
      // Table may not exist yet - use defaults
      allPlansRows = [
        { name: 'Start', slug: 'start', monthlyPrice: 749, staffLimit: 'Unlimited Users', description: 'Individuals and small teams', features: ['1 Branch', 'Unlimited Users', 'Unlimited POS Transactions', 'Inventory Management', 'Sales Management', 'Customer Management', 'Reports and Dashboards', 'GST Reports and Filing', 'Pocket Mobile App'], isHighlighted: false },
        { name: 'Grow', slug: 'grow', monthlyPrice: 1499, staffLimit: 'Unlimited Users', description: 'Growing businesses', features: ['Everything in Start', 'Appointments & Scheduling', 'Membership Management', 'Offer Management', 'Attendance Management', 'WhatsApp Marketing', 'Feedback Management', 'Priority Support'], isHighlighted: true },
        { name: 'Expand', slug: 'expand', monthlyPrice: 2499, staffLimit: 'Unlimited Users', description: 'Advanced companies', features: ['Everything in Start and Grow', 'Loyalty Program', 'Online Booking', 'Multi-Store Inventory', 'Gift Card Management', 'Lead Management', 'Dedicated Account Manager'], isHighlighted: false },
        { name: 'Enterprise', slug: 'enterprise', monthlyPrice: 0, staffLimit: 'Unlimited Users', description: 'For large volume and growing business', features: ['Everything in Start, Grow, and Expand', 'Customized Solution', 'White Label', 'ERP Integrations', 'Order Management'], isHighlighted: false },
      ];
      planDetails = allPlansRows.find(p => p.slug === (sub.plan || 'starter')) || allPlansRows[0];
    }

    res.json({
      ...sub,
      planDetails,
      allPlans: allPlansRows,
      effectivePrice: sub.customPrice || planDetails?.monthlyPrice || null,
    });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    sendInternalError(res, 'Failed to fetch subscription');
  }
});

// Owner self-serve upgrade
app.put('/api/account/upgrade', writeLimiter, async (req, res) => {
  try {
    const { businessId, newPlan, userId } = req.body;
    if (!businessId || !isValidUUID(businessId)) return sendBadRequest(res, 'businessId required');
    if (!newPlan || !['start', 'starter', 'grow', 'professional', 'expand', 'enterprise'].includes(newPlan)) {
      return sendBadRequest(res, 'Valid plan required: starter, professional, enterprise');
    }

    const planOrder: Record<string, number> = { starter: 0, start: 1, grow: 2, professional: 2, expand: 3, enterprise: 4 };

    // Get current plan
    const current = await pool.query(
      `SELECT subscription_plan, custom_monthly_price FROM business_entities WHERE business_id = $1 AND is_deleted = false`,
      [businessId]
    );
    if (current.rows.length === 0) return sendNotFound(res, 'Business not found');

    const oldPlan = current.rows[0].subscription_plan || 'starter';
    const oldPrice = current.rows[0].custom_monthly_price;

    // Only allow upgrades
    if ((planOrder[newPlan as keyof typeof planOrder] || 0) <= (planOrder[oldPlan as keyof typeof planOrder] || 0)) {
      return sendBadRequest(res, 'Can only upgrade to a higher plan. Contact support for downgrades.');
    }

    // Get new plan price
    const planResult = await pool.query(
      `SELECT monthly_price FROM website_pricing_plans WHERE slug = $1 AND is_active = true`,
      [newPlan]
    );
    const newPrice = planResult.rows[0]?.monthly_price || null;

    // Update plan (clear custom price on upgrade - gets standard price)
    await pool.query(
      `UPDATE business_entities SET subscription_plan = $1, custom_monthly_price = NULL, custom_price_reason = NULL, custom_price_expires_at = NULL, plan_changed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE business_id = $2`,
      [newPlan, businessId]
    );

    // Log history
    await pool.query(
      `INSERT INTO plan_change_history (business_id, old_plan, new_plan, old_price, new_price, changed_by, changed_by_role, reason) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [businessId, oldPlan, newPlan, oldPrice, newPrice, userId || null, 'owner', 'Self-serve upgrade']
    );

    res.json({ success: true, plan: newPlan });
  } catch (error) {
    console.error('Error upgrading plan:', error);
    sendInternalError(res, 'Failed to upgrade plan');
  }
});

// SuperAdmin: Force close a stale store operation and optionally open new day
app.post('/api/superadmin/store-ops/fix', writeLimiter, async (req, res) => {
  try {
    const { storeId, action, closingCash, openingCash } = req.body;
    if (!storeId) return sendBadRequest(res, 'storeId required');

    if (action === 'close-stale') {
      // Find any unclosed operations for this store
      const unclosed = await pool.query(`
        SELECT operation_date, opened_at, opening_cash FROM store_daily_operations
        WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL
        ORDER BY operation_date DESC
      `, [storeId]);

      if (unclosed.rows.length === 0) {
        return sendBadRequest(res, 'No unclosed operations found');
      }

      // Close all unclosed operations
      const result = await pool.query(`
        UPDATE store_daily_operations
        SET status = 'closed', closed_at = NOW(), closing_cash = COALESCE($2, opening_cash), auto_closed = true,
            closing_notes = 'Admin fix: force closed stale operation'
        WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL
        RETURNING operation_date, opened_at
      `, [storeId, closingCash || null]);

      // Update store status
      await pool.query(`UPDATE stores SET operational_status = 'closed', updated_at = NOW() WHERE store_id = $1`, [storeId]);

      res.json({ success: true, message: `Closed ${result.rows.length} stale operation(s)`, closed: result.rows });
    } else if (action === 'open-today') {
      // Get today's IST date
      const dateResult = await pool.query(`SELECT (NOW() AT TIME ZONE 'Asia/Kolkata')::date as today`);
      const today = dateResult.rows[0].today;

      // Check if already has today's record
      const existing = await pool.query(`
        SELECT operation_date, status FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2
      `, [storeId, today]);

      if (existing.rows.length > 0 && existing.rows[0].status === 'opened') {
        return sendBadRequest(res, 'Store already has an open operation for today');
      }

      if (existing.rows.length > 0) {
        await pool.query(`
          UPDATE store_daily_operations SET status = 'opened', opened_at = NOW(), opening_cash = $2, closed_at = NULL, closing_cash = NULL
          WHERE store_id = $1 AND operation_date = $3
        `, [storeId, openingCash || 0, today]);
      } else {
        await pool.query(`
          INSERT INTO store_daily_operations (store_id, operation_date, status, opened_at, opening_cash)
          VALUES ($1, $2, 'opened', NOW(), $3)
        `, [storeId, today, openingCash || 0]);
      }

      await pool.query(`UPDATE stores SET operational_status = 'open', last_opened_at = NOW(), updated_at = NOW() WHERE store_id = $1`, [storeId]);

      res.json({ success: true, message: `Opened store for ${today}`, operationDate: today });
    } else if (action === 'status') {
      const ops = await pool.query(`
        SELECT operation_date, status, opened_at, closed_at, opening_cash, closing_cash, auto_closed
        FROM store_daily_operations WHERE store_id = $1
        ORDER BY operation_date DESC LIMIT 7
      `, [storeId]);
      const store = await pool.query(`SELECT store_name, operational_status FROM stores WHERE store_id = $1`, [storeId]);
      res.json({ store: store.rows[0], operations: ops.rows });
    } else {
      return sendBadRequest(res, 'action must be: close-stale, open-today, or status');
    }
  } catch (error) {
    console.error('Error in store-ops fix:', error);
    sendInternalError(res, 'Failed to fix store operation');
  }
});

// ============================================
// CAMPAIGN CREATOR API
// ============================================

// Get campaign templates (global + business-specific)
app.get('/api/campaign-templates', async (req, res) => {
  try {
    const { businessId, campaignType, channel } = req.query;
    let query = `SELECT id, business_id as "businessId", template_name as "templateName", campaign_type as "campaignType",
                        channel, subject, message_content as "messageContent", cta_text as "ctaText", cta_link as "ctaLink",
                        image_url as "imageUrl", is_system as "isSystem", sort_order as "sortOrder"
                 FROM campaign_templates WHERE is_active = true`;
    const params: any[] = [];
    const conditions: string[] = [];

    // Show global (is_system) + business-specific templates
    if (businessId) {
      conditions.push(`(business_id IS NULL OR business_id = $${params.length + 1})`);
      params.push(businessId);
    } else {
      conditions.push(`business_id IS NULL`);
    }
    if (campaignType) {
      conditions.push(`campaign_type = $${params.length + 1}`);
      params.push(campaignType);
    }
    if (channel) {
      conditions.push(`channel = $${params.length + 1}`);
      params.push(channel);
    }
    if (conditions.length > 0) query += ' AND ' + conditions.join(' AND ');
    query += ' ORDER BY sort_order, template_name';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching campaign templates:', error);
    sendInternalError(res, 'Failed to fetch templates');
  }
});

// Save a new custom template (business-specific)
app.post('/api/campaign-templates', writeLimiter, async (req, res) => {
  try {
    const { businessId, templateName, campaignType, channel, messageContent, ctaText, subject } = req.body;
    if (!businessId || !templateName || !messageContent) {
      return sendBadRequest(res, 'businessId, templateName, and messageContent are required');
    }
    // Check for duplicate name within same business + type
    const existing = await pool.query(
      `SELECT id FROM campaign_templates WHERE business_id = $1 AND LOWER(template_name) = LOWER($2) AND campaign_type = $3 AND is_active = true`,
      [businessId, templateName, campaignType || 'promotion']
    );
    if (existing.rows.length > 0) {
      return sendBadRequest(res, 'A template with this name already exists');
    }
    const result = await pool.query(`
      INSERT INTO campaign_templates (business_id, template_name, campaign_type, channel, message_content, cta_text, subject, is_system, sort_order)
      VALUES ($1, $2, $3, $4, $5, $6, $7, false, 100)
      RETURNING id, template_name as "templateName"
    `, [businessId, templateName, campaignType || 'promotion', channel || 'sms', messageContent, ctaText || null, subject || null]);
    res.json({ success: true, ...result.rows[0] });
  } catch (error) {
    console.error('Error saving template:', error);
    sendInternalError(res, 'Failed to save template');
  }
});

// Update a custom template
app.put('/api/campaign-templates/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { templateName, messageContent, ctaText, channel } = req.body;
    await pool.query(`
      UPDATE campaign_templates SET
        template_name = COALESCE($1, template_name),
        message_content = COALESCE($2, message_content),
        cta_text = COALESCE($3, cta_text),
        channel = COALESCE($4, channel),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $5 AND is_system = false
    `, [templateName, messageContent, ctaText, channel, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating template:', error);
    sendInternalError(res, 'Failed to update template');
  }
});

// Delete a custom template
app.delete('/api/campaign-templates/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`UPDATE campaign_templates SET is_active = false WHERE id = $1 AND is_system = false`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting template:', error);
    sendInternalError(res, 'Failed to delete template');
  }
});

// Get festival library
app.get('/api/festival-library', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, festival_name as "festivalName", month, day, region,
             default_message as "defaultMessage", default_discount as "defaultDiscount",
             default_services as "defaultServices", image_url as "imageUrl"
      FROM festival_library WHERE is_active = true ORDER BY month, day
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching festival library:', error);
    sendInternalError(res, 'Failed to fetch festivals');
  }
});

// List campaigns for a business
app.get('/api/campaigns', async (req, res) => {
  try {
    const { businessId, status, campaignType } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    let query = `SELECT campaign_id as "id", campaign_name as "name", campaign_type as "campaignType",
                        channel, status, message_content as "messageContent",
                        target_criteria as "targetCriteria",
                        recipient_count as "recipientCount", sent_count as "sentCount",
                        delivered_count as "deliveredCount", failed_count as "failedCount",
                        clicked_count as "clickedCount", converted_count as "convertedCount",
                        scheduled_at as "scheduledAt", sent_at as "sentAt",
                        created_at as "createdAt"
                 FROM marketing_campaigns WHERE business_id = $1`;
    const params: any[] = [businessId];

    if (status) { query += ` AND status = $${params.length + 1}`; params.push(status); }
    if (campaignType) { query += ` AND campaign_type = $${params.length + 1}`; params.push(campaignType); }
    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    sendInternalError(res, 'Failed to fetch campaigns');
  }
});

// Create a campaign
app.post('/api/campaigns', writeLimiter, async (req, res) => {
  try {
    const { businessId, name, campaignType, channel, messageContent, subject,
            targetCriteria, scheduledAt, ctaText, ctaLink, imageUrl,
            includeCoupon, couponCode, couponDiscountType, couponDiscountValue,
            couponMinBill, couponValidDays, createdBy } = req.body;

    if (!businessId || !name || !messageContent) {
      return sendBadRequest(res, 'businessId, name, and messageContent are required');
    }

    const result = await pool.query(`
      INSERT INTO marketing_campaigns (
        business_id, campaign_name, campaign_type, channel, message_content,
        template_id, target_criteria, scheduled_at, status,
        include_coupon, coupon_code, coupon_discount_type, coupon_discount_value,
        coupon_min_bill, coupon_valid_days, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING campaign_id as "id"
    `, [
      businessId, name, campaignType || 'promotion', channel || 'sms', messageContent,
      subject || null, targetCriteria ? JSON.stringify(targetCriteria) : null,
      scheduledAt || null, scheduledAt ? 'scheduled' : 'draft',
      includeCoupon || false, couponCode || null, couponDiscountType || null,
      couponDiscountValue || null, couponMinBill || null, couponValidDays || null,
      createdBy || null
    ]);

    res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    console.error('Error creating campaign:', error);
    sendInternalError(res, 'Failed to create campaign');
  }
});

// Get campaign details
app.get('/api/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT campaign_id as "id", campaign_name as "name", campaign_type as "campaignType",
             channel, status, message_content as "messageContent", template_id as "subject",
             target_criteria as "targetCriteria",
             include_coupon as "includeCoupon", coupon_code as "couponCode",
             coupon_discount_type as "couponDiscountType", coupon_discount_value as "couponDiscountValue",
             recipient_count as "recipientCount", sent_count as "sentCount",
             delivered_count as "deliveredCount", failed_count as "failedCount",
             clicked_count as "clickedCount", converted_count as "convertedCount",
             scheduled_at as "scheduledAt", sent_at as "sentAt", created_at as "createdAt"
      FROM marketing_campaigns WHERE campaign_id = $1
    `, [id]);

    if (result.rows.length === 0) return sendNotFound(res, 'Campaign');

    // Get recipients
    const recipients = await pool.query(`
      SELECT client_phone as "phone", client_name as "name", channel, status,
             sent_at as "sentAt", delivered_at as "deliveredAt", error_message as "error"
      FROM marketing_recipients WHERE campaign_id = $1 ORDER BY sent_at DESC LIMIT 100
    `, [id]);

    res.json({ ...result.rows[0], recipients: recipients.rows });
  } catch (error) {
    console.error('Error fetching campaign:', error);
    sendInternalError(res, 'Failed to fetch campaign');
  }
});

// Update draft campaign
app.put('/api/campaigns/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, campaignType, channel, messageContent, targetCriteria, scheduledAt } = req.body;

    await pool.query(`
      UPDATE marketing_campaigns SET
        campaign_name = COALESCE($1, campaign_name),
        campaign_type = COALESCE($2, campaign_type),
        channel = COALESCE($3, channel),
        message_content = COALESCE($4, message_content),
        target_criteria = COALESCE($5, target_criteria),
        scheduled_at = $6,
        updated_at = CURRENT_TIMESTAMP
      WHERE campaign_id = $7 AND status IN ('draft', 'scheduled')
    `, [name, campaignType, channel, messageContent,
        targetCriteria ? JSON.stringify(targetCriteria) : null, scheduledAt || null, id]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating campaign:', error);
    sendInternalError(res, 'Failed to update campaign');
  }
});

// Delete draft campaign
app.delete('/api/campaigns/:id', writeLimiter, async (req, res) => {
  try {
    await pool.query(`DELETE FROM marketing_campaigns WHERE campaign_id = $1 AND status = 'draft'`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting campaign:', error);
    sendInternalError(res, 'Failed to delete campaign');
  }
});

// Audience preview — count matching customers
app.post('/api/campaigns/audience-preview', async (req, res) => {
  try {
    const { businessId, criteria } = req.body;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    let query = `SELECT profile_id as "id", client_name as "name", client_phone as "phone",
                        client_email as "email", loyalty_points as "rewardPoints",
                        last_visit_date as "lastVisit", total_visits as "totalVisits",
                        is_vip as "isVip", date_of_birth as "dob"
                 FROM client_profiles WHERE business_id = $1 AND marketing_opt_in = true AND status = 'active'`;
    const params: any[] = [businessId];

    if (criteria) {
      if (criteria.type === 'reward_points' && criteria.minPoints) {
        query += ` AND loyalty_points >= $${params.length + 1}`;
        params.push(criteria.minPoints);
      }
      if (criteria.type === 'inactive_days' && criteria.days) {
        query += ` AND (last_visit_date IS NULL OR last_visit_date < CURRENT_DATE - $${params.length + 1}::integer)`;
        params.push(criteria.days);
      }
      if (criteria.type === 'recent_visitors' && criteria.days) {
        query += ` AND last_visit_date >= CURRENT_DATE - $${params.length + 1}::integer`;
        params.push(criteria.days);
      }
      if (criteria.type === 'vip') {
        query += ` AND is_vip = true`;
      }
      if (criteria.type === 'birthday_month') {
        query += ` AND EXTRACT(MONTH FROM date_of_birth) = EXTRACT(MONTH FROM CURRENT_DATE)`;
      }
      if (criteria.type === 'birthday_week') {
        query += ` AND date_of_birth IS NOT NULL AND EXTRACT(MONTH FROM date_of_birth) = EXTRACT(MONTH FROM CURRENT_DATE) AND ABS(EXTRACT(DAY FROM date_of_birth) - EXTRACT(DAY FROM CURRENT_DATE)) <= 7`;
      }
    }
    query += ' ORDER BY client_name LIMIT 500';

    const result = await pool.query(query, params);
    res.json({ count: result.rows.length, preview: result.rows.slice(0, 20), total: result.rows.length });
  } catch (error) {
    console.error('Error previewing audience:', error);
    sendInternalError(res, 'Failed to preview audience');
  }
});

// Send campaign — populate recipients and trigger sending
app.post('/api/campaigns/:id/send', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.body;

    // Get campaign
    const campaign = await pool.query(`SELECT * FROM marketing_campaigns WHERE campaign_id = $1`, [id]);
    if (campaign.rows.length === 0) return sendNotFound(res, 'Campaign');
    const c = campaign.rows[0];

    if (c.status !== 'draft' && c.status !== 'scheduled') {
      return sendBadRequest(res, 'Campaign already sent or cancelled');
    }

    // Get business info for placeholder replacement
    const business = await pool.query(`SELECT business_name, primary_phone, primary_email FROM business_entities WHERE business_id = $1`, [c.business_id]);
    const biz = business.rows[0] || {};

    // Build audience query based on target_criteria
    let audienceQuery = `SELECT profile_id, client_name, client_phone, client_email, loyalty_points
                         FROM client_profiles WHERE business_id = $1 AND marketing_opt_in = true AND status = 'active' AND client_phone IS NOT NULL`;
    const audienceParams: any[] = [c.business_id];
    const criteria = c.target_criteria;

    if (criteria) {
      if (criteria.type === 'reward_points' && criteria.minPoints) {
        audienceQuery += ` AND loyalty_points >= $${audienceParams.length + 1}`;
        audienceParams.push(criteria.minPoints);
      }
      if (criteria.type === 'inactive_days' && criteria.days) {
        audienceQuery += ` AND (last_visit_date IS NULL OR last_visit_date < CURRENT_DATE - $${audienceParams.length + 1}::integer)`;
        audienceParams.push(criteria.days);
      }
      if (criteria.type === 'vip') audienceQuery += ` AND is_vip = true`;
      if (criteria.type === 'birthday_month') audienceQuery += ` AND EXTRACT(MONTH FROM date_of_birth) = EXTRACT(MONTH FROM CURRENT_DATE)`;
    }

    const audience = await pool.query(audienceQuery, audienceParams);

    if (audience.rows.length === 0) {
      return sendBadRequest(res, 'No recipients found matching criteria');
    }

    // Insert recipients
    for (const client of audience.rows) {
      // Replace placeholders in message
      let message = c.message_content
        .replace(/\{Customer Name\}/g, client.client_name || 'Customer')
        .replace(/\{Business Name\}/g, biz.business_name || '')
        .replace(/\{Reward Points\}/g, String(client.loyalty_points || 0))
        .replace(/\{Phone Number\}/g, biz.primary_phone || '');

      await pool.query(`
        INSERT INTO marketing_recipients (campaign_id, client_phone, client_name, channel, status, message_id)
        VALUES ($1, $2, $3, $4, 'pending', $5)
        ON CONFLICT DO NOTHING
      `, [id, client.client_phone, client.client_name, c.channel, message]);
    }

    // Update campaign status
    await pool.query(`
      UPDATE marketing_campaigns SET status = 'sending', recipient_count = $1, sent_at = NOW()
      WHERE campaign_id = $2
    `, [audience.rows.length, id]);

    // TODO: Actually send via SMS/WhatsApp/Email in background
    // For now, mark as sent
    await pool.query(`
      UPDATE marketing_recipients SET status = 'sent', sent_at = NOW() WHERE campaign_id = $1
    `, [id]);
    await pool.query(`
      UPDATE marketing_campaigns SET status = 'sent', sent_count = recipient_count WHERE campaign_id = $1
    `, [id]);

    res.json({ success: true, recipientCount: audience.rows.length, message: `Campaign sent to ${audience.rows.length} recipients` });
  } catch (error) {
    console.error('Error sending campaign:', error);
    sendInternalError(res, 'Failed to send campaign');
  }
});

// ============================================
// FIX BILLING API (Owner only, current business day)
// ============================================

// Search bills for fixing
app.get('/api/billing/search', async (req, res) => {
  try {
    const { businessId, date, storeId, search } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    let btz = 'Asia/Kolkata';
    try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}
    const today = date || await timezoneService.getBusinessDateForTimezone(btz);

    // Determine the editable date (today or most recent business day)
    const todaySessCheck = await pool.query(
      `SELECT operation_date FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1 AND sdo.operation_date = $2::date LIMIT 1`,
      [businessId, today]
    );
    let editableDate = today;
    if (todaySessCheck.rows.length === 0) {
      const lastSess = await pool.query(`SELECT MAX(sdo.operation_date) as d FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1`, [businessId]);
      editableDate = lastSess.rows[0]?.d ? new Date(lastSess.rows[0].d).toISOString().split('T')[0] : today;
    }

    let query = `SELECT sh.id, sh.client_name as "clientName", sh.client_phone as "clientPhone",
                        sh.employee_name as "employeeName", sh.total_amount as "totalAmount",
                        sh.tip_amount as "tipAmount", sh.payment_method as "paymentMethod",
                        sh.split_payments as "splitPayments", sh.services,
                        sh.end_time as "endTime", sh.business_date as "businessDate",
                        sh.store_id as "storeId", st.store_name as "storeName",
                        r.receipt_number as "receiptNumber",
                        sh.discount_percentage as "discountPercentage",
                        sh.discount_amount_checkout as "discountAmount",
                        sh.discount_reason_checkout as "discountReason",
                        EXISTS(SELECT 1 FROM bill_audit_log bal WHERE bal.bill_id = sh.id) as "isEdited"
                 FROM service_history sh
                 LEFT JOIN stores st ON st.store_id = sh.store_id
                 LEFT JOIN receipts r ON r.appointment_id = sh.id
                 WHERE sh.is_deleted = false AND sh.status = 'completed'
                   AND st.business_id = $1
                   AND sh.business_date = $2::date`;
    const params: any[] = [businessId, today];

    if (storeId) { params.push(storeId); query += ` AND sh.store_id = $${params.length}`; }
    if (search) {
      params.push(`%${search}%`);
      const s = params.length;
      query += ` AND (LOWER(sh.client_name) LIKE LOWER($${s}) OR LOWER(sh.employee_name) LIKE LOWER($${s}) OR sh.client_phone LIKE $${s} OR LOWER(r.receipt_number) LIKE LOWER($${s}) OR CAST(sh.total_amount AS TEXT) LIKE $${s} OR EXISTS (SELECT 1 FROM jsonb_array_elements(sh.services) svc WHERE LOWER(svc->>'name') LIKE LOWER($${s})))`;
    }
    query += ' ORDER BY sh.end_time DESC LIMIT 500';

    const result = await pool.query(query, params);

    // Fetch linked product sales for these sessions
    const sessionIds = result.rows.map((r: any) => r.id);
    let productSalesBySession: Record<string, { items: any[]; totalAmount: number }> = {};
    if (sessionIds.length > 0) {
      const psResult = await pool.query(
        `SELECT ps.linked_session_id, ps.total_amount as sale_total,
                psi.product_name, psi.quantity, psi.unit_price, psi.total_amount as item_total
         FROM product_sales ps
         LEFT JOIN product_sale_items psi ON psi.sale_id = ps.sale_id
         WHERE ps.linked_session_id = ANY($1)
           AND ps.status != 'cancelled'`,
        [sessionIds]
      );
      for (const psr of psResult.rows) {
        const sid = psr.linked_session_id;
        if (!productSalesBySession[sid]) {
          productSalesBySession[sid] = { items: [], totalAmount: parseFloat(psr.sale_total) || 0 };
        }
        if (psr.product_name) {
          productSalesBySession[sid].items.push({
            productName: psr.product_name,
            quantity: parseFloat(psr.quantity),
            unitPrice: parseFloat(psr.unit_price),
            totalAmount: parseFloat(psr.item_total),
          });
        }
      }
    }

    const bills = result.rows.map((row: any) => {
      const linked = productSalesBySession[row.id];
      return {
        ...row,
        productSales: linked?.items || [],
        productSalesTotal: linked?.totalAmount || 0,
      };
    });

    res.json({ bills, businessDate: today, editableDate });
  } catch (error) {
    console.error('Error searching bills:', error);
    sendInternalError(res, 'Failed to search bills');
  }
});

// Update a bill (payment method, amount, tip, client name)
app.put('/api/billing/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod, splitPayments, totalAmount, tipAmount, clientName, reason, editedBy, businessId, discountPercentage, discountAmount, discountReason } = req.body;

    if (!reason) return sendBadRequest(res, 'Reason is required for billing edits');

    // Get current bill with business_date
    const current = await pool.query(
      `SELECT sh.id, sh.client_name, sh.total_amount, sh.tip_amount, sh.payment_method, sh.split_payments, sh.store_id,
              sh.business_date, sh.discount_percentage, sh.discount_amount_checkout, sh.discount_reason_checkout
       FROM service_history sh WHERE sh.id = $1`,
      [id]
    );
    if (current.rows.length === 0) return sendNotFound(res, 'Bill');
    const bill = current.rows[0];

    // Block backdated edits — only allow current or most recent business day
    // "Most recent business day" = the latest operation_date across all stores for this business
    let allowedDate: string;
    let btz = 'Asia/Kolkata';
    if (businessId) { try { btz = await timezoneService.getBusinessTimezone(businessId); } catch {} }
    const todayBiz = await timezoneService.getBusinessDateForTimezone(btz);

    // Check if there's an active session today
    const todaySession = await pool.query(
      `SELECT operation_date FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id
       WHERE s.business_id = $1 AND sdo.operation_date = $2::date LIMIT 1`,
      [businessId, todayBiz]
    );

    if (todaySession.rows.length > 0) {
      allowedDate = todayBiz;
    } else {
      // No session today — use the most recent operation_date
      const lastSession = await pool.query(
        `SELECT MAX(sdo.operation_date) as last_date FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id
         WHERE s.business_id = $1`, [businessId]
      );
      if (lastSession.rows[0]?.last_date) {
        const ld = new Date(lastSession.rows[0].last_date);
        allowedDate = `${ld.getUTCFullYear()}-${String(ld.getUTCMonth() + 1).padStart(2, '0')}-${String(ld.getUTCDate()).padStart(2, '0')}`;
      } else {
        allowedDate = todayBiz;
      }
    }

    // Use UTC-safe date extraction: node-pg returns DATE columns as JS Date at midnight UTC,
    // but IST dates get shifted to previous day's 18:30 UTC. Use getUTC* methods to avoid this.
    const bd = bill.business_date instanceof Date ? bill.business_date : new Date(bill.business_date);
    const billDate = `${bd.getUTCFullYear()}-${String(bd.getUTCMonth() + 1).padStart(2, '0')}-${String(bd.getUTCDate()).padStart(2, '0')}`;
    if (billDate !== allowedDate) {
      return sendBadRequest(res, `Cannot edit past bills. This bill is from ${billDate}, editable date is ${allowedDate}.`);
    }

    // Build changes list
    const changes: string[] = [];
    const updates: string[] = [];
    const values: any[] = [];
    let paramIdx = 0;

    if (paymentMethod !== undefined && paymentMethod !== bill.payment_method) {
      paramIdx++; updates.push(`payment_method = $${paramIdx}`); values.push(paymentMethod);
      changes.push(`paymentMethod: ${bill.payment_method} → ${paymentMethod}`);
    }
    if (splitPayments !== undefined) {
      paramIdx++; updates.push(`split_payments = $${paramIdx}`); values.push(JSON.stringify(splitPayments));
      changes.push('splitPayments updated');
    }
    if (totalAmount !== undefined && totalAmount !== parseFloat(bill.total_amount)) {
      paramIdx++; updates.push(`total_amount = $${paramIdx}`); values.push(totalAmount);
      changes.push(`totalAmount: ${bill.total_amount} → ${totalAmount}`);
    }
    if (tipAmount !== undefined && tipAmount !== parseFloat(bill.tip_amount)) {
      paramIdx++; updates.push(`tip_amount = $${paramIdx}`); values.push(tipAmount);
      changes.push(`tipAmount: ${bill.tip_amount} → ${tipAmount}`);
    }
    if (clientName !== undefined && clientName !== bill.client_name) {
      paramIdx++; updates.push(`client_name = $${paramIdx}`); values.push(clientName);
      changes.push(`clientName: ${bill.client_name} → ${clientName}`);
    }
    if (discountPercentage !== undefined && parseFloat(discountPercentage) !== parseFloat(bill.discount_percentage || 0)) {
      paramIdx++; updates.push(`discount_percentage = $${paramIdx}`); values.push(parseFloat(discountPercentage));
      changes.push(`discountPercentage: ${bill.discount_percentage || 0} → ${discountPercentage}`);
    }
    if (discountAmount !== undefined && parseFloat(discountAmount) !== parseFloat(bill.discount_amount_checkout || 0)) {
      paramIdx++; updates.push(`discount_amount_checkout = $${paramIdx}`); values.push(parseFloat(discountAmount));
      changes.push(`discountAmount: ${bill.discount_amount_checkout || 0} → ${discountAmount}`);
    }
    if (discountReason !== undefined && discountReason !== (bill.discount_reason_checkout || '')) {
      paramIdx++; updates.push(`discount_reason_checkout = $${paramIdx}`); values.push(discountReason);
      changes.push(`discountReason updated`);
    }

    if (updates.length === 0) return sendBadRequest(res, 'No changes to apply');

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    paramIdx++; values.push(id);
    await pool.query(`UPDATE service_history SET ${updates.join(', ')} WHERE id = $${paramIdx}`, values);

    // Audit log — action_by has FK to staff table, so resolve to a valid staff_id (or null for owners without staff record)
    let auditActionBy = editedBy || null;
    if (auditActionBy) {
      const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1', [auditActionBy]);
      if (staffCheck.rows.length === 0) auditActionBy = null;
    }
    const prevValues = { payment_method: bill.payment_method, split_payments: bill.split_payments, total_amount: bill.total_amount, tip_amount: bill.tip_amount, client_name: bill.client_name, discount_percentage: bill.discount_percentage, discount_amount: bill.discount_amount_checkout, discount_reason: bill.discount_reason_checkout };
    const newValues = { payment_method: paymentMethod || bill.payment_method, split_payments: splitPayments || bill.split_payments, total_amount: totalAmount ?? bill.total_amount, tip_amount: tipAmount ?? bill.tip_amount, client_name: clientName || bill.client_name, discount_percentage: discountPercentage ?? bill.discount_percentage, discount_amount: discountAmount ?? bill.discount_amount_checkout, discount_reason: discountReason ?? bill.discount_reason_checkout };
    await pool.query(`
      INSERT INTO bill_audit_log (bill_id, business_id, store_id, action_type, action_by, previous_value, new_value, reason)
      VALUES ($1, $2, $3, 'billing_fix', $4, $5, $6, $7)
    `, [id, businessId || null, bill.store_id, auditActionBy, JSON.stringify(prevValues), JSON.stringify(newValues), reason]);

    // Sync changes to receipts table so printed/viewed receipts reflect the fix
    try {
      await pool.query(`
        UPDATE receipts SET
          amount = COALESCE($2, amount),
          payment_method = COALESCE($3, payment_method),
          customer_name = COALESCE($4, customer_name),
          discount_percentage = COALESCE($5, discount_percentage),
          discount_amount = COALESCE($6, discount_amount),
          discount_reason = COALESCE($7, discount_reason),
          updated_at = CURRENT_TIMESTAMP
        WHERE appointment_id = $1
      `, [id, totalAmount ?? null, paymentMethod ?? null, clientName ?? null, discountPercentage != null ? parseFloat(discountPercentage) : null, discountAmount != null ? parseFloat(discountAmount) : null, discountReason ?? null]);
    } catch (receiptSyncErr) {
      console.error('Error syncing receipt (non-fatal):', receiptSyncErr);
    }

    res.json({ success: true, changes });
  } catch (error) {
    console.error('Error updating bill:', error);
    sendInternalError(res, 'Failed to update bill');
  }
});

// Void/cancel a bill
app.post('/api/billing/:id/void', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, voidedBy, businessId } = req.body;
    if (!reason) return sendBadRequest(res, 'Reason is required');

    const current = await pool.query(
      `SELECT store_id, total_amount, status, business_date FROM service_history WHERE id = $1`, [id]);
    if (current.rows.length === 0) return sendNotFound(res, 'Bill');

    // Block backdated voids — use same logic as edit (most recent business day)
    let btz = 'Asia/Kolkata';
    if (businessId) { try { btz = await timezoneService.getBusinessTimezone(businessId); } catch {} }
    const todayBiz = await timezoneService.getBusinessDateForTimezone(btz);
    const todaySess = await pool.query(
      `SELECT operation_date FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1 AND sdo.operation_date = $2::date LIMIT 1`,
      [businessId, todayBiz]
    );
    let allowedVoidDate = todayBiz;
    if (todaySess.rows.length === 0) {
      const lastSess = await pool.query(`SELECT MAX(sdo.operation_date) as d FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1`, [businessId]);
      if (lastSess.rows[0]?.d) {
        const ld = new Date(lastSess.rows[0].d);
        allowedVoidDate = `${ld.getUTCFullYear()}-${String(ld.getUTCMonth() + 1).padStart(2, '0')}-${String(ld.getUTCDate()).padStart(2, '0')}`;
      }
    }
    const vbd = current.rows[0].business_date instanceof Date ? current.rows[0].business_date : new Date(current.rows[0].business_date);
    const billDate = `${vbd.getUTCFullYear()}-${String(vbd.getUTCMonth() + 1).padStart(2, '0')}-${String(vbd.getUTCDate()).padStart(2, '0')}`;
    if (billDate !== allowedVoidDate) {
      return sendBadRequest(res, `Cannot void past bills. This bill is from ${billDate}, editable date is ${allowedVoidDate}.`);
    }

    await pool.query(`UPDATE service_history SET status = 'cancelled', is_deleted = true, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [id]);

    // Void any linked product sales when session is cancelled
    await pool.query(`UPDATE product_sales SET status = 'voided', updated_at = NOW() WHERE linked_session_id = $1 AND status != 'voided'`, [id]);

    // action_by has FK to staff table — validate before inserting
    let voidActionBy = voidedBy || null;
    if (voidActionBy) {
      const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1', [voidActionBy]);
      if (staffCheck.rows.length === 0) voidActionBy = null;
    }
    await pool.query(`
      INSERT INTO bill_audit_log (bill_id, business_id, store_id, action_type, action_by, previous_value, new_value, reason)
      VALUES ($1, $2, $3, 'voided', $4, $5, $6, $7)
    `, [id, businessId || null, current.rows[0].store_id, voidActionBy,
        JSON.stringify({ status: current.rows[0].status, total_amount: current.rows[0].total_amount }),
        JSON.stringify({ status: 'cancelled' }), reason]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error voiding bill:', error);
    sendInternalError(res, 'Failed to void bill');
  }
});

// Get audit history for a bill
app.get('/api/billing/:id/audit', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT bal.id, bal.action_type as "actionType",
             bal.previous_value as "before", bal.new_value as "after",
             bal.reason, bal.created_at as "changedAt",
             COALESCE(u1.display_name, u2.display_name, 'System') as "changedBy"
      FROM bill_audit_log bal
      LEFT JOIN staff st ON bal.action_by = st.staff_id
      LEFT JOIN users u1 ON st.user_id = u1.user_id
      LEFT JOIN users u2 ON bal.action_by = u2.user_id
      WHERE bal.bill_id = $1
      ORDER BY bal.created_at DESC
    `, [id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching audit log:', error);
    sendInternalError(res, 'Failed to fetch audit log');
  }
});

// Check for stale store session before clock-in
app.get('/api/clock/pre-check', async (req, res) => {
  try {
    const { storeId } = req.query;
    if (!storeId || !isValidUUID(storeId as string)) return sendBadRequest(res, 'storeId required');

    const { today } = await timezoneService.getBusinessDateAndNow(storeId as string);

    // Find stale unclosed sessions
    const stale = await pool.query(`
      SELECT sdo.operation_date, sdo.opened_at, sdo.opening_cash,
             COALESCE(sdo.actual_closing_balance, sdo.opening_cash) as "carryForwardCash",
             sdo.scheduled_close_at
      FROM store_daily_operations sdo
      WHERE sdo.store_id = $1
        AND sdo.status = 'opened' AND sdo.closed_at IS NULL
        AND sdo.operation_date < $2
      ORDER BY sdo.operation_date DESC LIMIT 1
    `, [storeId, today]);

    if (stale.rows.length > 0) {
      const s = stale.rows[0];
      return res.json({
        hasStaleSession: true,
        staleDate: s.operation_date,
        openedAt: s.opened_at,
        carryForwardCash: Number(s.carryForwardCash || 0),
        message: `Store was not closed on ${new Date(s.operation_date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}. Cash balance: ₹${Number(s.carryForwardCash || 0).toLocaleString('en-IN')}`
      });
    }

    res.json({ hasStaleSession: false });
  } catch (error) {
    console.error('Error in clock pre-check:', error);
    res.json({ hasStaleSession: false });
  }
});

// Close stale session + open new one + clock in (combined flow)
app.post('/api/clock/close-and-clockin', writeLimiter, async (req, res) => {
  try {
    const { staffId, storeId, closingCash, latitude, longitude, accuracy, method } = req.body;
    if (!staffId || !storeId) return sendBadRequest(res, 'staffId and storeId required');

    const { today, now } = await timezoneService.getBusinessDateAndNow(storeId);
    const bizResult = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [storeId]);
    const businessId = bizResult.rows[0]?.business_id;

    // 1. Close all stale sessions — compute galla balance for accurate closing cash
    const staleRows = await pool.query(
      `SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL AND operation_date < $2`,
      [storeId, today]
    );
    for (const staleRow of staleRows.rows) {
      const staleDate = staleRow.operation_date instanceof Date
        ? staleRow.operation_date.toISOString().slice(0, 10)
        : String(staleRow.operation_date).slice(0, 10);
      const gallaBalance = await computeGallaBalance(storeId, staleDate);
      const effectiveClosing = closingCash || (gallaBalance >= 0 ? gallaBalance : null);
      await pool.query(`
        UPDATE store_daily_operations
        SET status = 'closed',
            closed_at = NOW(),
            closing_cash = COALESCE($2, actual_closing_balance, opening_cash),
            actual_closing_balance = COALESCE($2, actual_closing_balance, opening_cash),
            expected_closing_balance = CASE WHEN $4::numeric >= 0 THEN $4 ELSE expected_closing_balance END,
            auto_closed = true,
            closing_notes = 'Auto-closed during next-day clock-in (closing balance from galla)'
        WHERE store_id = $1 AND operation_date = $3 AND status = 'opened' AND closed_at IS NULL
      `, [storeId, effectiveClosing, staleDate, gallaBalance]);
    }

    // 2. Open new session for today (if not already open)
    const existingToday = await pool.query(
      'SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
      [storeId, today]
    );
    // Use the last stale session's galla balance as opening cash for today
    let openingCashAmount = closingCash || 0;
    if (!closingCash && staleRows.rows.length > 0) {
      const lastStaleDate = staleRows.rows[staleRows.rows.length - 1].operation_date;
      const lastDate = lastStaleDate instanceof Date
        ? lastStaleDate.toISOString().slice(0, 10)
        : String(lastStaleDate).slice(0, 10);
      const lastGalla = await computeGallaBalance(storeId, lastDate);
      if (lastGalla >= 0) openingCashAmount = lastGalla;
    }

    if (existingToday.rows.length === 0) {
      await pool.query(`
        INSERT INTO store_daily_operations (store_id, business_id, operation_date, opened_at, opening_cash, status, opening_responsibility_accepted)
        VALUES ($1, $2, $3, $4, $5, 'opened', true)
      `, [storeId, businessId, today, now, openingCashAmount]);
    } else {
      await pool.query(`
        UPDATE store_daily_operations SET status = 'opened', opened_at = $1, opening_cash = $2, closed_at = NULL
        WHERE store_id = $3 AND operation_date = $4
      `, [now, openingCashAmount, storeId, today]);
    }

    // Update store status
    await pool.query(`UPDATE stores SET operational_status = 'open', last_opened_at = $1 WHERE store_id = $2`, [now, storeId]);

    // 3. Set scheduled_close_at for cross-midnight support
    try {
      const storeHours = await pool.query('SELECT opening_time, closing_time FROM stores WHERE store_id = $1', [storeId]);
      const hours = storeHours.rows[0];
      if (hours?.closing_time) {
        const [openH] = (hours.opening_time || '09:00:00').split(':').map(Number);
        const [closeH, closeM] = hours.closing_time.split(':').map(Number);
        const crossesMidnight = closeH < openH;
        const todayParts = today.split('-').map(Number);
        let cY = todayParts[0], cM = todayParts[1], cD = todayParts[2];
        if (crossesMidnight) { const nd = new Date(cY, cM-1, cD+1); cY = nd.getFullYear(); cM = nd.getMonth()+1; cD = nd.getDate(); }
        const sclose = new Date(`${cY}-${String(cM).padStart(2,'0')}-${String(cD).padStart(2,'0')}T${String(closeH).padStart(2,'0')}:${String(closeM).padStart(2,'0')}:00+05:30`);
        await pool.query('UPDATE store_daily_operations SET scheduled_close_at = $1, closes_next_day = $2 WHERE store_id = $3 AND operation_date = $4', [sclose, crossesMidnight, storeId, today]);
      }
    } catch {}

    // 4. Now clock in the employee
    const resolvedStoreId = await resolveStaffStore(staffId, storeId);
    const openedByStaffId = await resolveStaffId(staffId);

    // Get active session's operation_date
    const sessionOpDate = today;

    const clockResult = await pool.query(`
      INSERT INTO employee_clock_records (
        staff_id, store_id, current_working_store_id, business_id, clock_date, clock_in_time,
        clock_in_gps_lat, clock_in_gps_lng, clock_in_gps_accuracy,
        clock_in_method, status, session_operation_date
      ) VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, $9, 'clocked_in', $10)
      ON CONFLICT (staff_id, clock_date, store_id) DO UPDATE SET
        clock_in_time = $5, status = 'clocked_in', clock_out_time = NULL,
        actual_hours = NULL, break_hours = 0, session_operation_date = $10
      RETURNING clock_id as "clockId", staff_id as "staffId", store_id as "storeId",
                clock_date as "clockDate", clock_in_time as "clockInTime", status
    `, [staffId, resolvedStoreId, businessId, today, now,
        latitude || null, longitude || null, accuracy || null,
        method || 'app', sessionOpDate]);

    sendSuccess(res, {
      ...clockResult.rows[0],
      storeOpened: true,
      staleClosed: true,
      message: 'Previous day closed, store opened, and clocked in successfully'
    });
  } catch (error) {
    console.error('Error in close-and-clockin:', error);
    sendInternalError(res, 'Failed to process clock-in');
  }
});

// Owner Fix Tool: List stale stores + fix operations + reassign transactions
app.get('/api/owner/stale-stores', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const today = await timezoneService.getBusinessDateForTimezone(btz);

    const staleStores = await pool.query(`
      SELECT s.store_id as "storeId", s.store_name as "storeName",
             sdo.operation_date as "operationDate",
             sdo.opened_at as "openedAt",
             sdo.opening_cash as "openingCash",
             COALESCE(sdo.actual_closing_balance, sdo.opening_cash) as "carryForwardCash",
             (SELECT COUNT(*) FROM service_history sh WHERE sh.store_id = s.store_id
              AND sh.end_time >= sdo.opened_at AND sh.is_deleted = false) as "totalTransactions",
             (SELECT COUNT(*) FROM service_history sh WHERE sh.store_id = s.store_id
              AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) > sdo.operation_date::date
              AND sh.end_time >= sdo.opened_at AND sh.is_deleted = false) as "transactionsOnWrongDate",
             (SELECT COALESCE(SUM(sh.total_amount), 0) FROM service_history sh WHERE sh.store_id = s.store_id
              AND sh.end_time >= sdo.opened_at AND sh.is_deleted = false) as "totalRevenue"
      FROM store_daily_operations sdo
      JOIN stores s ON s.store_id = sdo.store_id
      WHERE s.business_id = $1
        AND sdo.status = 'opened' AND sdo.closed_at IS NULL
        AND sdo.operation_date < $2::date
      ORDER BY sdo.operation_date
    `, [businessId, today, btz]);

    res.json({ staleStores: staleStores.rows, today });
  } catch (error) {
    console.error('Error fetching stale stores:', error);
    sendInternalError(res, 'Failed to fetch stale stores');
  }
});

// Owner Fix Tool: Close stale session + open new + reassign transactions
app.post('/api/owner/fix-store-session', writeLimiter, async (req, res) => {
  try {
    const { storeId, closingTime, closingCash, openToday, openingCash, reassignTransactions } = req.body;
    if (!storeId) return sendBadRequest(res, 'storeId required');

    const btz = await timezoneService.getBusinessTimezone(storeId);
    const today = await timezoneService.getBusinessDateForTimezone(btz);
    const bizResult = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [storeId]);
    const businessId = bizResult.rows[0]?.business_id;

    const results: string[] = [];

    // 1. Close stale sessions
    const staleOps = await pool.query(`
      SELECT operation_date, opening_cash FROM store_daily_operations
      WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL AND operation_date < $2
    `, [storeId, today]);

    for (const op of staleOps.rows) {
      const closeAt = closingTime ? new Date(closingTime) : new Date();
      await pool.query(`
        UPDATE store_daily_operations
        SET status = 'closed', closed_at = $1, closing_cash = $2,
            actual_closing_balance = $2, closing_notes = 'Owner fix: manually closed'
        WHERE store_id = $3 AND operation_date = $4
      `, [closeAt, closingCash || op.opening_cash, storeId, op.operation_date]);
      results.push(`Closed ${new Date(op.operation_date).toISOString().split('T')[0]}`);
    }

    // 2. Reassign transactions if requested
    if (reassignTransactions) {
      // Move transactions from today (by IST end_time) to today's business_date
      const moved = await pool.query(`
        UPDATE service_history
        SET business_date = DATE(end_time AT TIME ZONE 'UTC' AT TIME ZONE $3)
        FROM stores s
        WHERE service_history.store_id = $1
          AND s.store_id = service_history.store_id
          AND DATE(service_history.end_time AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date
          AND service_history.business_date != $2::date
          AND service_history.is_deleted = false
        RETURNING service_history.id
      `, [storeId, today, btz]);
      results.push(`Reassigned ${moved.rows.length} transactions to ${today}`);

      // Also fix cash_ops
      await pool.query(`
        UPDATE cash_ops co SET date = $2::date
        FROM store_daily_operations sdo
        WHERE co.store_id = $1 AND sdo.store_id = co.store_id
          AND sdo.opened_at IS NOT NULL
          AND co.created_at >= sdo.opened_at AND (sdo.closed_at IS NULL OR co.created_at <= sdo.closed_at)
          AND co.date != sdo.operation_date
      `, [storeId, today]);
    }

    // 3. Open today if requested
    if (openToday) {
      const existing = await pool.query('SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2', [storeId, today]);
      if (existing.rows.length === 0) {
        await pool.query(`
          INSERT INTO store_daily_operations (store_id, business_id, operation_date, status, opened_at, opening_cash)
          VALUES ($1, $2, $3, 'opened', NOW(), $4)
        `, [storeId, businessId, today, openingCash || closingCash || 0]);
      } else {
        await pool.query(`
          UPDATE store_daily_operations SET status = 'opened', opened_at = NOW(), opening_cash = $1, closed_at = NULL
          WHERE store_id = $2 AND operation_date = $3
        `, [openingCash || closingCash || 0, storeId, today]);
      }
      await pool.query(`UPDATE stores SET operational_status = 'open', last_opened_at = NOW() WHERE store_id = $1`, [storeId]);
      results.push(`Opened ${today} with cash ₹${openingCash || closingCash || 0}`);
    } else {
      await pool.query(`UPDATE stores SET operational_status = 'closed' WHERE store_id = $1`, [storeId]);
    }

    res.json({ success: true, actions: results });
  } catch (error) {
    console.error('Error fixing store session:', error);
    sendInternalError(res, 'Failed to fix store session');
  }
});

// Start impersonation session
app.post('/api/superadmin/impersonate', writeLimiter, async (req, res) => {
  try {
    const { superAdminUserId, userId, mode } = req.body;

    // Validate inputs
    if (!superAdminUserId || !userId) {
      return sendBadRequest(res, 'superAdminUserId and userId are required');
    }

    if (!isValidUUID(superAdminUserId) || !isValidUUID(userId)) {
      return sendBadRequest(res, 'Invalid UUID format');
    }

    if (mode && !['view_only', 'full_access'].includes(mode)) {
      return sendBadRequest(res, 'Invalid mode. Must be view_only or full_access');
    }

    // Verify superAdmin is actually a SuperAdmin
    const adminCheck = await pool.query(
      `SELECT user_id, user_type FROM users WHERE user_id = $1 AND user_type = 'superadmin' AND status = 'active'`,
      [superAdminUserId]
    );

    if (adminCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN',
        message: 'Only Super Admins can impersonate users'
      });
    }

    // Verify target user exists and is not a SuperAdmin
    const userCheck = await pool.query(
      `SELECT user_id, user_type, display_name, email, business_id FROM users WHERE user_id = $1 AND is_deleted = false`,
      [userId]
    );

    if (userCheck.rows.length === 0) {
      return sendNotFound(res, 'User not found');
    }

    const targetUser = userCheck.rows[0];

    if (targetUser.user_type === 'superadmin') {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN',
        message: 'Cannot impersonate another Super Admin'
      });
    }

    // Check for any existing active impersonation sessions for this admin and end them
    await pool.query(
      `UPDATE impersonation_sessions
       SET status = 'ended', ended_at = CURRENT_TIMESTAMP, end_reason = 'new_session', updated_at = CURRENT_TIMESTAMP
       WHERE super_admin_user_id = $1 AND status = 'active'`,
      [superAdminUserId]
    );

    // Get IP address
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.get('User-Agent') || '';

    // Create impersonation session
    const sessionResult = await pool.query(
      `INSERT INTO impersonation_sessions (
        super_admin_user_id, impersonated_user_id, impersonated_business_id,
        mode, ip_address, user_agent, status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'active')
      RETURNING session_id, started_at`,
      [superAdminUserId, userId, targetUser.business_id, mode || 'view_only', ipAddress, userAgent]
    );

    const session = sessionResult.rows[0];

    // Get full user details for the impersonated user
    const userDetails = await pool.query(`
      SELECT
        u.user_id as "userId",
        COALESCE(s.staff_id, u.user_id) as "staffId",
        COALESCE(s.staff_id, u.user_id) as "id",
        u.display_name as "displayName",
        u.display_name as "name",
        u.email,
        u.phone,
        u.user_type as "userType",
        u.business_id as "businessId",
        be.business_name as "businessName",
        s.designation,
        COALESCE(s.can_open_store, FALSE) as "canOpenStore",
        COALESCE(s.can_close_store, FALSE) as "canCloseStore",
        COALESCE(ssa.is_manager, FALSE) as "isStoreManager",
        COALESCE(ssa.store_id, (SELECT store_id FROM stores WHERE business_id = u.business_id LIMIT 1)) as "storeId",
        COALESCE(st.store_name, (SELECT store_name FROM stores WHERE business_id = u.business_id LIMIT 1)) as "storeName"
      FROM users u
      LEFT JOIN business_entities be ON u.business_id = be.business_id
      LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
      LEFT JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id AND ssa.status = 'active'
      LEFT JOIN stores st ON ssa.store_id = st.store_id
      WHERE u.user_id = $1
      LIMIT 1
    `, [userId]);

    const impersonatedUser = userDetails.rows[0];

    // Determine role from user_type + is_manager flag (no designation sniffing)
    let role = 'Barber';
    let roles = ['Barber'];

    if (impersonatedUser.userType === 'owner') {
      role = 'Owner';
      roles = ['Owner', 'Manager', 'Barber'];
    } else if (impersonatedUser.userType === 'superadmin') {
      role = 'SuperAdmin';
      roles = ['SuperAdmin'];
    } else if (impersonatedUser.userType === 'accountant') {
      role = 'Accountant';
      roles = ['Accountant'];
    } else if (impersonatedUser.userType === 'shop_incharge') {
      role = 'Manager';
      roles = ['Manager', 'Barber'];
    } else if (impersonatedUser.userType === 'manager' || impersonatedUser.isStoreManager === true) {
      role = 'Manager';
      roles = ['Manager', 'Barber'];
    } else if (impersonatedUser.userType === 'receptionist') {
      role = 'Receptionist';
      roles = ['Receptionist'];
    }

    sendSuccess(res, {
      sessionId: session.session_id,
      startedAt: session.started_at,
      mode: mode || 'view_only',
      impersonatedUser: {
        ...impersonatedUser,
        role,
        roles,
        canOpenStore: impersonatedUser.canOpenStore || role === 'Owner' || role === 'Manager',
        canCloseStore: impersonatedUser.canCloseStore || role === 'Owner' || role === 'Manager'
      }
    }, 'Impersonation session started');
  } catch (error) {
    console.error('Error starting impersonation:', error);
    sendInternalError(res, 'Failed to start impersonation session');
  }
});

// End impersonation session
app.post('/api/superadmin/impersonate/end', writeLimiter, async (req, res) => {
  try {
    const { sessionId, superAdminUserId, reason } = req.body;

    if (!sessionId && !superAdminUserId) {
      return sendBadRequest(res, 'sessionId or superAdminUserId is required');
    }

    let query = '';
    let params: any[] = [];

    if (sessionId) {
      if (!isValidUUID(sessionId)) {
        return sendBadRequest(res, 'Invalid session ID format');
      }
      query = `
        UPDATE impersonation_sessions
        SET status = 'ended', ended_at = CURRENT_TIMESTAMP, end_reason = $1, updated_at = CURRENT_TIMESTAMP
        WHERE session_id = $2 AND status = 'active'
        RETURNING session_id, super_admin_user_id, impersonated_user_id, started_at, ended_at
      `;
      params = [reason || 'manual', sessionId];
    } else {
      if (!isValidUUID(superAdminUserId)) {
        return sendBadRequest(res, 'Invalid superAdminUserId format');
      }
      query = `
        UPDATE impersonation_sessions
        SET status = 'ended', ended_at = CURRENT_TIMESTAMP, end_reason = $1, updated_at = CURRENT_TIMESTAMP
        WHERE super_admin_user_id = $2 AND status = 'active'
        RETURNING session_id, super_admin_user_id, impersonated_user_id, started_at, ended_at
      `;
      params = [reason || 'manual', superAdminUserId];
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'No active impersonation session found');
    }

    sendSuccess(res, result.rows[0], 'Impersonation session ended');
  } catch (error) {
    console.error('Error ending impersonation:', error);
    sendInternalError(res, 'Failed to end impersonation session');
  }
});

// Get impersonation session history (for audit)
app.get('/api/superadmin/impersonation-history', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { superAdminUserId, impersonatedUserId } = req.query;

    let whereClause = "WHERE 1=1";
    const params: any[] = [];

    if (superAdminUserId && isValidUUID(superAdminUserId as string)) {
      params.push(superAdminUserId);
      whereClause += ` AND is.super_admin_user_id = $${params.length}`;
    }

    if (impersonatedUserId && isValidUUID(impersonatedUserId as string)) {
      params.push(impersonatedUserId);
      whereClause += ` AND is.impersonated_user_id = $${params.length}`;
    }

    const dataQuery = `
      SELECT
        is.session_id as "sessionId",
        is.mode,
        is.started_at as "startedAt",
        is.ended_at as "endedAt",
        is.end_reason as "endReason",
        is.status,
        is.ip_address as "ipAddress",
        sa.display_name as "superAdminName",
        sa.email as "superAdminEmail",
        iu.display_name as "impersonatedUserName",
        iu.email as "impersonatedUserEmail",
        be.business_name as "impersonatedBusinessName"
      FROM impersonation_sessions is
      LEFT JOIN users sa ON is.super_admin_user_id = sa.user_id
      LEFT JOIN users iu ON is.impersonated_user_id = iu.user_id
      LEFT JOIN business_entities be ON is.impersonated_business_id = be.business_id
      ${whereClause}
      ORDER BY is.started_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `SELECT COUNT(*) FROM impersonation_sessions is ${whereClause}`;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching impersonation history:', error);
    sendInternalError(res, 'Failed to fetch impersonation history');
  }
});

// Super Admin Global Service History - returns ALL service history across ALL tenants
app.get('/api/superadmin/global-history', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const orderBy = buildOrderByClause(pagination, 'service-history', 'start_time');

    const dataQuery = `
      SELECT sh.id, sh.client_id as "clientId", sh.client_name as "clientName", sh.client_phone as "clientPhone",
             sh.client_email as "clientEmail", sh.services, sh.start_time as "startTime", sh.end_time as "endTime",
             sh.total_amount as "totalAmount", sh.tip_amount as "tipAmount", sh.payment_method as "paymentMethod",
             sh.session_type as "sessionType", sh.store_id as "storeId", sh.employee_id as "employeeId",
             sh.employee_name as "employeeName", s.store_name as "storeName", be.business_name as "businessName"
      FROM service_history sh
      LEFT JOIN stores s ON sh.store_id = s.store_id
      LEFT JOIN business_entities be ON s.business_id = be.business_id
      ${orderBy}
      LIMIT $1 OFFSET $2
    `;

    const countQuery = 'SELECT COUNT(*) FROM service_history';

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [pagination.limit, pagination.offset],
      []
    );

    const sessions = rows.map((row: any) => ({
      id: row.id,
      clientId: row.clientId,
      client: {
        id: row.clientId,
        name: row.clientName,
        phone: row.clientPhone,
        email: row.clientEmail
      },
      services: row.services,
      startTime: new Date(row.startTime).getTime(),
      endTime: row.endTime ? new Date(row.endTime).getTime() : null,
      totalAmount: parseFloat(row.totalAmount),
      tipAmount: parseFloat(row.tipAmount || 0),
      paymentMethod: row.paymentMethod,
      type: row.sessionType,
      storeId: row.storeId,
      storeName: row.storeName,
      businessName: row.businessName,
      employeeId: row.employeeId,
      employeeName: row.employeeName
    }));

    sendSuccess(res, sessions, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching global service history:', error);
    sendInternalError(res, 'Failed to fetch global service history');
  }
});

// Super Admin Global Staff - returns ALL staff across ALL tenants
app.get('/api/superadmin/global-staff', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        s.staff_id as "id",
        s.employee_code as "employeeCode",
        u.first_name as "firstName",
        u.last_name as "lastName",
        u.email,
        u.phone,
        s.designation as "role",
        s.primary_store_id as "storeId",
        s.business_id as "businessId",
        st.store_name as "storeName",
        be.business_name as "businessName",
        CASE WHEN ecr.clock_id IS NOT NULL THEN true ELSE false END as "isOnline"
      FROM staff s
      LEFT JOIN users u ON s.user_id = u.user_id
      LEFT JOIN stores st ON s.primary_store_id = st.store_id
      LEFT JOIN business_entities be ON s.business_id = be.business_id
      LEFT JOIN employee_clock_records ecr ON s.staff_id = ecr.staff_id AND ecr.clock_out_time IS NULL
      WHERE s.status = 'active' AND s.is_deleted = false
      ORDER BY be.business_name, u.first_name
    `);

    const staff = result.rows.map((row: any) => ({
      id: row.id,
      staffId: row.id,
      employeeCode: row.employeeCode,
      firstName: row.firstName || '',
      lastName: row.lastName || '',
      name: `${row.firstName || ''} ${row.lastName || ''}`.trim(),
      email: row.email,
      phone: row.phone,
      role: row.role,
      storeId: row.storeId,
      storeName: row.storeName,
      isActive: true, // Already filtered by status = 'active'
      businessId: row.businessId,
      businessName: row.businessName,
      isOnline: row.isOnline,
      tenantId: row.businessId
    }));

    sendSuccess(res, staff);
  } catch (error) {
    console.error('Error fetching global staff:', error);
    sendInternalError(res, 'Failed to fetch global staff');
  }
});

// Super Admin Global Stores - returns ALL stores across ALL tenants
app.get('/api/superadmin/global-stores', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        s.store_id as "id",
        s.legacy_id as "legacyId",
        s.store_name as "name",
        CONCAT_WS(', ', NULLIF(s.address_line1, ''), NULLIF(s.city, ''), NULLIF(s.state, '')) as "address",
        s.store_phone as "phone",
        s.is_active as "isActive",
        s.manager_name as "managerName",
        s.latitude,
        s.longitude,
        s.city,
        s.state,
        s.pincode,
        s.business_id as "businessId",
        be.business_name as "businessName",
        (SELECT json_agg(json_build_object('userId', u.user_id, 'name', TRIM(CONCAT(u.first_name, ' ', u.last_name))))
         FROM staff_store_assignments ssa2
         JOIN staff st2 ON st2.staff_id = ssa2.staff_id
         JOIN users u ON u.user_id = st2.user_id
         WHERE ssa2.store_id = s.store_id AND ssa2.is_manager = TRUE AND ssa2.status = 'active'
        ) as managers
      FROM stores s
      LEFT JOIN business_entities be ON s.business_id = be.business_id
      WHERE (be.status IS NULL OR be.status != 'suspended')
      ORDER BY be.business_name, s.store_name
    `);

    const stores = result.rows.map((row: any) => ({
      id: row.legacyId || row.id,
      storeId: row.id,
      name: row.name,
      address: row.address,
      phone: row.phone,
      isActive: row.isActive,
      managerName: row.managerName,
      managers: row.managers || [],
      latitude: row.latitude,
      longitude: row.longitude,
      city: row.city,
      state: row.state,
      pincode: row.pincode,
      businessId: row.businessId,
      businessName: row.businessName
    }));

    sendSuccess(res, stores);
  } catch (error) {
    console.error('Error fetching global stores:', error);
    sendInternalError(res, 'Failed to fetch global stores');
  }
});

// ==========================================
// SUPPORT TICKET ENDPOINTS (Owner)
// ==========================================

// Minimal test
app.get('/api/help-desk/ping', async (req, res) => {
  res.json({ ok: true });
});

// Create a support ticket
app.post('/api/support/tickets', writeLimiter, async (req, res) => {
  try {
    const { businessId, userId, subject, description, priority, category, ticketType, requesterName, requesterEmail, requesterPhone } = req.body;

    if (!businessId || !userId) {
      return sendBadRequest(res, 'Business ID and User ID are required');
    }
    if (!subject || !description) {
      return sendBadRequest(res, 'Subject and description are required');
    }

    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    const ticketPriority = validPriorities.includes(priority) ? priority : 'medium';

    const validTypes = ['question', 'incident', 'problem', 'feature_request', 'training'];
    const type = validTypes.includes(ticketType) ? ticketType : 'question';

    const result = await pool.query(`
      INSERT INTO support_tickets (business_id, created_by_user_id, subject, description, priority, category, ticket_type, requester_name, requester_email, requester_phone)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING
        ticket_id as "ticketId",
        ticket_number as "ticketNumber",
        business_id as "businessId",
        created_by_user_id as "createdByUserId",
        subject,
        description,
        priority,
        status,
        category,
        ticket_type as "ticketType",
        requester_name as "requesterName",
        requester_email as "requesterEmail",
        requester_phone as "requesterPhone",
        created_at as "createdAt",
        updated_at as "updatedAt"
    `, [businessId, userId, subject.trim(), description.trim(), ticketPriority, category?.trim() || null, type, requesterName?.trim() || null, requesterEmail?.trim() || null, requesterPhone?.trim() || null]);

    // Log activity
    const ticket = result.rows[0];
    await pool.query(`
      INSERT INTO support_ticket_activity (ticket_id, actor_id, actor_name, action, new_value)
      VALUES ($1, $2, $3, 'created', $4)
    `, [ticket.ticketId, userId, requesterName?.trim() || 'Owner', subject.trim()]);

    sendCreated(res, ticket, 'Support ticket created');
  } catch (error: any) {
    console.error('Error creating support ticket:', error);
    sendInternalError(res, 'Failed to create support ticket');
  }
});

// List tickets for a business
app.get('/api/support/tickets', async (req, res) => {
  try {
    const { businessId, status } = req.query;
    const pagination = parsePaginationParams(req.query);

    if (!businessId || !isValidUUID(businessId as string)) {
      return sendBadRequest(res, 'Valid business ID is required');
    }

    const conditions: string[] = ['t.business_id = $1'];
    const params: any[] = [businessId];

    if (status) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = buildOrderByClause(pagination, 'support-tickets', 't.created_at');

    const dataQuery = `
      SELECT
        t.ticket_id as "ticketId",
        t.ticket_number as "ticketNumber",
        t.subject,
        t.description,
        t.priority,
        t.status,
        t.category,
        t.ticket_type as "ticketType",
        t.requester_name as "requesterName",
        t.created_at as "createdAt",
        t.updated_at as "updatedAt",
        t.resolved_at as "resolvedAt",
        t.closed_at as "closedAt",
        t.last_reply_at as "lastReplyAt",
        t.last_reply_by as "lastReplyBy",
        (SELECT COUNT(*) FROM support_ticket_replies r WHERE r.ticket_id = t.ticket_id AND r.is_internal_note = FALSE)::int as "replyCount"
      FROM support_tickets t
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `SELECT COUNT(*) FROM support_tickets t ${whereClause}`;
    const dataParams = [...params, pagination.limit, pagination.offset];

    const { rows, total } = await executePaginatedQuery(pool, dataQuery, countQuery, dataParams, params);

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error: any) {
    console.error('Error listing support tickets:', error);
    sendInternalError(res, 'Failed to list support tickets');
  }
});

// Get a single ticket with replies (owner - verify business ownership)
app.get('/api/support/tickets/:ticketId', async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { businessId } = req.query;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }
    if (!businessId || !isValidUUID(businessId as string)) {
      return sendBadRequest(res, 'Valid business ID is required');
    }

    const ticketResult = await pool.query(`
      SELECT
        t.ticket_id as "ticketId",
        t.ticket_number as "ticketNumber",
        t.business_id as "businessId",
        t.created_by_user_id as "createdByUserId",
        t.subject,
        t.description,
        t.priority,
        t.status,
        t.category,
        t.ticket_type as "ticketType",
        t.requester_name as "requesterName",
        t.requester_email as "requesterEmail",
        t.requester_phone as "requesterPhone",
        t.assigned_to_user_id as "assignedToUserId",
        t.first_response_at as "firstResponseAt",
        t.created_at as "createdAt",
        t.updated_at as "updatedAt",
        t.resolved_at as "resolvedAt",
        t.closed_at as "closedAt",
        t.last_reply_at as "lastReplyAt",
        t.last_reply_by as "lastReplyBy"
      FROM support_tickets t
      WHERE t.ticket_id = $1 AND t.business_id = $2
    `, [ticketId, businessId]);

    if (ticketResult.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }

    // Owner sees only non-internal replies
    const repliesResult = await pool.query(`
      SELECT
        r.reply_id as "replyId",
        r.ticket_id as "ticketId",
        r.user_id as "userId",
        r.message,
        r.created_at as "createdAt",
        u.display_name as "userName",
        u.user_type as "userType"
      FROM support_ticket_replies r
      LEFT JOIN users u ON u.user_id = r.user_id
      WHERE r.ticket_id = $1 AND r.is_internal_note = FALSE
      ORDER BY r.created_at ASC
    `, [ticketId]);

    // Include attachments
    const attachmentsResult = await pool.query(`
      SELECT
        attachment_id as "attachmentId",
        ticket_id as "ticketId",
        reply_id as "replyId",
        file_name as "fileName",
        file_url as "fileUrl",
        file_type as "fileType",
        file_size as "fileSize",
        created_at as "createdAt"
      FROM support_ticket_attachments
      WHERE ticket_id = $1
      ORDER BY created_at ASC
    `, [ticketId]);

    sendSuccess(res, { ...ticketResult.rows[0], replies: repliesResult.rows, attachments: attachmentsResult.rows });
  } catch (error: any) {
    console.error('Error getting support ticket:', error);
    sendInternalError(res, 'Failed to get support ticket');
  }
});

// Add a reply to a ticket (owner)
app.post('/api/support/tickets/:ticketId/replies', writeLimiter, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { businessId, userId, message } = req.body;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }
    if (!businessId || !userId || !message?.trim()) {
      return sendBadRequest(res, 'Business ID, User ID, and message are required');
    }

    // Verify ticket belongs to this business and is not closed
    const ticketCheck = await pool.query(
      `SELECT status FROM support_tickets WHERE ticket_id = $1 AND business_id = $2`,
      [ticketId, businessId]
    );

    if (ticketCheck.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }
    if (ticketCheck.rows[0].status === 'closed') {
      return sendBadRequest(res, 'Cannot reply to a closed ticket');
    }

    const replyResult = await pool.query(`
      INSERT INTO support_ticket_replies (ticket_id, user_id, message)
      VALUES ($1, $2, $3)
      RETURNING
        reply_id as "replyId",
        ticket_id as "ticketId",
        user_id as "userId",
        message,
        created_at as "createdAt"
    `, [ticketId, userId, message.trim()]);

    // Update ticket metadata
    await pool.query(`
      UPDATE support_tickets
      SET last_reply_at = CURRENT_TIMESTAMP, last_reply_by = 'owner', updated_at = CURRENT_TIMESTAMP
      WHERE ticket_id = $1
    `, [ticketId]);

    // Log activity
    await pool.query(`
      INSERT INTO support_ticket_activity (ticket_id, actor_id, action, new_value)
      VALUES ($1, $2, 'reply_added', 'Owner reply')
    `, [ticketId, userId]);

    sendCreated(res, replyResult.rows[0], 'Reply added');
  } catch (error: any) {
    console.error('Error adding ticket reply:', error);
    sendInternalError(res, 'Failed to add reply');
  }
});

// Owner: update ticket status (resolve/close own tickets)
app.patch('/api/support/tickets/:ticketId', writeLimiter, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { businessId, userId, status } = req.body;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }
    if (!businessId) {
      return sendBadRequest(res, 'Business ID is required');
    }

    // Owners can only resolve or close their own tickets
    const allowedStatuses = ['resolved', 'closed'];
    if (!allowedStatuses.includes(status)) {
      return sendBadRequest(res, 'Owners can only resolve or close tickets');
    }

    const ticketCheck = await pool.query(
      `SELECT status FROM support_tickets WHERE ticket_id = $1 AND business_id = $2`,
      [ticketId, businessId]
    );

    if (ticketCheck.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }

    const oldStatus = ticketCheck.rows[0].status;
    const updates: string[] = ['status = $2', 'updated_at = CURRENT_TIMESTAMP'];
    const params: any[] = [ticketId, status];

    if (status === 'resolved') {
      updates.push('resolved_at = CURRENT_TIMESTAMP');
    }
    if (status === 'closed') {
      updates.push('closed_at = CURRENT_TIMESTAMP');
    }

    const result = await pool.query(`
      UPDATE support_tickets
      SET ${updates.join(', ')}
      WHERE ticket_id = $1
      RETURNING
        ticket_id as "ticketId",
        status,
        resolved_at as "resolvedAt",
        closed_at as "closedAt",
        updated_at as "updatedAt"
    `, params);

    // Log activity
    await pool.query(`
      INSERT INTO support_ticket_activity (ticket_id, actor_id, action, old_value, new_value)
      VALUES ($1, $2, 'status_changed', $3, $4)
    `, [ticketId, userId || null, oldStatus, status]);

    sendSuccess(res, result.rows[0], 'Ticket updated');
  } catch (error: any) {
    console.error('Error updating ticket:', error);
    sendInternalError(res, 'Failed to update ticket');
  }
});

// ==========================================
// SUPPORT TICKET ENDPOINTS (SuperAdmin)
// ==========================================

// List ALL tickets with filters
app.get('/api/superadmin/tickets', async (req, res) => {
  try {
    const { status, priority, ticketType, search } = req.query;
    const pagination = parsePaginationParams(req.query);

    const conditions: string[] = [];
    const params: any[] = [];

    if (status) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (priority) {
      params.push(priority);
      conditions.push(`t.priority = $${params.length}`);
    }
    if (ticketType) {
      params.push(ticketType);
      conditions.push(`t.ticket_type = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`t.subject ILIKE $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = buildOrderByClause(pagination, 'support-tickets', 't.created_at');

    const dataQuery = `
      SELECT
        t.ticket_id as "ticketId",
        t.ticket_number as "ticketNumber",
        t.business_id as "businessId",
        t.subject,
        t.description,
        t.priority,
        t.status,
        t.category,
        t.ticket_type as "ticketType",
        t.requester_name as "requesterName",
        t.requester_email as "requesterEmail",
        t.requester_phone as "requesterPhone",
        t.assigned_to_user_id as "assignedToUserId",
        t.first_response_at as "firstResponseAt",
        t.created_at as "createdAt",
        t.updated_at as "updatedAt",
        t.resolved_at as "resolvedAt",
        t.closed_at as "closedAt",
        t.last_reply_at as "lastReplyAt",
        t.last_reply_by as "lastReplyBy",
        be.business_name as "businessName",
        u.display_name as "createdByName",
        au.display_name as "assignedToName",
        (SELECT COUNT(*) FROM support_ticket_replies r WHERE r.ticket_id = t.ticket_id)::int as "replyCount"
      FROM support_tickets t
      LEFT JOIN business_entities be ON be.business_id = t.business_id
      LEFT JOIN users u ON u.user_id = t.created_by_user_id
      LEFT JOIN users au ON au.user_id = t.assigned_to_user_id
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(*) FROM support_tickets t
      LEFT JOIN business_entities be ON be.business_id = t.business_id
      LEFT JOIN users u ON u.user_id = t.created_by_user_id
      ${whereClause}
    `;

    const dataParams = [...params, pagination.limit, pagination.offset];
    const { rows, total } = await executePaginatedQuery(pool, dataQuery, countQuery, dataParams, params);

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error: any) {
    console.error('Error listing all support tickets:', error);
    sendInternalError(res, 'Failed to list tickets');
  }
});

// Ticket stats for superadmin dashboard (must be before :ticketId route)
app.get('/api/superadmin/tickets/stats', async (req, res) => {
  try {
    const [statusCounts, priorityCounts, typeCounts, timingStats, weeklyCount] = await Promise.all([
      pool.query(`
        SELECT status, COUNT(*)::int as count
        FROM support_tickets GROUP BY status
      `),
      pool.query(`
        SELECT priority, COUNT(*)::int as count
        FROM support_tickets GROUP BY priority
      `),
      pool.query(`
        SELECT ticket_type, COUNT(*)::int as count
        FROM support_tickets GROUP BY ticket_type
      `),
      pool.query(`
        SELECT
          AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)))::int as "avgResolutionSeconds",
          AVG(EXTRACT(EPOCH FROM (first_response_at - created_at)))::int as "avgFirstResponseSeconds"
        FROM support_tickets
        WHERE resolved_at IS NOT NULL OR first_response_at IS NOT NULL
      `),
      pool.query(`
        SELECT COUNT(*)::int as count FROM support_tickets
        WHERE created_at >= NOW() - INTERVAL '7 days'
      `)
    ]);

    const byStatus: Record<string, number> = {};
    statusCounts.rows.forEach((r: any) => { byStatus[r.status] = r.count; });

    const byPriority: Record<string, number> = {};
    priorityCounts.rows.forEach((r: any) => { byPriority[r.priority] = r.count; });

    const byType: Record<string, number> = {};
    typeCounts.rows.forEach((r: any) => { byType[r.ticket_type || 'question'] = r.count; });

    const totalOpen = (byStatus['open'] || 0) + (byStatus['in_progress'] || 0) + (byStatus['waiting_response'] || 0);
    const timing = timingStats.rows[0] || {};

    sendSuccess(res, {
      byStatus,
      byPriority,
      byType,
      totalOpen,
      totalThisWeek: weeklyCount.rows[0]?.count || 0,
      avgResolutionHours: timing.avgResolutionSeconds ? Math.round(timing.avgResolutionSeconds / 3600) : null,
      avgFirstResponseHours: timing.avgFirstResponseSeconds ? Math.round(timing.avgFirstResponseSeconds / 3600) : null,
    });
  } catch (error: any) {
    console.error('Error fetching ticket stats:', error);
    sendInternalError(res, 'Failed to fetch ticket stats');
  }
});

// Get a single ticket with replies (superadmin - no business check)
app.get('/api/superadmin/tickets/:ticketId', async (req, res) => {
  try {
    const { ticketId } = req.params;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }

    const ticketResult = await pool.query(`
      SELECT
        t.ticket_id as "ticketId",
        t.ticket_number as "ticketNumber",
        t.business_id as "businessId",
        t.created_by_user_id as "createdByUserId",
        t.subject,
        t.description,
        t.priority,
        t.status,
        t.category,
        t.ticket_type as "ticketType",
        t.requester_name as "requesterName",
        t.requester_email as "requesterEmail",
        t.requester_phone as "requesterPhone",
        t.assigned_to_user_id as "assignedToUserId",
        t.first_response_at as "firstResponseAt",
        t.created_at as "createdAt",
        t.updated_at as "updatedAt",
        t.resolved_at as "resolvedAt",
        t.closed_at as "closedAt",
        t.last_reply_at as "lastReplyAt",
        t.last_reply_by as "lastReplyBy",
        be.business_name as "businessName",
        u.display_name as "createdByName",
        au.display_name as "assignedToName"
      FROM support_tickets t
      LEFT JOIN business_entities be ON be.business_id = t.business_id
      LEFT JOIN users u ON u.user_id = t.created_by_user_id
      LEFT JOIN users au ON au.user_id = t.assigned_to_user_id
      WHERE t.ticket_id = $1
    `, [ticketId]);

    if (ticketResult.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }

    // Superadmin sees ALL replies including internal notes
    const repliesResult = await pool.query(`
      SELECT
        r.reply_id as "replyId",
        r.ticket_id as "ticketId",
        r.user_id as "userId",
        r.message,
        r.is_internal_note as "isInternalNote",
        r.created_at as "createdAt",
        u.display_name as "userName",
        u.user_type as "userType"
      FROM support_ticket_replies r
      LEFT JOIN users u ON u.user_id = r.user_id
      WHERE r.ticket_id = $1
      ORDER BY r.created_at ASC
    `, [ticketId]);

    // Attachments
    const attachmentsResult = await pool.query(`
      SELECT
        attachment_id as "attachmentId",
        ticket_id as "ticketId",
        reply_id as "replyId",
        file_name as "fileName",
        file_url as "fileUrl",
        file_type as "fileType",
        file_size as "fileSize",
        uploaded_by_user_id as "uploadedByUserId",
        created_at as "createdAt"
      FROM support_ticket_attachments
      WHERE ticket_id = $1
      ORDER BY created_at ASC
    `, [ticketId]);

    // Activity log
    const activityResult = await pool.query(`
      SELECT
        activity_id as "activityId",
        ticket_id as "ticketId",
        actor_id as "actorId",
        actor_name as "actorName",
        action,
        old_value as "oldValue",
        new_value as "newValue",
        created_at as "createdAt"
      FROM support_ticket_activity
      WHERE ticket_id = $1
      ORDER BY created_at DESC
    `, [ticketId]);

    sendSuccess(res, {
      ...ticketResult.rows[0],
      replies: repliesResult.rows,
      attachments: attachmentsResult.rows,
      activity: activityResult.rows
    });
  } catch (error: any) {
    console.error('Error getting support ticket (admin):', error);
    sendInternalError(res, 'Failed to get ticket');
  }
});

// SuperAdmin reply to a ticket
app.post('/api/superadmin/tickets/:ticketId/replies', writeLimiter, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { userId, message, isInternalNote } = req.body;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }
    if (!userId || !message?.trim()) {
      return sendBadRequest(res, 'User ID and message are required');
    }

    // Verify ticket exists
    const ticketCheck = await pool.query(
      `SELECT status, first_response_at FROM support_tickets WHERE ticket_id = $1`,
      [ticketId]
    );

    if (ticketCheck.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }

    const internalNote = isInternalNote === true;

    const replyResult = await pool.query(`
      INSERT INTO support_ticket_replies (ticket_id, user_id, message, is_internal_note)
      VALUES ($1, $2, $3, $4)
      RETURNING
        reply_id as "replyId",
        ticket_id as "ticketId",
        user_id as "userId",
        message,
        is_internal_note as "isInternalNote",
        created_at as "createdAt"
    `, [ticketId, userId, message.trim(), internalNote]);

    // Update ticket metadata (only update last_reply for non-internal notes)
    if (!internalNote) {
      await pool.query(`
        UPDATE support_tickets
        SET last_reply_at = CURRENT_TIMESTAMP, last_reply_by = 'support', updated_at = CURRENT_TIMESTAMP
        WHERE ticket_id = $1
      `, [ticketId]);

      // Set first_response_at if this is the first support reply
      if (!ticketCheck.rows[0].first_response_at) {
        await pool.query(`
          UPDATE support_tickets SET first_response_at = CURRENT_TIMESTAMP WHERE ticket_id = $1
        `, [ticketId]);
      }
    } else {
      await pool.query(`
        UPDATE support_tickets SET updated_at = CURRENT_TIMESTAMP WHERE ticket_id = $1
      `, [ticketId]);
    }

    // Log activity
    await pool.query(`
      INSERT INTO support_ticket_activity (ticket_id, actor_id, action, new_value)
      VALUES ($1, $2, $3, $4)
    `, [ticketId, userId, internalNote ? 'internal_note_added' : 'reply_added', 'Support reply']);

    sendCreated(res, replyResult.rows[0], 'Reply added');
  } catch (error: any) {
    console.error('Error adding admin ticket reply:', error);
    sendInternalError(res, 'Failed to add reply');
  }
});

// SuperAdmin update ticket status/priority/assignment
app.patch('/api/superadmin/tickets/:ticketId', writeLimiter, async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { status, priority, assignedToUserId, userId } = req.body;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }

    // Fetch current ticket for activity logging
    const ticketCheck = await pool.query(
      `SELECT status, priority, assigned_to_user_id FROM support_tickets WHERE ticket_id = $1`,
      [ticketId]
    );
    if (ticketCheck.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }
    const current = ticketCheck.rows[0];

    const updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    const params: any[] = [ticketId];
    let paramIndex = 2;
    const activityLogs: { action: string; oldValue: string | null; newValue: string | null }[] = [];

    if (status) {
      const validStatuses = ['open', 'in_progress', 'waiting_response', 'resolved', 'closed'];
      if (!validStatuses.includes(status)) {
        return sendBadRequest(res, 'Invalid status');
      }
      updates.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;

      if (status === 'resolved') {
        updates.push('resolved_at = CURRENT_TIMESTAMP');
      }
      if (status === 'closed') {
        updates.push('closed_at = CURRENT_TIMESTAMP');
      }
      if (status !== current.status) {
        activityLogs.push({ action: 'status_changed', oldValue: current.status, newValue: status });
      }
    }

    if (priority) {
      const validPriorities = ['low', 'medium', 'high', 'urgent'];
      if (!validPriorities.includes(priority)) {
        return sendBadRequest(res, 'Invalid priority');
      }
      updates.push(`priority = $${paramIndex}`);
      params.push(priority);
      paramIndex++;
      if (priority !== current.priority) {
        activityLogs.push({ action: 'priority_changed', oldValue: current.priority, newValue: priority });
      }
    }

    if (assignedToUserId !== undefined) {
      if (assignedToUserId && !isValidUUID(assignedToUserId)) {
        return sendBadRequest(res, 'Invalid assigned user ID');
      }
      updates.push(`assigned_to_user_id = $${paramIndex}`);
      params.push(assignedToUserId || null);
      paramIndex++;
      activityLogs.push({ action: 'assigned', oldValue: current.assigned_to_user_id || null, newValue: assignedToUserId || 'unassigned' });
    }

    if (updates.length <= 1) {
      return sendBadRequest(res, 'No updates provided');
    }

    const result = await pool.query(`
      UPDATE support_tickets
      SET ${updates.join(', ')}
      WHERE ticket_id = $1
      RETURNING
        ticket_id as "ticketId",
        status,
        priority,
        assigned_to_user_id as "assignedToUserId",
        resolved_at as "resolvedAt",
        closed_at as "closedAt",
        updated_at as "updatedAt"
    `, params);

    // Log all activity changes
    for (const log of activityLogs) {
      await pool.query(`
        INSERT INTO support_ticket_activity (ticket_id, actor_id, action, old_value, new_value)
        VALUES ($1, $2, $3, $4, $5)
      `, [ticketId, userId || null, log.action, log.oldValue, log.newValue]);
    }

    sendSuccess(res, result.rows[0], 'Ticket updated');
  } catch (error: any) {
    console.error('Error updating ticket (admin):', error);
    sendInternalError(res, 'Failed to update ticket');
  }
});

// Upload attachment to a ticket
app.post('/api/support/tickets/:ticketId/attachments', uploadDocument.array('files', 5), async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { userId } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }
    if (!files || files.length === 0) {
      return sendBadRequest(res, 'No files provided');
    }

    // Verify ticket exists
    const ticketCheck = await pool.query(`SELECT ticket_id FROM support_tickets WHERE ticket_id = $1`, [ticketId]);
    if (ticketCheck.rows.length === 0) {
      return sendBadRequest(res, 'Ticket not found');
    }

    const attachments = [];
    for (const file of files) {
      const result = await pool.query(`
        INSERT INTO support_ticket_attachments (ticket_id, file_name, file_url, file_type, file_size, uploaded_by_user_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
          attachment_id as "attachmentId",
          ticket_id as "ticketId",
          file_name as "fileName",
          file_url as "fileUrl",
          file_type as "fileType",
          file_size as "fileSize",
          created_at as "createdAt"
      `, [ticketId, file.originalname, `/uploads/documents/${file.filename}`, file.mimetype, file.size, userId || null]);
      attachments.push(result.rows[0]);
    }

    // Log activity
    if (userId) {
      await pool.query(`
        INSERT INTO support_ticket_activity (ticket_id, actor_id, action, new_value)
        VALUES ($1, $2, 'attachment_added', $3)
      `, [ticketId, userId, `${files.length} file(s) uploaded`]);
    }

    sendCreated(res, attachments, 'Attachments uploaded');
  } catch (error: any) {
    console.error('Error uploading ticket attachment:', error);
    sendInternalError(res, 'Failed to upload attachment');
  }
});

// Get activity log for a ticket (superadmin)
app.get('/api/superadmin/tickets/:ticketId/activity', async (req, res) => {
  try {
    const { ticketId } = req.params;

    if (!isValidUUID(ticketId)) {
      return sendBadRequest(res, 'Invalid ticket ID');
    }

    const result = await pool.query(`
      SELECT
        activity_id as "activityId",
        ticket_id as "ticketId",
        actor_id as "actorId",
        actor_name as "actorName",
        action,
        old_value as "oldValue",
        new_value as "newValue",
        created_at as "createdAt"
      FROM support_ticket_activity
      WHERE ticket_id = $1
      ORDER BY created_at DESC
    `, [ticketId]);

    sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching ticket activity:', error);
    sendInternalError(res, 'Failed to fetch ticket activity');
  }
});

app.get('/api/stores', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { isActive, businessId, includeAll } = req.query;

    const conditions: string[] = [];
    const params: any[] = [];

    // Only show stores from approved (active) businesses unless includeAll=true (for admin use)
    if (includeAll !== 'true') {
      conditions.push(`be.status = 'active'`);
    }

    if (businessId) {
      params.push(businessId);
      conditions.push(`s.business_id = $${params.length}`);
    }

    if (isActive !== undefined) {
      params.push(isActive === 'true');
      conditions.push(`s.is_active = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const orderBy = buildOrderByClause(pagination, 's', 'store_name');

    // Data query with pagination - JOIN with business_entities to filter suspended
    const dataQuery = `
      SELECT s.legacy_id as id, s.store_name as name, s.address_line1 as address, s.store_phone as phone,
             s.is_active as "isActive", s.manager_name as "managerName", s.manager_id as "managerId",
             s.store_id as "storeId", s.business_id as "businessId", s.latitude, s.longitude, s.city, s.state, s.pincode,
             s.google_maps_url as "googleMapsUrl", s.timezone, s.operational_status as "operationalStatus",
             (s.operating_hours->>'openTime')::text as "openingTime",
             (s.operating_hours->>'closeTime')::text as "closingTime",
             s.operating_hours as "operatingHours",
             (SELECT json_agg(json_build_object('userId', u.user_id, 'name', TRIM(CONCAT(u.first_name, ' ', u.last_name))))
              FROM staff_store_assignments ssa2
              JOIN staff st2 ON st2.staff_id = ssa2.staff_id
              JOIN users u ON u.user_id = st2.user_id
              WHERE ssa2.store_id = s.store_id AND ssa2.is_manager = TRUE AND ssa2.status = 'active'
             ) as managers
      FROM stores s
      JOIN business_entities be ON s.business_id = be.business_id
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    // Count query
    const countQuery = `
      SELECT COUNT(*) FROM stores s
      JOIN business_entities be ON s.business_id = be.business_id
      ${whereClause}
    `;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    sendSuccess(res, rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error: any) {
    console.error('[DEBUG] STORES ERROR:', error?.message || error);
    console.error('[DEBUG] Full error:', error);
    sendInternalError(res, 'Failed to fetch stores');
  }
});

// GET business info by ID
app.get('/api/businesses/:businessId', async (req, res) => {
  try {
    const { businessId } = req.params;

    if (!isValidUUID(businessId)) {
      return sendError(res, 400, 'INVALID_ID', 'Invalid business ID');
    }

    const result = await pool.query(
      'SELECT business_id, business_name, trading_name, gstin, primary_phone, primary_email, logo_url FROM business_entities WHERE business_id = $1 AND is_deleted = FALSE',
      [businessId]
    );

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Business');
    }

    sendSuccess(res, {
      id: result.rows[0].business_id,
      name: result.rows[0].business_name,
      tradingName: result.rows[0].trading_name,
      gstin: result.rows[0].gstin,
      phone: result.rows[0].primary_phone,
      email: result.rows[0].primary_email,
      logoUrl: result.rows[0].logo_url
    });
  } catch (error: any) {
    sendInternalError(res, 'Failed to fetch business info');
  }
});

app.post('/api/stores', writeLimiter, validate(createStoreSchema), async (req, res) => {
  try {
    const { name, address, phone, isActive, managerName, latitude, longitude, city, state, pincode, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate businessId exists and is not suspended
    if (!await validateBusinessId(businessId, res)) return;

    const legacyId = `st${Date.now()}`;

    const result = await pool.query(
      `INSERT INTO stores (business_id, store_code, store_name, address_line1, city, state, pincode, store_phone, is_active, manager_name, legacy_id, latitude, longitude, operating_hours)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId", latitude, longitude, city, state, pincode`,
      [businessId, legacyId, name, address, city || '', state || '', pincode || '', phone || '', isActive ?? true, managerName || '', legacyId, latitude || null, longitude || null, JSON.stringify({ monday: { open: '09:00', close: '21:00', isOpen: true }, tuesday: { open: '09:00', close: '21:00', isOpen: true }, wednesday: { open: '09:00', close: '21:00', isOpen: true }, thursday: { open: '09:00', close: '21:00', isOpen: true }, friday: { open: '09:00', close: '21:00', isOpen: true }, saturday: { open: '09:00', close: '21:00', isOpen: true }, sunday: { open: '09:00', close: '21:00', isOpen: true } })]
    );

    sendCreated(res, result.rows[0], 'Store created successfully');
  } catch (error) {
    console.error('Error creating store:', error);
    sendInternalError(res, 'Failed to create store');
  }
});

// NOTE: Specific /api/stores/:storeId/* routes MUST come before general /api/stores/:id
// to prevent Express route matching issues

// Update store operating hours
app.put('/api/stores/:storeId/hours', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { operatingHours, businessId } = req.body;

    if (!operatingHours || typeof operatingHours !== 'object') {
      return res.status(400).json({ error: 'Operating hours object is required' });
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify store belongs to business
    const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
    if (storeCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Store does not belong to this business' });
    }

    // Sync opening_time/closing_time columns from operating_hours JSON
    // Extract earliest open and latest close from all active days
    // Supports both key formats: open/close and openTime/closeTime
    const days = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
    let earliestOpen: string | null = null;
    let latestClose: string | null = null;
    for (const day of days) {
      const d = operatingHours[day];
      if (d && d.isOpen !== false) {
        const dayOpen = d.open || d.openTime || null;
        const dayClose = d.close || d.closeTime || null;
        if (dayOpen && (!earliestOpen || dayOpen < earliestOpen)) earliestOpen = dayOpen;
        if (dayClose && (!latestClose || dayClose > latestClose)) latestClose = dayClose;
      }
    }
    const openTime = earliestOpen || operatingHours.openTime || null;
    const closeTime = latestClose || operatingHours.closeTime || null;

    await pool.query(`
      UPDATE stores
      SET operating_hours = $1,
          opening_time = COALESCE($3, opening_time),
          closing_time = COALESCE($4, closing_time),
          updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $2
    `, [JSON.stringify(operatingHours), storeId, openTime, closeTime]);

    res.json({ success: true, message: 'Operating hours updated' });
  } catch (error) {
    console.error('Error updating store hours:', error);
    res.status(500).json({ error: 'Failed to update operating hours' });
  }
});

// Update store configuration (auto-close settings)
app.put('/api/stores/:storeId/config', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { autoCloseEnabled, autoCloseAfterMinutes, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify store belongs to business
    const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
    if (storeCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Store does not belong to this business' });
    }

    await pool.query(`
      UPDATE stores
      SET auto_close_enabled = $1,
          auto_close_after_minutes = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $3
    `, [autoCloseEnabled ?? true, autoCloseAfterMinutes ?? 120, storeId]);

    res.json({ success: true, message: 'Store configuration updated' });
  } catch (error) {
    console.error('Error updating store config:', error);
    res.status(500).json({ error: 'Failed to update store configuration' });
  }
});

// Update services for a specific store
app.put('/api/stores/:storeId/services', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { services, businessId } = req.body;

    if (!Array.isArray(services)) {
      return res.status(400).json({ error: 'Services must be an array' });
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify store belongs to business
    const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
    if (storeCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Store does not belong to this business' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const service of services) {
        const { serviceId, isEnabled, customPrice } = service;

        const existing = await client.query(
          'SELECT * FROM store_services WHERE store_id = $1 AND service_id = $2',
          [storeId, serviceId]
        );

        if (existing.rows.length > 0) {
          await client.query(
            `UPDATE store_services
             SET is_available = $1, custom_price = $2, updated_at = CURRENT_TIMESTAMP
             WHERE store_id = $3 AND service_id = $4`,
            [isEnabled, customPrice || null, storeId, serviceId]
          );
        } else if (isEnabled) {
          await client.query(
            `INSERT INTO store_services (store_id, service_id, is_available, custom_price, display_order)
             VALUES ($1, $2, $3, $4, 0)`,
            [storeId, serviceId, isEnabled, customPrice || null]
          );
        }
      }

      await client.query('COMMIT');
      res.json({ success: true, message: 'Store services updated successfully' });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error updating store services:', error);
    res.status(500).json({ error: 'Failed to update store services' });
  }
});

app.put('/api/stores/:id', writeLimiter, validate(updateStoreSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, phone, isActive, managerName, latitude, longitude, city, state, pincode, googleMapsUrl } = req.body;

    if (!name || !address) {
      return sendBadRequest(res, 'Name and address are required');
    }

    // Also support lookup by store_id (UUID) in addition to legacy_id
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    const whereCol = isUUID ? 'store_id' : 'legacy_id';

    const result = await pool.query(
      `UPDATE stores SET store_name = $1, address_line1 = $2, store_phone = COALESCE($3, store_phone),
       is_active = COALESCE($4, is_active), manager_name = COALESCE($5, manager_name),
       latitude = COALESCE($6, latitude), longitude = COALESCE($7, longitude),
       city = COALESCE($8, city), state = COALESCE($9, state), pincode = COALESCE($10, pincode),
       google_maps_url = COALESCE($11, google_maps_url),
       updated_at = CURRENT_TIMESTAMP
       WHERE ${whereCol} = $12
       RETURNING legacy_id as id, store_name as name, address_line1 as address, store_phone as phone, is_active as "isActive", manager_name as "managerName", store_id as "storeId", latitude, longitude, city, state, pincode, google_maps_url as "googleMapsUrl"`,
      [name, address, phone || null, isActive ?? null, managerName || null, latitude || null, longitude || null, city || null, state || null, pincode || null, googleMapsUrl || null, id]
    );

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    sendSuccess(res, result.rows[0], 'Store updated successfully');
  } catch (error) {
    console.error('Error updating store:', error);
    sendInternalError(res, 'Failed to update store');
  }
});

app.delete('/api/stores/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM stores WHERE legacy_id = $1 RETURNING legacy_id', [id]);

    if (result.rowCount === 0) {
      return sendNotFound(res, 'Store');
    }

    sendSuccess(res, { deleted: true }, 'Store deleted successfully');
  } catch (error) {
    console.error('Error deleting store:', error);
    sendInternalError(res, 'Failed to delete store');
  }
});

// ==========================================
// STORE MANAGER ENDPOINTS
// ==========================================

// Get available employees who can be assigned as manager for a store
app.get('/api/stores/:storeId/available-managers', async (req, res) => {
  try {
    const { storeId } = req.params;

    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    // Get employees assigned to this store; mark who is already a manager here
    const result = await pool.query(`
      SELECT
        u.user_id as "userId",
        u.first_name as "firstName",
        u.last_name as "lastName",
        u.email,
        u.user_type as "userType",
        st.staff_id as "staffId",
        st.employee_code as "employeeCode",
        st.designation,
        COALESCE(ssa.is_manager, false) as "isCurrentManager"
      FROM users u
      JOIN staff st ON st.user_id = u.user_id
      JOIN staff_store_assignments ssa ON ssa.staff_id = st.staff_id AND ssa.status = 'active'
      WHERE ssa.store_id = $1
        AND u.status = 'active'
        AND st.status = 'active'
      ORDER BY ssa.is_manager DESC, u.first_name, u.last_name
    `, [storeId]);

    sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Error getting available managers:', error);
    sendInternalError(res, 'Failed to get available managers');
  }
});

// Get store staff open/close permissions
app.get('/api/stores/:storeId/staff-permissions', async (req, res) => {
  try {
    const { storeId } = req.params;
    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    const result = await pool.query(`
      SELECT
        st.staff_id as "staffId",
        u.user_id as "userId",
        u.first_name as "firstName",
        u.last_name as "lastName",
        st.employee_code as "employeeCode",
        st.designation,
        COALESCE(st.can_open_store, false) as "canOpenStore",
        COALESCE(st.can_close_store, false) as "canCloseStore"
      FROM staff st
      JOIN users u ON u.user_id = st.user_id
      JOIN staff_store_assignments ssa ON ssa.staff_id = st.staff_id AND ssa.status = 'active'
      WHERE ssa.store_id = $1
        AND u.status = 'active'
        AND st.status = 'active'
      ORDER BY u.first_name, u.last_name
    `, [storeId]);

    sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Error getting staff permissions:', error);
    sendInternalError(res, 'Failed to get staff permissions');
  }
});

// Update store staff open/close permissions
app.put('/api/stores/:storeId/staff-permissions', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { permissions } = req.body;

    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    if (!Array.isArray(permissions)) {
      return sendBadRequest(res, 'permissions must be an array');
    }

    // Update each staff member's permissions
    for (const perm of permissions) {
      if (!perm.staffId || !isValidUUID(perm.staffId)) continue;
      await pool.query(`
        UPDATE staff SET
          can_open_store = $1,
          can_close_store = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE staff_id = $3
      `, [perm.canOpenStore ?? false, perm.canCloseStore ?? false, perm.staffId]);
    }

    sendSuccess(res, null, 'Staff permissions updated');
  } catch (error) {
    console.error('Error updating staff permissions:', error);
    sendInternalError(res, 'Failed to update staff permissions');
  }
});

// Add a manager to a store (Owner only) — supports multiple managers
app.put('/api/stores/:storeId/manager', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { userId } = req.body;

    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    if (!userId || !isValidUUID(userId)) {
      return sendBadRequest(res, 'Valid userId is required');
    }

    // Verify the user exists and get their name
    const userResult = await pool.query(`
      SELECT u.user_id, u.first_name, u.last_name, u.user_type
      FROM users u
      WHERE u.user_id = $1 AND u.status = 'active'
    `, [userId]);

    if (userResult.rows.length === 0) {
      return sendNotFound(res, 'User');
    }

    const user = userResult.rows[0];

    // Update the user's type to manager if they're currently an employee
    if (user.user_type === 'employee') {
      await pool.query(`
        UPDATE users SET user_type = 'manager', updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
      `, [userId]);
    }

    // Mark this staff member as manager in their store assignment
    await pool.query(`
      UPDATE staff_store_assignments SET is_manager = TRUE, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $1 AND staff_id = (SELECT staff_id FROM staff WHERE user_id = $2)
        AND status = 'active'
    `, [storeId, userId]);

    // Recalculate denormalized stores.manager_name / manager_id from all is_manager rows
    const managersResult = await pool.query(`
      SELECT u.user_id, TRIM(CONCAT(u.first_name, ' ', u.last_name)) as full_name
      FROM staff_store_assignments ssa
      JOIN staff st ON st.staff_id = ssa.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE ssa.store_id = $1 AND ssa.is_manager = TRUE AND ssa.status = 'active'
      ORDER BY u.first_name, u.last_name
    `, [storeId]);

    const managerNames = managersResult.rows.map((r: any) => r.full_name).join(', ');
    const firstManagerId = managersResult.rows.length > 0 ? managersResult.rows[0].user_id : null;

    const result = await pool.query(`
      UPDATE stores
      SET manager_id = $1, manager_name = $2, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $3
      RETURNING store_id as "storeId", store_name as "storeName", manager_id as "managerId", manager_name as "managerName"
    `, [firstManagerId, managerNames || null, storeId]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    // Manager gets open/close permissions by default
    await pool.query(`
      UPDATE staff SET can_open_store = true, can_close_store = true, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1
    `, [userId]);

    // Return updated managers array
    const managers = managersResult.rows.map((r: any) => ({ userId: r.user_id, name: r.full_name }));

    // Bump session version + fix pending cash requests role
    await bumpSessionVersion(userId);
    const promotedStaff = await pool.query('SELECT staff_id FROM staff WHERE user_id = $1 LIMIT 1', [userId]);
    if (promotedStaff.rows[0]) {
      await pool.query("UPDATE cash_requests SET requester_role = 'Manager' WHERE requester_id = $1 AND UPPER(status) = 'PENDING'", [promotedStaff.rows[0].staff_id]);
    }

    sendSuccess(res, { ...result.rows[0], managers }, 'Manager assigned successfully');
  } catch (error) {
    console.error('Error assigning manager:', error);
    sendInternalError(res, 'Failed to assign manager');
  }
});

// Remove a specific manager from a store (Owner only)
app.delete('/api/stores/:storeId/manager', writeLimiter, async (req, res) => {
  try {
    const { storeId } = req.params;
    const { userId, demoteToEmployee } = req.query;

    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    if (!userId || !isValidUUID(userId as string)) {
      return sendBadRequest(res, 'Valid userId query param is required');
    }

    // Unmark this staff member as manager in their store assignment
    await pool.query(`
      UPDATE staff_store_assignments SET is_manager = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $1 AND staff_id = (SELECT staff_id FROM staff WHERE user_id = $2)
        AND status = 'active'
    `, [storeId, userId]);

    // Recalculate denormalized stores.manager_name / manager_id
    const managersResult = await pool.query(`
      SELECT u.user_id, TRIM(CONCAT(u.first_name, ' ', u.last_name)) as full_name
      FROM staff_store_assignments ssa
      JOIN staff st ON st.staff_id = ssa.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE ssa.store_id = $1 AND ssa.is_manager = TRUE AND ssa.status = 'active'
      ORDER BY u.first_name, u.last_name
    `, [storeId]);

    const managerNames = managersResult.rows.map((r: any) => r.full_name).join(', ');
    const firstManagerId = managersResult.rows.length > 0 ? managersResult.rows[0].user_id : null;

    const result = await pool.query(`
      UPDATE stores
      SET manager_id = $1, manager_name = $2, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $3
      RETURNING store_id as "storeId", store_name as "storeName", manager_id as "managerId", manager_name as "managerName"
    `, [firstManagerId, managerNames || null, storeId]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    // Optionally demote the user back to employee if they have zero is_manager assignments anywhere
    if (demoteToEmployee === 'true') {
      const otherManagerCount = await pool.query(`
        SELECT COUNT(*) as count FROM staff_store_assignments ssa
        JOIN staff st ON st.staff_id = ssa.staff_id
        WHERE st.user_id = $1 AND ssa.is_manager = TRUE AND ssa.status = 'active'
      `, [userId]);

      if (parseInt(otherManagerCount.rows[0].count) === 0) {
        await pool.query(`
          UPDATE users SET user_type = 'employee', updated_at = CURRENT_TIMESTAMP
          WHERE user_id = $1 AND user_type = 'manager'
        `, [userId as string]);
      }
    }

    const managers = managersResult.rows.map((r: any) => ({ userId: r.user_id, name: r.full_name }));

    // Bump session version for the demoted user
    if (userId) await bumpSessionVersion(userId as string);

    sendSuccess(res, { ...result.rows[0], managers }, 'Manager removed successfully');
  } catch (error) {
    console.error('Error removing manager:', error);
    sendInternalError(res, 'Failed to remove manager');
  }
});

// Get all managers across stores
app.get('/api/managers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT
        u.user_id as "userId",
        u.first_name as "firstName",
        u.last_name as "lastName",
        u.email,
        u.user_type as "userType",
        st.staff_id as "staffId",
        st.employee_code as "employeeCode",
        st.designation,
        s.store_id as "storeId",
        s.store_name as "storeName"
      FROM users u
      JOIN staff st ON st.user_id = u.user_id
      JOIN staff_store_assignments ssa ON ssa.staff_id = st.staff_id AND ssa.is_manager = TRUE AND ssa.status = 'active'
      JOIN stores s ON s.store_id = ssa.store_id
      WHERE u.status = 'active'
      ORDER BY u.first_name, u.last_name
    `);

    sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Error getting managers:', error);
    sendInternalError(res, 'Failed to get managers');
  }
});

app.get('/api/service-history', async (req, res) => {
  try {
    const { employeeId, storeId, businessId, date } = req.query;
    const pagination = parsePaginationParams(req.query);

    let whereClause = '';
    const params: any[] = [];

    const conditions: string[] = ['sh.is_deleted = false'];

    if (businessId) {
      params.push(businessId);
      conditions.push(`sh.store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length})`);
    }
    if (employeeId) {
      params.push(employeeId);
      conditions.push(`sh.employee_id = $${params.length}`);
    }
    if (storeId) {
      params.push(storeId);
      conditions.push(`sh.store_id = $${params.length}`);
    }
    if (date && typeof date === 'string') {
      params.push(date);
      conditions.push(`sh.business_date = $${params.length}::date`);
    }

    if (conditions.length > 0) {
      whereClause = `WHERE ${conditions.join(' AND ')}`;
    }

    const orderBy = buildOrderByClause(pagination, 'service-history', 'sh.start_time');

    const dataQuery = `
      SELECT sh.id, sh.client_id as "clientId", sh.client_name as "clientName", sh.client_phone as "clientPhone",
             sh.client_email as "clientEmail", sh.services, sh.start_time as "startTime", sh.end_time as "endTime",
             sh.total_amount as "totalAmount", sh.tip_amount as "tipAmount", sh.payment_method as "paymentMethod",
             sh.session_type as "sessionType", sh.store_id as "storeId", st.store_name as "storeName",
             sh.employee_id as "employeeId", sh.employee_name as "employeeName", sh.split_payments as "splitPayments",
             sh.discount_percentage as "discountPercentage", sh.discount_amount_checkout as "discountAmountCheckout",
             sh.discount_adjustment as "discountAdjustment"
      FROM service_history sh
      LEFT JOIN stores st ON sh.store_id = st.store_id
      ${whereClause}
      ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countQuery = `SELECT COUNT(*) FROM service_history sh ${whereClause}`;

    const { rows, total } = await executePaginatedQuery(
      pool,
      dataQuery,
      countQuery,
      [...params, pagination.limit, pagination.offset],
      params
    );

    // Fetch linked product sales for these sessions
    const sessionIds = rows.map(r => r.id);
    let productSalesBySession: Record<string, { items: any[]; totalAmount: number }> = {};
    if (sessionIds.length > 0) {
      const psResult = await pool.query(
        `SELECT ps.linked_session_id, ps.total_amount as sale_total,
                psi.product_name, psi.quantity, psi.unit_price, psi.total_amount as item_total
         FROM product_sales ps
         LEFT JOIN product_sale_items psi ON psi.sale_id = ps.sale_id
         WHERE ps.linked_session_id = ANY($1)
           AND ps.status != 'cancelled'`,
        [sessionIds]
      );
      for (const psr of psResult.rows) {
        const sid = psr.linked_session_id;
        if (!productSalesBySession[sid]) {
          productSalesBySession[sid] = { items: [], totalAmount: parseFloat(psr.sale_total) || 0 };
        }
        if (psr.product_name) {
          productSalesBySession[sid].items.push({
            productName: psr.product_name,
            quantity: parseFloat(psr.quantity),
            unitPrice: parseFloat(psr.unit_price),
            totalAmount: parseFloat(psr.item_total),
          });
        }
      }
    }

    const sessions = rows.map(row => {
      const linkedProducts = productSalesBySession[row.id];
      return {
        id: row.id,
        clientId: row.clientId,
        client: {
          id: row.clientId,
          name: row.clientName,
          phone: row.clientPhone,
          email: row.clientEmail
        },
        services: row.services,
        startTime: new Date(row.startTime).getTime(),
        endTime: row.endTime ? new Date(row.endTime).getTime() : null,
        totalAmount: parseFloat(row.totalAmount) + (linkedProducts?.totalAmount || 0),
        tipAmount: parseFloat(row.tipAmount || 0),
        paymentMethod: row.paymentMethod,
        splitPayments: row.splitPayments,
        type: row.sessionType,
        storeId: row.storeId,
        storeName: row.storeName,
        employeeId: row.employeeId,
        employeeName: row.employeeName,
        discountPercentage: parseFloat(row.discountPercentage || 0),
        discountAmount: parseFloat(row.discountAmountCheckout || 0) + parseFloat(row.discountAdjustment || 0),
        ...(linkedProducts ? { productSales: linkedProducts.items } : {}),
      };
    });

    sendSuccess(res, sessions, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    sendInternalError(res, 'Failed to fetch sessions');
  }
});

app.post('/api/service-history', async (req, res) => {
  try {
    const { clientId, clientName, clientPhone, clientEmail, services, startTime, endTime, totalAmount, tipAmount, paymentMethod, sessionType, storeId: requestedStoreId, employeeId, employeeName, splitPayments, businessId, appointmentId, gstSkipped, discountPercentage, discountAmount, discountReason, discountAppliedBy, confirmDuplicate } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Block if store is closed
    if (requestedStoreId) {
      const { closed } = await isStoreClosed(requestedStoreId);
      if (closed) return res.status(403).json({ error: STORE_CLOSED_MSG });
    }

    // Override storeId with the employee's current assigned store (handles post-transfer stale storeId)
    let storeId = requestedStoreId;
    if (employeeId) {
      storeId = await resolveStaffStore(employeeId, storeId);
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    // Duplicate detection: check for similar bill within last 2 minutes
    if (!confirmDuplicate) {
      const duplicateCheck = await pool.query(
        `SELECT id, client_name, employee_name, total_amount, created_at
         FROM service_history
         WHERE store_id = $1
           AND employee_id = $2
           AND client_name = $3
           AND total_amount = $4
           AND is_deleted = false
           AND status != 'cancelled'
           AND created_at >= NOW() - INTERVAL '2 minutes'
         ORDER BY created_at DESC
         LIMIT 1`,
        [storeId, employeeId, clientName, totalAmount]
      );
      if (duplicateCheck.rows.length > 0) {
        const dup = duplicateCheck.rows[0];
        console.log(`[Duplicate Warning] Potential duplicate bill for ${clientName} at store ${storeId} - existing: ${dup.id}`);
        return res.status(409).json({
          error: 'duplicate_detected',
          message: `A bill for ${clientName} of ₹${totalAmount} by ${dup.employee_name} was created ${Math.round((Date.now() - new Date(dup.created_at).getTime()) / 1000)}s ago. Is this a duplicate?`,
          existingBill: { id: dup.id, clientName: dup.client_name, amount: dup.total_amount, createdAt: dup.created_at }
        });
      }
    }

    const sessionId = `sess_${Date.now()}`;

    // Get business_date from the active store session (cross-midnight support)
    let businessDate = null;
    try {
      const activeOpRes = await pool.query(`
        SELECT operation_date FROM store_daily_operations
        WHERE store_id = $1 AND status = 'opened' AND opened_at IS NOT NULL AND closed_at IS NULL
        ORDER BY operation_date DESC LIMIT 1
      `, [storeId]);
      if (activeOpRes.rows.length > 0) {
        businessDate = activeOpRes.rows[0].operation_date;
      } else {
        // Fallback: use timezone-aware today
        const btz = await timezoneService.getBusinessTimezone(storeId);
        businessDate = await timezoneService.getBusinessDateForTimezone(btz);
      }
    } catch { /* fallback handled below */ }

    const result = await pool.query(
      `INSERT INTO service_history (id, client_id, client_name, client_phone, client_email, services, start_time, end_time, total_amount, tip_amount, payment_method, session_type, store_id, employee_id, employee_name, split_payments, gst_skipped, discount_percentage, discount_amount_checkout, discount_reason_checkout, discount_applied_by, original_amount, business_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
       RETURNING id`,
      [sessionId, clientId, clientName, clientPhone, clientEmail, JSON.stringify(services), new Date(startTime), endTime ? new Date(endTime) : null, totalAmount, tipAmount || 0, paymentMethod, sessionType, storeId, employeeId, employeeName, splitPayments ? JSON.stringify(splitPayments) : null, gstSkipped || false, discountPercentage || 0, discountAmount || 0, discountReason || null, discountAppliedBy || null, discountAmount ? (totalAmount + discountAmount) : null, businessDate]
    );

    // If appointmentId is provided, update the appointment status to completed
    if (appointmentId && isValidUUID(appointmentId)) {
      try {
        await pool.query(
          `UPDATE appointments 
           SET status = 'completed', 
               updated_at = CURRENT_TIMESTAMP
           WHERE appointment_id = $1 AND business_id = $2`,
          [appointmentId, businessId]
        );
        console.log(`[Service Complete] Updated appointment ${appointmentId} status to completed`);
      } catch (aptError) {
        console.error(`[Service Complete] Failed to update appointment ${appointmentId}:`, aptError);
        // Don't fail the service creation if appointment update fails
      }
    }

    res.json({ id: result.rows[0].id, success: true });
  } catch (error) {
    console.error('Error creating service history:', error);
    res.status(500).json({ error: 'Failed to create service history' });
  }
});

// Apply discount to a locked bill (Owner/Manager only)
app.post('/api/service-history/:id/apply-discount', async (req, res) => {
  try {
    const { id } = req.params;
    const { discountAmount, discountReason, approvedBy, businessId } = req.body;

    if (!discountAmount || discountAmount <= 0) {
      return res.status(400).json({ error: 'Valid discount amount is required' });
    }

    if (!discountReason) {
      return res.status(400).json({ error: 'Discount reason is required' });
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Fetch the existing bill to validate
    const billResult = await pool.query(`
      SELECT sh.*, st.business_id as "businessId"
      FROM service_history sh
      LEFT JOIN stores st ON sh.store_id = st.store_id
      WHERE sh.id = $1
    `, [id]);

    if (billResult.rows.length === 0) {
      return res.status(404).json({ error: 'Bill not found' });
    }

    const bill = billResult.rows[0];

    // Verify business ownership
    if (bill.businessId && bill.businessId !== businessId) {
      return res.status(403).json({ error: 'Not authorized to modify this bill' });
    }

    // Store original amount if not already stored
    const originalAmount = bill.original_amount || bill.total_amount;

    // Calculate new total (cannot go below 0)
    const newTotal = Math.max(0, originalAmount - discountAmount);

    // Update the bill with discount
    await pool.query(`
      UPDATE service_history
      SET
        discount_adjustment = COALESCE(discount_adjustment, 0) + $1,
        discount_reason = $2,
        discount_approved_by = $3,
        discount_approved_at = CURRENT_TIMESTAMP,
        original_amount = COALESCE(original_amount, total_amount),
        total_amount = $4
      WHERE id = $5
    `, [discountAmount, discountReason, approvedBy, newTotal, id]);

    // Create audit log entry
    await pool.query(`
      INSERT INTO bill_audit_log (bill_id, business_id, store_id, action_type, action_by, previous_value, new_value, reason)
      VALUES ($1, $2, $3, 'discount_applied', $4, $5, $6, $7)
    `, [
      id,
      businessId,
      bill.store_id,
      approvedBy,
      JSON.stringify({ total_amount: bill.total_amount, discount_adjustment: bill.discount_adjustment || 0 }),
      JSON.stringify({ total_amount: newTotal, discount_adjustment: (bill.discount_adjustment || 0) + discountAmount }),
      discountReason
    ]);

    res.json({
      success: true,
      message: 'Discount applied successfully',
      data: {
        billId: id,
        originalAmount: originalAmount,
        discountApplied: discountAmount,
        totalDiscount: (bill.discount_adjustment || 0) + discountAmount,
        newTotal: newTotal
      }
    });
  } catch (error) {
    console.error('Error applying discount:', error);
    res.status(500).json({ error: 'Failed to apply discount' });
  }
});

// Get bill details by ID
app.get('/api/service-history/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        sh.id,
        sh.client_id as "clientId",
        sh.client_name as "clientName",
        sh.client_phone as "clientPhone",
        sh.client_email as "clientEmail",
        sh.services,
        sh.start_time as "startTime",
        sh.end_time as "endTime",
        sh.total_amount as "totalAmount",
        sh.tip_amount as "tipAmount",
        sh.payment_method as "paymentMethod",
        sh.session_type as "sessionType",
        sh.store_id as "storeId",
        sh.employee_id as "employeeId",
        sh.employee_name as "employeeName",
        sh.split_payments as "splitPayments",
        sh.is_locked as "isLocked",
        sh.locked_at as "lockedAt",
        sh.discount_adjustment as "discountAdjustment",
        sh.discount_reason as "discountReason",
        sh.original_amount as "originalAmount",
        st.store_name as "storeName"
      FROM service_history sh
      LEFT JOIN stores st ON sh.store_id = st.store_id
      WHERE sh.id = $1
        ${businessId ? 'AND st.business_id = $2' : ''}
    `, businessId ? [id, businessId] : [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Bill not found' });
    }

    const bill = result.rows[0];
    res.json({
      ...bill,
      services: typeof bill.services === 'string' ? JSON.parse(bill.services) : bill.services,
      splitPayments: typeof bill.splitPayments === 'string' ? JSON.parse(bill.splitPayments) : bill.splitPayments
    });
  } catch (error) {
    console.error('Error fetching bill details:', error);
    res.status(500).json({ error: 'Failed to fetch bill details' });
  }
});

// Dashboard: today's revenue summary across all stores for a business
app.get('/api/dashboard/today-summary', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    // Use business timezone for "today" so it matches what the UI displays
    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const today = await timezoneService.getBusinessDateForTimezone(btz);

    const result = await pool.query(`
      SELECT
        COUNT(*)::int as sessions,
        COALESCE(SUM(total_amount + COALESCE(tip_amount, 0)), 0)::numeric as revenue,
        COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL AND split_payments != '[]' AND split_payments != 'null'
              THEN COALESCE((split_payments->>'CASH')::numeric, 0)
            WHEN payment_method = 'CASH' THEN total_amount + COALESCE(tip_amount, 0)
            ELSE 0
          END
        ), 0)::numeric as cash,
        COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL AND split_payments != '[]' AND split_payments != 'null'
              THEN COALESCE((split_payments->>'UPI')::numeric, 0)
            WHEN payment_method = 'UPI' THEN total_amount + COALESCE(tip_amount, 0)
            ELSE 0
          END
        ), 0)::numeric as upi,
        COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL AND split_payments != '[]' AND split_payments != 'null'
              THEN COALESCE((split_payments->>'ONLINE')::numeric, 0) + COALESCE((split_payments->>'CARD')::numeric, 0)
            WHEN payment_method IN ('ONLINE', 'CARD') THEN total_amount + COALESCE(tip_amount, 0)
            ELSE 0
          END
        ), 0)::numeric as online
      FROM service_history
      WHERE store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
        AND business_date = $2::date
        AND is_deleted = false
    `, [businessId, today]);

    const row = result.rows[0];

    // Additional counts for quick action cards
    const [servicesRes, productsRes, clockedInRes, openStoresRes, appointmentsRes, drawerRes] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int as count FROM services WHERE business_id = $1 AND is_deleted = FALSE AND status = 'active'`, [businessId]),
      pool.query(`SELECT COUNT(*)::int as count FROM products WHERE business_id = $1 AND is_deleted = false AND is_active = true`, [businessId]),
      pool.query(`
        SELECT COUNT(DISTINCT ecr.staff_id)::int as count
        FROM employee_clock_records ecr
        JOIN staff s ON s.staff_id = ecr.staff_id
        WHERE s.business_id = $1 AND ecr.status = 'clocked_in' AND ecr.clock_out_time IS NULL
      `, [businessId]),
      pool.query(`
        SELECT COUNT(*)::int as count FROM stores
        WHERE business_id = $1 AND is_active = true
          AND store_id IN (
            SELECT store_id FROM store_daily_operations
            WHERE operation_date = $2::date AND status = 'opened'
          )
      `, [businessId, today]),
      pool.query(`
        SELECT COUNT(*)::int as count FROM appointments
        WHERE store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
          AND appointment_date = $2::date AND is_deleted = false
      `, [businessId, today]),
      // Per-store net cash in drawer (timezone-aware)
      pool.query(`
        SELECT
          s.store_id as "storeId",
          s.store_name as "storeName",
          COALESCE(sdo.opening_cash, 0)::numeric as "openingCash",
          COALESCE((
            SELECT SUM(
              CASE
                WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'CASH')::numeric, 0)
                WHEN sh.payment_method = 'CASH' THEN sh.total_amount + COALESCE(sh.tip_amount, 0)
                ELSE 0
              END
            ) FROM service_history sh
            WHERE sh.store_id = s.store_id AND sh.business_date = $2::date AND sh.is_deleted = false
          ), 0)::numeric as "cashSales",
          COALESCE((
            SELECT SUM(cr.amount) FROM cash_requests cr
            LEFT JOIN store_daily_operations sdo2 ON sdo2.store_id = cr.store_id
              AND sdo2.opened_at IS NOT NULL
              AND to_timestamp(cr.processed_at / 1000) >= sdo2.opened_at
              AND (sdo2.closed_at IS NULL OR to_timestamp(cr.processed_at / 1000) <= sdo2.closed_at)
            WHERE cr.store_id = s.store_id AND cr.status = 'APPROVED'
              AND COALESCE(sdo2.operation_date, DATE(to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE $3)) = $2::date
          ), 0)::numeric as "advances",
          COALESCE((
            SELECT SUM(co.amount) FROM cash_ops co
            WHERE co.store_id = s.store_id AND co.type = 'OUT' AND co.date = $2::date
          ), 0)::numeric as "expenses",
          COALESCE((
            SELECT SUM(co.amount) FROM cash_ops co
            WHERE co.store_id = s.store_id AND co.type = 'IN' AND co.date = $2::date
          ), 0)::numeric as "cashIn"
        FROM stores s
        LEFT JOIN store_daily_operations sdo ON sdo.store_id = s.store_id AND sdo.operation_date = $2::date
        WHERE s.business_id = $1 AND s.is_active = true
        ORDER BY s.store_name
      `, [businessId, today, btz]),
    ]);

    // Calculate per-store drawer balances
    const storeDrawers = drawerRes.rows.map((r: any) => {
      const openingCash = parseFloat(r.openingCash);
      const cashSales = parseFloat(r.cashSales);
      const cashIn = parseFloat(r.cashIn);
      const advances = parseFloat(r.advances);
      const expenses = parseFloat(r.expenses);
      return {
        storeId: r.storeId,
        storeName: r.storeName,
        openingCash,
        cashSales,
        cashIn,
        expenses,
        advances,
        drawerBalance: openingCash + cashSales + cashIn - expenses - advances,
      };
    });
    const totalDrawerBalance = storeDrawers.reduce((sum: number, s: any) => sum + s.drawerBalance, 0);

    sendSuccess(res, {
      sessions: row.sessions || 0,
      revenue: parseFloat(row.revenue) || 0,
      cash: parseFloat(row.cash) || 0,
      upi: parseFloat(row.upi) || 0,
      online: parseFloat(row.online) || 0,
      servicesCount: servicesRes.rows[0]?.count || 0,
      productsCount: productsRes.rows[0]?.count || 0,
      clockedInStaff: clockedInRes.rows[0]?.count || 0,
      openStores: openStoresRes.rows[0]?.count || 0,
      todayAppointments: appointmentsRes.rows[0]?.count || 0,
      totalDrawerBalance,
      storeDrawers,
    });
  } catch (error) {
    console.error('Error fetching today summary:', error);
    sendInternalError(res, 'Failed to fetch today summary');
  }
});

// Staff daily summary (calls stored procedure)
app.get('/api/reports/staff-daily-summary', async (req, res) => {
  try {
    const { employeeId, businessId, date } = req.query;
    if (!employeeId || !businessId) {
      return sendBadRequest(res, 'employeeId and businessId are required');
    }

    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const summaryDate = date ? (date as string) : await timezoneService.getBusinessDateForTimezone(btz);

    const result = await pool.query(
      `SELECT * FROM get_staff_daily_summary($1, $2, $3::date, $4)`,
      [employeeId, businessId, summaryDate, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {
        totalCustomers: 0, totalRevenue: 0, totalTips: 0, avgTicket: 0,
        cashAmount: 0, upiAmount: 0, onlineAmount: 0, cardAmount: 0,
        walkInCount: 0, bookingCount: 0, phoneBookingCount: 0,
        servicesBreakdown: [], sessionsList: [],
      });
    }

    // Fetch linked product sales for this employee's sessions on this date
    const sessionsList: any[] = row.sessions_list || [];
    const sessionIds = sessionsList.map((s: any) => s.id).filter(Boolean);
    let productSalesBySession: Record<string, { items: any[]; totalAmount: number }> = {};
    if (sessionIds.length > 0) {
      const psResult = await pool.query(
        `SELECT ps.linked_session_id, ps.total_amount as sale_total,
                psi.product_name, psi.quantity, psi.unit_price
         FROM product_sales ps
         LEFT JOIN product_sale_items psi ON psi.sale_id = ps.sale_id
         WHERE ps.linked_session_id = ANY($1)
           AND ps.status != 'cancelled'`,
        [sessionIds]
      );
      for (const psr of psResult.rows) {
        const sid = psr.linked_session_id;
        if (!productSalesBySession[sid]) {
          productSalesBySession[sid] = { items: [], totalAmount: parseFloat(psr.sale_total) || 0 };
        }
        if (psr.product_name) {
          productSalesBySession[sid].items.push({
            name: `${psr.product_name} ×${parseFloat(psr.quantity)}`,
            price: parseFloat(psr.unit_price) * parseFloat(psr.quantity),
          });
        }
      }
    }

    // Calculate additional product revenue for totals
    const productRevenue = Object.values(productSalesBySession).reduce((sum, ps) => sum + ps.totalAmount, 0);

    sendSuccess(res, {
      totalCustomers: row.total_customers || 0,
      totalRevenue: (parseFloat(row.total_revenue) || 0) + productRevenue,
      totalTips: parseFloat(row.total_tips) || 0,
      avgTicket: parseFloat(row.avg_ticket) || 0,
      cashAmount: parseFloat(row.cash_amount) || 0,
      upiAmount: parseFloat(row.upi_amount) || 0,
      onlineAmount: parseFloat(row.online_amount) || 0,
      cardAmount: parseFloat(row.card_amount) || 0,
      walkInCount: row.walk_in_count || 0,
      bookingCount: row.booking_count || 0,
      phoneBookingCount: row.phone_booking_count || 0,
      servicesBreakdown: row.services_breakdown || [],
      sessionsList: sessionsList.map((s: any) => {
        const linked = productSalesBySession[s.id];
        const serviceNames = Array.isArray(s.services) ? s.services.map((svc: any) => svc.name || svc.serviceName || '').filter(Boolean) : [];
        const productNames = linked ? linked.items.map((p: any) => p.name) : [];
        return {
          time: s.endTime ? new Date(s.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }) : '',
          clientName: s.clientName || 'Walk-in',
          services: [...serviceNames, ...productNames].join(', '),
          amount: (parseFloat(s.totalAmount) || 0) + (linked?.totalAmount || 0),
          tip: parseFloat(s.tipAmount) || 0,
          paymentMethod: s.paymentMethod || 'CASH',
          sessionType: s.sessionType || 'walk_in',
        };
      }),
    });
  } catch (error) {
    console.error('Error fetching staff daily summary:', error);
    sendInternalError(res, 'Failed to fetch staff daily summary');
  }
});

// Payment breakdown report (calls stored procedure)
app.get('/api/reports/payment-breakdown', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId } = req.query;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const today = await timezoneService.getBusinessDateForTimezone(btz);
    const sd = startDate ? (startDate as string) : today;
    const ed = endDate ? (endDate as string) : today;

    const result = await pool.query(
      `SELECT * FROM get_payment_report($1, $2::date, $3::date, $4, $5)`,
      [businessId, sd, ed, storeId || null, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {
        totalRevenue: 0, totalSessions: 0, totalTips: 0,
        svcCash: 0, svcUpi: 0, svcOnline: 0, svcCard: 0, svcCredit: 0,
        prodCash: 0, prodUpi: 0, prodOnline: 0, prodCard: 0, prodCredit: 0,
        storeBreakdown: [], dailyTrend: [],
      });
    }

    sendSuccess(res, {
      totalRevenue: parseFloat(row.total_revenue) || 0,
      totalSessions: row.total_sessions || 0,
      totalTips: parseFloat(row.total_tips) || 0,
      svcCash: parseFloat(row.svc_cash) || 0,
      svcUpi: parseFloat(row.svc_upi) || 0,
      svcOnline: parseFloat(row.svc_online) || 0,
      svcCard: parseFloat(row.svc_card) || 0,
      svcCredit: parseFloat(row.svc_credit) || 0,
      prodCash: parseFloat(row.prod_cash) || 0,
      prodUpi: parseFloat(row.prod_upi) || 0,
      prodOnline: parseFloat(row.prod_online) || 0,
      prodCard: parseFloat(row.prod_card) || 0,
      prodCredit: parseFloat(row.prod_credit) || 0,
      storeBreakdown: row.store_breakdown || [],
      dailyTrend: row.daily_trend || [],
    });
  } catch (error) {
    console.error('Error fetching payment breakdown:', error);
    sendInternalError(res, 'Failed to fetch payment breakdown');
  }
});

// Owner daily report (calls stored procedure)
app.get('/api/reports/owner-daily-report', async (req, res) => {
  try {
    const { businessId, date, storeId } = req.query;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const today = await timezoneService.getBusinessDateForTimezone(btz);
    const d = date ? (date as string) : today;

    const result = await pool.query(
      `SELECT * FROM get_owner_daily_report($1, $2::date, $3, $4)`,
      [businessId, d, storeId || null, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {
        totalRevenue: 0, totalSessions: 0, totalTips: 0, avgTicket: 0,
        cashAmount: 0, upiAmount: 0, onlineAmount: 0, cardAmount: 0, creditAmount: 0,
        walkInCount: 0, bookingCount: 0, phoneBookingCount: 0,
        staffBreakdown: [], storeBreakdown: [],
      });
    }

    sendSuccess(res, {
      totalRevenue: parseFloat(row.total_revenue) || 0,
      totalSessions: row.total_sessions || 0,
      totalTips: parseFloat(row.total_tips) || 0,
      avgTicket: parseFloat(row.avg_ticket) || 0,
      cashAmount: parseFloat(row.cash_amount) || 0,
      upiAmount: parseFloat(row.upi_amount) || 0,
      onlineAmount: parseFloat(row.online_amount) || 0,
      cardAmount: parseFloat(row.card_amount) || 0,
      creditAmount: parseFloat(row.credit_amount) || 0,
      walkInCount: row.walk_in_count || 0,
      bookingCount: row.booking_count || 0,
      phoneBookingCount: row.phone_booking_count || 0,
      staffBreakdown: row.staff_breakdown || [],
      storeBreakdown: row.store_breakdown || [],
    });
  } catch (error) {
    console.error('Error fetching owner daily report:', error);
    sendInternalError(res, 'Failed to fetch owner daily report');
  }
});

// Expenses Report
app.get('/api/reports/expenses', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId, categoryId } = req.query;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    const now = new Date();
    const defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const defaultEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const result = await pool.query(
      `SELECT * FROM get_expenses_report($1, $2::date, $3::date, $4)`,
      [businessId, startDate || defaultStart, endDate || defaultEnd, storeId || null]
    );

    const row = result.rows[0];

    // If categoryId filter is set, filter results application-side
    if (categoryId && row) {
      const catBreakdown = (row.category_breakdown || []).filter((c: any) => c.categoryId === categoryId);
      const catName = catBreakdown[0]?.category;
      const recentFiltered = (row.recent_entries || []).filter((e: any) => e.category === catName || e.categoryId === categoryId);
      const filteredTotal = catBreakdown.reduce((s: number, c: any) => s + parseFloat(c.amount || 0), 0);
      const filteredCount = catBreakdown.reduce((s: number, c: any) => s + (c.count || 0), 0);
      return sendSuccess(res, {
        totalExpenses: filteredTotal,
        totalCount: filteredCount,
        categoryBreakdown: catBreakdown,
        storeBreakdown: row.store_breakdown || [],
        dailyTrend: row.daily_trend || [],
        recentEntries: recentFiltered,
      });
    }

    if (!row) {
      return sendSuccess(res, {
        totalExpenses: 0, totalCount: 0,
        categoryBreakdown: [], storeBreakdown: [],
        dailyTrend: [], recentEntries: [],
      });
    }

    sendSuccess(res, {
      totalExpenses: parseFloat(row.total_expenses) || 0,
      totalCount: row.total_count || 0,
      categoryBreakdown: row.category_breakdown || [],
      storeBreakdown: row.store_breakdown || [],
      dailyTrend: row.daily_trend || [],
      recentEntries: row.recent_entries || [],
    });
  } catch (error) {
    console.error('Error fetching expenses report:', error);
    sendInternalError(res, 'Failed to fetch expenses report');
  }
});

// Expenses: sub-category breakdown + transactions for hierarchy view
app.get('/api/reports/expenses/hierarchy', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId, categoryId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    const now = new Date();
    const sd = startDate || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const ed = endDate || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // Get all categories with their expense totals
    const catParams: any[] = [businessId, sd, ed];
    let catStoreFilter = '';
    let catCategoryFilter = '';
    if (storeId) {
      catParams.push(storeId);
      catStoreFilter = `AND co.store_id = $${catParams.length}`;
    }
    if (categoryId) {
      catParams.push(categoryId);
      catCategoryFilter = `AND ec.category_id = $${catParams.length}`;
    }
    const catResult = await pool.query(`
      SELECT ec.category_id as "categoryId", ec.name as "category", ec.icon,
             COALESCE((
               SELECT SUM(co.amount) FROM cash_ops co
               WHERE co.category_id = ec.category_id AND co.type = 'OUT'
                 AND co.date BETWEEN $2::date AND $3::date
                 AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
                 ${catStoreFilter}
             ), 0)::numeric as amount,
             COALESCE((
               SELECT COUNT(*) FROM cash_ops co
               WHERE co.category_id = ec.category_id AND co.type = 'OUT'
                 AND co.date BETWEEN $2::date AND $3::date
                 AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
                 ${catStoreFilter}
             ), 0)::int as count
      FROM expense_categories ec
      WHERE (ec.business_id IS NULL OR ec.business_id = $1) AND ec.is_active = true
        ${catCategoryFilter}
      ORDER BY amount DESC, ec.sort_order
    `, catParams);

    // For each category, get sub-categories
    const categoriesWithSubs = [];
    for (const cat of catResult.rows) {
      const subParams: any[] = [businessId, sd, ed, cat.categoryId];
      let subStoreFilter = '';
      if (storeId) {
        subParams.push(storeId);
        subStoreFilter = `AND co.store_id = $${subParams.length}`;
      }
      const subResult = await pool.query(`
        SELECT esc.sub_category_id as "subCategoryId", esc.name,
               COALESCE((
                 SELECT SUM(co.amount) FROM cash_ops co
                 WHERE co.sub_category_id = esc.sub_category_id AND co.type = 'OUT'
                   AND co.date BETWEEN $2::date AND $3::date
                   AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
                   ${subStoreFilter}
               ), 0)::numeric as amount,
               COALESCE((
                 SELECT COUNT(*) FROM cash_ops co
                 WHERE co.sub_category_id = esc.sub_category_id AND co.type = 'OUT'
                   AND co.date BETWEEN $2::date AND $3::date
                   AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
                   ${subStoreFilter}
               ), 0)::int as count
        FROM expense_sub_categories esc
        WHERE esc.category_id = $4 AND esc.is_active = true
        ORDER BY amount DESC, esc.sort_order
      `, subParams);

      categoriesWithSubs.push({
        ...cat,
        amount: parseFloat(cat.amount),
        subCategories: subResult.rows.map((s: any) => ({ ...s, amount: parseFloat(s.amount) })),
      });
    }

    // Add "Uncategorized" for expenses without category_id (or matched by text category)
    if (!categoryId) {
      const uncatParams: any[] = [businessId, sd, ed];
      let uncatStoreFilter = '';
      if (storeId) {
        uncatParams.push(storeId);
        uncatStoreFilter = `AND co.store_id = $${uncatParams.length}`;
      }
      const uncatResult = await pool.query(`
        SELECT COALESCE(SUM(co.amount), 0)::numeric as amount, COUNT(*)::int as count
        FROM cash_ops co
        WHERE co.type = 'OUT' AND co.date BETWEEN $2::date AND $3::date
          AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
          AND co.category_id IS NULL
          ${uncatStoreFilter}
      `, uncatParams);
      const uncatAmount = parseFloat(uncatResult.rows[0]?.amount || '0');
      const uncatCount = parseInt(uncatResult.rows[0]?.count || '0');
      if (uncatCount > 0) {
        // Get distinct text categories for uncategorized expenses
        const uncatTextParams: any[] = [businessId, sd, ed];
        let uncatTextStoreFilter = '';
        if (storeId) {
          uncatTextParams.push(storeId);
          uncatTextStoreFilter = `AND co.store_id = $${uncatTextParams.length}`;
        }
        const uncatTextResult = await pool.query(`
          SELECT DISTINCT co.category as name FROM cash_ops co
          WHERE co.type = 'OUT' AND co.date BETWEEN $2::date AND $3::date
            AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $1)
            AND co.category_id IS NULL AND co.category IS NOT NULL
            ${uncatTextStoreFilter}
        `, uncatTextParams);
        categoriesWithSubs.push({
          categoryId: 'uncategorized',
          category: 'Other / Uncategorized',
          icon: 'Tag',
          amount: uncatAmount,
          count: uncatCount,
          subCategories: uncatTextResult.rows.map((r: any) => ({ subCategoryId: null, name: r.name, amount: 0, count: 0 })),
        });
      }
    }

    const totalAmount = categoriesWithSubs.reduce((sum, c) => sum + c.amount, 0);
    const categories = categoriesWithSubs.map(c => ({
      ...c,
      percentage: totalAmount > 0 ? Math.round(c.amount / totalAmount * 100) : 0,
    }));

    res.json({ categories, totalAmount, totalCount: categories.reduce((s, c) => s + c.count, 0) });
  } catch (error) {
    console.error('Error fetching expenses hierarchy:', error);
    sendInternalError(res, 'Failed to fetch expenses hierarchy');
  }
});

// Expenses: transactions for a specific category/sub-category
app.get('/api/reports/expenses/transactions', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId, categoryId, subCategoryId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    const now = new Date();
    const sd = startDate || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const ed = endDate || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    let query = `SELECT co.id, co.amount, co.description, co.date, co.created_at as "createdAt",
                        s.store_name as "storeName",
                        ec.name as "category", esc.name as "subCategory",
                        u.display_name as "recordedBy"
                 FROM cash_ops co
                 JOIN stores s ON s.store_id = co.store_id
                 LEFT JOIN expense_categories ec ON ec.category_id = co.category_id
                 LEFT JOIN expense_sub_categories esc ON esc.sub_category_id = co.sub_category_id
                 LEFT JOIN staff st ON st.staff_id = co.recorded_by
                 LEFT JOIN users u ON u.user_id = st.user_id
                 WHERE co.type = 'OUT' AND co.date BETWEEN $1::date AND $2::date
                   AND co.store_id IN (SELECT store_id FROM stores WHERE business_id = $3)`;
    const params: any[] = [sd, ed, businessId];

    if (storeId) { params.push(storeId); query += ` AND co.store_id = $${params.length}`; }
    if (categoryId === 'uncategorized') {
      query += ` AND co.category_id IS NULL`;
    } else if (categoryId) {
      params.push(categoryId); query += ` AND co.category_id = $${params.length}`;
    }
    if (subCategoryId) { params.push(subCategoryId); query += ` AND co.sub_category_id = $${params.length}`; }

    query += ' ORDER BY co.date DESC, co.created_at DESC LIMIT 200';

    const result = await pool.query(query, params);
    res.json({ transactions: result.rows });
  } catch (error) {
    console.error('Error fetching expense transactions:', error);
    sendInternalError(res, 'Failed to fetch transactions');
  }
});

// Get expense categories for filter dropdown
app.get('/api/expense-categories/list', async (req, res) => {
  try {
    const { businessId } = req.query;
    const result = await pool.query(`
      SELECT category_id as "id", name, icon FROM expense_categories
      WHERE (business_id IS NULL OR business_id = $1) AND is_active = true
      ORDER BY sort_order
    `, [businessId || null]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching expense categories:', error);
    sendInternalError(res, 'Failed to fetch categories');
  }
});

// Staff Advance Report
app.get('/api/reports/staff-advances', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId } = req.query;
    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    const now = new Date();
    const defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const defaultEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    let btz = 'Asia/Kolkata';
    try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}

    const result = await pool.query(
      `SELECT * FROM get_staff_advance_report($1, $2::date, $3::date, $4, $5)`,
      [businessId, startDate || defaultStart, endDate || defaultEnd, storeId || null, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {
        totalAdvances: 0, totalCount: 0,
        approvedTotal: 0, approvedCount: 0,
        pendingTotal: 0, pendingCount: 0,
        rejectedTotal: 0, rejectedCount: 0,
        staffBreakdown: [], storeBreakdown: [],
        monthlyTrend: [], recentRequests: [],
      });
    }

    sendSuccess(res, {
      totalAdvances: parseFloat(row.total_advances) || 0,
      totalCount: row.total_count || 0,
      approvedTotal: parseFloat(row.approved_total) || 0,
      approvedCount: row.approved_count || 0,
      pendingTotal: parseFloat(row.pending_total) || 0,
      pendingCount: row.pending_count || 0,
      rejectedTotal: parseFloat(row.rejected_total) || 0,
      rejectedCount: row.rejected_count || 0,
      staffBreakdown: row.staff_breakdown || [],
      storeBreakdown: row.store_breakdown || [],
      monthlyTrend: row.monthly_trend || [],
      recentRequests: row.recent_requests || [],
    });
  } catch (error) {
    console.error('Error fetching staff advance report:', error);
    sendInternalError(res, 'Failed to fetch staff advance report');
  }
});

// Profit & Loss Report
app.get('/api/reports/profit-loss', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    const now = new Date();
    // Default to current fiscal period
    let defaultStart: string, defaultEnd: string;
    try {
      const fConfig = await fiscalPeriodService.getConfig(businessId as string);
      const currentPeriod = fiscalPeriodService.getPeriodForDate(fConfig, now);
      defaultStart = currentPeriod.start;
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      defaultEnd = todayStr < currentPeriod.end ? todayStr : currentPeriod.end;
    } catch {
      defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      defaultEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    let btz = 'Asia/Kolkata';
    try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}

    const result = await pool.query(
      `SELECT * FROM get_profit_loss_report($1, $2::date, $3::date, $4, $5)`,
      [businessId, startDate || defaultStart, endDate || defaultEnd, storeId || null, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {});
    }

    // Compute salary accrual by calling the salary summary endpoint for each store
    // This guarantees the P&L salary number matches the Salary Tally page exactly
    let accruedSalaries = 0;
    let salaryGross = 0;
    try {
      const sd = (startDate || defaultStart) as string;
      const monthStr = sd.slice(0, 7); // "2026-03"

      // Get all stores for this business
      const storesResult = await pool.query(
        `SELECT store_id FROM stores WHERE business_id = $1 AND ($2::uuid IS NULL OR store_id = $2::uuid)`,
        [businessId, storeId || null]
      );

      const port = process.env.PORT || 7000;
      for (const store of storesResult.rows) {
        try {
          const resp = await fetch(`http://localhost:${port}/api/stores/${store.store_id}/staff-salary-summary?businessId=${businessId}&month=${monthStr}`);
          const json = await resp.json();
          const staffData = json.data || [];
          for (const s of staffData) {
            accruedSalaries += Math.max(0, s.netPayout || 0);
            salaryGross += s.gross || 0;
          }
        } catch {}
      }
    } catch (salaryErr) {
      console.error('Error computing salary accrual for P&L:', salaryErr);
    }

    // Query disbursed salaries for this period
    let disbursedSalaries = 0;
    try {
      const sd = (startDate || defaultStart) as string;
      const ed = (endDate || defaultEnd) as string;
      const disbResult = await pool.query(
        `SELECT COALESCE(SUM(net_payout), 0) as total FROM salary_disbursements
         WHERE business_id = $1 AND period_start = $2 AND period_end = $3 AND is_deleted = false
         AND ($4::uuid IS NULL OR store_id = $4::uuid)`,
        [businessId, sd, ed, storeId || null]
      );
      disbursedSalaries = parseFloat(disbResult.rows[0]?.total) || 0;
    } catch {}

    const dbNetProfit = parseFloat(row.net_profit) || 0;
    const grossRevenue = parseFloat(row.gross_revenue) || 0;
    const adjustedNetProfit = dbNetProfit - accruedSalaries;
    const adjustedMargin = grossRevenue > 0 ? Math.round((adjustedNetProfit / grossRevenue) * 1000) / 10 : 0;

    sendSuccess(res, {
      serviceRevenue: parseFloat(row.service_revenue) || 0,
      productRevenue: parseFloat(row.product_revenue) || 0,
      totalTips: parseFloat(row.total_tips) || 0,
      totalDiscounts: parseFloat(row.total_discounts) || 0,
      totalTaxCollected: parseFloat(row.total_tax_collected) || 0,
      grossRevenue,
      netRevenue: parseFloat(row.net_revenue) || 0,
      totalSessions: row.total_sessions || 0,
      payCash: parseFloat(row.pay_cash) || 0,
      payUpi: parseFloat(row.pay_upi) || 0,
      payCard: parseFloat(row.pay_card) || 0,
      payOnline: parseFloat(row.pay_online) || 0,
      payCredit: parseFloat(row.pay_credit) || 0,
      totalExpenses: parseFloat(row.total_expenses) || 0,
      expenseCount: row.expense_count || 0,
      expenseCategories: row.expense_categories || [],
      productCogs: parseFloat(row.product_cogs) || 0,
      totalCashIn: parseFloat(row.total_cash_in) || 0,
      cashInCount: row.cash_in_count || 0,
      totalCashOut: parseFloat(row.total_cash_out) || 0,
      cashOutCount: row.cash_out_count || 0,
      avgOpeningCash: parseFloat(row.avg_opening_cash) || 0,
      avgClosingCash: parseFloat(row.avg_closing_cash) || 0,
      advancesDisbursed: parseFloat(row.advances_disbursed) || 0,
      advancesDisbursedCount: row.advances_disbursed_count || 0,
      advancesRecovered: parseFloat(row.advances_recovered) || 0,
      outstandingAdvances: parseFloat(row.outstanding_advances) || 0,
      totalCommissions: parseFloat(row.total_commissions) || 0,
      commissionCount: row.commission_count || 0,
      grossProfit: parseFloat(row.gross_profit) || 0,
      operatingExpenses: parseFloat(row.operating_expenses) || 0,
      accruedSalaries,
      disbursedSalaries,
      netProfit: adjustedNetProfit,
      profitMargin: adjustedMargin,
      prevGrossRevenue: parseFloat(row.prev_gross_revenue) || 0,
      prevNetRevenue: parseFloat(row.prev_net_revenue) || 0,
      prevTotalExpenses: parseFloat(row.prev_total_expenses) || 0,
      prevNetProfit: parseFloat(row.prev_net_profit) || 0,
      storeBreakdown: row.store_breakdown || [],
      revenueByStore: row.revenue_by_store || [],
      expenseByStore: row.expense_by_store || [],
      advanceByStore: row.advance_by_store || [],
      topExpenses: row.top_expenses || [],
    });
  } catch (error) {
    console.error('Error fetching profit-loss report:', error);
    sendInternalError(res, 'Failed to fetch profit-loss report');
  }
});

// ============================================================================
// P&L SETTINGS
// ============================================================================

// GET P&L settings (creates defaults if missing)
app.get('/api/settings/pnl', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    let result = await pool.query('SELECT * FROM pnl_settings WHERE business_id = $1', [businessId]);
    if (result.rows.length === 0) {
      result = await pool.query(
        'INSERT INTO pnl_settings (business_id) VALUES ($1) ON CONFLICT (business_id) DO NOTHING RETURNING *',
        [businessId]
      );
      if (result.rows.length === 0) {
        result = await pool.query('SELECT * FROM pnl_settings WHERE business_id = $1', [businessId]);
      }
    }
    const r = result.rows[0];
    sendSuccess(res, {
      includeTipsInRevenue: r.include_tips_in_revenue,
      includeServiceDiscounts: r.include_service_discounts,
      includeProductDiscounts: r.include_product_discounts,
      includeAdvancesInPnl: r.include_advances_in_pnl,
      includeCommissionsInPnl: r.include_commissions_in_pnl,
      includeCogsInPnl: r.include_cogs_in_pnl,
      includeSalaryAccrual: r.include_salary_accrual,
    });
  } catch (error) {
    console.error('Error fetching P&L settings:', error);
    sendInternalError(res, 'Failed to fetch P&L settings');
  }
});

// PUT P&L settings
app.put('/api/settings/pnl', async (req, res) => {
  try {
    const { businessId, ...fields } = req.body;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    const fieldMap: Record<string, string> = {
      includeTipsInRevenue: 'include_tips_in_revenue',
      includeServiceDiscounts: 'include_service_discounts',
      includeProductDiscounts: 'include_product_discounts',
      includeAdvancesInPnl: 'include_advances_in_pnl',
      includeCommissionsInPnl: 'include_commissions_in_pnl',
      includeCogsInPnl: 'include_cogs_in_pnl',
      includeSalaryAccrual: 'include_salary_accrual',
    };

    const setClauses: string[] = [];
    const values: any[] = [];
    let idx = 1;
    for (const [key, col] of Object.entries(fieldMap)) {
      if (fields[key] !== undefined) {
        setClauses.push(`${col} = $${idx}`);
        values.push(fields[key]);
        idx++;
      }
    }
    if (setClauses.length === 0) return sendBadRequest(res, 'No fields to update');

    setClauses.push(`updated_at = NOW()`);
    values.push(businessId);

    await pool.query(
      `INSERT INTO pnl_settings (business_id) VALUES ($${idx}) ON CONFLICT (business_id) DO UPDATE SET ${setClauses.join(', ')}`,
      values
    );

    sendSuccess(res, { message: 'P&L settings updated' });
  } catch (error) {
    console.error('Error updating P&L settings:', error);
    sendInternalError(res, 'Failed to update P&L settings');
  }
});

// ============================================================================
// P&L FINALIZE / SNAPSHOT
// ============================================================================

// Finalize (lock) a P&L period
app.post('/api/reports/profit-loss/finalize', async (req, res) => {
  try {
    const { businessId, startDate, endDate, snapshotData, userId, notes } = req.body;
    if (!businessId || !startDate || !endDate || !snapshotData) {
      return sendBadRequest(res, 'businessId, startDate, endDate, and snapshotData are required');
    }

    await pool.query(
      `INSERT INTO pnl_snapshots (business_id, period_start, period_end, snapshot_data, finalized_by, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (business_id, period_start, period_end)
       DO UPDATE SET snapshot_data = $4, finalized_at = NOW(), finalized_by = $5, notes = $6`,
      [businessId, startDate, endDate, JSON.stringify(snapshotData), userId || null, notes || null]
    );

    sendSuccess(res, { message: 'P&L period finalized' });
  } catch (error) {
    console.error('Error finalizing P&L:', error);
    sendInternalError(res, 'Failed to finalize P&L period');
  }
});

// Get snapshot for a period
app.get('/api/reports/profit-loss/snapshot', async (req, res) => {
  try {
    const { businessId, startDate, endDate } = req.query;
    if (!businessId || !startDate || !endDate) {
      return sendBadRequest(res, 'businessId, startDate, endDate are required');
    }

    const result = await pool.query(
      `SELECT snapshot_data, finalized_at, finalized_by, notes
       FROM pnl_snapshots
       WHERE business_id = $1 AND period_start = $2 AND period_end = $3`,
      [businessId, startDate, endDate]
    );

    if (result.rows.length === 0) {
      return sendSuccess(res, { finalized: false });
    }

    const row = result.rows[0];
    sendSuccess(res, {
      finalized: true,
      snapshotData: row.snapshot_data,
      finalizedAt: row.finalized_at,
      finalizedBy: row.finalized_by,
      notes: row.notes,
    });
  } catch (error) {
    console.error('Error fetching P&L snapshot:', error);
    sendInternalError(res, 'Failed to fetch P&L snapshot');
  }
});

// Unlock a finalized period (owner only)
app.delete('/api/reports/profit-loss/snapshot', async (req, res) => {
  try {
    const { businessId, startDate, endDate } = req.body;
    if (!businessId || !startDate || !endDate) {
      return sendBadRequest(res, 'businessId, startDate, endDate are required');
    }

    await pool.query(
      'DELETE FROM pnl_snapshots WHERE business_id = $1 AND period_start = $2 AND period_end = $3',
      [businessId, startDate, endDate]
    );

    sendSuccess(res, { message: 'P&L period unlocked' });
  } catch (error) {
    console.error('Error unlocking P&L:', error);
    sendInternalError(res, 'Failed to unlock P&L period');
  }
});

// Staff Performance Report
app.get('/api/reports/staff-performance', async (req, res) => {
  try {
    const { staffId, businessId, startDate, endDate, storeId } = req.query;
    if (!staffId || !businessId) {
      return sendBadRequest(res, 'staffId and businessId are required');
    }

    const now = new Date();
    const defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const defaultEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    let btz = 'Asia/Kolkata';
    try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}

    const result = await pool.query(
      `SELECT * FROM get_staff_performance_report($1, $2, $3::date, $4::date, $5, $6)`,
      [staffId, businessId, startDate || defaultStart, endDate || defaultEnd, storeId || null, btz]
    );

    const row = result.rows[0];
    if (!row) {
      return sendSuccess(res, {
        totalSessions: 0, totalRevenue: 0, totalTips: 0, avgTicket: 0,
        uniqueClients: 0, activeDays: 0,
        cashAmount: 0, upiAmount: 0, onlineAmount: 0, cardAmount: 0,
        walkInCount: 0, bookingCount: 0,
        servicesBreakdown: [], dailyData: [],
        attendanceSummary: { daysPresent: 0, totalHours: 0, avgHoursPerDay: 0, lateCount: 0, onTimeCount: 0, earlyDepartureCount: 0 },
        recentSessions: [],
      });
    }

    // Compute unique clients, walk-in/booking counts, active days from service_history (not in DB function)
    const clientStatsRes = await pool.query(`
      SELECT
        COUNT(DISTINCT CASE WHEN client_phone IS NOT NULL AND client_phone != '' THEN client_phone ELSE client_name END) as unique_clients,
        COUNT(DISTINCT business_date) as active_days,
        COUNT(*) FILTER (WHERE session_type IS NULL OR session_type = 'WALK_IN' OR session_type = '') as walk_in_count,
        COUNT(*) FILTER (WHERE session_type = 'BOOKING' OR session_type = 'APPOINTMENT') as booking_count
      FROM service_history
      WHERE employee_id = $1 AND is_deleted = false AND status = 'completed'
        AND business_date >= $2::date AND business_date <= $3::date
        ${storeId ? 'AND store_id = $4' : ''}
    `, storeId ? [staffId, startDate || defaultStart, endDate || defaultEnd, storeId] : [staffId, startDate || defaultStart, endDate || defaultEnd]);
    const cs = clientStatsRes.rows[0] || {};

    sendSuccess(res, {
      totalSessions: row.total_sessions || 0,
      totalRevenue: parseFloat(row.total_revenue) || 0,
      totalTips: parseFloat(row.total_tips) || 0,
      avgTicket: parseFloat(row.avg_ticket) || 0,
      uniqueClients: parseInt(cs.unique_clients) || 0,
      activeDays: parseInt(cs.active_days) || 0,
      cashAmount: parseFloat(row.cash_amount) || 0,
      upiAmount: parseFloat(row.upi_amount) || 0,
      onlineAmount: parseFloat(row.online_amount) || 0,
      cardAmount: parseFloat(row.card_amount) || 0,
      walkInCount: parseInt(cs.walk_in_count) || 0,
      bookingCount: parseInt(cs.booking_count) || 0,
      servicesBreakdown: row.services_breakdown || [],
      dailyData: (row.daily_data || []).map((d: any) => ({
        ...d,
        displayDate: d.displayDate || (d.date ? new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : ''),
      })),
      attendanceSummary: row.attendance_summary || { daysPresent: 0, totalHours: 0, avgHoursPerDay: 0, lateCount: 0, onTimeCount: 0, earlyDepartureCount: 0 },
      recentSessions: row.recent_sessions || [],
    });
  } catch (error) {
    console.error('Error fetching staff performance report:', error);
    sendInternalError(res, 'Failed to fetch staff performance report');
  }
});

// Staff Comparison Overview (no staff selected)
app.get('/api/reports/staff-comparison', async (req, res) => {
  try {
    const { businessId, startDate, endDate, storeId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId required');

    let btz = 'Asia/Kolkata';
    try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}

    const sd = startDate as string;
    const ed = endDate as string;

    let storeFilter = '';
    const params: any[] = [businessId, sd, ed];
    if (storeId) {
      storeFilter = 'AND st.store_id = $4';
      params.push(storeId);
    }

    const result = await pool.query(
      `SELECT s.staff_id, u.display_name as name, s.pay_type, s.base_salary, s.daily_rate, s.hourly_rate,
              COALESCE(rev.total_revenue, 0) as revenue,
              COALESCE(rev.total_tips, 0) as tips,
              COALESCE(rev.session_count, 0) as sessions,
              COALESCE(att.days_present, 0) as days_present
       FROM staff s
       LEFT JOIN (
         SELECT sh.employee_id,
                SUM(sh.total_amount) as total_revenue,
                SUM(COALESCE(sh.tip_amount, 0)) as total_tips,
                COUNT(*) as session_count
         FROM service_history sh
         JOIN stores st ON sh.store_id = st.store_id
         WHERE st.business_id = $1 AND sh.status = 'completed'
           AND sh.business_date BETWEEN $2::date AND $3::date
           ${storeFilter}
         GROUP BY sh.employee_id
       ) rev ON rev.employee_id = s.staff_id
       LEFT JOIN (
         SELECT staff_id, COUNT(DISTINCT clock_date) as days_present
         FROM employee_clock_records
         WHERE clock_date BETWEEN $2 AND $3 AND is_deleted = false
         GROUP BY staff_id
       ) att ON att.staff_id = s.staff_id
       JOIN users u ON u.user_id = s.user_id
       WHERE s.business_id = $1 AND s.status = 'active'
       ORDER BY revenue DESC`,
      params
    );

    const staffData = result.rows.map(r => ({
      staffId: r.staff_id,
      name: r.name,
      revenue: parseFloat(r.revenue) || 0,
      tips: parseFloat(r.tips) || 0,
      sessions: parseInt(r.sessions) || 0,
      daysPresent: parseInt(r.days_present) || 0,
      payType: r.pay_type || 'monthly',
      baseSalary: parseFloat(r.base_salary) || 0,
      dailyRate: parseFloat(r.daily_rate) || 0,
      hourlyRate: parseFloat(r.hourly_rate) || 0,
    }));

    sendSuccess(res, staffData);
  } catch (error) {
    console.error('Error fetching staff comparison:', error);
    sendInternalError(res, 'Failed to fetch staff comparison');
  }
});

// Staff Salary & Earnings Analysis
app.get('/api/reports/staff-salary-analysis', async (req, res) => {
  try {
    const { staffId, businessId, startDate, endDate } = req.query;
    if (!staffId || !businessId) return sendBadRequest(res, 'staffId and businessId required');

    const sd = startDate as string;
    const ed = endDate as string;

    // Get staff record
    const staffRes = await pool.query(
      `SELECT pay_type, base_salary, daily_rate, hourly_rate, commission_enabled, commission_percentage,
              commission_type, commission_target, commission_rate_above_target, commission_rate_below_target
       FROM staff WHERE staff_id = $1 AND business_id = $2`,
      [staffId, businessId]
    );
    if (staffRes.rows.length === 0) return sendBadRequest(res, 'Staff not found');
    const s = staffRes.rows[0];

    // Calculate days in range
    const rangeStart = new Date(sd);
    const rangeEnd = new Date(ed);
    const daysInRange = Math.max(1, Math.round((rangeEnd.getTime() - rangeStart.getTime()) / 86400000) + 1);

    // Get attendance data for range
    const attendRes = await pool.query(
      `SELECT COUNT(DISTINCT clock_date) as days_present,
              COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(clock_out_time, NOW()) - clock_in_time)) / 3600), 0) as total_hours
       FROM employee_clock_records
       WHERE staff_id = $1 AND clock_date BETWEEN $2 AND $3 AND is_deleted = false`,
      [staffId, sd, ed]
    );
    const daysPresent = parseInt(attendRes.rows[0]?.days_present || '0');
    const totalHours = parseFloat(attendRes.rows[0]?.total_hours || '0');

    // Calculate effective salary cost
    let effectiveSalaryCost = 0;
    const payType = s.pay_type || 'monthly';
    const baseSalary = parseFloat(s.base_salary) || 0;
    const dailyRate = parseFloat(s.daily_rate) || 0;
    const hourlyRate = parseFloat(s.hourly_rate) || 0;

    // Check if range is a full calendar month (1st to last day or 1st to today in current month)
    const rangeStartDate = new Date(sd);
    const rangeEndDate = new Date(ed);
    const isFullMonth = rangeStartDate.getDate() === 1 &&
      rangeStartDate.getMonth() === rangeEndDate.getMonth() &&
      rangeStartDate.getFullYear() === rangeEndDate.getFullYear();

    switch (payType) {
      case 'monthly': effectiveSalaryCost = isFullMonth ? baseSalary : (baseSalary / 30) * daysInRange; break;
      case 'daily': effectiveSalaryCost = dailyRate * daysPresent; break;
      case 'hourly': effectiveSalaryCost = hourlyRate * totalHours; break;
      case 'commission_only': effectiveSalaryCost = 0; break;
    }

    // Commission calculation
    // First check commission_entries table (if commissions have been processed)
    const commRes = await pool.query(
      `SELECT status, COALESCE(SUM(commission_amount), 0) as total
       FROM commission_entries
       WHERE staff_id = $1 AND entry_date BETWEEN $2 AND $3 AND is_deleted = false
       GROUP BY status`,
      [staffId, sd, ed]
    );
    let commissionPending = 0, commissionApproved = 0, commissionPaid = 0;
    for (const r of commRes.rows) {
      if (r.status === 'pending') commissionPending = parseFloat(r.total);
      else if (r.status === 'approved') commissionApproved = parseFloat(r.total);
      else if (r.status === 'paid') commissionPaid = parseFloat(r.total);
    }
    let commissionEarned = commissionPending + commissionApproved + commissionPaid;

    // If no commission entries but commission is enabled, calculate on-the-fly from revenue
    if (commissionEarned === 0 && s.commission_enabled) {
      const revRes = await pool.query(
        `SELECT COALESCE(SUM(sh.total_amount), 0) as revenue
         FROM service_history sh JOIN stores st ON sh.store_id = st.store_id
         WHERE sh.employee_id = $1 AND st.business_id = $2 AND sh.status = 'completed' AND sh.is_deleted = false
           AND sh.business_date BETWEEN $3::date AND $4::date`,
        [staffId, businessId, sd, ed]
      );
      const periodRevenue = parseFloat(revRes.rows[0]?.revenue || '0');
      const commPct = parseFloat(s.commission_percentage) || 0;
      const commType = s.commission_type || 'flat';

      if (commType === 'flat' && commPct > 0) {
        commissionEarned = Math.round(periodRevenue * commPct / 100);
      } else if (commType === 'tiered' && s.commission_target) {
        const target = parseFloat(s.commission_target) || 0;
        const rateAbove = parseFloat(s.commission_rate_above_target) || commPct;
        const rateBelow = parseFloat(s.commission_rate_below_target) || commPct;
        if (periodRevenue >= target) {
          commissionEarned = Math.round(periodRevenue * rateAbove / 100);
        } else {
          commissionEarned = Math.round(periodRevenue * rateBelow / 100);
        }
      }
      commissionPending = commissionEarned; // Mark as pending since not formally processed
    }

    // Month-to-date revenue (always current month)
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const mtdRes = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as revenue
       FROM service_history sh JOIN stores st ON sh.store_id = st.store_id
       WHERE sh.employee_id = $1 AND st.business_id = $2 AND sh.status = 'completed'
         AND sh.business_date BETWEEN $3::date AND $4::date`,
      [staffId, businessId, monthStart, today]
    );
    const monthToDateRevenue = parseFloat(mtdRes.rows[0]?.revenue || '0');

    // Previous equivalent period revenue for trend
    // For full-month ranges, compare same dates of previous month; otherwise shift back by range length
    const prevStart = new Date(rangeStart);
    const prevEnd = new Date(rangeEnd);
    if (isFullMonth) {
      prevStart.setMonth(prevStart.getMonth() - 1);
      prevEnd.setMonth(prevEnd.getMonth() - 1);
    } else {
      const shiftMs = daysInRange * 86400000;
      prevStart.setTime(prevStart.getTime() - shiftMs);
      prevEnd.setTime(prevEnd.getTime() - shiftMs);
    }
    const prevRes = await pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) as revenue
       FROM service_history sh JOIN stores st ON sh.store_id = st.store_id
       WHERE sh.employee_id = $1 AND st.business_id = $2 AND sh.status = 'completed'
         AND sh.business_date BETWEEN $3::date AND $4::date`,
      [staffId, businessId, formatDate(prevStart), formatDate(prevEnd)]
    );
    const previousPeriodRevenue = parseFloat(prevRes.rows[0]?.revenue || '0');

    // Target calculations
    const commissionTarget = parseFloat(s.commission_target) || 0;
    const targetAchievement = commissionTarget > 0 ? Math.round((monthToDateRevenue / commissionTarget) * 100) : 0;
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysRemainingInMonth = daysInMonth - now.getDate();
    const requiredDailyForTarget = daysRemainingInMonth > 0 && commissionTarget > monthToDateRevenue
      ? Math.round((commissionTarget - monthToDateRevenue) / daysRemainingInMonth) : 0;

    function formatDate(d: Date) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    sendSuccess(res, {
      payType,
      baseSalary,
      dailyRate: dailyRate || null,
      hourlyRate: hourlyRate || null,
      effectiveSalaryCost: Math.round(effectiveSalaryCost),
      commissionEnabled: s.commission_enabled || false,
      commissionType: s.commission_type || 'flat',
      commissionTarget,
      currentCommissionRate: parseFloat(s.commission_percentage) || 0,
      commissionRateAboveTarget: parseFloat(s.commission_rate_above_target) || 0,
      commissionRateBelowTarget: parseFloat(s.commission_rate_below_target) || 0,
      commissionEarned: Math.round(commissionEarned),
      commissionPending: Math.round(commissionPending),
      commissionApproved: Math.round(commissionApproved),
      commissionPaid: Math.round(commissionPaid),
      monthToDateRevenue: Math.round(monthToDateRevenue),
      targetAchievement,
      daysRemainingInMonth,
      requiredDailyForTarget,
      previousPeriodRevenue: Math.round(previousPeriodRevenue),
      daysInRange,
      daysPresent,
      totalHoursWorked: Math.round(totalHours * 10) / 10,
    });
  } catch (error) {
    console.error('Error fetching staff salary analysis:', error);
    sendInternalError(res, 'Failed to fetch staff salary analysis');
  }
});

// Customer lookup by phone (for returning customer detection)
app.get('/api/customers/lookup', async (req, res) => {
  try {
    const { phone, businessId } = req.query;
    if (!phone) {
      return res.status(400).json({ error: 'Phone number required' });
    }

    // Build parameterized business filter
    const storeFilterClause = businessId
      ? `AND store_id IN (SELECT store_id FROM stores WHERE business_id = $2)`
      : '';
    const params = businessId ? [phone, businessId] : [phone];

    // First check service_history (completed sessions)
    const serviceHistoryResult = await pool.query(`
      SELECT client_name as "customerName",
             client_phone as "customerPhone",
             client_email as "customerEmail",
             employee_id as "lastStaffId",
             store_id as "lastStoreId"
      FROM service_history
      WHERE client_phone = $1 ${storeFilterClause}
      ORDER BY start_time DESC
      LIMIT 1
    `, params);

    // Then check appointments
    const appointmentsResult = await pool.query(`
      SELECT DISTINCT ON (customer_phone)
        customer_name as "customerName",
        customer_phone as "customerPhone",
        customer_email as "customerEmail",
        preferred_staff_id as "preferredStaffId",
        assigned_staff_id as "lastStaffId",
        store_id as "lastStoreId"
      FROM appointments
      WHERE customer_phone = $1 AND is_deleted = false ${storeFilterClause}
      ORDER BY customer_phone, created_at DESC
    `, params);

    // Check if customer found in either table
    const fromServiceHistory = serviceHistoryResult.rows[0];
    const fromAppointments = appointmentsResult.rows[0];

    // Also check client_profiles (covers kiosk registrations & manually created clients)
    const profileFilterClause = businessId ? `AND business_id = $2` : '';
    const clientProfileResult = await pool.query(`
      SELECT client_name as "customerName",
             client_phone as "customerPhone",
             client_email as "customerEmail",
             preferred_staff_id as "preferredStaffId"
      FROM client_profiles
      WHERE client_phone = $1 ${profileFilterClause}
      ORDER BY updated_at DESC
      LIMIT 1
    `, params);
    const fromClientProfile = clientProfileResult.rows[0];

    if (!fromServiceHistory && !fromAppointments && !fromClientProfile) {
      return res.json({ found: false });
    }

    // Prefer service_history > appointments > client_profiles
    const customer = fromServiceHistory || fromAppointments || fromClientProfile;

    // Get most frequently used staff from service_history (actual visits)
    const staffFromHistory = await pool.query(`
      SELECT employee_id as "staffId", COUNT(*) as visits
      FROM service_history
      WHERE client_phone = $1 AND employee_id IS NOT NULL ${storeFilterClause}
      GROUP BY employee_id
      ORDER BY visits DESC
      LIMIT 1
    `, params);

    // Fallback to appointments if no service history
    const staffFromAppointments = await pool.query(`
      SELECT assigned_staff_id as "staffId", COUNT(*) as visits
      FROM appointments
      WHERE customer_phone = $1 AND assigned_staff_id IS NOT NULL AND is_deleted = false ${storeFilterClause}
      GROUP BY assigned_staff_id
      ORDER BY visits DESC
      LIMIT 1
    `, params);
    
    const preferredPro = staffFromHistory.rows[0]?.staffId 
      || staffFromAppointments.rows[0]?.staffId 
      || fromAppointments?.preferredStaffId 
      || customer.lastStaffId;
    
    res.json({
      found: true,
      customer: {
        name: customer.customerName,
        phone: customer.customerPhone,
        email: customer.customerEmail,
        preferredStaffId: preferredPro,
        lastStoreId: customer.lastStoreId
      }
    });
  } catch (error) {
    console.error('Error looking up customer:', error);
    res.status(500).json({ error: 'Failed to lookup customer' });
  }
});

// ============= CLIENT PROFILE API ENDPOINTS =============

// Client summary stats (must be before :phone route)
app.get('/api/clients/summary-stats', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }
    const result = await pool.query(`
      SELECT
        COUNT(*)::int as total_clients,
        COUNT(*) FILTER (WHERE last_visit_date >= CURRENT_DATE - INTERVAL '30 days')::int as active_clients,
        COUNT(*) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE))::int as new_this_month,
        COUNT(*) FILTER (WHERE is_vip = true)::int as vip_count
      FROM client_profiles WHERE business_id = $1
    `, [businessId]);
    res.json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error fetching client summary stats:', error);
    res.status(500).json({ error: 'Failed to fetch summary stats' });
  }
});

// Get client profile by phone
app.get('/api/clients/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId } = req.query;

    // Build query with optional businessId filter
    let profileQuery = `
      SELECT
        cp.*,
        s.full_name as "preferredStaffName"
      FROM client_profiles cp
      LEFT JOIN staff s ON cp.preferred_staff_id = s.staff_id
      WHERE cp.client_phone = $1
    `;
    const profileParams: any[] = [phone];

    if (businessId) {
      profileQuery += ` AND cp.business_id = $2`;
      profileParams.push(businessId);
    }

    const profileResult = await pool.query(profileQuery, profileParams);

    if (profileResult.rows.length === 0) {
      // Profile doesn't exist, try to build from service history
      let historyQuery = `
        SELECT
          client_phone, client_name, client_email,
          COUNT(*) as total_visits,
          SUM(total_amount) as total_spent,
          AVG(total_amount) as avg_ticket,
          MIN(start_time) as first_visit,
          MAX(start_time) as last_visit
        FROM service_history
        WHERE client_phone = $1
      `;
      const historyParams: any[] = [phone];

      if (businessId) {
        historyQuery += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $2)`;
        historyParams.push(businessId);
      }

      historyQuery += ` GROUP BY client_phone, client_name, client_email`;

      const historyResult = await pool.query(historyQuery, historyParams);

      if (historyResult.rows.length === 0) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const history = historyResult.rows[0];
      return res.json({
        data: {
          clientPhone: history.client_phone,
          clientName: history.client_name,
          clientEmail: history.client_email,
          totalVisits: parseInt(history.total_visits) || 0,
          totalSpent: parseFloat(history.total_spent) || 0,
          avgTicket: parseFloat(history.avg_ticket) || 0,
          firstVisitDate: history.first_visit,
          lastVisitDate: history.last_visit,
          isNewProfile: true
        }
      });
    }

    res.json({ data: profileResult.rows[0] });
  } catch (error) {
    console.error('Error fetching client profile:', error);
    res.status(500).json({ error: 'Failed to fetch client profile' });
  }
});

// Create or update client profile
app.post('/api/clients', async (req, res) => {
  try {
    const {
      clientPhone, clientName, clientEmail, gender, category,
      dateOfBirth, preferredStaffId, preferredCommunication,
      marketingOptIn, stylePreferences, allergies, sensitivities,
      medicalNotes, isVip, businessId, primaryStoreId, createdBy
    } = req.body;

    if (!clientPhone) {
      return res.status(400).json({ error: 'Client phone is required' });
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate businessId exists and is not suspended
    if (!await validateBusinessId(businessId, res)) return;

    // Generate unique 6-char alphanumeric registration code
    const generateCode = () => {
      const timestamp = Date.now().toString(36).toUpperCase();
      const random = Math.random().toString(36).substring(2, 5).toUpperCase();
      return (timestamp.slice(-4) + random).substring(0, 6);
    };
    let customerCode = generateCode();
    let codeAttempts = 0;
    while (codeAttempts < 5) {
      const codeCheck = await pool.query(
        'SELECT customer_code FROM client_profiles WHERE customer_code = $1 AND business_id = $2',
        [customerCode, businessId]
      );
      if (codeCheck.rows.length === 0) break;
      customerCode = generateCode();
      codeAttempts++;
    }

    const result = await pool.query(`
      INSERT INTO client_profiles (
        client_phone, client_name, client_email, gender, category,
        date_of_birth, preferred_staff_id, preferred_communication,
        marketing_opt_in, style_preferences, allergies, sensitivities,
        medical_notes, is_vip, business_id, primary_store_id, created_by,
        customer_code, registration_source
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'staff')
      ON CONFLICT (client_phone, business_id) DO UPDATE SET
        client_name = COALESCE(EXCLUDED.client_name, client_profiles.client_name),
        client_email = COALESCE(EXCLUDED.client_email, client_profiles.client_email),
        gender = COALESCE(EXCLUDED.gender, client_profiles.gender),
        category = COALESCE(EXCLUDED.category, client_profiles.category),
        date_of_birth = COALESCE(EXCLUDED.date_of_birth, client_profiles.date_of_birth),
        preferred_staff_id = COALESCE(EXCLUDED.preferred_staff_id, client_profiles.preferred_staff_id),
        preferred_communication = COALESCE(EXCLUDED.preferred_communication, client_profiles.preferred_communication),
        marketing_opt_in = COALESCE(EXCLUDED.marketing_opt_in, client_profiles.marketing_opt_in),
        style_preferences = COALESCE(EXCLUDED.style_preferences, client_profiles.style_preferences),
        allergies = COALESCE(EXCLUDED.allergies, client_profiles.allergies),
        sensitivities = COALESCE(EXCLUDED.sensitivities, client_profiles.sensitivities),
        medical_notes = COALESCE(EXCLUDED.medical_notes, client_profiles.medical_notes),
        is_vip = COALESCE(EXCLUDED.is_vip, client_profiles.is_vip),
        customer_code = COALESCE(client_profiles.customer_code, EXCLUDED.customer_code),
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `, [
      clientPhone, clientName, clientEmail, gender, category || 'adult',
      dateOfBirth, preferredStaffId, preferredCommunication || 'sms',
      marketingOptIn !== false, stylePreferences ? JSON.stringify(stylePreferences) : '{}',
      allergies, sensitivities, medicalNotes, isVip || false,
      businessId, primaryStoreId, createdBy, customerCode
    ]);

    res.status(201).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error creating/updating client profile:', error);
    res.status(500).json({ error: 'Failed to save client profile' });
  }
});

// Update client profile
app.put('/api/clients/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId, ...updates } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify client belongs to business
    const clientCheck = await pool.query('SELECT profile_id FROM client_profiles WHERE client_phone = $1 AND business_id = $2', [phone, businessId]);
    if (clientCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Client not found or does not belong to this business' });
    }

    // Build dynamic update query
    const allowedFields = [
      'client_name', 'client_email', 'gender', 'category', 'date_of_birth',
      'preferred_staff_id', 'preferred_communication', 'marketing_opt_in',
      'style_preferences', 'allergies', 'sensitivities', 'medical_notes',
      'is_vip', 'status', 'profile_photo_url'
    ];

    const setClauses: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    Object.entries(updates).forEach(([key, value]) => {
      // Convert camelCase to snake_case
      const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      if (allowedFields.includes(snakeKey)) {
        setClauses.push(`${snakeKey} = $${paramIndex++}`);
        values.push(snakeKey === 'style_preferences' ? JSON.stringify(value) : value);
      }
    });

    if (setClauses.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(phone);
    values.push(businessId);

    const result = await pool.query(`
      UPDATE client_profiles
      SET ${setClauses.join(', ')}
      WHERE client_phone = $${paramIndex} AND business_id = $${paramIndex + 1}
      RETURNING *
    `, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error updating client profile:', error);
    res.status(500).json({ error: 'Failed to update client profile' });
  }
});

// Get client service history
app.get('/api/clients/:phone/history', async (req, res) => {
  try {
    const { phone } = req.params;
    const { limit = 20, offset = 0, businessId } = req.query;

    let query = `
      SELECT
        id as "sessionId",
        client_name as "clientName",
        services,
        start_time as "startTime",
        end_time as "endTime",
        total_amount as "totalAmount",
        tip_amount as "tipAmount",
        payment_method as "paymentMethod",
        employee_id as "staffId",
        employee_name as "staffName",
        store_id as "storeId",
        session_type as "sessionType"
      FROM service_history
      WHERE client_phone = $1
    `;
    const params: any[] = [phone];

    if (businessId) {
      params.push(businessId);
      query += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length})`;
    }

    params.push(limit, offset);
    query += ` ORDER BY start_time DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    let countQuery = 'SELECT COUNT(*) FROM service_history WHERE client_phone = $1';
    const countParams: any[] = [phone];
    if (businessId) {
      countParams.push(businessId);
      countQuery += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $2)`;
    }

    const countResult = await pool.query(countQuery, countParams);

    res.json({
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      }
    });
  } catch (error) {
    console.error('Error fetching client history:', error);
    res.status(500).json({ error: 'Failed to fetch client history' });
  }
});

// Get client notes
app.get('/api/clients/:phone/notes', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId } = req.query;

    let query = `
      SELECT
        note_id as "noteId",
        session_id as "sessionId",
        note_type as "noteType",
        content,
        is_pinned as "isPinned",
        is_important as "isImportant",
        created_by as "createdBy",
        created_by_name as "createdByName",
        created_at as "createdAt"
      FROM client_notes
      WHERE client_phone = $1
    `;
    const params: any[] = [phone];

    if (businessId) {
      params.push(businessId);
      query += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length})`;
    }

    query += ` ORDER BY is_pinned DESC, created_at DESC`;

    const result = await pool.query(query, params);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching client notes:', error);
    res.status(500).json({ error: 'Failed to fetch client notes' });
  }
});

// Add client note
app.post('/api/clients/:phone/notes', async (req, res) => {
  try {
    const { phone } = req.params;
    const { sessionId, noteType, content, isPinned, isImportant, createdBy, createdByName, storeId } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Note content is required' });
    }

    const result = await pool.query(`
      INSERT INTO client_notes (
        client_phone, session_id, store_id, note_type, content,
        is_pinned, is_important, created_by, created_by_name
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [phone, sessionId, storeId, noteType || 'general', content, isPinned || false, isImportant || false, createdBy, createdByName]);

    res.status(201).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error creating client note:', error);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

// Update client note
app.put('/api/clients/notes/:noteId', async (req, res) => {
  try {
    const { noteId } = req.params;
    const { content, noteType, isPinned, isImportant, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify note belongs to a client of this business
    const noteCheck = await pool.query(`
      SELECT cn.note_id FROM client_notes cn
      JOIN client_profiles cp ON cn.client_phone = cp.client_phone
      WHERE cn.note_id = $1 AND cp.business_id = $2
    `, [noteId, businessId]);

    if (noteCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Note not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE client_notes
      SET content = COALESCE($1, content),
          note_type = COALESCE($2, note_type),
          is_pinned = COALESCE($3, is_pinned),
          is_important = COALESCE($4, is_important),
          updated_at = CURRENT_TIMESTAMP
      WHERE note_id = $5
      RETURNING *
    `, [content, noteType, isPinned, isImportant, noteId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    res.json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error updating client note:', error);
    res.status(500).json({ error: 'Failed to update note' });
  }
});

// Delete client note
app.delete('/api/clients/notes/:noteId', async (req, res) => {
  try {
    const { noteId } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify note belongs to a client of this business
    const noteCheck = await pool.query(`
      SELECT cn.note_id FROM client_notes cn
      JOIN client_profiles cp ON cn.client_phone = cp.client_phone
      WHERE cn.note_id = $1 AND cp.business_id = $2
    `, [noteId, businessId]);

    if (noteCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Note not found or does not belong to this business' });
    }

    const result = await pool.query(
      'DELETE FROM client_notes WHERE note_id = $1 RETURNING note_id',
      [noteId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting client note:', error);
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

// Get client photos
app.get('/api/clients/:phone/photos', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId } = req.query;

    let query = `
      SELECT
        photo_id as "photoId",
        session_id as "sessionId",
        photo_type as "photoType",
        photo_url as "photoUrl",
        thumbnail_url as "thumbnailUrl",
        caption,
        service_name as "serviceName",
        staff_id as "staffId",
        staff_name as "staffName",
        taken_at as "takenAt",
        is_favorite as "isFavorite"
      FROM service_photos
      WHERE client_phone = $1
    `;
    const params: any[] = [phone];

    if (businessId) {
      params.push(businessId);
      query += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length})`;
    }

    query += ` ORDER BY is_favorite DESC, taken_at DESC`;

    const result = await pool.query(query, params);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching client photos:', error);
    res.status(500).json({ error: 'Failed to fetch client photos' });
  }
});

// Add client photo
app.post('/api/clients/:phone/photos', async (req, res) => {
  try {
    const { phone } = req.params;
    const { sessionId, storeId, photoType, photoUrl, thumbnailUrl, caption, serviceName, staffId, staffName, consentGiven } = req.body;

    if (!photoUrl) {
      return res.status(400).json({ error: 'Photo URL is required' });
    }

    const result = await pool.query(`
      INSERT INTO service_photos (
        client_phone, session_id, store_id, photo_type, photo_url,
        thumbnail_url, caption, service_name, staff_id, staff_name, consent_given
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `, [phone, sessionId, storeId, photoType || 'result', photoUrl, thumbnailUrl, caption, serviceName, staffId, staffName, consentGiven !== false]);

    res.status(201).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error adding client photo:', error);
    res.status(500).json({ error: 'Failed to add photo' });
  }
});

// Toggle photo favorite
app.put('/api/clients/photos/:photoId/favorite', async (req, res) => {
  try {
    const { photoId } = req.params;
    const { businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify photo belongs to a store of this business
    const photoCheck = await pool.query(`
      SELECT sp.photo_id FROM service_photos sp
      JOIN stores s ON sp.store_id = s.store_id
      WHERE sp.photo_id = $1 AND s.business_id = $2
    `, [photoId, businessId]);

    if (photoCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Photo not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE service_photos
      SET is_favorite = NOT is_favorite
      WHERE photo_id = $1
      RETURNING *
    `, [photoId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    res.json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error toggling photo favorite:', error);
    res.status(500).json({ error: 'Failed to update photo' });
  }
});

// Delete client photo
app.delete('/api/clients/photos/:photoId', async (req, res) => {
  try {
    const { photoId } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify photo belongs to a store of this business
    const photoCheck = await pool.query(`
      SELECT sp.photo_id FROM service_photos sp
      JOIN stores s ON sp.store_id = s.store_id
      WHERE sp.photo_id = $1 AND s.business_id = $2
    `, [photoId, businessId]);

    if (photoCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Photo not found or does not belong to this business' });
    }

    const result = await pool.query(
      'DELETE FROM service_photos WHERE photo_id = $1 RETURNING photo_id',
      [photoId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting client photo:', error);
    res.status(500).json({ error: 'Failed to delete photo' });
  }
});

// Get client tags
app.get('/api/clients/:phone/tags', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId } = req.query;

    let query = `
      SELECT
        ct.tag_id as "tagId",
        ct.tag_name as "tagName",
        ct.tag_color as "tagColor",
        ct.description,
        cta.assigned_at as "assignedAt"
      FROM client_tag_assignments cta
      JOIN client_tags ct ON cta.tag_id = ct.tag_id
      WHERE cta.client_phone = $1
    `;
    const params: any[] = [phone];

    if (businessId) {
      params.push(businessId);
      query += ` AND ct.business_id = $${params.length}`;
    }

    const result = await pool.query(query, params);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching client tags:', error);
    res.status(500).json({ error: 'Failed to fetch client tags' });
  }
});

// Assign tag to client
app.post('/api/clients/:phone/tags', async (req, res) => {
  try {
    const { phone } = req.params;
    const { tagId, assignedBy } = req.body;

    if (!tagId) {
      return res.status(400).json({ error: 'Tag ID is required' });
    }

    const result = await pool.query(`
      INSERT INTO client_tag_assignments (client_phone, tag_id, assigned_by)
      VALUES ($1, $2, $3)
      ON CONFLICT (client_phone, tag_id) DO NOTHING
      RETURNING *
    `, [phone, tagId, assignedBy]);

    res.status(201).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error assigning tag to client:', error);
    res.status(500).json({ error: 'Failed to assign tag' });
  }
});

// Remove tag from client
app.delete('/api/clients/:phone/tags/:tagId', async (req, res) => {
  try {
    const { phone, tagId } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify the tag belongs to this business
    const tagCheck = await pool.query(
      'SELECT tag_id FROM client_tags WHERE tag_id = $1 AND business_id = $2',
      [tagId, businessId]
    );

    if (tagCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Tag not found or does not belong to this business' });
    }

    await pool.query(
      'DELETE FROM client_tag_assignments WHERE client_phone = $1 AND tag_id = $2',
      [phone, tagId]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error removing tag from client:', error);
    res.status(500).json({ error: 'Failed to remove tag' });
  }
});

// List all available tags
app.get('/api/client-tags', async (req, res) => {
  try {
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        tag_id as "tagId",
        tag_name as "tagName",
        tag_color as "tagColor",
        description
      FROM client_tags
      WHERE business_id IS NULL OR business_id = $1
      ORDER BY tag_name
    `, [businessId]);

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching client tags:', error);
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

// Create new tag
app.post('/api/client-tags', async (req, res) => {
  try {
    const { businessId, tagName, tagColor, description } = req.body;

    if (!tagName) {
      return res.status(400).json({ error: 'Tag name is required' });
    }

    const result = await pool.query(`
      INSERT INTO client_tags (business_id, tag_name, tag_color, description)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [businessId, tagName, tagColor || '#6366f1', description]);

    res.status(201).json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error creating client tag:', error);
    res.status(500).json({ error: 'Failed to create tag' });
  }
});

// Search clients
app.get('/api/clients', async (req, res) => {
  try {
    const { search, status, isVip, businessId, limit = 20, offset = 0,
            gender, minVisits, maxVisits, lapsedDays, tagId, primaryStoreId,
            sortBy, sortOrder } = req.query;

    let query = `
      SELECT
        cp.*,
        s.full_name as "preferredStaffName",
        COUNT(*) OVER() as total_count
      FROM client_profiles cp
      LEFT JOIN staff s ON cp.preferred_staff_id = s.staff_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (businessId) {
      query += ` AND cp.business_id = $${paramIndex++}`;
      params.push(businessId);
    }

    if (search) {
      query += ` AND (cp.client_name ILIKE $${paramIndex} OR cp.client_phone ILIKE $${paramIndex} OR cp.client_email ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    if (status) {
      query += ` AND cp.status = $${paramIndex++}`;
      params.push(status);
    }

    if (isVip === 'true') {
      query += ` AND cp.is_vip = true`;
    }

    if (gender) {
      query += ` AND cp.gender ILIKE $${paramIndex++}`;
      params.push(gender);
    }

    if (minVisits) {
      query += ` AND cp.total_visits >= $${paramIndex++}`;
      params.push(Number(minVisits));
    }

    if (maxVisits) {
      query += ` AND cp.total_visits <= $${paramIndex++}`;
      params.push(Number(maxVisits));
    }

    if (lapsedDays) {
      query += ` AND cp.days_since_last_visit >= $${paramIndex++}`;
      params.push(Number(lapsedDays));
    }

    if (tagId) {
      query += ` AND cp.client_phone IN (SELECT client_phone FROM client_tag_assignments WHERE tag_id = $${paramIndex++})`;
      params.push(tagId);
    }

    if (primaryStoreId) {
      query += ` AND cp.primary_store_id = $${paramIndex++}`;
      params.push(primaryStoreId);
    }

    // Sort
    const sortColumnMap: Record<string, string> = {
      lastVisit: 'cp.last_visit_date DESC NULLS LAST',
      totalSpent: 'cp.total_spent DESC',
      totalVisits: 'cp.total_visits DESC',
      name: 'cp.client_name ASC NULLS LAST',
      loyaltyPoints: 'cp.loyalty_points DESC',
      daysSinceLastVisit: 'cp.days_since_last_visit DESC NULLS LAST',
    };
    const order = sortOrder === 'asc' ? 'ASC' : sortOrder === 'desc' ? 'DESC' : null;
    let orderClause = sortColumnMap[(sortBy as string)] || sortColumnMap.lastVisit;
    // Override direction if explicitly specified
    if (order && sortBy) {
      const colMap: Record<string, string> = {
        lastVisit: 'cp.last_visit_date',
        totalSpent: 'cp.total_spent',
        totalVisits: 'cp.total_visits',
        name: 'cp.client_name',
        loyaltyPoints: 'cp.loyalty_points',
        daysSinceLastVisit: 'cp.days_since_last_visit',
      };
      const col = colMap[(sortBy as string)] || 'cp.last_visit_date';
      orderClause = `${col} ${order} NULLS LAST`;
    }

    query += ` ORDER BY ${orderClause}`;
    query += ` LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);
    const totalCount = result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0;
    // Remove total_count from each row
    const data = result.rows.map(({ total_count, ...rest }: any) => rest);

    res.json({ data, totalCount });
  } catch (error) {
    console.error('Error searching clients:', error);
    res.status(500).json({ error: 'Failed to search clients' });
  }
});

// Staff availability for a store/date
app.get('/api/staff/availability', async (req, res) => {
  try {
    const { storeId, date } = req.query;
    if (!storeId) {
      return res.status(400).json({ error: 'Store ID required' });
    }
    
    // Get all staff assigned to the store
    const staffResult = await pool.query(`
      SELECT s.staff_id as "staffId", u.display_name as "name", u.profile_photo_url as "avatar",
             ssa.assignment_type as "assignmentType", ssa.is_primary as "isPrimary"
      FROM staff s
      JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE ssa.store_id = $1 AND ssa.status = 'active'
        AND s.status = 'active' AND s.is_deleted = false
    `, [storeId]);
    
    // Get today's appointments for each staff to check availability
    const appointmentsResult = await pool.query(`
      SELECT assigned_staff_id as "staffId", 
             appointment_start_time as "startTime",
             appointment_end_time as "endTime",
             status
      FROM appointments
      WHERE store_id = $1 
        AND appointment_date = $2
        AND status NOT IN ('cancelled', 'no_show', 'completed')
        AND is_deleted = false
    `, [storeId, date || new Date().toISOString().split('T')[0]]);
    
    // Map appointments to staff
    const staffAppointments: Record<string, any[]> = {};
    appointmentsResult.rows.forEach(apt => {
      if (apt.staffId) {
        if (!staffAppointments[apt.staffId]) staffAppointments[apt.staffId] = [];
        staffAppointments[apt.staffId].push(apt);
      }
    });
    
    // Build availability response
    const availability = staffResult.rows.map(staff => ({
      ...staff,
      appointments: staffAppointments[staff.staffId] || [],
      isBusy: (staffAppointments[staff.staffId] || []).some(a => a.status === 'in_progress'),
      appointmentCount: (staffAppointments[staff.staffId] || []).length
    }));
    
    res.json(availability);
  } catch (error) {
    console.error('Error fetching staff availability:', error);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

// Appointments API
app.get('/api/appointments', async (req, res) => {
  try {
    const { storeId, status, date, assignedStaffId, statusIn, businessId } = req.query;
    let query = `
      SELECT appointment_id as "appointmentId", appointment_number as "appointmentNumber",
             customer_name as "customerName", customer_phone as "customerPhone", customer_email as "customerEmail",
             store_id as "storeId", preferred_staff_id as "preferredStaffId", assigned_staff_id as "assignedStaffId",
             booking_source as "bookingSource", appointment_date as "appointmentDate",
             appointment_start_time as "appointmentStartTime", appointment_end_time as "appointmentEndTime",
             total_duration_minutes as "totalDurationMinutes", estimated_amount as "estimatedAmount",
             status, confirmation_status as "confirmationStatus", customer_notes as "customerNotes",
             special_requests as "specialRequests", created_at as "createdAt"
      FROM appointments WHERE is_deleted = false
    `;
    const params: string[] = [];

    if (businessId) {
      params.push(businessId as string);
      query += ` AND store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length})`;
    }
    if (storeId) {
      params.push(storeId as string);
      query += ` AND store_id = $${params.length}`;
    }
    if (status) {
      params.push(status as string);
      query += ` AND status = $${params.length}`;
    }
    if (statusIn) {
      const statuses = (statusIn as string).split(',');
      query += ` AND status IN (${statuses.map((_, i) => `$${params.length + i + 1}`).join(',')})`;
      params.push(...statuses);
    }
    if (date) {
      params.push(date as string);
      query += ` AND appointment_date = $${params.length}`;
    }
    if (assignedStaffId && isValidUUID(assignedStaffId as string)) {
      params.push(assignedStaffId as string);
      query += ` AND assigned_staff_id = $${params.length}`;
    }

    query += ' ORDER BY appointment_date DESC, appointment_start_time ASC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

app.post('/api/appointments', async (req, res) => {
  try {
    const {
      customerName, customerPhone, customerEmail, customerGender,
      storeId, preferredStaffId, assignedStaffId, bookingSource,
      appointmentDate, appointmentStartTime, appointmentEndTime,
      totalDurationMinutes, estimatedAmount, services,
      customerNotes, specialRequests, staffPreference,
      autoConfirm, confirmedBy, businessId
    } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate businessId exists and is not suspended
    if (!await validateBusinessId(businessId, res)) return;

    // Calculate end time from start time + duration
    const duration = totalDurationMinutes || 30;
    let calcEndTime = appointmentEndTime;
    if (!calcEndTime && appointmentStartTime) {
      const [hours, minutes] = appointmentStartTime.split(':').map(Number);
      const totalMins = hours * 60 + minutes + duration;
      const endHours = Math.floor(totalMins / 60) % 24;
      const endMins = totalMins % 60;
      calcEndTime = `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}:00`;
    }
    
    // Generate appointment number
    const appointmentNumber = `APT${Date.now().toString().slice(-8)}`;
    
    // Determine status based on autoConfirm flag
    const status = autoConfirm ? 'confirmed' : 'pending';
    const confirmationStatus = autoConfirm ? 'confirmed' : 'pending';
    
    // Only set assigned_staff_id if explicitly provided or if auto-confirming with a staff selection
    const finalAssignedStaffId = assignedStaffId || (autoConfirm ? preferredStaffId : null);

    // Debug logging
    console.log('Creating appointment with:', {
      businessId,
      storeId,
      customerName,
      customerPhone,
      appointmentDate,
      appointmentStartTime,
      calcEndTime,
      duration,
      preferredStaffId,
      finalAssignedStaffId
    });

    // Prepare services JSONB
    const servicesJson = services && services.length > 0
      ? JSON.stringify(services.map((svc: any, idx: number) => ({
          name: svc.name,
          duration: svc.duration || 15,
          price: svc.price,
          sequence: idx + 1,
          status: 'booked'
        })))
      : '[]';

    const result = await pool.query(
      `INSERT INTO appointments (
        business_id, store_id, customer_name, customer_phone, customer_email, customer_gender,
        preferred_staff_id, assigned_staff_id, booking_source, appointment_number,
        appointment_date, appointment_start_time, appointment_end_time,
        total_duration_minutes, estimated_amount, services,
        customer_notes, status, confirmation_status, confirmed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
      RETURNING appointment_id as "appointmentId", appointment_number as "appointmentNumber", status`,
      [
        businessId, storeId, customerName, customerPhone, customerEmail || null, customerGender || 'male',
        preferredStaffId || null, finalAssignedStaffId, bookingSource || 'online_website', appointmentNumber,
        appointmentDate, appointmentStartTime, calcEndTime,
        duration, estimatedAmount || 0, servicesJson,
        customerNotes || null, status, confirmationStatus,
        autoConfirm ? new Date() : null
      ]
    );

    res.json({
      appointmentId: result.rows[0].appointmentId,
      appointmentNumber: result.rows[0].appointmentNumber,
      success: true
    });

    // Notify assigned staff about new appointment
    if (finalAssignedStaffId && businessId) {
      try {
        const staffUser = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1', [finalAssignedStaffId]);
        if (staffUser.rows[0]) {
          createInAppNotification({
            businessId, recipientUserId: staffUser.rows[0].user_id,
            title: 'New Appointment',
            body: `${customerName} booked for ${appointmentDate} at ${appointmentStartTime}`,
            type: 'appointment', entityType: 'appointment', entityId: result.rows[0].appointmentId
          });
        }
      } catch (e) { /* non-critical */ }
    }
  } catch (error: any) {
    console.error('Error creating appointment:', error);
    console.error('Error details:', {
      message: error?.message,
      code: error?.code,
      detail: error?.detail,
      constraint: error?.constraint
    });
    res.status(500).json({
      error: 'Failed to create appointment',
      details: error?.message || 'Unknown error',
      code: error?.code
    });
  }
});

app.patch('/api/appointments/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, assignedStaffId, businessId, cancellationReason, cancelledBy } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify appointment belongs to a store of this business
    const appointmentCheck = await pool.query(`
      SELECT a.appointment_id, a.store_id
      FROM appointments a
      JOIN stores s ON a.store_id = s.store_id
      WHERE a.appointment_id = $1 AND s.business_id = $2
    `, [id, businessId]);

    if (appointmentCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Appointment not found or does not belong to this business' });
    }

    let query = 'UPDATE appointments SET status = $1, updated_at = CURRENT_TIMESTAMP';
    const params: any[] = [status];

    if (assignedStaffId) {
      params.push(assignedStaffId);
      query += `, assigned_staff_id = $${params.length}`;
    }
    if (status === 'cancelled') {
      query += ', cancelled_at = CURRENT_TIMESTAMP';
      if (cancellationReason) {
        params.push(cancellationReason);
        query += `, cancellation_reason = $${params.length}`;
      }
      if (cancelledBy) {
        params.push(cancelledBy);
        query += `, cancelled_by = $${params.length}`;
      }
    }
    if (status === 'confirmed') {
      query += ', confirmed_at = CURRENT_TIMESTAMP, confirmation_status = \'confirmed\'';
    }

    params.push(id);
    query += ` WHERE appointment_id = $${params.length} RETURNING appointment_id`;

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (status === 'cancelled' && cancellationReason === 'left_without_service') {
      const storeId = appointmentCheck.rows[0]?.store_id;
      await pool.query(
        `INSERT INTO audit_logs (
           user_id, business_id, store_id,
           action_type, entity_type, entity_id,
           description, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          cancelledBy || null,
          businessId,
          storeId || null,
          'left_without_service',
          'appointment',
          id,
          'Appointment marked left without service',
          'success'
        ]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating appointment status:', error);
    res.status(500).json({ error: 'Failed to update appointment' });
  }
});

// Assign staff to appointment (without changing status)
app.patch('/api/appointments/:id/assign', async (req, res) => {
  try {
    const { id } = req.params;
    const { assignedStaffId, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    if (!assignedStaffId) {
      return res.status(400).json({ error: 'assignedStaffId is required' });
    }

    // Verify appointment belongs to a store of this business
    const appointmentCheck = await pool.query(`
      SELECT a.appointment_id FROM appointments a
      JOIN stores s ON a.store_id = s.store_id
      WHERE a.appointment_id = $1 AND s.business_id = $2
    `, [id, businessId]);

    if (appointmentCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Appointment not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE appointments
      SET assigned_staff_id = $1, updated_at = CURRENT_TIMESTAMP
      WHERE appointment_id = $2
      RETURNING appointment_id
    `, [assignedStaffId, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error assigning staff to appointment:', error);
    res.status(500).json({ error: 'Failed to assign staff' });
  }
});

app.get('/api/cash-requests', async (req, res) => {
  try {
    const { status, storeId, businessId } = req.query;
    // processed_by may store user_id or staff_id, so try both join paths
    let query = `SELECT cr.id, cr.requester_id as "requesterId", cr.requester_name as "requesterName",
                        cr.requester_role as "requesterRole", cr.store_id as "storeId", cr.amount, cr.reason,
                        cr.status, cr.request_date as "requestDate", cr.processed_at as "processedAt",
                        cr.processed_by as "processedBy",
                        COALESCE(u1.display_name, u2.display_name) as "processedByName",
                        sdo.operation_date as "businessDate",
                        COALESCE(req_user.user_type, req_user_direct.user_type) as "requesterUserType",
                        req_staff.designation as "requesterDesignation"
                 FROM cash_requests cr
                 LEFT JOIN users u1 ON cr.processed_by = u1.user_id
                 LEFT JOIN staff s ON cr.processed_by = s.staff_id
                 LEFT JOIN store_daily_operations sdo ON sdo.store_id = cr.store_id
                   AND sdo.opened_at IS NOT NULL
                   AND to_timestamp(COALESCE(cr.processed_at, cr.request_date) / 1000) >= sdo.opened_at
                   AND (sdo.closed_at IS NULL OR to_timestamp(COALESCE(cr.processed_at, cr.request_date) / 1000) <= sdo.closed_at)
                 LEFT JOIN users u2 ON s.user_id = u2.user_id
                 LEFT JOIN staff req_staff ON cr.requester_id = req_staff.staff_id
                 LEFT JOIN users req_user ON req_staff.user_id = req_user.user_id
                 LEFT JOIN users req_user_direct ON cr.requester_id = req_user_direct.user_id`;
    const params: string[] = [];
    const conditions: string[] = [];

    if (businessId) {
      conditions.push(`cr.store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length + 1})`);
      params.push(businessId as string);
    }
    if (status) {
      conditions.push(`cr.status = $${params.length + 1}`);
      params.push(status as string);
    }
    if (storeId) {
      conditions.push(`cr.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY cr.request_date DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => {
      // Resolve role from live DB data instead of stale stored value
      let liveRole = row.requesterRole;
      const ut = row.requesterUserType;
      const desig = (row.requesterDesignation || '').toLowerCase();
      if (ut === 'owner' || desig.includes('owner')) liveRole = 'Owner';
      else if (ut === 'shop_incharge' || desig.includes('shop_incharge') || desig.includes('shopincharge') || desig.includes('incharge')) liveRole = 'Manager';
      else if (ut === 'manager' || desig.includes('manager')) liveRole = 'Manager';
      else if (ut === 'accountant' || desig.includes('accountant')) liveRole = 'Accountant';
      else if (ut === 'receptionist' || desig.includes('receptionist')) liveRole = 'Receptionist';
      return {
      id: row.id,
      requesterId: row.requesterId,
      requesterName: row.requesterName,
      requesterRole: liveRole,
      storeId: row.storeId,
      amount: parseFloat(row.amount),
      reason: row.reason,
      status: row.status,
      requestDate: parseInt(row.requestDate),
      processedAt: row.processedAt ? parseInt(row.processedAt) : undefined,
      processedBy: row.processedByName || null // Return the processor's name, not UUID
    };}));
  } catch (error) {
    console.error('Error fetching cash requests:', error);
    res.status(500).json({ error: 'Failed to fetch cash requests' });
  }
});

app.post('/api/cash-requests', async (req, res) => {
  try {
    const { requesterId, requesterName, requesterRole, storeId: requestedStoreId, amount, reason, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Block if store is closed
    if (requestedStoreId) {
      const { closed } = await isStoreClosed(requestedStoreId);
      if (closed) return res.status(403).json({ error: STORE_CLOSED_MSG });
    }

    // Resolve to staff's current assigned store (handles post-transfer stale storeId)
    const storeId = requesterId ? await resolveStaffStore(requesterId, requestedStoreId) : requestedStoreId;

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    const id = `cr_${Date.now()}`;
    const requestDate = Date.now();

    // Resolve actual role from DB instead of trusting frontend (handles stale sessions)
    const actualRole = requesterId ? await resolveStaffRole(requesterId) : (requesterRole || 'Barber');

    await pool.query(
      `INSERT INTO cash_requests (id, requester_id, requester_name, requester_role, store_id, amount, reason, status, request_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8)`,
      [id, requesterId, requesterName, actualRole, storeId, amount, reason, requestDate]
    );

    res.json({ id, requesterId, requesterName, requesterRole: actualRole, storeId, amount, reason, status: 'PENDING', requestDate });

    // Notify approvers (managers at same store + all business owners) about new cash advance request
    if (businessId && storeId) {
      try {
        const approvers = await pool.query(`
          SELECT DISTINCT u.user_id FROM users u
          LEFT JOIN staff s ON s.user_id = u.user_id AND s.status = 'active'
          LEFT JOIN staff_store_assignments ssa ON ssa.staff_id = s.staff_id AND ssa.status = 'active'
          WHERE u.business_id = $1
            AND u.user_id != $2::uuid
            AND u.status = 'active'
            AND (
              u.user_type = 'owner'
              OR (u.user_type = 'manager' AND (s.primary_store_id = $3 OR ssa.store_id = $3))
              OR (s.primary_store_id = $3 AND (s.designation ILIKE '%owner%' OR s.designation ILIKE '%manager%'))
              OR (ssa.store_id = $3 AND ssa.is_manager = true)
            )
        `, [businessId, requesterId, storeId]);
        for (const approver of approvers.rows) {
          createInAppNotification({
            businessId, recipientUserId: approver.user_id,
            title: 'New Cash Advance Request',
            body: `${requesterName} requested ₹${amount} advance${reason ? ': ' + reason : ''}`,
            type: 'cash_advance', entityType: 'cash_request', entityId: id
          });
        }
      } catch (e) { /* notification failure is non-critical */ }
    }
  } catch (error) {
    console.error('Error creating cash request:', error);
    res.status(500).json({ error: 'Failed to create cash request' });
  }
});

app.put('/api/cash-requests/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, processedBy, processorId } = req.body;
    const processedAt = Date.now();

    // Get the request to check for self-approval and store closure
    const requestCheck = await pool.query(
      'SELECT requester_id as "requesterId", requester_name as "requesterName", store_id as "storeId" FROM cash_requests WHERE id = $1',
      [id]
    );

    if (requestCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Cash request not found' });
    }

    // Block if store is closed (only for approval, not rejection)
    if (status === 'APPROVED' && requestCheck.rows[0].storeId) {
      const { closed } = await isStoreClosed(requestCheck.rows[0].storeId);
      if (closed) return res.status(403).json({ error: STORE_CLOSED_MSG });
    }

    const request = requestCheck.rows[0];

    // Self-approval check (only for APPROVED status)
    if (status === 'APPROVED' && processorId) {
      const isSelfApproval = request.requesterId === processorId;

      if (isSelfApproval) {
        // Check if there are other managers/owners who could approve
        const otherApprovers = await pool.query(`
          SELECT COUNT(*) as count FROM staff s
          JOIN users u ON s.user_id = u.user_id
          WHERE s.staff_id != $1
            AND s.status = 'active'
            AND (s.designation ILIKE '%owner%' OR s.designation ILIKE '%manager%')
        `, [processorId]);

        const hasOtherApprovers = parseInt(otherApprovers.rows[0]?.count || '0') > 0;

        if (hasOtherApprovers) {
          return res.status(403).json({
            error: 'Self-approval not allowed',
            message: 'You cannot approve your own cash advance request. Please ask another manager or owner to approve.'
          });
        }
        // If no other approvers, allow self-approval (single-person business)
        console.log('Self-approval allowed: No other approvers in system');
      }
    }

    // Check if drawer has enough cash to payout (only for approval)
    if (status === 'APPROVED' && request.storeId) {
      try {
        const port = process.env.PORT || 7000;
        // Get the store's business_id for the galla query
        const storeBiz = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [request.storeId]);
        const bizId = storeBiz.rows[0]?.business_id;
        if (bizId) {
          const gallaRes = await fetch(`http://localhost:${port}/api/galla/dashboard?storeId=${request.storeId}&businessId=${bizId}`);
          const gallaJson = await gallaRes.json();
          const gallaData = gallaJson.data || gallaJson;
          const drawerBalance = gallaData.expectedClosing ?? 0;

          // Get the advance amount
          const amtResult = await pool.query('SELECT amount FROM cash_requests WHERE id = $1', [id]);
          const advanceAmount = parseFloat(amtResult.rows[0]?.amount) || 0;

          if (advanceAmount > drawerBalance) {
            return res.status(400).json({
              error: 'insufficient_cash',
              message: `Not enough cash in drawer (₹${Math.round(drawerBalance).toLocaleString('en-IN')}) to payout ₹${Math.round(advanceAmount).toLocaleString('en-IN')}. Contact owner to replenish the cash drawer.`,
              drawerBalance: Math.round(drawerBalance),
              advanceAmount: Math.round(advanceAmount),
            });
          }
        }
      } catch (gallaErr) {
        console.error('Error checking drawer balance for advance approval:', gallaErr);
        // Continue with approval if galla check fails (non-blocking)
      }
    }

    const result = await pool.query(
      `UPDATE cash_requests SET status = $1, processed_at = $2, processed_by = $3 WHERE id = $4
       RETURNING id, requester_id as "requesterId", requester_name as "requesterName",
                 requester_role as "requesterRole", store_id as "storeId", amount, reason,
                 status, request_date as "requestDate", processed_at as "processedAt", processed_by as "processedById"`,
      [status, processedAt, processorId || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cash request not found' });
    }
    
    const row = result.rows[0];
    res.json({
      id: row.id,
      requesterId: row.requesterId,
      requesterName: row.requesterName,
      requesterRole: row.requesterRole,
      storeId: row.storeId,
      amount: parseFloat(row.amount),
      reason: row.reason,
      status: row.status,
      requestDate: parseInt(row.requestDate),
      processedAt: row.processedAt ? parseInt(row.processedAt) : undefined,
      processedBy: processedBy // Return the name passed from frontend
    });

    // Notify requester about approval/rejection
    if (row.requesterId) {
      try {
        // Get business_id from store
        const storeRes = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [row.storeId]);
        const bizId = storeRes.rows[0]?.business_id;
        if (bizId) {
          const statusText = status === 'APPROVED' ? 'approved' : 'rejected';
          createInAppNotification({
            businessId: bizId, recipientUserId: row.requesterId,
            title: `Cash Advance ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
            body: `Your ₹${parseFloat(row.amount)} advance request was ${statusText} by ${processedBy || 'management'}`,
            type: 'cash_advance', entityType: 'cash_request', entityId: row.id
          });
        }
      } catch (e) { /* non-critical */ }
    }
  } catch (error) {
    console.error('Error updating cash request:', error);
    res.status(500).json({ error: 'Failed to update cash request' });
  }
});

// ==================== In-App Notifications ====================

// Helper: create an in-app notification
async function createInAppNotification(opts: {
  businessId: string;
  recipientUserId: string;
  title: string;
  body?: string;
  type: string;
  entityType?: string;
  entityId?: string;
}) {
  try {
    await pool.query(
      `INSERT INTO in_app_notifications (business_id, recipient_user_id, title, body, type, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [opts.businessId, opts.recipientUserId, opts.title, opts.body || null, opts.type, opts.entityType || null, opts.entityId || null]
    );
  } catch (err) {
    console.error('Failed to create in-app notification:', err);
  }
}

// Get notifications for a user
app.get('/api/in-app-notifications', async (req, res) => {
  try {
    const { userId, businessId, unreadOnly, limit = '30', offset = '0' } = req.query;
    if (!userId || !businessId) return sendBadRequest(res, 'userId and businessId required');

    let query = `SELECT id, title, body, type, entity_type AS "entityType", entity_id AS "entityId",
                        is_read AS "isRead", created_at AS "createdAt"
                 FROM in_app_notifications
                 WHERE recipient_user_id = $1 AND business_id = $2`;
    const params: any[] = [userId, businessId];

    if (unreadOnly === 'true') {
      query += ` AND is_read = false`;
    }
    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit as string), parseInt(offset as string));

    const result = await pool.query(query, params);

    const countResult = await pool.query(
      `SELECT COUNT(*) AS count FROM in_app_notifications WHERE recipient_user_id = $1 AND business_id = $2 AND is_read = false`,
      [userId, businessId]
    );

    sendSuccess(res, { notifications: result.rows, unreadCount: parseInt(countResult.rows[0].count) });
  } catch (error) {
    console.error('Error fetching in-app notifications:', error);
    sendInternalError(res, 'Failed to fetch notifications');
  }
});

// Unread count only (lightweight polling)
app.get('/api/in-app-notifications/unread-count', async (req, res) => {
  try {
    const { userId, businessId } = req.query;
    if (!userId || !businessId) return sendBadRequest(res, 'userId and businessId required');

    const result = await pool.query(
      `SELECT COUNT(*) AS count FROM in_app_notifications WHERE recipient_user_id = $1 AND business_id = $2 AND is_read = false`,
      [userId, businessId]
    );
    sendSuccess(res, { unreadCount: parseInt(result.rows[0].count) });
  } catch (error) {
    sendInternalError(res, 'Failed to fetch unread count');
  }
});

// Mark single notification as read
app.put('/api/in-app-notifications/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    await pool.query(
      `UPDATE in_app_notifications SET is_read = true WHERE id = $1 AND recipient_user_id = $2`,
      [id, userId]
    );
    sendSuccess(res, { success: true });
  } catch (error) {
    sendInternalError(res, 'Failed to mark notification as read');
  }
});

// Mark all as read
app.put('/api/in-app-notifications/read-all', async (req, res) => {
  try {
    const { userId, businessId } = req.body;
    if (!userId || !businessId) return sendBadRequest(res, 'userId and businessId required');

    await pool.query(
      `UPDATE in_app_notifications SET is_read = true WHERE recipient_user_id = $1 AND business_id = $2 AND is_read = false`,
      [userId, businessId]
    );
    sendSuccess(res, { success: true });
  } catch (error) {
    sendInternalError(res, 'Failed to mark all as read');
  }
});

// ==================== Expense Categories CRUD ====================

app.get('/api/expense-categories', async (req, res) => {
  try {
    const { businessId } = req.query;
    const catResult = await pool.query(
      `SELECT category_id AS id, business_id AS "businessId", name, icon, sort_order AS "sortOrder", is_active AS "isActive"
       FROM expense_categories
       WHERE is_active = true AND (business_id IS NULL OR business_id = $1)
       ORDER BY sort_order, name`,
      [businessId || null]
    );
    const subResult = await pool.query(
      `SELECT sc.sub_category_id AS id, sc.category_id AS "categoryId", sc.business_id AS "businessId",
              sc.name, sc.sort_order AS "sortOrder", sc.is_active AS "isActive"
       FROM expense_sub_categories sc
       JOIN expense_categories c ON sc.category_id = c.category_id
       WHERE sc.is_active = true AND (sc.business_id IS NULL OR sc.business_id = $1)
       ORDER BY sc.sort_order, sc.name`,
      [businessId || null]
    );
    const subsByCategory = new Map<string, any[]>();
    for (const sub of subResult.rows) {
      if (!subsByCategory.has(sub.categoryId)) subsByCategory.set(sub.categoryId, []);
      subsByCategory.get(sub.categoryId)!.push(sub);
    }
    const categories = catResult.rows.map(cat => ({
      ...cat,
      subCategories: subsByCategory.get(cat.id) || []
    }));
    res.json(categories);
  } catch (error) {
    console.error('Error fetching expense categories:', error);
    res.status(500).json({ error: 'Failed to fetch expense categories' });
  }
});

app.post('/api/expense-categories', async (req, res) => {
  try {
    const { businessId, name, icon } = req.body;
    if (!businessId || !name) return res.status(400).json({ error: 'businessId and name are required' });
    const maxOrder = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM expense_categories WHERE business_id IS NULL OR business_id = $1',
      [businessId]
    );
    const result = await pool.query(
      `INSERT INTO expense_categories (business_id, name, icon, sort_order)
       VALUES ($1, $2, $3, $4)
       RETURNING category_id AS id, business_id AS "businessId", name, icon, sort_order AS "sortOrder", is_active AS "isActive"`,
      [businessId, name.trim(), icon || 'Tag', maxOrder.rows[0].next]
    );
    res.json({ ...result.rows[0], subCategories: [] });
  } catch (error) {
    console.error('Error creating expense category:', error);
    res.status(500).json({ error: 'Failed to create expense category' });
  }
});

app.put('/api/expense-categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, icon, sortOrder } = req.body;
    const sets: string[] = [];
    const params: any[] = [];
    if (name !== undefined) { params.push(name.trim()); sets.push(`name = $${params.length}`); }
    if (icon !== undefined) { params.push(icon); sets.push(`icon = $${params.length}`); }
    if (sortOrder !== undefined) { params.push(sortOrder); sets.push(`sort_order = $${params.length}`); }
    if (sets.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    sets.push('updated_at = NOW()');
    params.push(categoryId);
    const result = await pool.query(
      `UPDATE expense_categories SET ${sets.join(', ')} WHERE category_id = $${params.length}
       RETURNING category_id AS id, business_id AS "businessId", name, icon, sort_order AS "sortOrder", is_active AS "isActive"`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Category not found' });
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating expense category:', error);
    res.status(500).json({ error: 'Failed to update expense category' });
  }
});

app.delete('/api/expense-categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    await pool.query('UPDATE expense_sub_categories SET is_active = false, updated_at = NOW() WHERE category_id = $1', [categoryId]);
    const result = await pool.query(
      'UPDATE expense_categories SET is_active = false, updated_at = NOW() WHERE category_id = $1 RETURNING category_id',
      [categoryId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Category not found' });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting expense category:', error);
    res.status(500).json({ error: 'Failed to delete expense category' });
  }
});

app.post('/api/expense-categories/:categoryId/sub-categories', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { businessId, name } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    const maxOrder = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM expense_sub_categories WHERE category_id = $1',
      [categoryId]
    );
    const result = await pool.query(
      `INSERT INTO expense_sub_categories (category_id, business_id, name, sort_order)
       VALUES ($1, $2, $3, $4)
       RETURNING sub_category_id AS id, category_id AS "categoryId", business_id AS "businessId", name, sort_order AS "sortOrder", is_active AS "isActive"`,
      [categoryId, businessId || null, name.trim(), maxOrder.rows[0].next]
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating sub-category:', error);
    res.status(500).json({ error: 'Failed to create sub-category' });
  }
});

app.put('/api/expense-categories/:categoryId/sub-categories/:subCategoryId', async (req, res) => {
  try {
    const { subCategoryId } = req.params;
    const { name, sortOrder } = req.body;
    const sets: string[] = [];
    const params: any[] = [];
    if (name !== undefined) { params.push(name.trim()); sets.push(`name = $${params.length}`); }
    if (sortOrder !== undefined) { params.push(sortOrder); sets.push(`sort_order = $${params.length}`); }
    if (sets.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    sets.push('updated_at = NOW()');
    params.push(subCategoryId);
    const result = await pool.query(
      `UPDATE expense_sub_categories SET ${sets.join(', ')} WHERE sub_category_id = $${params.length}
       RETURNING sub_category_id AS id, category_id AS "categoryId", business_id AS "businessId", name, sort_order AS "sortOrder", is_active AS "isActive"`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Sub-category not found' });
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating sub-category:', error);
    res.status(500).json({ error: 'Failed to update sub-category' });
  }
});

app.delete('/api/expense-categories/:categoryId/sub-categories/:subCategoryId', async (req, res) => {
  try {
    const { subCategoryId } = req.params;
    const result = await pool.query(
      'UPDATE expense_sub_categories SET is_active = false, updated_at = NOW() WHERE sub_category_id = $1 RETURNING sub_category_id',
      [subCategoryId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Sub-category not found' });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting sub-category:', error);
    res.status(500).json({ error: 'Failed to delete sub-category' });
  }
});

// ==================== Cash Operations ====================

app.get('/api/cash-ops', async (req, res) => {
  try {
    const { storeId, date, businessId } = req.query;
    // recorded_by stores staff_id, so join staff then users to get display_name
    let query = `SELECT co.id, co.store_id as "storeId", co.type, co.category, co.amount, co.description,
                        co.recorded_by as "recordedBy", co.date, co.created_at as "createdAt",
                        co.category_id as "categoryId", co.sub_category_id as "subCategoryId",
                        ec.name as "categoryName", esc.name as "subCategoryName",
                        COALESCE(u.display_name, u2.display_name,
                          CASE WHEN co.category = 'Owner Cash-In' THEN 'Owner' ELSE NULL END
                        ) as "performedBy"
                 FROM cash_ops co
                 LEFT JOIN staff s ON co.recorded_by = s.staff_id
                 LEFT JOIN users u ON s.user_id = u.user_id
                 LEFT JOIN users u2 ON co.recorded_by::text = u2.user_id::text
                 LEFT JOIN expense_categories ec ON co.category_id = ec.category_id
                 LEFT JOIN expense_sub_categories esc ON co.sub_category_id = esc.sub_category_id`;
    const params: string[] = [];
    const conditions: string[] = [];

    if (businessId) {
      conditions.push(`co.store_id IN (SELECT store_id FROM stores WHERE business_id = $${params.length + 1})`);
      params.push(businessId as string);
    }
    if (storeId) {
      conditions.push(`co.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY co.date DESC';

    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount),
      dateStr: row.date instanceof Date ? row.date.toISOString().split('T')[0] : String(row.date).split('T')[0],
      date: new Date(row.date).getTime(),
      createdAt: row.createdAt ? new Date(row.createdAt).getTime() : null,
    })));
  } catch (error) {
    console.error('Error fetching cash ops:', error);
    res.status(500).json({ error: 'Failed to fetch cash operations' });
  }
});

app.post('/api/cash-ops', async (req, res) => {
  try {
    const { storeId: requestedStoreId, type, category, amount, description, recordedBy, businessId, categoryId, subCategoryId, productId, vendorId, quantity } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Block if store is closed
    if (requestedStoreId) {
      const { closed } = await isStoreClosed(requestedStoreId);
      if (closed) return res.status(403).json({ error: STORE_CLOSED_MSG });
    }

    // Resolve to staff's current assigned store (handles post-transfer stale storeId)
    // Skip resolution if storeId is explicitly provided AND belongs to the business (owner selecting a store)
    let storeId = requestedStoreId;
    if (recordedBy && requestedStoreId) {
      // Check if the requested store belongs to this business first — if yes, trust the selection
      const storeOwnerCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [requestedStoreId, businessId]);
      if (storeOwnerCheck.rows.length === 0) {
        // Requested store doesn't belong to business — resolve via staff assignment
        storeId = await resolveStaffStore(recordedBy, requestedStoreId);
      }
    } else if (recordedBy && !requestedStoreId) {
      storeId = await resolveStaffStore(recordedBy, requestedStoreId);
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    // Resolve category name from FK for backward-compat text column
    let resolvedCategory = category || '';
    if (categoryId && !category) {
      const catRow = await pool.query('SELECT name FROM expense_categories WHERE category_id = $1', [categoryId]);
      if (catRow.rows.length > 0) resolvedCategory = catRow.rows[0].name;
    }

    const dateTimestamp = Date.now();
    // Use store's business date (IST-aware) to avoid UTC/IST date mismatch near midnight
    // Cross-midnight: use active store session's operation_date if available
    let dateForDb: string;
    if (storeId) {
      const activeOpRes = await pool.query(`
        SELECT operation_date FROM store_daily_operations
        WHERE store_id = $1 AND status = 'opened' AND opened_at IS NOT NULL AND closed_at IS NULL
        ORDER BY operation_date DESC LIMIT 1
      `, [storeId]);
      if (activeOpRes.rows.length > 0) {
        dateForDb = activeOpRes.rows[0].operation_date;
      } else {
        const bizDate = await timezoneService.getBusinessDateAndNow(storeId);
        dateForDb = bizDate.today;
      }
    } else {
      dateForDb = new Date().toISOString().split('T')[0];
    }

    // Validate recorded_by exists in staff table (owner may not have a staff record)
    let validRecordedBy = recordedBy || null;
    if (validRecordedBy) {
      const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1', [validRecordedBy]);
      if (staffCheck.rows.length === 0) validRecordedBy = null;
    }

    // Let the database auto-generate the id (SERIAL)
    // operation_type is NOT NULL, so set it same as type
    const result = await pool.query(
      `INSERT INTO cash_ops (store_id, type, operation_type, category, amount, description, recorded_by, date, category_id, sub_category_id, product_id, vendor_id, quantity)
       VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [storeId, type, resolvedCategory, amount, description, validRecordedBy, dateForDb, categoryId || null, subCategoryId || null, productId || null, vendorId || null, quantity || null]
    );

    const id = result.rows[0].id;

    // Product purchase: update inventory + create stock movement + product order
    if (productId && type === 'OUT' && quantity && parseFloat(quantity) > 0) {
      const qty = parseFloat(quantity);
      const unitPrice = qty > 0 ? parseFloat(amount) / qty : 0;

      // Upsert product_inventory: increase current_stock
      const invRes = await pool.query(
        `INSERT INTO product_inventory (inventory_id, product_id, store_id, current_stock, last_restocked_at)
         VALUES (gen_random_uuid(), $1, $2, $3, NOW())
         ON CONFLICT (product_id, store_id)
         DO UPDATE SET current_stock = product_inventory.current_stock + $3,
                       last_restocked_at = NOW(),
                       updated_at = NOW()
         RETURNING current_stock`,
        [productId, storeId, qty]
      );
      const newStock = invRes.rows[0]?.current_stock || qty;
      const stockBefore = newStock - qty;

      // Insert stock_movements audit record
      await pool.query(
        `INSERT INTO stock_movements (movement_id, product_id, store_id, business_id, movement_type, quantity, unit_price, total_value, reference_type, reference_id, stock_before, stock_after, notes, created_by, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, 'purchase', $4, $5, $6, 'cash_expense', $7, $8, $9, $10, $11, NOW())`,
        [productId, storeId, businessId, qty, unitPrice, parseFloat(amount), id, stockBefore, newStock, description || 'Product purchase via cash out', recordedBy || null]
      );

      // Insert product_orders record
      await pool.query(
        `INSERT INTO product_orders (order_id, business_id, vendor_id, product_id, store_id, order_date, quantity, unit_price, notes, created_by)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [businessId, vendorId || null, productId, storeId, dateForDb, qty, unitPrice, description || 'Product purchase via cash out', recordedBy || null]
      );
    }

    // Fetch category/subcategory names for response
    let categoryName = resolvedCategory;
    let subCategoryName = null;
    if (subCategoryId) {
      const subRow = await pool.query('SELECT name FROM expense_sub_categories WHERE sub_category_id = $1', [subCategoryId]);
      if (subRow.rows.length > 0) subCategoryName = subRow.rows[0].name;
    }

    // Fetch product/vendor names for response
    let productName = null;
    let vendorName = null;
    if (productId) {
      const pRow = await pool.query('SELECT name FROM products WHERE product_id = $1', [productId]);
      if (pRow.rows.length > 0) productName = pRow.rows[0].name;
    }
    if (vendorId) {
      const vRow = await pool.query('SELECT name FROM vendors WHERE vendor_id = $1', [vendorId]);
      if (vRow.rows.length > 0) vendorName = vRow.rows[0].name;
    }

    res.json({ id, storeId, type, category: resolvedCategory, amount, description, recordedBy, date: dateTimestamp, categoryId, subCategoryId, categoryName, subCategoryName, productId, vendorId, quantity, productName, vendorName });
  } catch (error) {
    console.error('Error creating cash operation:', error);
    res.status(500).json({ error: 'Failed to create cash operation' });
  }
});

app.put('/api/cash-ops/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { categoryId, subCategoryId, category, description } = req.body;
    const sets: string[] = [];
    const params: any[] = [];

    if (categoryId !== undefined) {
      params.push(categoryId || null);
      sets.push(`category_id = $${params.length}`);
      // Also resolve category name for backward-compat text column
      if (categoryId) {
        const catRow = await pool.query('SELECT name FROM expense_categories WHERE category_id = $1', [categoryId]);
        if (catRow.rows.length > 0) {
          params.push(catRow.rows[0].name);
          sets.push(`category = $${params.length}`);
        }
      }
    }
    if (category !== undefined && !categoryId) {
      params.push(category);
      sets.push(`category = $${params.length}`);
    }
    if (subCategoryId !== undefined) {
      params.push(subCategoryId || null);
      sets.push(`sub_category_id = $${params.length}`);
    }
    if (description !== undefined) {
      params.push(description);
      sets.push(`description = $${params.length}`);
    }

    if (sets.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(id);
    const result = await pool.query(
      `UPDATE cash_ops SET ${sets.join(', ')} WHERE id = $${params.length}
       RETURNING id, store_id as "storeId", type, category, amount, description,
                 recorded_by as "recordedBy", date,
                 category_id as "categoryId", sub_category_id as "subCategoryId"`,
      params
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Cash operation not found' });

    const row = result.rows[0];
    // Fetch names for response
    let categoryName = row.category;
    let subCategoryName = null;
    if (row.categoryId) {
      const catRow = await pool.query('SELECT name FROM expense_categories WHERE category_id = $1', [row.categoryId]);
      if (catRow.rows.length > 0) categoryName = catRow.rows[0].name;
    }
    if (row.subCategoryId) {
      const subRow = await pool.query('SELECT name FROM expense_sub_categories WHERE sub_category_id = $1', [row.subCategoryId]);
      if (subRow.rows.length > 0) subCategoryName = subRow.rows[0].name;
    }

    res.json({
      ...row,
      amount: parseFloat(row.amount),
      date: new Date(row.date).getTime(),
      categoryName,
      subCategoryName
    });
  } catch (error) {
    console.error('Error updating cash operation:', error);
    res.status(500).json({ error: 'Failed to update cash operation' });
  }
});

// Delete a cash operation (owner only, current business day)
app.delete('/api/cash-ops/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.query;

    const current = await pool.query('SELECT id, date, store_id FROM cash_ops WHERE id = $1', [id]);
    if (current.rows.length === 0) return sendNotFound(res, 'Cash operation');

    // Check date is editable (most recent business day)
    if (businessId) {
      let btz = 'Asia/Kolkata';
      try { btz = await timezoneService.getBusinessTimezone(businessId as string); } catch {}
      const todayBiz = await timezoneService.getBusinessDateForTimezone(btz);
      const todaySess = await pool.query(
        `SELECT operation_date FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1 AND sdo.operation_date = $2::date LIMIT 1`,
        [businessId, todayBiz]
      );
      let allowedDate = todayBiz;
      if (todaySess.rows.length === 0) {
        const lastSess = await pool.query(`SELECT MAX(sdo.operation_date) as d FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1`, [businessId]);
        allowedDate = lastSess.rows[0]?.d ? new Date(lastSess.rows[0].d).toISOString().split('T')[0] : todayBiz;
      }
      const opDate = new Date(current.rows[0].date).toISOString().split('T')[0];
      if (opDate !== allowedDate) {
        return sendBadRequest(res, 'Cannot delete past expenses');
      }
    }

    await pool.query('DELETE FROM cash_ops WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting cash operation:', error);
    sendInternalError(res, 'Failed to delete cash operation');
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const { businessId } = req.query;

    let query = `
      SELECT DISTINCT u.user_id as id, u.email, u.phone, u.display_name as "displayName",
             u.first_name as "firstName", u.last_name as "lastName",
             u.status, u.last_login_at as "lastLoginAt", u.created_at as "createdAt",
             COALESCE(
               (SELECT json_agg(r.role_name) FROM user_roles ur JOIN roles r ON ur.role_id = r.role_id WHERE ur.user_id = u.user_id),
               '[]'
             ) as roles
      FROM users u
    `;
    const params: any[] = [];

    if (businessId) {
      query += ` JOIN staff s ON u.user_id = s.user_id WHERE s.business_id = $1`;
      params.push(businessId);
    }

    query += ` ORDER BY u.display_name`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Check if email or phone already exists (for real-time validation)
app.get('/api/users/check-exists', async (req, res) => {
  try {
    const { email, phone, businessId } = req.query;

    if (!email && !phone) {
      return res.json({ exists: false });
    }

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (email) {
      conditions.push(`u.email = $${paramIndex}`);
      params.push(email);
      paramIndex++;
    }

    if (phone) {
      conditions.push(`u.phone = $${paramIndex}`);
      params.push(phone);
      paramIndex++;
    }

    // Check if user exists with this email/phone AND has a staff record in the same business
    let query = `
      SELECT u.user_id, u.email, u.phone,
             EXISTS(SELECT 1 FROM staff s WHERE s.user_id = u.user_id ${businessId ? `AND s.business_id = $${paramIndex}` : ''} AND s.is_deleted = false) as has_staff_record
      FROM users u
      WHERE (${conditions.join(' OR ')})
    `;

    if (businessId) {
      params.push(businessId);
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.json({ exists: false, emailExists: false, phoneExists: false });
    }

    const row = result.rows[0];
    const emailExists = email && result.rows.some(r => r.email === email);
    const phoneExists = phone && result.rows.some(r => r.phone === phone);
    const hasStaffRecord = result.rows.some(r => r.has_staff_record);

    res.json({
      exists: emailExists || phoneExists,
      emailExists,
      phoneExists,
      hasStaffRecord,
      message: emailExists && hasStaffRecord
        ? 'This email is already registered as staff'
        : phoneExists && hasStaffRecord
          ? 'This phone number is already registered as staff'
          : emailExists
            ? 'This email is already in use'
            : phoneExists
              ? 'This phone number is already in use'
              : null
    });
  } catch (error) {
    console.error('Error checking user exists:', error);
    res.status(500).json({ error: 'Failed to check user' });
  }
});

app.get('/api/staff', async (req, res) => {
  try {
    const { storeId, businessId } = req.query;
    let query = `
      SELECT s.staff_id as id, s.employee_code as "employeeCode",
             u.first_name as "firstName", u.last_name as "lastName", u.display_name as "displayName",
             u.email, u.phone, s.designation, s.department, s.employment_type as "employmentType",
             s.hire_date as "hireDate", s.confirmation_date as "confirmationDate",
             s.probation_end_date as "probationEndDate", s.termination_date as "terminationDate",
             s.termination_reason as "terminationReason", s.reports_to as "reportsTo",
             s.default_shift_start as "defaultShiftStart", s.default_shift_end as "defaultShiftEnd",
             s.weekly_off_days as "weeklyOffDays", s.specializations, s.skill_level as "skillLevel",
             s.certifications, s.pay_type as "payType", s.base_salary as "baseSalary",
             s.hourly_rate as "hourlyRate", s.daily_rate as "dailyRate",
             s.commission_enabled as "commissionEnabled", s.commission_percentage as "commissionPercentage",
             s.product_commission_percentage as "productCommissionPercentage", s.commission_type as "commissionType",
             s.commission_target as "commissionTarget",
             s.commission_rate_above_target as "commissionRateAboveTarget",
             s.commission_rate_below_target as "commissionRateBelowTarget",
             s.revenue_share_percentage as "revenueSharePercentage",
             s.tip_eligible as "tipEligible",
             s.tip_pool_participant as "tipPoolParticipant",
             s.bank_name as "bankName", s.bank_account_number as "bankAccountNumber",
             s.bank_ifsc_code as "bankIfscCode",
             s.resume_url as "resumeUrl", s.id_proof_url as "idProofUrl",
             s.address_proof_url as "addressProofUrl", s.photo_url as "photoUrl",
             s.rating, s.total_reviews as "totalReviews", s.total_services_completed as "totalServicesCompleted",
             s.availability_status as "availabilityStatus", s.status,
             u.profile_photo_url as "profileImage",
             COALESCE(s.can_open_store, FALSE) as "canOpenStore",
             COALESCE(s.can_close_store, FALSE) as "canCloseStore",
             s.cash_advance_limit as "cashAdvanceLimit",
             eb.advance_balance as "advanceBalance", eb.commission_pending as "commissionPending",
             eb.tips_pending as "tipsPending", eb.net_balance as "netBalance",
             (SELECT json_agg(json_build_object(
               'storeId', st.store_id,
               'storeName', st.store_name,
               'assignmentType', ssa.assignment_type
             )) FROM staff_store_assignments ssa
             JOIN stores st ON ssa.store_id = st.store_id
             WHERE ssa.staff_id = s.staff_id AND ssa.status = 'active') as stores,
             EXISTS(SELECT 1 FROM staff_store_assignments mssa WHERE mssa.staff_id = s.staff_id AND mssa.is_manager = TRUE AND mssa.status = 'active') as "isManager",
             (SELECT json_agg(json_build_object(
               'storeId', ms.store_id,
               'storeName', ms.store_name
             )) FROM staff_store_assignments mssa2
             JOIN stores ms ON ms.store_id = mssa2.store_id
             WHERE mssa2.staff_id = s.staff_id AND mssa2.is_manager = TRUE AND mssa2.status = 'active') as "managedStores"
      FROM staff s
      JOIN users u ON s.user_id = u.user_id
      LEFT JOIN employee_balances eb ON s.staff_id = eb.staff_id
    `;
    const params: string[] = [];
    const conditions: string[] = ['s.is_deleted = false'];

    if (businessId) {
      params.push(businessId as string);
      conditions.push(`s.business_id = $${params.length}`);
    }

    if (storeId) {
      params.push(storeId as string);
      conditions.push(`s.staff_id IN (
        SELECT staff_id FROM staff_store_assignments
        WHERE store_id = $${params.length} AND status = 'active'
      )`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }
    
    query += ' ORDER BY u.display_name';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => {
      // Extract storeId from stores array if available
      const primaryStore = row.stores?.find((s: any) => s.assignmentType === 'primary') || row.stores?.[0];
      return {
        ...row,
        storeId: primaryStore?.storeId || null,
        baseSalary: row.baseSalary ? parseFloat(row.baseSalary) : null,
        hourlyRate: row.hourlyRate ? parseFloat(row.hourlyRate) : null,
        dailyRate: row.dailyRate ? parseFloat(row.dailyRate) : null,
        commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null,
        cashAdvanceLimit: row.cashAdvanceLimit ? parseFloat(row.cashAdvanceLimit) : null,
        rating: row.rating ? parseFloat(row.rating) : null,
        advanceBalance: row.advanceBalance ? parseFloat(row.advanceBalance) : 0,
        commissionPending: row.commissionPending ? parseFloat(row.commissionPending) : 0,
        tipsPending: row.tipsPending ? parseFloat(row.tipsPending) : 0,
        netBalance: row.netBalance ? parseFloat(row.netBalance) : 0,
        isManager: row.isManager === true,
        managedStores: row.managedStores || null
      };
    }));
  } catch (error) {
    console.error('Error fetching staff:', error);
    res.status(500).json({ error: 'Failed to fetch staff' });
  }
});

app.get('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // First try to find by staff_id
    let result = await pool.query(`
      SELECT s.staff_id as id, s.employee_code as "employeeCode",
             u.first_name as "firstName", u.last_name as "lastName", u.display_name as "displayName",
             u.email, u.phone, s.designation, s.department, s.employment_type as "employmentType",
             s.hire_date as "hireDate", s.confirmation_date as "confirmationDate",
             s.probation_end_date as "probationEndDate", s.termination_date as "terminationDate",
             s.termination_reason as "terminationReason", s.reports_to as "reportsTo",
             s.default_shift_start as "defaultShiftStart", s.default_shift_end as "defaultShiftEnd",
             s.weekly_off_days as "weeklyOffDays", s.specializations, s.skill_level as "skillLevel",
             s.certifications, s.pay_type as "payType", s.base_salary as "baseSalary",
             s.hourly_rate as "hourlyRate", s.daily_rate as "dailyRate",
             s.commission_enabled as "commissionEnabled", s.commission_percentage as "commissionPercentage",
             s.product_commission_percentage as "productCommissionPercentage", s.commission_type as "commissionType",
             s.commission_target as "commissionTarget",
             s.commission_rate_above_target as "commissionRateAboveTarget",
             s.commission_rate_below_target as "commissionRateBelowTarget",
             s.revenue_share_percentage as "revenueSharePercentage",
             s.tip_eligible as "tipEligible",
             s.tip_pool_participant as "tipPoolParticipant",
             s.bank_name as "bankName", s.bank_account_number as "bankAccountNumber",
             s.bank_ifsc_code as "bankIfscCode",
             s.resume_url as "resumeUrl", s.id_proof_url as "idProofUrl",
             s.address_proof_url as "addressProofUrl", s.photo_url as "photoUrl",
             s.rating, s.total_reviews as "totalReviews", s.total_services_completed as "totalServicesCompleted",
             s.availability_status as "availabilityStatus", s.status,
             u.profile_photo_url as "profileImage",
             COALESCE(s.can_open_store, FALSE) as "canOpenStore",
             COALESCE(s.can_close_store, FALSE) as "canCloseStore",
             s.cash_advance_limit as "cashAdvanceLimit",
             eb.advance_balance as "advanceBalance", eb.commission_pending as "commissionPending",
             eb.tips_pending as "tipsPending", eb.net_balance as "netBalance",
             (SELECT json_agg(json_build_object(
               'storeId', st.store_id,
               'storeName', st.store_name,
               'assignmentType', ssa.assignment_type
             )) FROM staff_store_assignments ssa
             JOIN stores st ON ssa.store_id = st.store_id
             WHERE ssa.staff_id = s.staff_id AND ssa.status = 'active') as stores,
             EXISTS(SELECT 1 FROM staff_store_assignments mssa WHERE mssa.staff_id = s.staff_id AND mssa.is_manager = TRUE AND mssa.status = 'active') as "isManager",
             (SELECT json_agg(json_build_object(
               'storeId', ms.store_id,
               'storeName', ms.store_name
             )) FROM staff_store_assignments mssa2
             JOIN stores ms ON ms.store_id = mssa2.store_id
             WHERE mssa2.staff_id = s.staff_id AND mssa2.is_manager = TRUE AND mssa2.status = 'active') as "managedStores"
      FROM staff s
      JOIN users u ON s.user_id = u.user_id
      LEFT JOIN employee_balances eb ON s.staff_id = eb.staff_id
      WHERE s.staff_id = $1
    `, [id]);

    // If not found by staff_id, try by user_id (for owners without staff records)
    if (result.rows.length === 0) {
      result = await pool.query(`
        SELECT u.user_id as id, u.user_id as "userId",
               u.first_name as "firstName", u.last_name as "lastName", u.display_name as "displayName",
               u.display_name as name,
               u.email, u.phone, u.user_type as "userType",
               u.business_id as "businessId",
               u.profile_photo_url as "profileImage",
               TRUE as "canOpenStore", TRUE as "canCloseStore"
        FROM users u
        WHERE u.user_id = $1
      `, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Staff not found' });
      }
    }
    
    const row = result.rows[0];
    res.json({
      ...row,
      baseSalary: row.baseSalary ? parseFloat(row.baseSalary) : null,
      hourlyRate: row.hourlyRate ? parseFloat(row.hourlyRate) : null,
      dailyRate: row.dailyRate ? parseFloat(row.dailyRate) : null,
      commissionPercentage: row.commissionPercentage ? parseFloat(row.commissionPercentage) : null,
      rating: row.rating ? parseFloat(row.rating) : null,
      advanceBalance: row.advanceBalance ? parseFloat(row.advanceBalance) : 0,
      commissionPending: row.commissionPending ? parseFloat(row.commissionPending) : 0,
      tipsPending: row.tipsPending ? parseFloat(row.tipsPending) : 0,
      netBalance: row.netBalance ? parseFloat(row.netBalance) : 0
    });
  } catch (error) {
    console.error('Error fetching staff member:', error);
    res.status(500).json({ error: 'Failed to fetch staff member' });
  }
});

// ==========================================
// FILE UPLOAD ENDPOINTS
// ==========================================

// Upload profile photo (images only: JPEG, PNG, GIF, WebP)
app.post('/api/upload/photo', uploadPhoto.single('photo'), (req, res) => {

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const fileUrl = `/uploads/photos/${req.file.filename}`;
    sendSuccess(res, { url: fileUrl, filename: req.file.filename }, 'Photo uploaded successfully');
  } catch (error) {
    console.error('Error uploading photo:', error);
    sendInternalError(res, 'Failed to upload photo');
  }
});

// Upload document (images + PDF: JPEG, PNG, GIF, WebP, PDF)
app.post('/api/upload/document', uploadDocument.single('document'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const fileUrl = `/uploads/documents/${req.file.filename}`;
    sendSuccess(res, { url: fileUrl, filename: req.file.filename }, 'Document uploaded successfully');
  } catch (error) {
    console.error('Error uploading document:', error);
    sendInternalError(res, 'Failed to upload document');
  }
});

// Delete uploaded file
app.delete('/api/upload/file', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return sendBadRequest(res, 'File URL is required');
    }

    // Only allow deletion of files in our uploads directory
    if (!url.startsWith('/uploads/')) {
      return sendBadRequest(res, 'Invalid file URL');
    }

    const filePath = path.join(__dirname, '..', url);

    // Check if file exists
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      sendSuccess(res, null, 'File deleted successfully');
    } else {
      sendNotFound(res, 'File');
    }
  } catch (error) {
    console.error('Error deleting file:', error);
    sendInternalError(res, 'Failed to delete file');
  }
});

// Error handling middleware for multer
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 5MB for photos and 10MB for documents.' });
    }
    return res.status(400).json({ error: err.message });
  } else if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

app.post('/api/staff', async (req, res) => {
  let client: any = null;
  try {
    const {
      employeeCode, firstName, lastName, displayName, email, phone, designation, department,
      employmentType, hireDate, confirmationDate, probationEndDate, terminationDate, terminationReason,
      reportsTo, defaultShiftStart, defaultShiftEnd, weeklyOffDays, specializations, skillLevel,
      certifications, payType, baseSalary, hourlyRate, dailyRate, commissionEnabled, commissionPercentage,
      productCommissionPercentage, commissionType, commissionTarget, commissionRateAboveTarget, commissionRateBelowTarget,
      revenueSharePercentage, tipEligible, tipPoolParticipant, bankName, bankAccountNumber, bankIfscCode,
      bankAccountHolderName, resumeUrl, idProofUrl, addressProofUrl, photoUrl, status, primaryStoreId,
      businessId, password, canOpenStore, canCloseStore, cashAdvanceLimit
    } = req.body;

    if (!firstName || !lastName) {
      return res.status(400).json({ error: 'First name and last name are required' });
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate businessId exists and is not suspended
    if (!await validateBusinessId(businessId, res)) { return; }

    // Hash password if provided (Quick Add mode), or auto-generate one
    let passwordHash: string | null = null;
    let generatedPassword: string | null = null;
    if (password) {
      passwordHash = await bcrypt.hash(password, 12);
    } else if ((email || phone) && firstName) {
      // Auto-generate default password: FirstName@123
      generatedPassword = `${firstName.charAt(0).toUpperCase()}${firstName.slice(1).toLowerCase()}@123`;
      passwordHash = await bcrypt.hash(generatedPassword, 12);
    }

    client = await pool.connect();
    await client.query('BEGIN');

    let userId: string;

    // Check if a user with this email already exists (e.g. from a soft-deleted staff record)
    if (email) {
      const existingUser = await client.query('SELECT user_id FROM users WHERE email = $1', [email]);
      if (existingUser.rows.length > 0) {
        userId = existingUser.rows[0].user_id;
        // Update the existing user's business_id and other fields
        await client.query(
          `UPDATE users SET first_name = $1, last_name = $2, display_name = $3, phone = COALESCE($4, phone),
           status = 'active', profile_photo_url = COALESCE($5, profile_photo_url),
           password_hash = COALESCE($6, password_hash), business_id = COALESCE($7, business_id), updated_at = CURRENT_TIMESTAMP
           WHERE user_id = $8`,
          [firstName, lastName, displayName || `${firstName} ${lastName}`, phone || null, photoUrl || null, passwordHash, businessId, userId]
        );

        // Check if there's an existing staff record for this user (soft-deleted or active)
        const existingStaff = await client.query(
          'SELECT staff_id, is_deleted, employee_code FROM staff WHERE user_id = $1 AND business_id = $2', [userId, businessId]
        );
        if (existingStaff.rows.length > 0) {
          const existingRecord = existingStaff.rows[0];
          if (existingRecord.is_deleted) {
            // Reactivate soft-deleted record
            await client.query(
              'UPDATE staff SET is_deleted = false, deleted_at = NULL, status = $1, designation = $2, updated_at = CURRENT_TIMESTAMP WHERE staff_id = $3',
              [status || 'active', designation || null, existingRecord.staff_id]
            );
          }
          if (primaryStoreId) {
            await client.query(
              `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
               VALUES ($1, $2, 'primary', 'active')
               ON CONFLICT DO NOTHING`,
              [existingRecord.staff_id, primaryStoreId]
            );
          }
          await client.query('COMMIT');
          const reactivateResponse: any = { id: existingRecord.staff_id, employeeCode: existingRecord.employee_code || `SM-STF-${Date.now().toString().slice(-6)}`, success: true };
          if (generatedPassword && email) {
            reactivateResponse.generatedPassword = generatedPassword;
            reactivateResponse.email = email;
          }
          return res.json(reactivateResponse);
        }
      } else {
        const userResult = await client.query(
          `INSERT INTO users (first_name, last_name, display_name, email, phone, status, profile_photo_url, password_hash, business_id)
           VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, $8)
           RETURNING user_id`,
          [firstName, lastName, displayName || `${firstName} ${lastName}`, email, phone || null, photoUrl || null, passwordHash, businessId]
        );
        userId = userResult.rows[0].user_id;
      }
    } else {
      const userResult = await client.query(
        `INSERT INTO users (first_name, last_name, display_name, phone, status, profile_photo_url, password_hash, business_id)
         VALUES ($1, $2, $3, $4, 'active', $5, $6, $7)
         RETURNING user_id`,
        [firstName, lastName, displayName || `${firstName} ${lastName}`, phone || null, photoUrl || null, passwordHash, businessId]
      );
      userId = userResult.rows[0].user_id;
    }

    const staffResult = await client.query(
      `INSERT INTO staff (
        user_id, business_id, employee_code, designation, department, employment_type, hire_date,
        confirmation_date, probation_end_date, termination_date, termination_reason, reports_to,
        default_shift_start, default_shift_end, weekly_off_days, specializations, skill_level,
        certifications, pay_type, base_salary, hourly_rate, daily_rate, commission_enabled,
        commission_percentage, commission_type, commission_target, commission_rate_above_target,
        commission_rate_below_target, revenue_share_percentage,
        tip_eligible, tip_pool_participant, bank_name,
        bank_account_number, bank_ifsc_code, resume_url, id_proof_url,
        address_proof_url, photo_url, status, can_open_store, can_close_store, cash_advance_limit, product_commission_percentage
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38,
        $39, $40, $41, $42, $43, $44
      ) RETURNING staff_id as id, employee_code as "employeeCode"`,
      [
        userId, businessId, employeeCode || `SM-STF-${Date.now().toString().slice(-6)}`,
        designation || null, department || 'hair', employmentType || 'full_time',
        hireDate || new Date().toISOString().split('T')[0], confirmationDate || null,
        probationEndDate || null, terminationDate || null, terminationReason || null,
        reportsTo || null, defaultShiftStart || '09:00', defaultShiftEnd || '18:00',
        weeklyOffDays ? JSON.stringify(weeklyOffDays) : null,
        specializations ? JSON.stringify(specializations) : null, skillLevel || 'intermediate',
        certifications ? JSON.stringify(certifications) : null, payType || 'monthly',
        baseSalary || null, hourlyRate || null, dailyRate || null, commissionEnabled ?? true,
        commissionPercentage || null, commissionType || 'percentage_of_service',
        commissionTarget || null, commissionRateAboveTarget || null,
        commissionRateBelowTarget || null, revenueSharePercentage || null,
        tipEligible ?? true, tipPoolParticipant ?? false, bankName || null,
        bankAccountNumber || null, bankIfscCode || null,
        resumeUrl || null, idProofUrl || null, addressProofUrl || null, photoUrl || null,
        status || 'active', canOpenStore ?? true, canCloseStore ?? true, cashAdvanceLimit || null, productCommissionPercentage ?? 0
      ]
    );

    const staffId = staffResult.rows[0].id;

    if (primaryStoreId) {
      // Resolve store_id - could be UUID or store code
      let resolvedStoreId = primaryStoreId;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(primaryStoreId);
      if (!isUUID) {
        // Look up by store code
        const storeResult = await client.query('SELECT store_id FROM stores WHERE store_code = $1', [primaryStoreId]);
        if (storeResult.rows.length > 0) {
          resolvedStoreId = storeResult.rows[0].store_id;
        } else {
          console.warn(`[Staff Create] Store not found for code: ${primaryStoreId}`);
        }
      }

      if (resolvedStoreId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedStoreId)) {
        await client.query(
          `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
           VALUES ($1, $2, 'primary', 'active')`,
          [staffId, resolvedStoreId]
        );
      }
    }

    await client.query('COMMIT');

    const response: any = { id: staffId, employeeCode: staffResult.rows[0].employeeCode, success: true };
    if (generatedPassword && (email || phone)) {
      response.generatedPassword = generatedPassword;
      if (email) response.email = email;
    }
    res.json(response);
  } catch (error: any) {
    if (client) await client.query('ROLLBACK');
    console.error('Error creating staff:', error);
    if (error?.constraint === 'users_email_key' || error?.code === '23505' && error?.detail?.includes('email')) {
      return res.status(400).json({ error: 'A user with this email already exists' });
    }
    if (error?.code === '23505' && error?.detail?.includes('phone')) {
      return res.status(400).json({ error: 'A user with this phone number already exists' });
    }
    res.status(500).json({ error: 'Failed to create staff' });
  } finally {
    if (client) client.release();
  }
});

app.put('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      firstName, lastName, displayName, email, phone, designation, department,
      employmentType, hireDate, confirmationDate, probationEndDate, terminationDate, terminationReason,
      reportsTo, defaultShiftStart, defaultShiftEnd, weeklyOffDays, specializations, skillLevel,
      certifications, payType, baseSalary, hourlyRate, dailyRate, commissionEnabled, commissionPercentage,
      productCommissionPercentage, commissionType, commissionTarget, commissionRateAboveTarget, commissionRateBelowTarget,
      revenueSharePercentage, tipEligible, tipPoolParticipant, bankName, bankAccountNumber, bankIfscCode,
      bankAccountHolderName, resumeUrl, idProofUrl, addressProofUrl, photoUrl, status, primaryStoreId,
      canOpenStore, canCloseStore, businessId, cashAdvanceLimit
    } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify staff belongs to business
    const staffCheck = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1 AND business_id = $2', [id, businessId]);
    if (staffCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Staff not found or does not belong to this business' });
    }
    const userId = staffCheck.rows[0].user_id;

    // Only update users table if name fields are provided (skip for status-only updates like deactivate)
    if (firstName) {
      await pool.query(
        `UPDATE users SET first_name = $1, last_name = $2, display_name = $3, email = COALESCE($4, email), phone = COALESCE($5, phone),
         profile_photo_url = $6, business_id = COALESCE(business_id, $7), updated_at = CURRENT_TIMESTAMP WHERE user_id = $8`,
        [firstName, lastName, displayName || `${firstName} ${lastName}`, email || null, phone || null, photoUrl || null, businessId, userId]
      );
    }

    // Resolve reportsTo - could be user_id or staff_id
    let resolvedReportsTo = reportsTo || null;
    if (reportsTo) {
      // Check if it's a valid staff_id first
      const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1', [reportsTo]);
      if (staffCheck.rows.length === 0) {
        // Not a staff_id, try looking up by user_id
        const staffByUser = await pool.query('SELECT staff_id FROM staff WHERE user_id = $1', [reportsTo]);
        if (staffByUser.rows.length > 0) {
          resolvedReportsTo = staffByUser.rows[0].staff_id;
          console.log(`[Staff Update] Resolved reportsTo from user_id ${reportsTo} to staff_id ${resolvedReportsTo}`);
        } else {
          // Neither valid - set to null to avoid FK violation
          console.warn(`[Staff Update] reportsTo ${reportsTo} is not a valid staff_id or user_id, setting to null`);
          resolvedReportsTo = null;
        }
      }
    }
    
    // Status-only update (deactivate/terminate) - don't overwrite all fields
    const isStatusOnlyUpdate = !firstName && status && (status === 'inactive' || status === 'terminated');
    if (isStatusOnlyUpdate) {
      await pool.query(
        `UPDATE staff SET status = $1, termination_date = $2, termination_reason = $3, updated_at = CURRENT_TIMESTAMP WHERE staff_id = $4`,
        [status, terminationDate || null, terminationReason || null, id]
      );
      // Also disable the user account so they cannot log in
      if (userId) {
        await pool.query(
          `UPDATE users SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2 AND user_type NOT IN ('owner', 'superadmin')`,
          [status, userId]
        );
      }
    } else {
      await pool.query(
        `UPDATE staff SET
          designation = $1, department = $2, employment_type = $3, hire_date = $4, confirmation_date = $5,
          probation_end_date = $6, termination_date = $7, termination_reason = $8, reports_to = $9,
          default_shift_start = $10, default_shift_end = $11, weekly_off_days = $12, specializations = $13,
          skill_level = $14, certifications = $15, pay_type = $16, base_salary = $17, hourly_rate = $18,
          daily_rate = $19, commission_enabled = $20, commission_percentage = $21, commission_type = $22,
          commission_target = $23, commission_rate_above_target = $24, commission_rate_below_target = $25,
          revenue_share_percentage = $26,
          tip_eligible = $27, tip_pool_participant = $28, bank_name = $29, bank_account_number = $30,
          bank_ifsc_code = $31, resume_url = $32, id_proof_url = $33,
          address_proof_url = $34, photo_url = $35, status = $36, can_open_store = $37, can_close_store = $38,
          cash_advance_limit = $39, product_commission_percentage = $40, updated_at = CURRENT_TIMESTAMP
         WHERE staff_id = $41`,
        [
          designation || null, department || 'hair', employmentType || 'full_time',
          hireDate || null, confirmationDate || null, probationEndDate || null, terminationDate || null,
          terminationReason || null, resolvedReportsTo, defaultShiftStart || '09:00',
          defaultShiftEnd || '18:00', weeklyOffDays ? JSON.stringify(weeklyOffDays) : null,
          specializations ? JSON.stringify(specializations) : null, skillLevel || 'intermediate',
          certifications ? JSON.stringify(certifications) : null, payType || 'monthly',
          baseSalary || null, hourlyRate || null, dailyRate || null, commissionEnabled ?? true,
          commissionPercentage ?? null, commissionType || 'percentage_of_service',
          commissionTarget ?? null, commissionRateAboveTarget ?? null,
          commissionRateBelowTarget ?? null, revenueSharePercentage || null,
          tipEligible ?? true, tipPoolParticipant ?? false, bankName || null,
          bankAccountNumber || null, bankIfscCode || null,
          resumeUrl || null, idProofUrl || null, addressProofUrl || null, photoUrl || null,
          status || 'active', canOpenStore ?? false, canCloseStore ?? false, cashAdvanceLimit || null, productCommissionPercentage ?? 0, id
        ]
      );
    }
    
    if (primaryStoreId) {
      // Resolve store_id - could be UUID or store code
      let resolvedStoreId = primaryStoreId;
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(primaryStoreId);
      if (!isUUID) {
        // Look up by store code
        const storeResult = await pool.query('SELECT store_id FROM stores WHERE store_code = $1', [primaryStoreId]);
        if (storeResult.rows.length > 0) {
          resolvedStoreId = storeResult.rows[0].store_id;
        } else {
          console.warn(`[Staff Update] Store not found for code: ${primaryStoreId}`);
        }
      }
      
      if (resolvedStoreId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedStoreId)) {
        // Deactivate any existing primary assignments
        await pool.query(
          `UPDATE staff_store_assignments SET status = 'inactive' WHERE staff_id = $1 AND assignment_type = 'primary'`,
          [id]
        );
        
        // Check if assignment already exists for this store
        const existingAssignment = await pool.query(
          `SELECT assignment_id FROM staff_store_assignments WHERE staff_id = $1 AND store_id = $2`,
          [id, resolvedStoreId]
        );
        
        if (existingAssignment.rows.length > 0) {
          // Update existing assignment
          await pool.query(
            `UPDATE staff_store_assignments SET assignment_type = 'primary', status = 'active', updated_at = CURRENT_TIMESTAMP 
             WHERE staff_id = $1 AND store_id = $2`,
            [id, resolvedStoreId]
          );
        } else {
          // Insert new assignment
          await pool.query(
            `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
             VALUES ($1, $2, 'primary', 'active')`,
            [id, resolvedStoreId]
          );
        }
      }
    }
    
    res.json({ id, success: true });
  } catch (error: any) {
    console.error('Error updating staff:', error);
    console.error('[Staff Update] Error details - code:', error?.code, 'constraint:', error?.constraint, 'detail:', error?.detail, 'message:', error?.message);
    res.status(500).json({ error: 'Failed to update staff' });
  }
});

// Add a secondary/floating store assignment (does NOT deactivate existing assignments)
app.post('/api/staff/:id/store-assignments', async (req, res) => {
  try {
    const { id } = req.params;
    const { storeId, assignmentType, businessId } = req.body;

    if (!id || !isValidUUID(id)) {
      return sendBadRequest(res, 'Invalid staff ID format');
    }
    if (!storeId || !isValidUUID(storeId)) {
      return sendBadRequest(res, 'storeId is required and must be a valid UUID');
    }
    if (!businessId || !isValidUUID(businessId)) {
      return sendBadRequest(res, 'businessId is required');
    }

    const validTypes = ['primary', 'secondary', 'floating', 'temporary'];
    const type = validTypes.includes(assignmentType) ? assignmentType : 'secondary';

    // Verify staff belongs to business
    const staffCheck = await pool.query(
      'SELECT staff_id FROM staff WHERE staff_id = $1 AND business_id = $2 AND is_deleted = false',
      [id, businessId]
    );
    if (staffCheck.rows.length === 0) {
      return sendNotFound(res, 'Staff');
    }

    // Verify store belongs to same business
    const storeCheck = await pool.query(
      'SELECT store_id, store_name FROM stores WHERE store_id = $1 AND business_id = $2 AND is_deleted = false',
      [storeId, businessId]
    );
    if (storeCheck.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    // Insert assignment (upsert on conflict)
    const result = await pool.query(`
      INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, is_primary, status, effective_from)
      VALUES ($1, $2, $3, $4, 'active', CURRENT_DATE)
      ON CONFLICT (staff_id, store_id, effective_from)
      DO UPDATE SET assignment_type = $3, status = 'active', updated_at = NOW()
      RETURNING assignment_id, staff_id, store_id, assignment_type, is_primary
    `, [id, storeId, type, type === 'primary']);

    sendCreated(res, {
      ...result.rows[0],
      storeName: storeCheck.rows[0].store_name
    }, `Staff assigned to ${storeCheck.rows[0].store_name} as ${type}`);
  } catch (error) {
    console.error('Error adding store assignment:', error);
    sendInternalError(res, 'Failed to add store assignment');
  }
});

// Remove a store assignment
app.delete('/api/staff/:id/store-assignments/:storeId', async (req, res) => {
  try {
    const { id, storeId } = req.params;

    if (!id || !isValidUUID(id) || !storeId || !isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid ID format');
    }

    // Don't allow removing the last active assignment
    const countResult = await pool.query(
      "SELECT COUNT(*) as cnt FROM staff_store_assignments WHERE staff_id = $1 AND status = 'active'",
      [id]
    );
    if (parseInt(countResult.rows[0].cnt) <= 1) {
      return sendBadRequest(res, 'Cannot remove the last store assignment. Staff must be assigned to at least one store.');
    }

    await pool.query(
      "UPDATE staff_store_assignments SET status = 'inactive', updated_at = NOW() WHERE staff_id = $1 AND store_id = $2 AND status = 'active'",
      [id, storeId]
    );

    sendSuccess(res, { staffId: id, storeId }, 'Store assignment removed');
  } catch (error) {
    console.error('Error removing store assignment:', error);
    sendInternalError(res, 'Failed to remove store assignment');
  }
});

app.put('/api/staff/:id/store-assignment', async (req, res) => {
  try {
    // Validate params
    const paramResult = staffStoreAssignmentParamSchema.safeParse(req.params);
    if (!paramResult.success) {
      return res.status(400).json({ success: false, error: 'Invalid staff ID format - must be a valid UUID' });
    }
    const { id } = paramResult.data;

    // Validate body
    const bodyResult = staffStoreAssignmentSchema.safeParse(req.body);
    if (!bodyResult.success) {
      return res.status(400).json({ success: false, error: 'Invalid store ID format - must be a valid UUID or null' });
    }
    const { storeId, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ success: false, error: 'businessId is required' });
    }

    // Verify staff belongs to business
    const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1 AND business_id = $2 AND is_deleted = false', [id, businessId]);
    if (staffCheck.rows.length === 0) {
      return res.status(403).json({ success: false, error: 'Staff not found or does not belong to this business' });
    }

    // If storeId provided, verify store belongs to same business
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2 AND is_deleted = false', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(403).json({ success: false, error: 'Store not found or does not belong to this business' });
      }
    }
    
    // First, deactivate all existing primary assignments for this staff
    await pool.query(
      `UPDATE staff_store_assignments SET status = 'inactive' WHERE staff_id = $1`,
      [id]
    );
    
    // Also update primary_store_id in staff table
    await pool.query(
      `UPDATE staff SET primary_store_id = $1 WHERE staff_id = $2`,
      [storeId || null, id]
    );
    
    if (storeId) {
      // Create or update the assignment
      await pool.query(
        `INSERT INTO staff_store_assignments (staff_id, store_id, assignment_type, status)
         VALUES ($1, $2, 'primary', 'active')
         ON CONFLICT (staff_id, store_id) DO UPDATE SET assignment_type = 'primary', status = 'active'`,
        [id, storeId]
      );
    }

    // Option A: Auto clock-out from old store + re-clock-in at new store on transfer
    if (storeId) {
      const activeClock = await pool.query(
        `SELECT clock_id, store_id, clock_in_time FROM employee_clock_records
         WHERE staff_id = $1 AND status = 'clocked_in' AND clock_out_time IS NULL AND is_deleted = false
         ORDER BY clock_in_time DESC LIMIT 1`,
        [id]
      );

      if (activeClock.rows.length > 0 && activeClock.rows[0].store_id !== storeId) {
        const oldClock = activeClock.rows[0];
        const now = new Date();

        // Clock out from old store
        const hoursWorked = (now.getTime() - new Date(oldClock.clock_in_time).getTime()) / (1000 * 60 * 60);
        await pool.query(
          `UPDATE employee_clock_records
           SET clock_out_time = $1, status = 'clocked_out', actual_hours = $2,
               clock_out_notes = 'Auto: transferred to another store', updated_at = $1
           WHERE clock_id = $3`,
          [now, Math.max(0, hoursWorked), oldClock.clock_id]
        );

        // End tracking session
        await pool.query(
          `UPDATE employee_tracking_sessions SET status = 'ended', ended_at = NOW(), end_reason = 'store_transfer', updated_at = NOW()
           WHERE staff_id = $1 AND status = 'active'`,
          [id]
        );

        // Clock in at new store
        const bizDate = await timezoneService.getBusinessDateAndNow(storeId);
        const sessionOpRes = await pool.query(
          `SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND status = 'opened' AND opened_at IS NOT NULL AND closed_at IS NULL ORDER BY operation_date DESC LIMIT 1`,
          [storeId]
        );
        const sessionOpDate = sessionOpRes.rows[0]?.operation_date || bizDate.today;

        await pool.query(
          `INSERT INTO employee_clock_records (staff_id, store_id, current_working_store_id, business_id, clock_date, clock_in_time, clock_in_method, clock_in_notes, status, session_operation_date)
           VALUES ($1, $2, $2, $3, $4, $5, 'transfer', 'Auto: transferred from another store', 'clocked_in', $6)
           ON CONFLICT (staff_id, clock_date, store_id) DO UPDATE SET
             clock_in_time = $5, current_working_store_id = $2, status = 'clocked_in',
             clock_out_time = NULL, actual_hours = NULL, session_operation_date = $6,
             clock_in_notes = 'Auto: transferred from another store'`,
          [id, storeId, businessId, bizDate.today, now, sessionOpDate]
        );

        console.log(`Staff ${id} auto-transferred: clocked out from ${oldClock.store_id}, clocked in at ${storeId}`);
      } else if (activeClock.rows.length > 0) {
        // Same store — just update current_working_store_id
        await pool.query(
          `UPDATE employee_clock_records SET current_working_store_id = $1, updated_at = NOW()
           WHERE clock_id = $2`,
          [storeId, activeClock.rows[0].clock_id]
        );
      }
    } else {
      // No new store — just update current_working_store_id to null
      await pool.query(
        `UPDATE employee_clock_records SET current_working_store_id = NULL, updated_at = NOW()
         WHERE staff_id = $1 AND status = 'clocked_in' AND clock_out_time IS NULL`,
        [id]
      );
    }

    // Update active tracking session to new store
    await pool.query(
      `UPDATE employee_tracking_sessions
       SET store_id = $1
       WHERE staff_id = $2 AND status = 'active'`,
      [storeId || null, id]
    );

    // Move pending cash requests to new store so they appear under the correct store
    if (storeId) {
      await pool.query(
        `UPDATE cash_requests SET store_id = $1
         WHERE requester_id = $2 AND UPPER(status) = 'PENDING'`,
        [storeId, id]
      );
    }

    // Bump session version so the affected user's frontend picks up the change
    try {
      const userResult = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1', [id]);
      if (userResult.rows[0]) await bumpSessionVersion(userResult.rows[0].user_id);
    } catch {}

    res.json({ success: true, data: { staffId: id, storeId: storeId || null }, message: 'Store assignment updated successfully' });
  } catch (error) {
    console.error('Error updating staff store assignment:', error);
    res.status(500).json({ success: false, error: 'Failed to update store assignment' });
  }
});

app.delete('/api/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify staff belongs to business
    const staffCheck = await pool.query('SELECT staff_id FROM staff WHERE staff_id = $1 AND business_id = $2', [id, businessId]);
    if (staffCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Staff not found or does not belong to this business' });
    }

    // Soft delete staff
    await pool.query(`UPDATE staff SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, status = 'terminated' WHERE staff_id = $1`, [id]);

    // Clock out if still clocked in
    await pool.query(`
      UPDATE employee_clock_records SET clock_out_time = NOW(), status = 'clocked_out',
        clock_out_notes = 'Auto: staff terminated/deleted', actual_hours = EXTRACT(EPOCH FROM (NOW() - clock_in_time)) / 3600
      WHERE staff_id = $1 AND status = 'clocked_in' AND clock_out_time IS NULL
    `, [id]);

    // End tracking sessions
    await pool.query(`UPDATE employee_tracking_sessions SET status = 'ended', ended_at = NOW(), end_reason = 'terminated' WHERE staff_id = $1 AND status = 'active'`, [id]);

    // Deactivate store assignments
    await pool.query(`UPDATE staff_store_assignments SET status = 'inactive' WHERE staff_id = $1`, [id]);

    // Deactivate user account
    const staffUser = await pool.query('SELECT user_id FROM staff WHERE staff_id = $1', [id]);
    if (staffUser.rows[0]?.user_id) {
      await pool.query(`UPDATE users SET status = 'inactive' WHERE user_id = $1`, [staffUser.rows[0].user_id]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting staff:', error);
    res.status(500).json({ error: 'Failed to delete staff' });
  }
});

app.get('/api/services', async (req, res) => {
  try {
    let { storeId, businessId } = req.query;

    // Validate storeId is a UUID - if not, try to look it up by legacy_id or ignore it
    const isValidUUID = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    if (storeId && typeof storeId === 'string' && !isValidUUID(storeId)) {
      // storeId looks like a legacy code, try to look up the actual UUID
      try {
        const storeResult = await pool.query(
          'SELECT store_id FROM stores WHERE legacy_id = $1 LIMIT 1',
          [storeId]
        );
        if (storeResult.rows.length > 0) {
          storeId = storeResult.rows[0].store_id;
        } else {
          // Legacy code not found, ignore storeId and filter by businessId only
          storeId = undefined;
        }
      } catch {
        storeId = undefined;
      }
    }

    // If storeId provided, check if store has specific services configured
    if (storeId) {
      const storeServicesCheck = await pool.query(
        'SELECT COUNT(*) FROM store_services WHERE store_id = $1 AND is_available = TRUE',
        [storeId]
      );

      // If store has services configured, return only those
      if (parseInt(storeServicesCheck.rows[0].count) > 0) {
        const result = await pool.query(`
          SELECT s.service_id as id, s.service_code as code, s.service_name as name,
                 s.service_description as description, s.duration_minutes as duration,
                 COALESCE(ss.custom_price, s.base_price) as price,
                 s.member_price as "memberPrice", s.status,
                 sc.category_name as category, sc.category_code as "categoryCode"
          FROM services s
          JOIN service_categories sc ON s.category_id = sc.category_id
          JOIN store_services ss ON s.service_id = ss.service_id
          WHERE s.status = 'active'
            AND s.is_reviewed = TRUE
            AND ss.store_id = $1
            AND ss.is_available = TRUE
          ORDER BY ss.display_order, sc.display_order, s.service_name
        `, [storeId]);

        return res.json(result.rows.map(row => ({
          ...row,
          price: parseFloat(row.price),
          memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null
        })));
      }
    }

    // Build query with optional businessId filter
    const params: any[] = [];
    const conditions: string[] = ['s.status = \'active\'', 's.is_reviewed = TRUE'];

    if (businessId) {
      params.push(businessId);
      conditions.push(`s.business_id = $${params.length}`);
    }

    const result = await pool.query(`
      SELECT s.service_id as id, s.service_code as code, s.service_name as name,
             s.service_description as description, s.duration_minutes as duration,
             s.base_price as price, s.member_price as "memberPrice", s.status,
             sc.category_name as category, sc.category_code as "categoryCode"
      FROM services s
      JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY sc.display_order, s.service_name
    `, params);
    res.json(result.rows.map(row => ({
      ...row,
      price: parseFloat(row.price),
      memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null
    })));
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ error: 'Failed to fetch services' });
  }
});

// Get staff/barbers for a specific store (public endpoint for booking)
// Staff salary summary for a store (used by Salary expense auto-fill)
app.get('/api/stores/:storeId/staff-salary-summary', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { businessId, month } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    // Resolve fiscal period boundaries
    const now = new Date();
    const config = await fiscalPeriodService.getConfig(businessId as string);
    let monthStart: string, monthEnd: string, y: number, m: number;
    if (month && /^\d{4}-\d{2}$/.test(month as string)) {
      // Caller passed YYYY-MM: resolve to fiscal period containing the 15th of that month
      const [yr, mo] = (month as string).split('-').map(Number);
      const midMonth = new Date(yr, mo - 1, 15);
      const period = fiscalPeriodService.getPeriodForDate(config, midMonth);
      monthStart = period.start;
      monthEnd = period.end;
      y = yr;
      m = mo;
    } else {
      // Default: current fiscal period
      const period = fiscalPeriodService.getPeriodForDate(config, now);
      monthStart = period.start;
      monthEnd = period.end;
      const sd = new Date(period.start);
      y = sd.getFullYear();
      m = sd.getMonth() + 1;
    }

    const result = await pool.query(`
      SELECT
        s.staff_id,
        COALESCE(u.display_name, s.full_name, 'Staff') AS name,
        s.pay_type,
        COALESCE(s.base_salary, 0) AS base_salary,
        COALESCE(s.daily_rate, 0) AS daily_rate,
        s.hire_date,
        COALESCE(s.commission_percentage, 0) AS commission_percentage,
        s.commission_enabled,
        s.commission_target,
        COALESCE(s.commission_rate_above_target, 0) AS commission_rate_above_target,
        COALESCE(s.commission_rate_below_target, 0) AS commission_rate_below_target,
        COALESCE((
          SELECT SUM(ce.commission_amount)
          FROM commission_entries ce
          WHERE ce.staff_id = s.staff_id
            AND ce.store_id = $1
            AND ce.entry_date BETWEEN $3::date AND $4::date
            AND ce.status IN ('pending', 'approved', 'paid')
            AND ce.is_deleted = false
        ), 0) AS commission_total,
        COALESCE((
          SELECT SUM(sh.total_amount)
          FROM service_history sh
          WHERE sh.employee_id = s.staff_id
            AND sh.business_date BETWEEN $3::date AND $4::date
            AND sh.is_deleted = false
            AND sh.status = 'completed'
        ), 0) AS service_revenue,
        COALESCE((
          SELECT SUM(sh.tip_amount)
          FROM service_history sh
          WHERE sh.employee_id = s.staff_id
            AND sh.business_date BETWEEN $3::date AND $4::date
            AND sh.is_deleted = false
            AND sh.status = 'completed'
            AND sh.tip_amount > 0
        ), 0) AS tip_total,
        COALESCE((SELECT eb.advance_balance FROM employee_balances eb WHERE eb.staff_id = s.staff_id), 0) AS advance_balance
      FROM staff s
      LEFT JOIN users u ON s.user_id = u.user_id
      JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id
      WHERE ssa.store_id = $1
        AND ssa.status = 'active'
        AND s.business_id = $2
        AND s.is_deleted = false
      ORDER BY COALESCE(u.display_name, s.full_name)
    `, [storeId, businessId, monthStart, monthEnd]);

    // Fetch salary settings
    const settingsResult = await pool.query(
      'SELECT allowed_leaves_per_month, leave_calculation_basis, salary_pay_day FROM salary_settings WHERE business_id = $1',
      [businessId]
    );
    const salarySettings = {
      allowedLeaves: settingsResult.rows[0]?.allowed_leaves_per_month ?? 1,
      calculationBasis: settingsResult.rows[0]?.leave_calculation_basis ?? 30,
      payDay: settingsResult.rows[0]?.salary_pay_day ?? 8,
    };

    // Fetch attendance: days with clock-in records per staff
    const clockResult = await pool.query(`
      SELECT ecr.staff_id, COUNT(DISTINCT DATE(ecr.clock_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')) as days_present
      FROM employee_clock_records ecr
      JOIN staff_store_assignments ssa ON ecr.staff_id = ssa.staff_id AND ssa.store_id = $1 AND ssa.status = 'active'
      WHERE ecr.is_deleted = false
        AND DATE(ecr.clock_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') BETWEEN $2::date AND $3::date
      GROUP BY ecr.staff_id
    `, [storeId, monthStart, monthEnd]);
    const clockDays: Record<string, number> = {};
    clockResult.rows.forEach(r => { clockDays[r.staff_id] = parseInt(r.days_present) || 0; });

    // Fallback: days with service sessions per staff (for those who forgot to clock in)
    const sessionDaysResult = await pool.query(`
      SELECT sh.employee_id as staff_id, COUNT(DISTINCT DATE(sh.business_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')) as days_active
      FROM service_history sh
      WHERE sh.store_id = $1 AND sh.is_deleted = false AND sh.status = 'completed'
        AND DATE(sh.business_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') BETWEEN $2::date AND $3::date
      GROUP BY sh.employee_id
    `, [storeId, monthStart, monthEnd]);
    const sessionDays: Record<string, number> = {};
    sessionDaysResult.rows.forEach(r => { sessionDays[r.staff_id] = parseInt(r.days_active) || 0; });

    // Fetch approved leave days per staff (these count as sanctioned absence, not deductible)
    const leaveDaysResult = await pool.query(`
      SELECT lr.staff_id, COALESCE(SUM(lr.total_days), 0) as approved_leave_days
      FROM leave_requests lr
      WHERE lr.store_id = $1 AND lr.status = 'approved'
        AND lr.start_date <= $3::date AND lr.end_date >= $2::date
      GROUP BY lr.staff_id
    `, [storeId, monthStart, monthEnd]);
    const approvedLeaveDays: Record<string, number> = {};
    leaveDaysResult.rows.forEach(r => { approvedLeaveDays[r.staff_id] = parseFloat(r.approved_leave_days) || 0; });

    // Calculate total days in period (up to today for current period)
    const today = new Date();
    const periodEndDate = new Date(monthEnd);
    const effectiveEndDate = today < periodEndDate ? today : periodEndDate;
    const periodStartDate = new Date(monthStart);
    const totalDaysInMonth = Math.round((periodEndDate.getTime() - periodStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Fetch advances using fiscal period advance window
    const currentPeriod = { start: monthStart, end: monthEnd, label: '' };
    const advWindow = fiscalPeriodService.getAdvanceWindow(config, currentPeriod);
    const advancesResult = await pool.query(`
      SELECT cr.requester_id, cr.amount, cr.reason,
             to_timestamp(cr.processed_at / 1000) as processed_date
      FROM cash_requests cr
      WHERE cr.store_id = $1 AND cr.status = 'APPROVED'
        AND cr.is_deleted = false
        AND to_timestamp(cr.processed_at / 1000)::date BETWEEN $2::date AND $3::date
      ORDER BY cr.processed_at ASC
    `, [storeId, advWindow.start, advWindow.end]);

    // Group advances by staff (requester_id is the staff_id)
    const advancesByStaff: Record<string, Array<{ amount: number; reason: string; date: string }>> = {};
    for (const adv of advancesResult.rows) {
      const sid = adv.requester_id;
      if (!advancesByStaff[sid]) advancesByStaff[sid] = [];
      advancesByStaff[sid].push({
        amount: parseFloat(adv.amount),
        reason: adv.reason || '',
        date: adv.processed_date ? new Date(adv.processed_date).toISOString() : ''
      });
    }

    const data = result.rows.map(r => {
      const baseSalary = parseFloat(r.base_salary) || 0;
      const commissionPct = parseFloat(r.commission_percentage) || 0;
      const commissionEnabled = r.commission_enabled === true;
      const serviceRevenue = parseFloat(r.service_revenue) || 0;
      const tipTotal = parseFloat(r.tip_total) || 0;
      const commFromEntries = parseFloat(r.commission_total) || 0;
      const commissionTarget = parseFloat(r.commission_target) || 0;
      const rateAbove = parseFloat(r.commission_rate_above_target) || 0;
      const rateBelow = parseFloat(r.commission_rate_below_target) || 0;

      // Use commission_entries if available, otherwise calculate
      let commissionTotal = 0;
      let commissionMode = 'off';
      if (commFromEntries > 0) {
        commissionTotal = commFromEntries;
        commissionMode = commissionTarget > 0 ? 'target' : 'flat';
      } else if (commissionEnabled && commissionTarget > 0) {
        // Target-based: if revenue >= target, use above rate; else below rate
        const rate = serviceRevenue >= commissionTarget ? rateAbove : rateBelow;
        commissionTotal = Math.round(serviceRevenue * rate / 100);
        commissionMode = 'target';
      } else if (commissionEnabled && commissionPct > 0) {
        commissionTotal = Math.round(serviceRevenue * commissionPct / 100);
        commissionMode = 'flat';
      }
      const monthlyAdvances = advancesByStaff[r.staff_id] || [];
      const monthlyAdvanceTotal = monthlyAdvances.reduce((sum, a) => sum + a.amount, 0);

      // Attendance & leave calculation
      const daysFromClock = clockDays[r.staff_id] || 0;
      const daysFromSessions = sessionDays[r.staff_id] || 0;
      const daysPresent = Math.max(daysFromClock, daysFromSessions); // Use higher of the two
      const staffApprovedLeaves = approvedLeaveDays[r.staff_id] || 0;

      // Pro-rata for mid-month joins
      const hireDate = r.hire_date ? new Date(r.hire_date) : null;
      const monthStartDate = periodStartDate;
      const joinedMidMonth = hireDate && hireDate > monthStartDate && hireDate <= effectiveEndDate;
      const effectiveStartDate = joinedMidMonth ? hireDate : monthStartDate;
      const eligibleDays = Math.max(0, Math.floor((effectiveEndDate.getTime() - effectiveStartDate!.getTime()) / (1000 * 60 * 60 * 24)) + 1);

      // Approved leaves count as "present" — sanctioned absence, not deductible
      const effectiveDaysPresent = Math.min(eligibleDays, daysPresent + staffApprovedLeaves);
      const absentDays = Math.max(0, eligibleDays - effectiveDaysPresent);
      const deductibleLeaves = Math.max(0, absentDays - salarySettings.allowedLeaves);
      const perDayRate = Math.round(baseSalary / salarySettings.calculationBasis);
      const leaveDeduction = deductibleLeaves * perDayRate;

      // Pro-rata salary for mid-month joins
      const proRataDays = joinedMidMonth ? eligibleDays : null;
      const proRataSalary = joinedMidMonth ? Math.round(baseSalary / salarySettings.calculationBasis * eligibleDays) : baseSalary;
      const effectiveBaseSalary = joinedMidMonth ? proRataSalary : baseSalary;

      const gross = effectiveBaseSalary + commissionTotal + tipTotal;
      const netPayout = gross - monthlyAdvanceTotal - leaveDeduction;

      return {
        staffId: r.staff_id,
        name: r.name,
        payType: r.pay_type,
        baseSalary,
        effectiveBaseSalary,
        dailyRate: parseFloat(r.daily_rate) || 0,
        commissionEnabled,
        commissionMode,
        commissionPercentage: commissionPct,
        commissionTarget,
        commissionRateAbove: rateAbove,
        commissionRateBelow: rateBelow,
        serviceRevenue,
        commissionTotal,
        tipTotal,
        advanceBalance: parseFloat(r.advance_balance) || 0,
        monthlyAdvances,
        monthlyAdvanceTotal,
        // Attendance
        daysPresent,
        approvedLeaves: staffApprovedLeaves,
        eligibleDays,
        absentDays,
        allowedLeaves: salarySettings.allowedLeaves,
        deductibleLeaves,
        perDayRate,
        leaveDeduction,
        // Pro-rata
        joinedMidMonth: !!joinedMidMonth,
        proRataDays,
        hireDate: r.hire_date || null,
        // Totals
        gross,
        totalPayout: gross,
        netPayout,
        // Settings
        salarySettings,
      };
    });

    sendSuccess(res, data);
  } catch (error) {
    console.error('Error fetching staff salary summary:', error);
    sendInternalError(res, 'Failed to fetch staff salary summary');
  }
});

app.get('/api/stores/:storeId/staff', async (req, res) => {
  try {
    const { storeId } = req.params;

    // Get staff assigned to the store via staff_store_assignments
    const result = await pool.query(`
      SELECT
        s.staff_id as "staffId",
        s.staff_id as "id",
        COALESCE(u.display_name, u.first_name || ' ' || u.last_name) as "name",
        u.display_name as "displayName",
        u.profile_photo_url as "avatar",
        u.profile_photo_url as "profileImage",
        s.designation,
        s.skill_level as "skillLevel",
        s.rating,
        s.total_reviews as "totalReviews"
      FROM staff s
      JOIN staff_store_assignments ssa ON s.staff_id = ssa.staff_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE ssa.store_id = $1
        AND ssa.status = 'active'
        AND s.status = 'active'
        AND s.is_deleted = false
        AND (s.designation ILIKE '%barber%' OR s.designation ILIKE '%stylist%' OR s.designation ILIKE '%head%')
      ORDER BY s.rating DESC NULLS LAST, u.display_name
    `, [storeId]);

    // If no staff found via assignments, try primary_store_id
    if (result.rows.length === 0) {
      const fallbackResult = await pool.query(`
        SELECT
          s.staff_id as "staffId",
          s.staff_id as "id",
          COALESCE(u.display_name, u.first_name || ' ' || u.last_name) as "name",
          u.display_name as "displayName",
          u.profile_photo_url as "avatar",
          u.profile_photo_url as "profileImage",
          s.designation,
          s.skill_level as "skillLevel",
          s.rating,
          s.total_reviews as "totalReviews"
        FROM staff s
        LEFT JOIN users u ON s.user_id = u.user_id
        WHERE s.primary_store_id = $1
          AND s.status = 'active'
          AND s.is_deleted = false
        ORDER BY s.rating DESC NULLS LAST, u.display_name
      `, [storeId]);

      return res.json({ data: fallbackResult.rows });
    }

    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching store staff:', error);
    res.status(500).json({ error: 'Failed to fetch staff' });
  }
});

// Get services for a specific store with enabled/disabled status
app.get('/api/stores/:storeId/services', async (req, res) => {
  try {
    const { storeId } = req.params;

    // Get all services with their store-specific status
    const result = await pool.query(`
      SELECT s.service_id as id, s.service_code as code, s.service_name as name,
             s.service_description as description, s.duration_minutes as duration,
             s.base_price as price, s.member_price as "memberPrice", s.status,
             sc.category_name as category, sc.category_code as "categoryCode",
             COALESCE(ss.is_available, FALSE) as "isEnabled",
             ss.custom_price as "customPrice"
      FROM services s
      JOIN service_categories sc ON s.category_id = sc.category_id
      LEFT JOIN store_services ss ON s.service_id = ss.service_id AND ss.store_id = $1
      WHERE s.status = 'active'
        AND s.is_reviewed = TRUE
      ORDER BY sc.display_order, s.service_name
    `, [storeId]);

    res.json(result.rows.map(row => ({
      ...row,
      price: parseFloat(row.price),
      memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null,
      customPrice: row.customPrice ? parseFloat(row.customPrice) : null
    })));
  } catch (error) {
    console.error('Error fetching store services:', error);
    res.status(500).json({ error: 'Failed to fetch store services' });
  }
});

// Get store products with inventory
app.get('/api/stores/:storeId/products', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { businessId } = req.query;

    // Validate storeId is UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!storeId || !uuidRegex.test(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID format' });
    }

    // Business ID is required for tenant isolation
    if (!businessId || typeof businessId !== 'string') {
      return res.status(400).json({ error: 'Business ID is required' });
    }

    // Verify store belongs to the business
    const storeCheck = await pool.query(`
      SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2
    `, [storeId, businessId]);

    if (storeCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Store not found or access denied' });
    }

    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'products'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      return res.json({ products: [], inventory: [] });
    }

    // Always filter by businessId for tenant isolation
    const productsQuery = `
      SELECT product_id as id, sku, name, brand,
             selling_price as "sellingPrice", cost_price as "costPrice",
             unit, is_active as status
      FROM products
      WHERE is_active = TRUE AND business_id = $1
      ORDER BY name
    `;

    const productsResult = await pool.query(productsQuery, [businessId]);

    const inventoryCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'product_inventory'
      )
    `);

    let inventoryRows: Array<{ productId: string; currentStock: string; reorderLevel: string; maxStockLevel: string }> = [];
    if (inventoryCheck.rows[0].exists) {
      const inventoryResult = await pool.query(`
        SELECT product_id as "productId", current_stock as "currentStock",
               reorder_level as "reorderLevel", max_stock_level as "maxStockLevel"
        FROM product_inventory
        WHERE store_id = $1
      `, [storeId]);
      inventoryRows = inventoryResult.rows;
    }

    res.json({
      products: productsResult.rows.map((row: any) => ({
        ...row,
        sellingPrice: parseFloat(row.sellingPrice || 0),
        costPrice: parseFloat(row.costPrice || 0)
      })),
      inventory: inventoryRows.map(row => ({
        productId: row.productId,
        currentStock: parseInt(row.currentStock || '0'),
        reorderLevel: parseInt(row.reorderLevel || '5'),
        maxStockLevel: parseInt(row.maxStockLevel || '100')
      }))
    });
  } catch (error) {
    console.error('Error fetching store products:', error);
    res.status(500).json({ error: 'Failed to fetch store products' });
  }
});

// Update store product stock
app.put('/api/stores/:storeId/products/:productId/stock', async (req, res) => {
  try {
    const { storeId, productId } = req.params;
    const { quantity, businessId } = req.body;

    // Validate UUID formats
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!storeId || !uuidRegex.test(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID format' });
    }
    if (!productId || !uuidRegex.test(productId)) {
      return res.status(400).json({ error: 'Invalid product ID format' });
    }

    // Business ID is required for tenant isolation
    if (!businessId || typeof businessId !== 'string') {
      return res.status(400).json({ error: 'Business ID is required' });
    }

    // Validate quantity is a non-negative integer
    const parsedQuantity = parseInt(quantity);
    if (isNaN(parsedQuantity) || parsedQuantity < 0) {
      return res.status(400).json({ error: 'Quantity must be a non-negative integer' });
    }

    // Verify store belongs to the business
    const storeCheck = await pool.query(`
      SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2
    `, [storeId, businessId]);

    if (storeCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Store not found or access denied' });
    }

    // Verify product belongs to the business
    const productCheck = await pool.query(`
      SELECT product_id FROM products WHERE product_id = $1 AND business_id = $2
    `, [productId, businessId]);

    if (productCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Product not found or access denied' });
    }

    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'product_inventory'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      return res.status(400).json({ error: 'Product inventory table does not exist' });
    }

    const existingResult = await pool.query(`
      SELECT inventory_id FROM product_inventory
      WHERE product_id = $1 AND store_id = $2
    `, [productId, storeId]);

    if (existingResult.rows.length > 0) {
      await pool.query(`
        UPDATE product_inventory
        SET current_stock = $1, updated_at = NOW()
        WHERE product_id = $2 AND store_id = $3
      `, [parsedQuantity, productId, storeId]);
    } else {
      await pool.query(`
        INSERT INTO product_inventory (product_id, store_id, current_stock, reorder_level, max_stock_level)
        VALUES ($1, $2, $3, 5, 100)
      `, [productId, storeId, parsedQuantity]);
    }

    res.json({ success: true, message: 'Stock updated successfully' });
  } catch (error) {
    console.error('Error updating product stock:', error);
    res.status(500).json({ error: 'Failed to update product stock' });
  }
});

// ============================================================================
// SERVICE CATALOG MANAGEMENT (Owner Only)
// ============================================================================

// Get all service categories
app.get('/api/services/categories', async (req, res) => {
  try {
    const { businessId } = req.query;

    // Check if service_categories table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'service_categories'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      // Return default categories if table doesn't exist
      return res.json([
        { id: null, code: 'HAIR', name: 'Hair' },
        { id: null, code: 'COLOR', name: 'Color' },
        { id: null, code: 'NAILS', name: 'Nails' },
        { id: null, code: 'SKIN', name: 'Skin & Facial' },
        { id: null, code: 'MASSAGE', name: 'Massage' },
        { id: null, code: 'GROOMING', name: 'Grooming' },
        { id: null, code: 'BRIDAL', name: 'Bridal' },
        { id: null, code: 'OTHER', name: 'Other' }
      ]);
    }

    let query = `
      SELECT category_id as id, category_code as code, category_name as name,
             category_description as description, display_order as "displayOrder"
      FROM service_categories
      WHERE is_active = TRUE
    `;
    const params: any[] = [];

    if (businessId) {
      params.push(businessId);
      // Return global categories (NULL business_id) OR business-specific categories
      query += ` AND (business_id IS NULL OR business_id = $${params.length})`;
    }

    query += ` ORDER BY display_order, category_name`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Create a new service category
app.post('/api/services/categories', async (req, res) => {
  try {
    const { name, code, description, displayOrder, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    if (!name || !code) {
      return res.status(400).json({ error: 'name and code are required' });
    }

    // Check if category code already exists for this business
    const existingCheck = await pool.query(
      'SELECT category_id FROM service_categories WHERE category_code = $1 AND business_id = $2',
      [code.toUpperCase(), businessId]
    );

    if (existingCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Category code already exists for this business' });
    }

    const result = await pool.query(`
      INSERT INTO service_categories (category_id, business_id, category_code, category_name, category_description, display_order, is_active, created_at, updated_at)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING category_id as id, category_code as code, category_name as name, category_description as description, display_order as "displayOrder"
    `, [businessId, code.toUpperCase(), name, description || null, displayOrder || 0]);

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update a service category
app.put('/api/services/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, code, description, displayOrder, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify category belongs to this business
    const categoryCheck = await pool.query(
      'SELECT category_id FROM service_categories WHERE category_id = $1 AND business_id = $2',
      [categoryId, businessId]
    );

    if (categoryCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Category not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE service_categories SET
        category_name = COALESCE($1, category_name),
        category_code = COALESCE($2, category_code),
        category_description = $3,
        display_order = COALESCE($4, display_order),
        updated_at = CURRENT_TIMESTAMP
      WHERE category_id = $5
      RETURNING category_id as id, category_code as code, category_name as name, category_description as description, display_order as "displayOrder"
    `, [name, code?.toUpperCase(), description, displayOrder, categoryId]);

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete a service category (soft delete by setting is_active = false)
app.delete('/api/services/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify category belongs to this business
    const categoryCheck = await pool.query(
      'SELECT category_id FROM service_categories WHERE category_id = $1 AND business_id = $2',
      [categoryId, businessId]
    );

    if (categoryCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Category not found or does not belong to this business' });
    }

    // Check if any services are using this category
    const servicesCheck = await pool.query(
      'SELECT service_id FROM services WHERE category_id = $1 AND is_deleted = FALSE',
      [categoryId]
    );

    if (servicesCheck.rows.length > 0) {
      return res.status(400).json({
        error: 'Cannot delete category with existing services. Please reassign or delete services first.',
        servicesCount: servicesCheck.rows.length
      });
    }

    await pool.query(`
      UPDATE service_categories SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE category_id = $1
    `, [categoryId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Get full service catalog (all services with categories)
app.get('/api/services/catalog', async (req, res) => {
  try {
    const { businessId } = req.query;

    // Check if service_categories table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'service_categories'
      )
    `);

    let result;
    const params: any[] = [];
    let businessFilter = '';

    if (businessId) {
      params.push(businessId);
      businessFilter = ` AND s.business_id = $${params.length}`;
    }

    if (tableCheck.rows[0].exists) {
      // With categories
      result = await pool.query(`
        SELECT s.service_id as id, s.service_code as code, s.service_name as name,
               s.service_description as description, s.duration_minutes as duration,
               s.base_price as price, s.member_price as "memberPrice", s.status,
               s.gender_applicable as "genderApplicable",
               s.sub_category as "subCategory",
               sc.category_id as "categoryId", sc.category_name as category,
               sc.category_code as "categoryCode",
               s.is_reviewed as "isReviewed"
        FROM services s
        LEFT JOIN service_categories sc ON s.category_id = sc.category_id
        WHERE s.is_deleted = FALSE${businessFilter}
        ORDER BY s.is_reviewed ASC, COALESCE(sc.display_order, 99), s.service_name
      `, params);
    } else {
      // Without categories table
      result = await pool.query(`
        SELECT s.service_id as id, s.service_code as code, s.service_name as name,
               s.service_description as description, s.duration_minutes as duration,
               s.base_price as price, s.member_price as "memberPrice", s.status,
               s.gender_applicable as "genderApplicable",
               NULL as "categoryId", 'Other' as category, 'OTHER' as "categoryCode"
        FROM services s
        WHERE s.is_deleted = FALSE${businessFilter}
        ORDER BY s.service_name
      `, params);
    }

    res.json(result.rows.map(row => ({
      ...row,
      price: parseFloat(row.price),
      memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null
    })));
  } catch (error) {
    console.error('Error fetching service catalog:', error);
    res.status(500).json({ error: 'Failed to fetch service catalog' });
  }
});

// Create a new service
app.post('/api/services', async (req, res) => {
  try {
    const { name: rawName, description, duration, price, memberPrice, categoryId, subCategory: rawSubCategory, genderApplicable, status, businessId } = req.body;

    // Title Case helper
    const toTitleCase = (str: string) =>
      str.toLowerCase().replace(/(?:^|\s|-)\S/g, (match) => match.toUpperCase());
    const name = rawName ? toTitleCase(String(rawName).trim()) : '';
    const subCategory = rawSubCategory ? toTitleCase(String(rawSubCategory).trim()) : rawSubCategory;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate businessId exists and is not suspended
    if (!await validateBusinessId(businessId, res)) return;

    // Check for duplicate service name within this business
    const duplicateCheck = await pool.query(
      `SELECT service_id FROM services WHERE LOWER(service_name) = LOWER($1) AND business_id = $2 AND is_deleted = FALSE`,
      [name, businessId]
    );
    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({ error: 'Service already exists' });
    }

    // Generate service code
    const codeResult = await pool.query(`
      SELECT COUNT(*) + 1 as num FROM services WHERE business_id = $1
    `, [businessId]);
    const serviceCode = `SVC-${String(codeResult.rows[0].num).padStart(3, '0')}`;

    const result = await pool.query(`
      INSERT INTO services (
        business_id, service_code, service_name, service_description,
        duration_minutes, base_price, member_price, category_id,
        sub_category, gender_applicable, status, is_reviewed
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, FALSE
      ) RETURNING service_id as id
    `, [businessId, serviceCode, name, description, duration, price, memberPrice || null, categoryId, subCategory || null, genderApplicable, status || 'active']);

    res.json({ success: true, id: result.rows[0].id, code: serviceCode });
  } catch (error) {
    console.error('Error creating service:', error);
    res.status(500).json({ error: 'Failed to create service' });
  }
});

// Update a service
app.put('/api/services/:serviceId', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { name: rawName, description, duration, price, memberPrice, categoryId, subCategory: rawSubCategory, genderApplicable, status, businessId } = req.body;

    // Title Case helper
    const toTitleCase = (str: string) =>
      str.toLowerCase().replace(/(?:^|\s|-)\S/g, (match) => match.toUpperCase());
    const name = rawName ? toTitleCase(String(rawName).trim()) : rawName;
    const subCategory = rawSubCategory ? toTitleCase(String(rawSubCategory).trim()) : rawSubCategory;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify service belongs to this business
    const serviceCheck = await pool.query(
      'SELECT service_id FROM services WHERE service_id = $1 AND business_id = $2',
      [serviceId, businessId]
    );

    if (serviceCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Service not found or does not belong to this business' });
    }

    await pool.query(`
      UPDATE services SET
        service_name = $1,
        service_description = $2,
        duration_minutes = $3,
        base_price = $4,
        member_price = $5,
        category_id = $6,
        sub_category = $7,
        gender_applicable = $8,
        status = $9,
        updated_at = CURRENT_TIMESTAMP
      WHERE service_id = $10
    `, [name, description, duration, price, memberPrice || null, categoryId, subCategory || null, genderApplicable, status, serviceId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating service:', error);
    res.status(500).json({ error: 'Failed to update service' });
  }
});

// Toggle service status
app.patch('/api/services/:serviceId/status', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { status, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify service belongs to this business
    const serviceCheck = await pool.query(
      'SELECT service_id FROM services WHERE service_id = $1 AND business_id = $2',
      [serviceId, businessId]
    );

    if (serviceCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Service not found or does not belong to this business' });
    }

    await pool.query(`
      UPDATE services SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE service_id = $2
    `, [status, serviceId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating service status:', error);
    res.status(500).json({ error: 'Failed to update service status' });
  }
});

// Delete a service (soft delete)
app.delete('/api/services/:serviceId', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify service belongs to this business
    const serviceCheck = await pool.query(
      'SELECT service_id FROM services WHERE service_id = $1 AND business_id = $2',
      [serviceId, businessId]
    );

    if (serviceCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Service not found or does not belong to this business' });
    }

    await pool.query(`
      UPDATE services SET is_deleted = TRUE, deleted_at = CURRENT_TIMESTAMP
      WHERE service_id = $1
    `, [serviceId]);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting service:', error);
    res.status(500).json({ error: 'Failed to delete service' });
  }
});

// Download Excel template for bulk service upload
app.get('/api/services/bulk-template', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Fetch categories for this business to show valid options
    let categories: { name: string; code: string }[] = [];
    try {
      const catResult = await pool.query(
        `SELECT category_name as name, category_code as code FROM service_categories
         WHERE (business_id = $1 OR business_id IS NULL) AND is_active = TRUE
         ORDER BY display_order`,
        [businessId]
      );
      categories = catResult.rows;
    } catch {
      categories = [
        { name: 'Hair', code: 'HAIR' }, { name: 'Grooming', code: 'GROOMING' },
        { name: 'Skin & Face', code: 'SKIN' }, { name: 'Other', code: 'OTHER' }
      ];
    }

    // Fetch business name for filename
    let businessName = 'business';
    try {
      const bizResult = await pool.query(
        'SELECT business_name FROM business_entities WHERE business_id = $1',
        [businessId]
      );
      if (bizResult.rows.length > 0) {
        businessName = bizResult.rows[0].business_name
          .replace(/[^a-zA-Z0-9 ]/g, '')
          .trim()
          .replace(/\s+/g, '_');
      }
    } catch { /* use default */ }

    const firstCat = categories[0]?.name || 'Hair';
    const secondCat = categories[1]?.name || 'Grooming';

    const wb = XLSX.utils.book_new();

    // Main "Services" sheet — 3 dummy example rows + blank rows
    const header = ['Service Code', 'Service Name', 'Category', 'Sub Category', 'Duration (mins)', 'Price', 'Member Price', 'Gender (All/Men/Women)', 'Description'];
    const dummyRows = [
      ['', 'Women\'s Haircut & Blow Dry', firstCat, 'Cutting', 45, 500, 400, 'Women', 'Stylish cut with blow dry finish'],
      ['', 'Men\'s Beard Trim', secondCat, 'Trimming', 20, 200, '', 'Men', 'Clean beard shaping and trim'],
      ['', 'Head Massage', firstCat, 'Massage', 30, 300, 250, 'All', 'Relaxing oil head massage'],
    ];
    const blankRows = Array.from({ length: 10 }, () => ['', '', '', '', '', '', '', '', '']);
    const wsData = [header, ...dummyRows, ...blankRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!cols'] = [
      { wch: 14 }, { wch: 30 }, { wch: 18 }, { wch: 18 },
      { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 22 }, { wch: 40 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Services');

    // "Categories" reference sheet
    const catHeader = ['Category Name (use exactly in Services sheet)'];
    const catData = [catHeader, ...categories.map(c => [c.name])];
    const catWs = XLSX.utils.aoa_to_sheet(catData);
    catWs['!cols'] = [{ wch: 45 }];
    XLSX.utils.book_append_sheet(wb, catWs, 'Valid Categories');

    // "Instructions" sheet
    const instructions = [
      ['Bulk Service Upload Instructions'],
      [''],
      ['1. The 3 example rows are just for reference — replace or delete them.'],
      ['2. Leave "Service Code" empty for new services (auto-generated on upload).'],
      ['3. "Service Name" and "Price" are required.'],
      ['4. "Category" must match one of the names in the "Valid Categories" sheet.'],
      ['5. "Gender" options: All, Men, Women (defaults to All if left blank).'],
      ['6. "Duration" is in minutes (defaults to 30 if left blank).'],
      ['7. "Member Price" is optional — leave blank or 0 to skip.'],
      ['8. Save as .xlsx and upload via the Services page.'],
      [''],
      ['💡 TIP: Use the Export button to download your existing services,'],
      ['   add new rows to that file, and upload — only new services will be added.'],
      [''],
      ['⚠ WARNING: Do not rename the "Services" sheet or change column headers.'],
    ];
    const instrWs = XLSX.utils.aoa_to_sheet(instructions);
    instrWs['!cols'] = [{ wch: 70 }];
    XLSX.utils.book_append_sheet(wb, instrWs, 'Instructions');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const templateFilename = `${businessName}_blank_template.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${templateFilename}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(Buffer.from(buf));
  } catch (error) {
    console.error('Error generating template:', error);
    res.status(500).json({ error: 'Failed to generate template' });
  }
});

// Export current services as Excel (users can add new rows and re-upload)
app.get('/api/services/export', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Fetch categories
    let categories: { name: string; code: string }[] = [];
    try {
      const catResult = await pool.query(
        `SELECT category_name as name, category_code as code FROM service_categories
         WHERE (business_id = $1 OR business_id IS NULL) AND is_active = TRUE
         ORDER BY display_order`,
        [businessId]
      );
      categories = catResult.rows;
    } catch { /* fallback empty */ }

    // Fetch business name
    let businessName = 'business';
    try {
      const bizResult = await pool.query(
        'SELECT business_name FROM business_entities WHERE business_id = $1',
        [businessId]
      );
      if (bizResult.rows.length > 0) {
        businessName = bizResult.rows[0].business_name
          .replace(/[^a-zA-Z0-9 ]/g, '')
          .trim()
          .replace(/\s+/g, '_');
      }
    } catch { /* use default */ }

    // Fetch all active services
    const genderDisplayMap: Record<string, string> = { 'unisex': 'All', 'male': 'Men', 'female': 'Women' };
    const svcResult = await pool.query(`
      SELECT s.service_code, s.service_name, sc.category_name, s.sub_category,
             s.duration_minutes, s.base_price, s.member_price, s.gender_applicable,
             s.service_description
      FROM services s
      LEFT JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE s.business_id = $1 AND s.is_deleted = FALSE AND s.status = 'active'
      ORDER BY COALESCE(sc.display_order, 99), s.service_name
    `, [businessId]);
    const existingRows = svcResult.rows.map((r: any) => [
      r.service_code || '',
      r.service_name || '',
      r.category_name || '',
      r.sub_category || '',
      r.duration_minutes || 30,
      parseFloat(r.base_price) || 0,
      r.member_price ? parseFloat(r.member_price) : '',
      genderDisplayMap[r.gender_applicable] || 'All',
      r.service_description || ''
    ]);

    const wb = XLSX.utils.book_new();

    const header = ['Service Code', 'Service Name', 'Category', 'Sub Category', 'Duration (mins)', 'Price', 'Member Price', 'Gender (All/Men/Women)', 'Description'];
    // Existing services + 10 blank rows for new entries
    const blankRows = Array.from({ length: 10 }, () => ['', '', '', '', '', '', '', '', '']);
    const wsData = [header, ...existingRows, ...blankRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!cols'] = [
      { wch: 14 }, { wch: 30 }, { wch: 18 }, { wch: 18 },
      { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 22 }, { wch: 40 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Services');

    // Categories reference
    const catWs = XLSX.utils.aoa_to_sheet([['Category Name (use exactly in Services sheet)'], ...categories.map(c => [c.name])]);
    catWs['!cols'] = [{ wch: 45 }];
    XLSX.utils.book_append_sheet(wb, catWs, 'Valid Categories');

    // Instructions
    const instructions = [
      ['Exported Services — Add & Re-upload'],
      [''],
      ['1. Rows with a Service Code (e.g. SVC-001) are your existing services.'],
      ['2. Existing rows will be SKIPPED on upload — the system only adds new ones.'],
      ['3. To add new services, fill in the blank rows below (leave Service Code empty).'],
      ['4. "Service Name" and "Price" are required for new entries.'],
      ['5. "Category" must match a name from the "Valid Categories" sheet.'],
      ['6. Save as .xlsx and upload via the Services page.'],
      [''],
      ['⚠ WARNING: Do not rename the "Services" sheet or change column headers.'],
    ];
    const instrWs = XLSX.utils.aoa_to_sheet(instructions);
    instrWs['!cols'] = [{ wch: 70 }];
    XLSX.utils.book_append_sheet(wb, instrWs, 'Instructions');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const exportFilename = `${businessName}_services_export.xlsx`;
    res.setHeader('Content-Disposition', `attachment; filename="${exportFilename}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(Buffer.from(buf));
  } catch (error) {
    console.error('Error exporting services:', error);
    res.status(500).json({ error: 'Failed to export services' });
  }
});

// Bulk upload services from Excel
app.post('/api/services/bulk-upload', uploadSpreadsheet.single('file'), async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }
    if (!await validateBusinessId(businessId, res)) return;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const isCSV = req.file.originalname?.toLowerCase().endsWith('.csv');
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });

    // --- Tamper check: Sheet name ---
    // For CSV files XLSX assigns a default sheet name (e.g. "Sheet1"), so skip the sheet-name check.
    const firstSheetName = wb.SheetNames[0]?.trim();
    if (!isCSV && firstSheetName?.toLowerCase() !== 'services') {
      console.warn(`Bulk upload rejected: first sheet name is "${firstSheetName}" (expected "Services")`);
      return res.status(400).json({
        error: `Invalid template — the first sheet is named "${firstSheetName}" but must be "Services". Please download a fresh template.`,
        tampered: true
      });
    }

    // For CSV or renamed-but-matching sheets, use the actual first sheet
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) {
      return res.status(400).json({ error: 'Empty spreadsheet', tampered: true });
    }

    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });
    if (rows.length < 2) {
      return res.status(400).json({ error: 'No data rows found (only header row detected)' });
    }

    // --- Tamper check: Column headers ---
    const expectedHeaders = ['Service Code', 'Service Name', 'Category', 'Sub Category', 'Duration (mins)', 'Price', 'Member Price', 'Gender (All/Men/Women)', 'Description'];
    const actualHeaders = (rows[0] || []).map((h: any) => String(h || '').trim());
    const headersMatch = expectedHeaders.every((h, idx) => actualHeaders[idx]?.toLowerCase() === h.toLowerCase());
    if (!headersMatch) {
      return res.status(400).json({
        error: 'Invalid template — column headers have been modified. Please download a fresh template.',
        tampered: true
      });
    }

    // Fetch valid categories
    let categoryMap: Record<string, string> = {};
    try {
      const catResult = await pool.query(
        `SELECT category_id, category_name FROM service_categories
         WHERE (business_id = $1 OR business_id IS NULL) AND is_active = TRUE`,
        [businessId]
      );
      catResult.rows.forEach((r: any) => {
        categoryMap[r.category_name.toLowerCase()] = r.category_id;
      });
    } catch {
      // If categories table doesn't exist, skip category assignment
    }

    // Get current service count for code generation
    const countResult = await pool.query(
      'SELECT COUNT(*) as num FROM services WHERE business_id = $1',
      [businessId]
    );
    let serviceNum = parseInt(countResult.rows[0].num) + 1;

    // Fetch existing services by code AND name+gender+category for delta detection
    const existingResult = await pool.query(
      `SELECT service_code, LOWER(service_name) as name, gender_applicable, category_id
       FROM services WHERE business_id = $1 AND is_deleted = FALSE`,
      [businessId]
    );
    const existingCodes = new Set(existingResult.rows.map((r: any) => r.service_code));
    // Use name+gender+category composite key to allow same-named services in different categories
    const existingKeys = new Set(existingResult.rows.map((r: any) => `${r.name}|${r.gender_applicable}|${r.category_id || ''}`));

    const genderMap: Record<string, string> = {
      'all': 'unisex', 'unisex': 'unisex',
      'men': 'male', 'male': 'male', 'man': 'male',
      'women': 'female', 'female': 'female', 'woman': 'female'
    };

    const results = { created: 0, skipped: 0, unchanged: 0, errors: [] as string[], tampered: false };

    // Title Case helper: "BOYS HAIR CUT" → "Boys Hair Cut"
    const toTitleCase = (str: string) =>
      str.toLowerCase().replace(/(?:^|\s|-)\S/g, (match) => match.toUpperCase());

    // Skip header row (index 0)
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.every((cell: any) => !cell && cell !== 0)) continue; // skip fully empty rows

      const serviceCode = String(row[0] || '').trim();
      const rawName = String(row[1] || '').trim();
      const name = rawName ? toTitleCase(rawName) : '';
      const categoryName = String(row[2] || '').trim();
      const rawSubCategory = String(row[3] || '').trim();
      const subCategory = rawSubCategory ? toTitleCase(rawSubCategory) : '';
      const duration = parseInt(row[4]) || 30;
      const price = parseFloat(row[5]) || 0;
      const memberPrice = parseFloat(row[6]) || null;
      const genderRaw = String(row[7] || 'All').trim().toLowerCase();
      const description = String(row[8] || '').trim();

      // --- Existing service row (has a known Service Code) — skip silently ---
      if (serviceCode && existingCodes.has(serviceCode)) {
        results.unchanged++;
        continue;
      }

      // --- Unknown service code (not in DB) — tampered ---
      if (serviceCode && !existingCodes.has(serviceCode)) {
        results.errors.push(`Row ${i + 1}: Unknown service code "${serviceCode}" — do not manually enter service codes`);
        results.tampered = true;
        results.skipped++;
        continue;
      }

      // --- New service (blank Service Code) ---
      if (!name) continue; // blank placeholder row

      if (price <= 0) {
        results.errors.push(`Row ${i + 1}: Invalid price for "${name}"`);
        results.skipped++;
        continue;
      }

      // Duplicate check is deferred until after category resolution (need categoryId)

      let categoryId = categoryMap[categoryName.toLowerCase()] || null;
      // Auto-create missing categories on the fly
      if (categoryName && !categoryId) {
        try {
          const catDisplayName = toTitleCase(categoryName);
          // Check if it already exists (case-insensitive)
          const existing = await pool.query(
            `SELECT category_id FROM service_categories WHERE business_id = $1 AND LOWER(category_name) = LOWER($2) LIMIT 1`,
            [businessId, catDisplayName]
          );
          if (existing.rows.length > 0) {
            categoryId = existing.rows[0].category_id;
          } else {
            // Generate a category code from the name
            const catCode = catDisplayName.toUpperCase().replace(/[^A-Z0-9]/g, '_').substring(0, 20);
            const maxOrder = await pool.query(
              `SELECT COALESCE(MAX(display_order), 0) + 1 as next_order FROM service_categories WHERE business_id = $1`,
              [businessId]
            );
            const insertCat = await pool.query(
              `INSERT INTO service_categories (business_id, category_code, category_name, display_order, is_active)
               VALUES ($1, $2, $3, $4, TRUE)
               RETURNING category_id`,
              [businessId, catCode, catDisplayName, maxOrder.rows[0].next_order]
            );
            categoryId = insertCat.rows[0].category_id;
            console.log(`Auto-created category "${catDisplayName}" (${categoryId}) for business ${businessId}`);
          }
          if (categoryId) {
            categoryMap[categoryName.toLowerCase()] = categoryId;
          }
        } catch (catErr: any) {
          results.errors.push(`Row ${i + 1}: Could not create category "${categoryName}" for "${name}" — ${catErr.message}`);
        }
      }

      const gender = genderMap[genderRaw] || 'unisex';
      // Duplicate check: name + gender + category combo
      const dupeKey = `${name.toLowerCase()}|${gender}|${categoryId || ''}`;
      if (existingKeys.has(dupeKey)) {
        results.errors.push(`Row ${i + 1}: "${name}" already exists in this category — skipped`);
        results.skipped++;
        continue;
      }

      const newCode = `SVC-${String(serviceNum).padStart(3, '0')}`;

      try {
        await pool.query(`
          INSERT INTO services (
            business_id, service_code, service_name, service_description,
            duration_minutes, base_price, member_price, category_id,
            sub_category, gender_applicable, status, is_reviewed
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active', FALSE)
        `, [businessId, newCode, name, description || null, duration, price, memberPrice, categoryId, subCategory || null, gender]);

        existingKeys.add(dupeKey);
        serviceNum++;
        results.created++;
      } catch (err: any) {
        results.errors.push(`Row ${i + 1}: Failed to insert "${name}" — ${err.message}`);
        results.skipped++;
      }
    }

    res.json({
      success: true,
      created: results.created,
      skipped: results.skipped,
      unchanged: results.unchanged,
      tampered: results.tampered,
      errors: results.errors.slice(0, 20) // Limit error list
    });
  } catch (error: any) {
    console.error('Error bulk uploading services:', error);
    res.status(500).json({ error: 'Failed to process file: ' + (error.message || 'Unknown error') });
  }
});

// ─── Service Review Endpoints ───

// Get all unreviewed (pending) services for a business
app.get('/api/services/pending-review', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const result = await pool.query(`
      SELECT s.service_id as id, s.service_code as code, s.service_name as name,
             s.service_description as description, s.duration_minutes as duration,
             s.base_price as price, s.member_price as "memberPrice", s.status,
             s.gender_applicable as "genderApplicable",
             s.sub_category as "subCategory",
             sc.category_id as "categoryId", sc.category_name as category,
             sc.category_code as "categoryCode",
             s.created_at as "createdAt"
      FROM services s
      LEFT JOIN service_categories sc ON s.category_id = sc.category_id
      WHERE s.business_id = $1 AND s.is_deleted = FALSE AND s.is_reviewed = FALSE
      ORDER BY s.created_at DESC
    `, [businessId]);

    res.json(result.rows.map(row => ({
      ...row,
      price: parseFloat(row.price),
      memberPrice: row.memberPrice ? parseFloat(row.memberPrice) : null
    })));
  } catch (error) {
    console.error('Error fetching pending review services:', error);
    res.status(500).json({ error: 'Failed to fetch pending services' });
  }
});

// Approve a single service (with optional edits)
app.put('/api/services/:serviceId/review', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { businessId, name: rawName, description, duration, price, memberPrice,
            categoryId, subCategory: rawSubCategory, genderApplicable } = req.body;

    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const toTitleCase = (str: string) =>
      str.toLowerCase().replace(/(?:^|\s|-)\S/g, (match) => match.toUpperCase());

    const name = rawName ? toTitleCase(String(rawName).trim()) : '';
    const subCategory = rawSubCategory ? toTitleCase(String(rawSubCategory).trim()) : null;

    if (!name) return res.status(400).json({ error: 'Service name is required' });
    if (!price || price <= 0) return res.status(400).json({ error: 'Valid price is required' });

    // Verify service exists and belongs to this business
    const svcCheck = await pool.query(
      'SELECT service_id, service_name, category_id, base_price, gender_applicable, sub_category FROM services WHERE service_id = $1 AND business_id = $2 AND is_deleted = FALSE',
      [serviceId, businessId]
    );
    if (svcCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Service not found' });
    }

    // Duplicate check: name + category + sub_category + price must be unique (excluding self)
    const dupeCheck = await pool.query(
      `SELECT service_id FROM services
       WHERE LOWER(service_name) = LOWER($1)
         AND COALESCE(category_id::text, '') = COALESCE($2::text, '')
         AND COALESCE(LOWER(sub_category), '') = COALESCE(LOWER($3), '')
         AND base_price = $4
         AND business_id = $5
         AND service_id != $6
         AND is_deleted = FALSE`,
      [name, categoryId || null, subCategory || null, price, businessId, serviceId]
    );
    if (dupeCheck.rows.length > 0) {
      return res.status(409).json({
        error: `Duplicate found — "${name}" with same category, sub-category, and price already exists`
      });
    }

    // Build change log for feedback
    const old = svcCheck.rows[0];
    const changes: string[] = [];
    if (old.service_name !== name) changes.push(`Name: "${old.service_name}" → "${name}"`);
    if (old.category_id !== categoryId) changes.push(`Category changed`);
    if (parseFloat(old.base_price) !== price) changes.push(`Price: ₹${parseFloat(old.base_price)} → ₹${price}`);
    if (old.gender_applicable !== genderApplicable) changes.push(`Gender: ${old.gender_applicable} → ${genderApplicable}`);
    if ((old.sub_category || '') !== (subCategory || '')) changes.push(`Sub-category changed`);

    // Update and approve
    await pool.query(`
      UPDATE services SET
        service_name = $1, service_description = $2, duration_minutes = $3,
        base_price = $4, member_price = $5, category_id = $6,
        sub_category = $7, gender_applicable = $8, is_reviewed = TRUE,
        updated_at = NOW()
      WHERE service_id = $9 AND business_id = $10
    `, [name, description || null, duration || 30, price, memberPrice || null,
        categoryId || null, subCategory, genderApplicable || 'unisex', serviceId, businessId]);

    res.json({
      success: true,
      message: changes.length > 0
        ? `Service approved with changes: ${changes.join(', ')}`
        : 'Service approved — no changes made',
      changes
    });
  } catch (error) {
    console.error('Error reviewing service:', error);
    res.status(500).json({ error: 'Failed to review service' });
  }
});

// Bulk approve multiple services (no edits)
app.post('/api/services/bulk-approve', async (req, res) => {
  try {
    const { businessId, serviceIds } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });
    if (!serviceIds || !Array.isArray(serviceIds) || serviceIds.length === 0) {
      return res.status(400).json({ error: 'serviceIds array is required' });
    }

    const result = await pool.query(
      `UPDATE services SET is_reviewed = TRUE, updated_at = NOW()
       WHERE service_id = ANY($1::uuid[]) AND business_id = $2 AND is_deleted = FALSE AND is_reviewed = FALSE
       RETURNING service_id`,
      [serviceIds, businessId]
    );

    res.json({
      success: true,
      approved: result.rowCount,
      message: `${result.rowCount} service${result.rowCount !== 1 ? 's' : ''} approved`
    });
  } catch (error) {
    console.error('Error bulk approving services:', error);
    res.status(500).json({ error: 'Failed to bulk approve services' });
  }
});

// Reject (delete) a pending service
app.delete('/api/services/:serviceId/review', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { businessId } = req.query;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const result = await pool.query(
      `UPDATE services SET is_deleted = TRUE, updated_at = NOW()
       WHERE service_id = $1 AND business_id = $2 AND is_reviewed = FALSE`,
      [serviceId, businessId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Service not found or already reviewed' });
    }

    res.json({ success: true, message: 'Service rejected and removed' });
  } catch (error) {
    console.error('Error rejecting service:', error);
    res.status(500).json({ error: 'Failed to reject service' });
  }
});

app.get('/api/sessions', async (req, res) => {
  try {
    const { storeId, date, status, businessId } = req.query;
    let query = `
      SELECT s.session_id as id, s.session_code as code, s.customer_name as "customerName",
             s.customer_phone as "customerPhone", s.customer_gender as "customerGender",
             s.session_type as type, s.scheduled_date as "scheduledDate",
             s.scheduled_start_time as "scheduledTime", s.check_in_at as "checkInAt",
             s.service_start_at as "serviceStartAt", s.service_end_at as "serviceEndAt",
             s.subtotal, s.discount_amount as discount, s.tax_amount as tax,
             s.total_amount as total, s.tip_amount as tip, s.payment_status as "paymentStatus",
             s.status, st.store_name as "storeName", st.store_id as "storeId",
             stf.display_name as "staffName", stf.staff_id as "staffId"
      FROM sessions s
      JOIN stores st ON s.store_id = st.store_id
      LEFT JOIN staff stf ON s.assigned_staff_id = stf.staff_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];

    if (businessId) {
      conditions.push(`st.business_id = $${params.length + 1}`);
      params.push(businessId as string);
    }
    if (storeId) {
      conditions.push(`s.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`s.scheduled_date = $${params.length + 1}`);
      params.push(date as string);
    }
    if (status) {
      conditions.push(`s.status = $${params.length + 1}`);
      params.push(status as string);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY s.scheduled_date DESC, s.scheduled_start_time DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      subtotal: parseFloat(row.subtotal || 0),
      discount: parseFloat(row.discount || 0),
      tax: parseFloat(row.tax || 0),
      total: parseFloat(row.total || 0),
      tip: parseFloat(row.tip || 0)
    })));
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// ============================================================================
// UTILITY: Resolve short Google Maps URLs (goo.gl/maps, maps.app.goo.gl)
// ============================================================================
app.get('/api/utils/resolve-url', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url || typeof url !== 'string') {
      return sendBadRequest(res, 'url query parameter is required');
    }
    // Only allow Google Maps short URLs
    if (!/goo\.gl\/maps|maps\.app\.goo\.gl/i.test(url)) {
      return sendBadRequest(res, 'Only Google Maps short URLs are supported');
    }
    // Follow redirects to get the final URL
    const response = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    sendSuccess(res, { resolvedUrl: response.url });
  } catch (error: any) {
    console.error('Error resolving URL:', error.message);
    sendInternalError(res, 'Failed to resolve URL');
  }
});

// ============================================================================
// ACTIVE SESSIONS - Persist in-progress sessions across logouts
// ============================================================================

// Get active session for a staff member
app.get('/api/active-session/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    console.log('Fetching active sessions for staffId:', staffId);

    const result = await pool.query(`
      SELECT
        session_id as "id",
        staff_id as "staffId",
        store_id as "storeId",
        client_id as "clientId",
        client_name as "clientName",
        client_phone as "clientPhone",
        client_email as "clientEmail",
        client_gender as "clientGender",
        session_type as "type",
        services,
        start_time as "startTime",
        total_amount as "totalAmount",
        tip_amount as "tipAmount",
        split_payments as "splitPayments",
        notes,
        COALESCE(status, 'active') as "status"
      FROM active_sessions
      WHERE staff_id = $1
      ORDER BY CASE WHEN COALESCE(status, 'active') = 'active' THEN 0 ELSE 1 END, start_time DESC
    `, [staffId]);

    const mapRow = (row: any) => ({
      id: row.id,
      clientId: row.clientId,
      client: (row.clientId && !row.clientId.startsWith('guest_') && !row.clientId.startsWith('walk_')) ? {
        id: row.clientId,
        name: row.clientName,
        phone: row.clientPhone,
        email: row.clientEmail,
        gender: row.clientGender
      } : {
        id: `walk_${Date.now()}`,
        name: row.clientName || 'Walk-in',
        phone: row.clientPhone,
        email: row.clientEmail,
        gender: row.clientGender,
        isGuest: true
      },
      services: row.services || [],
      startTime: new Date(row.startTime).getTime(),
      totalAmount: parseFloat(row.totalAmount) || 0,
      tipAmount: parseFloat(row.tipAmount) || 0,
      splitPayments: row.splitPayments,
      type: row.type,
      storeId: row.storeId,
      employeeId: row.staffId,
      notes: row.notes,
      status: row.status
    });

    if (result.rows.length === 0) {
      console.log('No active session found for staffId:', staffId);
      return res.json({ session: null, parkedSessions: [] });
    }

    const activeRow = result.rows.find((r: any) => (r.status || 'active') === 'active');
    const parkedRows = result.rows.filter((r: any) => r.status === 'parked');

    res.json({
      session: activeRow ? mapRow(activeRow) : null,
      parkedSessions: parkedRows.map(mapRow)
    });
  } catch (error: any) {
    if (error.code === '42P01') {
      console.error('Active sessions table does not exist. Run migration 021_active_sessions.sql');
    } else {
      console.error('Error fetching active session:', error.message);
    }
    res.json({ session: null, parkedSessions: [] });
  }
});

// Save/update active session
app.post('/api/active-session', async (req, res) => {
  try {
    const {
      staffId, storeId, clientId, clientName, clientPhone, clientEmail, clientGender,
      sessionType, services, startTime, totalAmount, tipAmount, splitPayments, notes
    } = req.body;

    console.log('Saving active session for staffId:', staffId, 'clientName:', clientName);

    if (!staffId) {
      console.log('Missing staffId:', { staffId });
      return res.status(400).json({ error: 'staffId is required' });
    }

    // Get the current working store from the active clock record (for multi-store employees)
    let effectiveStoreId = storeId;
    const today = new Date().toISOString().split('T')[0];
    
    const clockResult = await pool.query(`
      SELECT current_working_store_id, store_id, break_start_time
      FROM employee_clock_records
      WHERE staff_id = $1 AND clock_date = $2 AND status = 'clocked_in'
        AND clock_out_time IS NULL AND is_deleted = false
      ORDER BY clock_in_time DESC
      LIMIT 1
    `, [staffId, today]);

    if (clockResult.rows.length > 0) {
      // Prevent starting a session while on break
      if (clockResult.rows[0].break_start_time) {
        return res.status(400).json({ error: 'Cannot start a session while on break. Please resume from break first.' });
      }
      // Use current working store from clock record (may differ from original clock-in store)
      effectiveStoreId = clockResult.rows[0].current_working_store_id || clockResult.rows[0].store_id;
      console.log('Using current working store from clock record:', effectiveStoreId);
    } else if (!storeId) {
      console.log('No active clock record and no storeId provided');
      return res.status(400).json({ error: 'storeId is required when not clocked in' });
    }

    const { sessionId: existingSessionId } = req.body;
    let serverSessionId: string | null = existingSessionId || null;

    if (existingSessionId) {
      // Update existing session
      await pool.query(`
        UPDATE active_sessions SET
          store_id = $2, client_id = $3, client_name = $4, client_phone = $5, client_email = $6,
          client_gender = $7, session_type = $8, services = $9, start_time = $10,
          total_amount = $11, tip_amount = $12, split_payments = $13, notes = $14, updated_at = CURRENT_TIMESTAMP
        WHERE session_id = $1
      `, [
        existingSessionId, effectiveStoreId, clientId || null, clientName, clientPhone, clientEmail, clientGender,
        sessionType || 'WALK_IN', JSON.stringify(services || []),
        startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
        totalAmount || 0, tipAmount || 0, splitPayments ? JSON.stringify(splitPayments) : null, notes
      ]);
    } else {
      // Check if staff already has an active session — update it instead of creating a duplicate
      const existingActive = await pool.query(
        `SELECT session_id FROM active_sessions WHERE staff_id = $1 AND status = 'active' LIMIT 1`,
        [staffId]
      );

      if (existingActive.rows.length > 0) {
        // Update existing active session
        serverSessionId = existingActive.rows[0].session_id;
        await pool.query(`
          UPDATE active_sessions SET
            store_id = $2, client_id = $3, client_name = $4, client_phone = $5, client_email = $6,
            client_gender = $7, session_type = $8, services = $9, start_time = $10,
            total_amount = $11, tip_amount = $12, split_payments = $13, notes = $14, updated_at = CURRENT_TIMESTAMP
          WHERE session_id = $1
        `, [
          serverSessionId, effectiveStoreId, clientId || null, clientName, clientPhone, clientEmail, clientGender,
          sessionType || 'WALK_IN', JSON.stringify(services || []),
          startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
          totalAmount || 0, tipAmount || 0, splitPayments ? JSON.stringify(splitPayments) : null, notes
        ]);
      } else {
        // Insert new session and return the generated UUID
        const insertResult = await pool.query(`
          INSERT INTO active_sessions (
            staff_id, store_id, client_id, client_name, client_phone, client_email, client_gender,
            session_type, services, start_time, total_amount, tip_amount, split_payments, notes, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active')
          RETURNING session_id
        `, [
          staffId, effectiveStoreId, clientId || null, clientName, clientPhone, clientEmail, clientGender,
          sessionType || 'WALK_IN', JSON.stringify(services || []),
          startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
          totalAmount || 0, tipAmount || 0, splitPayments ? JSON.stringify(splitPayments) : null, notes
        ]);
        serverSessionId = insertResult.rows[0]?.session_id || null;
      }
    }

    console.log('Active session saved successfully for staffId:', staffId, 'at store:', effectiveStoreId);
    res.json({ success: true, storeId: effectiveStoreId, sessionId: serverSessionId });
  } catch (error: any) {
    // If table doesn't exist, log a clear message
    if (error.code === '42P01') {
      console.error('Active sessions table does not exist. Run migration 021_active_sessions.sql');
    } else if (error.code === '23505' && error.constraint?.includes('active_session_staff')) {
      // Unique index violation — staff already has an active session (race condition from park/start overlap)
      console.warn('Duplicate active session for staffId, parking existing first:', error.detail);
      try {
        // Auto-park the existing active session and retry the insert
        await pool.query(
          `UPDATE active_sessions SET status = 'parked', updated_at = CURRENT_TIMESTAMP WHERE staff_id = $1 AND status = 'active'`,
          [req.body.staffId]
        );
        // Retry the insert
        const { staffId, storeId, clientId, clientName, clientPhone, clientEmail, clientGender,
          sessionType, services, startTime, totalAmount, tipAmount, splitPayments, notes } = req.body;
        await pool.query(`
          INSERT INTO active_sessions (
            staff_id, store_id, client_id, client_name, client_phone, client_email, client_gender,
            session_type, services, start_time, total_amount, tip_amount, split_payments, notes, status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active')
        `, [
          staffId, storeId, clientId || null, clientName, clientPhone, clientEmail, clientGender,
          sessionType || 'WALK_IN', JSON.stringify(services || []),
          startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
          totalAmount || 0, tipAmount || 0, splitPayments ? JSON.stringify(splitPayments) : null, notes
        ]);
        console.log('Retried insert after auto-parking existing session');
        return res.json({ success: true, storeId: req.body.storeId });
      } catch (retryError: any) {
        console.error('Retry after auto-park also failed:', retryError.message);
      }
    } else {
      console.error('Error saving active session:', error.message);
    }
    res.status(500).json({ error: 'Failed to save active session' });
  }
});

// Park active session
app.post('/api/active-session/park', async (req, res) => {
  try {
    const { sessionId, staffId } = req.body;
    if (!sessionId && !staffId) {
      return res.status(400).json({ error: 'sessionId or staffId is required' });
    }

    // Check max 3 parked sessions
    const countResult = await pool.query(
      `SELECT COUNT(*) as cnt FROM active_sessions WHERE staff_id = $1 AND status = 'parked'`,
      [staffId]
    );
    if (parseInt(countResult.rows[0].cnt) >= 3) {
      return res.status(400).json({ error: 'Maximum 3 parked sessions allowed. Complete a parked session first.' });
    }

    let result;
    if (sessionId) {
      result = await pool.query(`UPDATE active_sessions SET status = 'parked', updated_at = CURRENT_TIMESTAMP WHERE session_id = $1 AND status = 'active' RETURNING session_id`, [sessionId]);
      // Fallback: if sessionId didn't match (client-side ID mismatch), try by staffId
      if ((result.rowCount ?? 0) === 0 && staffId) {
        result = await pool.query(`UPDATE active_sessions SET status = 'parked', updated_at = CURRENT_TIMESTAMP WHERE staff_id = $1 AND status = 'active' RETURNING session_id`, [staffId]);
        if ((result.rowCount ?? 0) > 0) {
          console.log('Park: sessionId mismatch, fell back to staffId. Client sent:', sessionId, 'DB had:', result.rows[0].session_id);
        }
      }
    } else {
      result = await pool.query(`UPDATE active_sessions SET status = 'parked', updated_at = CURRENT_TIMESTAMP WHERE staff_id = $1 AND status = 'active' RETURNING session_id`, [staffId]);
    }

    if ((result.rowCount ?? 0) === 0) {
      return res.status(404).json({ error: 'No active session found to park' });
    }

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error parking session:', error.message);
    res.status(500).json({ error: 'Failed to park session' });
  }
});

// Resume a parked session (swap: park current active, activate target)
app.post('/api/active-session/resume', async (req, res) => {
  try {
    const { sessionId, staffId } = req.body;
    if (!sessionId || !staffId) {
      return res.status(400).json({ error: 'sessionId and staffId are required' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Park the currently active session (if any)
      await client.query(
        `UPDATE active_sessions SET status = 'parked', updated_at = CURRENT_TIMESTAMP WHERE staff_id = $1 AND status = 'active'`,
        [staffId]
      );

      // Activate the target parked session
      await client.query(
        `UPDATE active_sessions SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE session_id = $1 AND staff_id = $2`,
        [sessionId, staffId]
      );

      await client.query('COMMIT');
      res.json({ success: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error resuming session:', error.message);
    res.status(500).json({ error: 'Failed to resume session' });
  }
});

// Delete active session by sessionId or staffId (when completed or cancelled)
app.delete('/api/active-session/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Try as session_id first (UUID), then fall back to staff_id
    const result = await pool.query('DELETE FROM active_sessions WHERE session_id = $1::uuid RETURNING session_id', [id]).catch(() => null);
    if (!result || result.rowCount === 0) {
      // Fall back to staff_id - delete only the active one
      await pool.query(`DELETE FROM active_sessions WHERE staff_id = $1 AND status = 'active'`, [id]);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting active session:', error);
    res.status(500).json({ error: 'Failed to delete active session' });
  }
});

app.get('/api/attendance', async (req, res) => {
  try {
    const { storeId, date, businessId } = req.query;
    let query = `
      SELECT ecr.clock_id as id, ecr.clock_date as date, ecr.clock_in_time as "clockIn",
             ecr.clock_out_time as "clockOut", ecr.scheduled_hours as "scheduledHours",
             ecr.actual_hours as "actualHours", ecr.is_late as "isLate",
             ecr.late_minutes as "lateMinutes", ecr.status,
             s.staff_id as "staffId", s.display_name as "staffName", s.designation,
             st.store_id as "storeId", st.store_name as "storeName"
      FROM employee_clock_records ecr
      JOIN staff s ON ecr.staff_id = s.staff_id
      JOIN stores st ON ecr.store_id = st.store_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];

    if (businessId) {
      conditions.push(`st.business_id = $${params.length + 1}`);
      params.push(businessId as string);
    }
    if (storeId) {
      conditions.push(`ecr.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`ecr.clock_date = $${params.length + 1}`);
      params.push(date as string);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY ecr.clock_date DESC, s.display_name';
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

app.get('/api/galla/daily', async (req, res) => {
  try {
    const { storeId, date, businessId } = req.query;
    let query = `
      SELECT gdr.daily_record_id as id, gdr.record_date as date, gdr.opening_balance as "openingBalance",
             gdr.closing_balance as "closingBalance", gdr.total_cash_in as "totalCashIn",
             gdr.total_cash_out as "totalCashOut", gdr.total_sales_cash as "totalSalesCash",
             gdr.total_sales_upi as "totalSalesUpi", gdr.status,
             st.store_id as "storeId", st.store_name as "storeName",
             gr.register_name as "registerName"
      FROM galla_daily_records gdr
      JOIN stores st ON gdr.store_id = st.store_id
      JOIN galla_registers gr ON gdr.register_id = gr.register_id
    `;
    const params: string[] = [];
    const conditions: string[] = [];

    if (businessId) {
      conditions.push(`st.business_id = $${params.length + 1}`);
      params.push(businessId as string);
    }
    if (storeId) {
      conditions.push(`gdr.store_id = $${params.length + 1}`);
      params.push(storeId as string);
    }
    if (date) {
      conditions.push(`gdr.record_date = $${params.length + 1}`);
      params.push(date as string);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY gdr.record_date DESC';
    
    const result = await pool.query(query, params);
    res.json(result.rows.map(row => ({
      ...row,
      openingBalance: parseFloat(row.openingBalance || 0),
      closingBalance: row.closingBalance ? parseFloat(row.closingBalance) : null,
      totalCashIn: parseFloat(row.totalCashIn || 0),
      totalCashOut: parseFloat(row.totalCashOut || 0),
      totalSalesCash: parseFloat(row.totalSalesCash || 0),
      totalSalesUpi: parseFloat(row.totalSalesUpi || 0)
    })));
  } catch (error) {
    console.error('Error fetching galla daily records:', error);
    res.status(500).json({ error: 'Failed to fetch galla records' });
  }
});

// Unified Galla Dashboard — single-screen cash register view for a store+date
app.get('/api/galla/dashboard', async (req, res) => {
  try {
    const { storeId, date, businessId } = req.query;
    if (!storeId) {
      return res.status(400).json({ error: 'storeId is required' });
    }

    // Resolve business date
    let today: string;
    let btz: string;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date as string)) {
      today = date as string;
    } else {
      const bizDate = await timezoneService.getBusinessDateAndNow(storeId as string);
      today = bizDate.today;
    }
    // Get timezone
    const storeRow = await pool.query('SELECT business_id, store_name FROM stores WHERE store_id = $1', [storeId]);
    const storeBizId = storeRow.rows[0]?.business_id;
    const storeName = storeRow.rows[0]?.store_name || '';
    btz = storeBizId
      ? await timezoneService.getBusinessTimezone(storeBizId)
      : 'Asia/Kolkata';

    // 6 parallel queries
    const [opsResult, serviceCashResult, productCashResult, cashInResult, cashOutResult, advancesResult] = await Promise.all([
      // 1. Store daily operations
      pool.query(`
        SELECT sdo.opening_cash, sdo.status, sdo.opened_at, sdo.closed_at,
               sdo.actual_closing_balance, sdo.cash_variance,
               COALESCE(
                 NULLIF(opened_staff.full_name, ''),
                 NULLIF(opened_user.display_name, ''),
                 NULLIF(TRIM(CONCAT(COALESCE(opened_user.first_name, ''), ' ', COALESCE(opened_user.last_name, ''))), '')
               ) as opened_by_name,
               COALESCE(
                 NULLIF(closed_staff.full_name, ''),
                 NULLIF(closed_user.display_name, ''),
                 NULLIF(TRIM(CONCAT(COALESCE(closed_user.first_name, ''), ' ', COALESCE(closed_user.last_name, ''))), '')
               ) as closed_by_name
        FROM store_daily_operations sdo
        LEFT JOIN staff opened_staff ON opened_staff.staff_id = sdo.opened_by
        LEFT JOIN users opened_user ON opened_user.user_id = COALESCE(opened_staff.user_id, sdo.opened_by)
        LEFT JOIN staff closed_staff ON closed_staff.staff_id = sdo.closed_by
        LEFT JOIN users closed_user ON closed_user.user_id = COALESCE(closed_staff.user_id, sdo.closed_by)
        WHERE sdo.store_id = $1 AND sdo.operation_date = $2
      `, [storeId, today]),

      // 2. Service cash (timezone-aware)
      pool.query(`
        SELECT COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL THEN COALESCE((split_payments->>'CASH')::numeric, 0)
            WHEN payment_method = 'CASH' THEN total_amount + COALESCE(tip_amount, 0)
            ELSE 0
          END
        ), 0) as total_cash
        FROM service_history
        WHERE store_id = $1 AND business_date = $2::date AND is_deleted = false
      `, [storeId, today]),

      // 3. Product sales cash
      pool.query(`
        SELECT COALESCE(SUM(
          CASE
            WHEN split_payments IS NOT NULL THEN COALESCE((split_payments->>'CASH')::numeric, 0)
            WHEN payment_method = 'CASH' THEN total_amount
            ELSE 0
          END
        ), 0) as total_cash
        FROM product_sales
        WHERE store_id = $1 AND DATE(sale_date AT TIME ZONE 'UTC' AT TIME ZONE $3) = $2::date
          AND status != 'voided'
      `, [storeId, today, btz]),

      // 4. Cash-in items
      pool.query(`
        SELECT category, amount, description
        FROM cash_ops
        WHERE store_id = $1 AND type = 'IN' AND date = $2
        ORDER BY created_at
      `, [storeId, today]),

      // 5. Cash-out items (expenses + deposits)
      pool.query(`
        SELECT category, amount, description
        FROM cash_ops
        WHERE store_id = $1 AND type = 'OUT' AND date = $2
        ORDER BY created_at
      `, [storeId, today]),

      // 6. Approved cash advances — hybrid: session business date or fallback to request_date IST
      pool.query(`
        SELECT cr.requester_name, cr.amount, cr.reason
        FROM cash_requests cr
        LEFT JOIN store_daily_operations sdo ON sdo.store_id = cr.store_id
          AND sdo.opened_at IS NOT NULL
          AND to_timestamp(cr.processed_at / 1000) >= sdo.opened_at
          AND (sdo.closed_at IS NULL OR to_timestamp(cr.processed_at / 1000) <= sdo.closed_at)
        WHERE cr.store_id = $1 AND cr.status = 'APPROVED'
          AND COALESCE(sdo.operation_date, DATE(to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE $3)) = $2::date
        ORDER BY COALESCE(cr.processed_at, cr.request_date)
      `, [storeId, today, btz]),
    ]);

    // Parse operations
    const ops = opsResult.rows[0];
    const status = ops ? (ops.closed_at ? 'closed' : 'opened') : 'not_opened';
    const openingCash = parseFloat(ops?.opening_cash || 0);

    // Parse totals
    const serviceCash = parseFloat(serviceCashResult.rows[0]?.total_cash || 0);
    const productCash = parseFloat(productCashResult.rows[0]?.total_cash || 0);

    // Cash-in items
    const cashInItems = cashInResult.rows.map(r => ({
      category: r.category || 'Other',
      amount: parseFloat(r.amount),
      description: r.description || '',
    }));
    const cashIn = cashInItems.reduce((s, i) => s + i.amount, 0);

    // Cash-out: split into deposits vs expenses
    const depositItems: { category: string; amount: number; description: string }[] = [];
    const expenseItems: { category: string; amount: number; description: string }[] = [];
    for (const r of cashOutResult.rows) {
      const cat = (r.category || '').toLowerCase();
      const item = {
        category: r.category || 'Other',
        amount: parseFloat(r.amount),
        description: r.description || '',
      };
      if (cat.includes('deposit') || cat.includes('bank')) {
        depositItems.push(item);
      } else {
        expenseItems.push(item);
      }
    }
    const deposits = depositItems.reduce((s, i) => s + i.amount, 0);
    const expenses = expenseItems.reduce((s, i) => s + i.amount, 0);

    // Advances
    const advanceItems = advancesResult.rows.map(r => ({
      staffName: r.requester_name || 'Unknown',
      amount: parseFloat(r.amount),
      reason: r.reason || '',
    }));
    const advances = advanceItems.reduce((s, i) => s + i.amount, 0);

    // Expected closing
    const expectedClosing = openingCash + serviceCash + productCash + cashIn - expenses - advances - deposits;
    const actualClosing = ops?.actual_closing_balance != null ? parseFloat(ops.actual_closing_balance) : null;
    const variance = ops?.cash_variance != null ? parseFloat(ops.cash_variance) : (actualClosing != null ? actualClosing - expectedClosing : null);

    res.json({
      date: today,
      storeId,
      storeName,
      status,
      openedAt: ops?.opened_at || null,
      openedBy: ops?.opened_by_name || null,
      closedAt: ops?.closed_at || null,
      closedBy: ops?.closed_by_name || null,
      openingCash,
      serviceCash,
      productCash,
      cashIn,
      cashInItems,
      expenses,
      expenseItems,
      advances,
      advanceItems,
      deposits,
      depositItems,
      expectedClosing,
      actualClosing,
      variance,
    });
  } catch (error) {
    console.error('Error fetching galla dashboard:', error);
    res.status(500).json({ error: 'Failed to fetch galla dashboard data' });
  }
});

app.get('/api/store-operations/status', async (req, res) => {
  try {
    const { businessId } = req.query;
    // Get business date using timezone service
    const btz = businessId ? await timezoneService.getBusinessTimezone(businessId as string) : TimezoneService.getDefaultTimezone();
    const today = await timezoneService.getBusinessDateForTimezone(btz);

    // Build parameterized business filter
    const businessFilterClause = businessId ? `AND s.business_id = $2` : '';
    const params = businessId ? [today, businessId] : [today];

    // Get today's records OR any unclosed records from previous days
    // This handles overnight/multi-day operations that weren't closed
    const storeStatusResult = await pool.query(`
      SELECT sdo.store_id as "storeId",
             CASE WHEN sdo.opened_at IS NOT NULL AND sdo.closed_at IS NULL THEN true ELSE false END as "isOpen",
             sdo.opened_at as "openedAt",
             sdo.closed_at as "closedAt",
             sdo.opening_cash as "openingCash",
             sdo.actual_closing_balance as "closingCash",
             sdo.opening_notes as notes,
             sdo.status,
             TO_CHAR(sdo.operation_date, 'YYYY-MM-DD') as "operationDate",
             CASE WHEN sdo.operation_date = $1 AND sdo.opened_at IS NOT NULL THEN true ELSE false END as "alreadyOpenedToday",
             CASE WHEN sdo.operation_date = $1 AND sdo.closed_at IS NOT NULL THEN true ELSE false END as "alreadyClosedToday",
             s.closing_time as "closingTime",
             s.opening_time as "openingTime",
             s.starting_cash as "startingCash",
             sdo.auto_closed as "autoClosed",
             COALESCE(
               NULLIF(opened_staff.full_name, ''),
               NULLIF(opened_staff_user.display_name, ''),
               NULLIF(TRIM(CONCAT(COALESCE(opened_staff_user.first_name, ''), ' ', COALESCE(opened_staff_user.last_name, ''))), ''),
               NULLIF(opened_user_direct.display_name, ''),
               NULLIF(TRIM(CONCAT(COALESCE(opened_user_direct.first_name, ''), ' ', COALESCE(opened_user_direct.last_name, ''))), ''),
               NULLIF((regexp_match(COALESCE(sdo.opening_notes, ''), '\\[Opened by ([^\\]]+)\\]'))[1], '')
             ) as "openedBy",
             COALESCE(
               NULLIF(closed_staff.full_name, ''),
               NULLIF(closed_staff_user.display_name, ''),
               NULLIF(TRIM(CONCAT(COALESCE(closed_staff_user.first_name, ''), ' ', COALESCE(closed_staff_user.last_name, ''))), ''),
               NULLIF(closed_user_direct.display_name, ''),
               NULLIF(TRIM(CONCAT(COALESCE(closed_user_direct.first_name, ''), ' ', COALESCE(closed_user_direct.last_name, ''))), '')
             ) as "closedBy"
      FROM store_daily_operations sdo
      JOIN stores s ON s.store_id = sdo.store_id
      LEFT JOIN staff opened_staff ON opened_staff.staff_id = sdo.opened_by
      LEFT JOIN users opened_staff_user ON opened_staff_user.user_id = opened_staff.user_id
      LEFT JOIN users opened_user_direct ON opened_user_direct.user_id = sdo.opened_by
      LEFT JOIN staff closed_staff ON closed_staff.staff_id = sdo.closed_by
      LEFT JOIN users closed_staff_user ON closed_staff_user.user_id = closed_staff.user_id
      LEFT JOIN users closed_user_direct ON closed_user_direct.user_id = sdo.closed_by
      WHERE (sdo.operation_date = $1
         OR (sdo.status = 'opened' AND sdo.closed_at IS NULL AND sdo.opened_at IS NOT NULL))
         ${businessFilterClause}
      ORDER BY sdo.operation_date DESC
    `, params);

    // Get last closed information for each store (most recent closed operation before today)
    const lastClosedResult = await pool.query(`
      SELECT DISTINCT ON (sdo.store_id)
             sdo.store_id as "storeId",
             sdo.closed_at as "lastClosedAt",
             sdo.operation_date as "lastClosedDate",
             sdo.actual_closing_balance as "lastClosingCash",
             sdo.auto_closed as "lastAutoClosed",
             u.display_name as "lastClosedByName",
             s.starting_cash as "startingCash"
      FROM store_daily_operations sdo
      JOIN stores s ON s.store_id = sdo.store_id
      LEFT JOIN staff st ON st.staff_id = sdo.closed_by
      LEFT JOIN users u ON u.user_id = st.user_id
      WHERE sdo.operation_date < $1
        AND sdo.status = 'closed'
        AND sdo.closed_at IS NOT NULL
        ${businessFilterClause}
      ORDER BY sdo.store_id, sdo.operation_date DESC
    `, params);

    const lastClosedMap = new Map(lastClosedResult.rows.map(r => [r.storeId, r]));

    // Group records by store, prioritizing unclosed (open) records
    const storeRecordsMap = new Map<string, any>();
    for (const row of storeStatusResult.rows) {
      const existing = storeRecordsMap.get(row.storeId);
      // Prioritize unclosed records (isOpen = true)
      if (!existing || (row.isOpen && !existing.isOpen)) {
        storeRecordsMap.set(row.storeId, row);
      }
    }

    // Combine with last closed info
    const combined = Array.from(storeRecordsMap.values()).map(row => {
      const lastClosed = lastClosedMap.get(row.storeId);
      return {
        ...row,
        lastClosedAt: lastClosed?.lastClosedAt ?? null,
        lastClosedDate: lastClosed?.lastClosedDate ?? null,
        lastClosingCash: lastClosed?.lastClosingCash ?? null,
        lastClosedBy: lastClosed?.lastClosedByName ?? null,
        lastAutoClosed: lastClosed?.lastAutoClosed ?? false
      };
    });

    // Add stores that have no records but have last closed info
    for (const [storeId, lastClosed] of lastClosedMap) {
      if (!storeRecordsMap.has(storeId)) {
        combined.push({
          storeId,
          isOpen: false,
          openedAt: null,
          closedAt: lastClosed.lastClosedAt,
          openingCash: null,
          closingCash: lastClosed.lastClosingCash,
          notes: null,
          status: 'closed',
          operationDate: lastClosed.lastClosedDate,
          alreadyOpenedToday: false,
          alreadyClosedToday: false,
          closingTime: null,
          openingTime: null,
          autoClosed: lastClosed.lastAutoClosed,
          openedBy: null,
          startingCash: lastClosed.startingCash ? parseFloat(lastClosed.startingCash) : null,
          lastClosedAt: lastClosed.lastClosedAt,
          lastClosedDate: lastClosed.lastClosedDate,
          lastClosingCash: lastClosed.lastClosingCash,
          lastClosedBy: lastClosed.lastClosedByName,
          lastAutoClosed: lastClosed.lastAutoClosed
        });
      }
    }

    // Check which stores have ever been operational (to hide "Set Cash" for non-new stores)
    // Use last_opened_at OR last_closed_at from stores table, plus check store_daily_operations
    const operationalStoresResult = businessId
      ? await pool.query(`
          SELECT store_id AS "storeId" FROM stores WHERE (last_opened_at IS NOT NULL OR last_closed_at IS NOT NULL) AND business_id = $1
          UNION
          SELECT sdo.store_id AS "storeId" FROM store_daily_operations sdo JOIN stores s ON s.store_id = sdo.store_id WHERE s.business_id = $1 GROUP BY sdo.store_id
        `, [businessId])
      : await pool.query(`
          SELECT store_id AS "storeId" FROM stores WHERE last_opened_at IS NOT NULL OR last_closed_at IS NOT NULL
          UNION
          SELECT store_id AS "storeId" FROM store_daily_operations GROUP BY store_id
        `);
    const operationalStoreIds = new Set(operationalStoresResult.rows.map((r: any) => r.storeId));

    // Add hasTransactions flag to all combined records
    for (const row of combined) {
      (row as any).hasTransactions = operationalStoreIds.has(row.storeId);
    }

    // Ensure stores with starting_cash (but no operations records) are included
    const existingStoreIds = new Set(combined.map((r: any) => r.storeId));
    const startingCashQuery = businessId
      ? await pool.query('SELECT store_id as "storeId", starting_cash as "startingCash" FROM stores WHERE starting_cash IS NOT NULL AND business_id = $1', [businessId])
      : await pool.query('SELECT store_id as "storeId", starting_cash as "startingCash" FROM stores WHERE starting_cash IS NOT NULL');

    for (const row of startingCashQuery.rows) {
      if (!existingStoreIds.has(row.storeId)) {
        combined.push({
          storeId: row.storeId,
          isOpen: false,
          openedAt: null,
          closedAt: null,
          openingCash: null,
          closingCash: null,
          notes: null,
          status: null,
          operationDate: null,
          alreadyOpenedToday: false,
          alreadyClosedToday: false,
          closingTime: null,
          openingTime: null,
          autoClosed: false,
          openedBy: null,
          startingCash: parseFloat(row.startingCash),
          lastClosedAt: null,
          lastClosedDate: null,
          lastClosingCash: null,
          lastClosedBy: null,
          lastAutoClosed: false,
          hasTransactions: operationalStoreIds.has(row.storeId)
        });
      }
    }

    // Ensure ALL stores are included so frontend gets hasTransactions for every store
    const allStoreIds = new Set(combined.map((r: any) => r.storeId));
    const remainingStoresQuery = businessId
      ? await pool.query('SELECT store_id as "storeId", starting_cash as "startingCash", closing_time as "closingTime", opening_time as "openingTime" FROM stores WHERE business_id = $1', [businessId])
      : await pool.query('SELECT store_id as "storeId", starting_cash as "startingCash", closing_time as "closingTime", opening_time as "openingTime" FROM stores');

    for (const row of remainingStoresQuery.rows) {
      if (!allStoreIds.has(row.storeId)) {
        combined.push({
          storeId: row.storeId,
          isOpen: false,
          openedAt: null,
          closedAt: null,
          openingCash: null,
          closingCash: null,
          notes: null,
          status: null,
          operationDate: null,
          alreadyOpenedToday: false,
          alreadyClosedToday: false,
          closingTime: row.closingTime || null,
          openingTime: row.openingTime || null,
          autoClosed: false,
          openedBy: null,
          startingCash: row.startingCash ? parseFloat(row.startingCash) : null,
          lastClosedAt: null,
          lastClosedDate: null,
          lastClosingCash: null,
          lastClosedBy: null,
          lastAutoClosed: false,
          hasTransactions: operationalStoreIds.has(row.storeId)
        });
      }
    }

    res.json(combined);
  } catch (error) {
    console.error('Error fetching store operations status:', error);
    res.json([]);
  }
});

// ── Set starting cash (one-time lifetime setting per store) ──
app.post('/api/store-operations/set-starting-cash', async (req, res) => {
  try {
    const { storeId, amount, setBy, setByName } = req.body;
    if (!storeId) return res.status(400).json({ error: 'storeId is required' });

    // Check if starting cash has already been set for this store
    const storeResult = await pool.query(
      'SELECT starting_cash FROM stores WHERE store_id = $1',
      [storeId]
    );
    if (!storeResult.rows.length) {
      return res.status(404).json({ error: 'Store not found' });
    }
    if (storeResult.rows[0].starting_cash != null) {
      return res.status(400).json({
        error: 'Starting cash already set',
        message: 'Starting cash has already been set for this store. This is a one-time setting.'
      });
    }

    const cashAmount = parseFloat(amount) || 0;

    await pool.query(`
      UPDATE stores
      SET starting_cash = $1, starting_cash_set_by = $2, starting_cash_set_at = CURRENT_TIMESTAMP
      WHERE store_id = $3
    `, [cashAmount, setBy || null, storeId]);

    res.json({ success: true, message: 'Starting cash set successfully', amount: cashAmount });
  } catch (error) {
    console.error('Error setting starting cash:', error);
    res.status(500).json({ error: 'Failed to set starting cash' });
  }
});

app.post('/api/store-operations/open', async (req, res) => {
  try {
    const { storeId, openedBy, openedByName, openingCash, notes } = req.body;

    if (!storeId || !isValidUUID(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID' });
    }

    const openedByStaffId = await resolveStaffId(openedBy || null);
    const openedByDisplayName = typeof openedByName === 'string' ? openedByName.trim() : '';
    const userNotes = typeof notes === 'string' ? notes.trim() : '';
    const openingNotes = openedByDisplayName
      ? `[Opened by ${openedByDisplayName}]${userNotes ? ` ${userNotes}` : ''}`
      : userNotes;

    // Get store's timezone and calculate current date/time
    const { today, now, timezone: storeTimezone } = await timezoneService.getBusinessDateAndNow(storeId);
    const bizResult = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [storeId]);
    const businessId = bizResult.rows[0]?.business_id;

    // Check for stale unclosed records from previous days for this store
    // Cross-midnight aware: a session is stale only if:
    //   - operation_date < today AND no scheduled_close_at (old records), OR
    //   - scheduled_close_at has passed (including grace period for cross-midnight)
    const staleCheck = await pool.query(`
      SELECT operation_date, opened_at, opening_cash, scheduled_close_at,
             COALESCE(actual_closing_balance, opening_cash) as "carryForwardCash"
      FROM store_daily_operations
      WHERE store_id = $1
        AND status = 'opened'
        AND closed_at IS NULL
        AND (
          (scheduled_close_at IS NULL AND operation_date < $2)
          OR (scheduled_close_at IS NOT NULL AND scheduled_close_at < NOW() - INTERVAL '30 minutes')
        )
      ORDER BY operation_date DESC
      LIMIT 1
    `, [storeId, today]);

    const { confirmStaleClose } = req.body;

    if (staleCheck.rows.length > 0 && !confirmStaleClose) {
      // Stale record found — ask user to confirm before proceeding
      const stale = staleCheck.rows[0];
      return res.status(409).json({
        error: 'previous_day_not_closed',
        message: `Store was not closed on ${new Date(stale.operation_date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}. Cash balance: ₹${Number(stale.carryForwardCash || 0).toLocaleString('en-IN')}`,
        staleDate: stale.operation_date,
        carryForwardCash: Number(stale.carryForwardCash || 0),
        openingCashFromStale: Number(stale.opening_cash || 0)
      });
    }

    // Close stale records if user confirmed (or if none exist)
    if (staleCheck.rows.length > 0 && confirmStaleClose) {
      // Compute galla balance for each stale record
      const staleOpenRows = await pool.query(
        `SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND operation_date < $2 AND status = 'opened' AND closed_at IS NULL`,
        [storeId, today]
      );
      for (const sr of staleOpenRows.rows) {
        const sDate = sr.operation_date instanceof Date ? sr.operation_date.toISOString().slice(0, 10) : String(sr.operation_date).slice(0, 10);
        const gallaBalance = await computeGallaBalance(storeId, sDate);
        await pool.query(`
          UPDATE store_daily_operations
          SET closed_at = opened_at + INTERVAL '12 hours', status = 'closed', updated_at = $1, auto_closed = true,
              closing_cash = CASE WHEN $4::numeric >= 0 THEN $4 ELSE COALESCE(actual_closing_balance, opening_cash) END,
              actual_closing_balance = CASE WHEN $4::numeric >= 0 THEN $4 ELSE COALESCE(actual_closing_balance, opening_cash) END,
              expected_closing_balance = CASE WHEN $4::numeric >= 0 THEN $4 ELSE expected_closing_balance END,
              closing_notes = COALESCE(closing_notes, '') || ' [Auto-closed: previous day not closed, closing balance from galla]'
          WHERE store_id = $2 AND operation_date = $3 AND status = 'opened' AND closed_at IS NULL
        `, [now, storeId, sDate, gallaBalance]);
      }

      await pool.query(`
        UPDATE stores SET operational_status = 'closed', updated_at = $1
        WHERE store_id = $2 AND operational_status = 'open'
      `, [now, storeId]);
    }

    // Try atomic UPDATE first (for pre-created records without opened_at)
    const updateResult = await pool.query(`
      UPDATE store_daily_operations
      SET opened_at = $1, opening_notes = $2, opening_cash = $3, status = 'opened', updated_at = $1, opening_responsibility_accepted = true, opened_by = $6
      WHERE store_id = $4 AND operation_date = $5 AND opened_at IS NULL
      RETURNING *
    `, [now, openingNotes, openingCash || 0, storeId, today, openedByStaffId]);

    if (updateResult.rows.length === 0) {
      // Check if already opened (vs no record exists)
      const existing = await pool.query(
        'SELECT opened_at FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
        [storeId, today]
      );
      if (existing.rows.length > 0 && existing.rows[0].opened_at) {
        return res.status(400).json({
          error: 'Store already opened today',
          message: 'This store has already been opened today. Each store can only be opened once per day.'
        });
      }
      // No record exists — insert new one
      await pool.query(`
        INSERT INTO store_daily_operations (store_id, business_id, operation_date, opened_at, opening_notes, opening_cash, status, opening_responsibility_accepted, opened_by)
        VALUES ($1, $2, $3, $4, $5, $6, 'opened', true, $7)
      `, [storeId, businessId, today, now, openingNotes, openingCash || 0, openedByStaffId]);
    }
    // Update stores table with last_opened_at so other features (clock-in, etc.) know the store is active
    await pool.query(
      'UPDATE stores SET last_opened_at = $1, last_opened_by = $2, operational_status = $3, updated_at = $1 WHERE store_id = $4',
      [now, openedByStaffId, 'open', storeId]
    );

    // Phase 4: Set scheduled_close_at and closes_next_day for cross-midnight support
    try {
      const storeHoursResult = await pool.query(
        'SELECT opening_time, closing_time, close_day_offset FROM stores WHERE store_id = $1',
        [storeId]
      );
      const storeHours = storeHoursResult.rows[0];
      if (storeHours?.closing_time) {
        const [openH] = (storeHours.opening_time || '09:00:00').split(':').map(Number);
        const [closeH, closeM] = storeHours.closing_time.split(':').map(Number);
        // Auto-detect cross-midnight: closing_time < opening_time (e.g., 01:00 < 09:00)
        const crossesMidnight = storeHours.close_day_offset === 1 || closeH < openH;

        // Calculate scheduled close in IST, then store as UTC
        const todayParts = today.split('-').map(Number);
        let closeYear = todayParts[0], closeMonth = todayParts[1], closeDay = todayParts[2];
        if (crossesMidnight) {
          const nextDate = new Date(closeYear, closeMonth - 1, closeDay + 1);
          closeYear = nextDate.getFullYear();
          closeMonth = nextDate.getMonth() + 1;
          closeDay = nextDate.getDate();
        }
        const scheduledCloseIST = `${closeYear}-${String(closeMonth).padStart(2, '0')}-${String(closeDay).padStart(2, '0')}T${String(closeH).padStart(2, '0')}:${String(closeM).padStart(2, '0')}:00+05:30`;
        const scheduledCloseUTC = new Date(scheduledCloseIST);

        await pool.query(`
          UPDATE store_daily_operations
          SET scheduled_close_at = $1, closes_next_day = $2
          WHERE store_id = $3 AND operation_date = $4
        `, [scheduledCloseUTC, crossesMidnight, storeId, today]);
      }
    } catch (schedErr) {
      // Non-critical — don't fail the store open if this errors
      console.error('Error setting scheduled_close_at:', schedErr);
    }

    res.json({ success: true, message: 'Store opened successfully' });
  } catch (error) {
    console.error('Error opening store:', error);
    res.status(500).json({ error: 'Failed to open store' });
  }
});

app.put('/api/store-operations/update-opening-cash', async (req, res) => {
  try {
    const { storeId, openingCash, updatedBy } = req.body;

    if (!storeId || !isValidUUID(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID' });
    }
    const cashAmount = parseFloat(openingCash);
    if (isNaN(cashAmount) || cashAmount < 0) {
      return res.status(400).json({ error: 'Opening cash must be a non-negative number' });
    }

    const { today } = await timezoneService.getBusinessDateAndNow(storeId);

    const result = await pool.query(`
      UPDATE store_daily_operations
      SET opening_cash = $1, updated_at = NOW(),
          opening_notes = COALESCE(opening_notes, '') || $4
      WHERE store_id = $2 AND operation_date = $3 AND status = 'opened' AND closed_at IS NULL
      RETURNING opening_cash
    `, [cashAmount, storeId, today, ` [Opening cash updated to ${cashAmount}]`]);

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Store is not currently open. Opening cash can only be updated while the store is open.' });
    }

    res.json({ success: true, openingCash: parseFloat(result.rows[0].opening_cash) });
  } catch (error) {
    console.error('Error updating opening cash:', error);
    res.status(500).json({ error: 'Failed to update opening cash' });
  }
});

// Pre-close review — full day summary before closing
app.get('/api/store-operations/pre-close-review/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { businessId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    // Get current open operation
    const opResult = await pool.query(`
      SELECT operation_id, operation_date, opening_cash, opened_at, opened_by
      FROM store_daily_operations
      WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL
      ORDER BY operation_date DESC LIMIT 1
    `, [storeId]);

    if (opResult.rows.length === 0) {
      return sendBadRequest(res, 'Store is not currently open');
    }

    const op = opResult.rows[0];
    const today = op.operation_date instanceof Date ? op.operation_date.toISOString().split('T')[0] : String(op.operation_date).split('T')[0];
    const openingCash = parseFloat(op.opening_cash) || 0;

    // Get opener name
    let openedByName = '';
    if (op.opened_by) {
      const opener = await pool.query('SELECT u.display_name FROM staff s JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = $1', [op.opened_by]);
      openedByName = opener.rows[0]?.display_name || '';
    }

    // Sessions by employee
    const sessResult = await pool.query(`
      SELECT sh.employee_id, sh.employee_name, COUNT(*) as sessions,
        SUM(sh.total_amount) as total,
        SUM(COALESCE(sh.tip_amount, 0)) as tips,
        SUM(CASE WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'CASH')::numeric, 0)
            WHEN sh.payment_method = 'CASH' THEN sh.total_amount + COALESCE(sh.tip_amount, 0) ELSE 0 END) as cash,
        SUM(CASE WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'UPI')::numeric, 0)
            WHEN sh.payment_method = 'UPI' THEN sh.total_amount + COALESCE(sh.tip_amount, 0) ELSE 0 END) as upi,
        SUM(CASE WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'CARD')::numeric, 0)
            WHEN sh.payment_method = 'CARD' THEN sh.total_amount + COALESCE(sh.tip_amount, 0) ELSE 0 END) as card,
        SUM(CASE WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'ONLINE')::numeric, 0)
            WHEN sh.payment_method = 'ONLINE' THEN sh.total_amount + COALESCE(sh.tip_amount, 0) ELSE 0 END) as online,
        SUM(CASE WHEN sh.split_payments IS NOT NULL THEN COALESCE((sh.split_payments->>'CREDIT')::numeric, 0)
            WHEN sh.payment_method = 'CREDIT' THEN sh.total_amount ELSE 0 END) as credit
      FROM service_history sh
      WHERE sh.store_id = $1 AND sh.business_date = $2::date AND sh.is_deleted = false AND sh.status = 'completed'
      GROUP BY sh.employee_id, sh.employee_name ORDER BY sh.employee_name
    `, [storeId, today]);

    const employees = sessResult.rows.map(r => ({
      employeeId: r.employee_id,
      name: r.employee_name,
      sessions: parseInt(r.sessions),
      total: parseFloat(r.total) || 0,
      tips: parseFloat(r.tips) || 0,
      cash: parseFloat(r.cash) || 0,
      upi: parseFloat(r.upi) || 0,
      card: parseFloat(r.card) || 0,
      online: parseFloat(r.online) || 0,
      credit: parseFloat(r.credit) || 0,
    }));

    const totalSessions = employees.reduce((s, e) => s + e.sessions, 0);
    const totalRevenue = employees.reduce((s, e) => s + e.total, 0);
    const totalCash = employees.reduce((s, e) => s + e.cash, 0);
    const totalUpi = employees.reduce((s, e) => s + e.upi, 0);
    const totalCard = employees.reduce((s, e) => s + e.card, 0);
    const totalOnline = employees.reduce((s, e) => s + e.online, 0);
    const totalCredit = employees.reduce((s, e) => s + e.credit, 0);
    const totalTips = employees.reduce((s, e) => s + e.tips, 0);

    // Cash ops (expenses + cash-in)
    const opsResult = await pool.query(`
      SELECT co.type, co.category, co.amount, co.description,
        COALESCE(u.display_name, u2.display_name, 'Unknown') as performed_by
      FROM cash_ops co
      LEFT JOIN staff s ON co.recorded_by = s.staff_id
      LEFT JOIN users u ON s.user_id = u.user_id
      LEFT JOIN users u2 ON co.recorded_by::text = u2.user_id::text
      WHERE co.store_id = $1 AND co.date = $2
      ORDER BY co.created_at
    `, [storeId, today]);

    const cashOps = opsResult.rows.map(r => ({
      type: r.type,
      category: r.category,
      amount: parseFloat(r.amount),
      description: r.description,
      performedBy: r.performed_by,
    }));
    const totalCashIn = cashOps.filter(o => o.type === 'IN').reduce((s, o) => s + o.amount, 0);
    const totalCashOut = cashOps.filter(o => o.type === 'OUT').reduce((s, o) => s + o.amount, 0);

    // Advances
    const btz = await timezoneService.getBusinessTimezone(businessId as string);
    const advResult = await pool.query(`
      SELECT cr.requester_name, cr.amount
      FROM cash_requests cr
      LEFT JOIN store_daily_operations sdo ON sdo.store_id = cr.store_id
        AND sdo.opened_at IS NOT NULL
        AND to_timestamp(cr.processed_at / 1000) >= sdo.opened_at
        AND (sdo.closed_at IS NULL OR to_timestamp(cr.processed_at / 1000) <= sdo.closed_at)
      WHERE cr.store_id = $1 AND cr.status = 'APPROVED'
        AND COALESCE(sdo.operation_date, DATE(to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE $3)) = $2::date
    `, [storeId, today, btz]);

    const advances = advResult.rows.map(r => ({
      name: r.requester_name,
      amount: parseFloat(r.amount),
    }));
    const totalAdvances = advances.reduce((s, a) => s + a.amount, 0);

    // Expected balance
    const expectedBalance = openingCash + totalCash + totalCashIn - totalCashOut - totalAdvances;

    sendSuccess(res, {
      operationDate: today,
      openingCash,
      openedAt: op.opened_at,
      openedByName,
      employees,
      totalSessions,
      totalRevenue,
      totalCash,
      totalUpi,
      totalCard,
      totalOnline,
      totalCredit,
      totalTips,
      cashOps,
      totalCashIn,
      totalCashOut,
      advances,
      totalAdvances,
      expectedBalance,
    });
  } catch (error) {
    console.error('Error fetching pre-close review:', error);
    sendInternalError(res, 'Failed to fetch pre-close review');
  }
});

app.post('/api/store-operations/close', async (req, res) => {
  try {
    const { storeId, closedBy, closedByName, closingCash, expectedClosingBalance, cashVariance, notes, forceClose } = req.body;

    if (!storeId || !isValidUUID(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID' });
    }

    const closedByStaffId = await resolveStaffId(closedBy || null);

    // Get store's timezone and calculate current date/time
    const { today, now } = await timezoneService.getBusinessDateAndNow(storeId);

    // Find the open operation - could be today or a previous day
    const existing = await pool.query(`
      SELECT * FROM store_daily_operations
      WHERE store_id = $1
        AND status = 'opened'
        AND opened_at IS NOT NULL
        AND closed_at IS NULL
      ORDER BY operation_date DESC
      LIMIT 1
    `, [storeId]);

    if (existing.rows.length === 0) {
      return res.status(400).json({
        error: 'Store not opened',
        message: 'Cannot close a store that has not been opened.'
      });
    }

    const operationRecord = existing.rows[0];
    const operationDate = operationRecord.operation_date;

    // Check for clocked-in employees at this store
    // Option C safety net: exclude staff who have been transferred to another store
    // (their primary_store_id no longer matches this store)
    const clockedInStaff = await pool.query(`
      SELECT ecr.staff_id, u.display_name as name
      FROM employee_clock_records ecr
      JOIN staff st ON st.staff_id = ecr.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE (ecr.store_id = $1 OR ecr.current_working_store_id = $1)
        AND ecr.status = 'clocked_in'
        AND ecr.clock_out_time IS NULL
        AND ecr.is_deleted = false
        AND (st.primary_store_id = $1 OR ecr.current_working_store_id = $1)
    `, [storeId]);

    if (clockedInStaff.rows.length > 0 && !forceClose) {
      const staffNames = clockedInStaff.rows.map(s => s.name).join(', ');
      return res.status(400).json({
        error: 'Staff still clocked in',
        message: `Cannot close store. The following staff are still clocked in: ${staffNames}. All staff must clock out before closing the store.`,
        clockedInStaff: clockedInStaff.rows
      });
    }

    const { closingResponsibility } = req.body;

    if (!closingResponsibility) {
      return res.status(400).json({
        error: 'Responsibility not accepted',
        message: 'You must accept responsibility for the close out balance.'
      });
    }

    await pool.query(`
      UPDATE store_daily_operations
      SET closed_at = $1, closing_notes = $2, status = 'closed', updated_at = $1,
          actual_closing_balance = $5, expected_closing_balance = $8, cash_variance = $9,
          closing_responsibility_accepted = $6, closed_by = $7
      WHERE store_id = $3 AND operation_date = $4
    `, [now, notes || '', storeId, operationDate, closingCash || 0, closingResponsibility === true, closedByStaffId, expectedClosingBalance || 0, cashVariance || 0]);

    // Also close any stale unclosed records from previous days to prevent ghost "open" status
    const staleOtherDays = await pool.query(
      `SELECT operation_date FROM store_daily_operations WHERE store_id = $1 AND operation_date != $2 AND status = 'opened' AND closed_at IS NULL`,
      [storeId, operationDate]
    );
    for (const sr of staleOtherDays.rows) {
      const sDate = sr.operation_date instanceof Date ? sr.operation_date.toISOString().slice(0, 10) : String(sr.operation_date).slice(0, 10);
      const gallaBalance = await computeGallaBalance(storeId, sDate);
      await pool.query(`
        UPDATE store_daily_operations
        SET closed_at = $1, status = 'closed', updated_at = $1, auto_closed = true,
            closing_cash = CASE WHEN $4::numeric >= 0 THEN $4 ELSE COALESCE(actual_closing_balance, opening_cash) END,
            actual_closing_balance = CASE WHEN $4::numeric >= 0 THEN $4 ELSE COALESCE(actual_closing_balance, opening_cash) END,
            expected_closing_balance = CASE WHEN $4::numeric >= 0 THEN $4 ELSE expected_closing_balance END,
            closing_notes = COALESCE(closing_notes, '') || ' [Auto-closed: stale record, closing balance from galla]'
        WHERE store_id = $2 AND operation_date = $3 AND status = 'opened' AND closed_at IS NULL
      `, [now, storeId, sDate, gallaBalance]);
    }

    // Update stores table with last_closed_at
    await pool.query(
      'UPDATE stores SET last_closed_at = $1, operational_status = $2, updated_at = $1 WHERE store_id = $3',
      [now, 'closed', storeId]
    );

    res.json({ success: true, message: 'Store closed successfully' });
  } catch (error) {
    console.error('Error closing store:', error);
    res.status(500).json({ error: 'Failed to close store' });
  }
});

// Reverse a same-day store closure (owner only)
app.post('/api/store-operations/reverse-close', async (req, res) => {
  const client = await pool.connect();
  try {
    const { storeId, reversedBy, reversedByName, reason } = req.body;

    if (!storeId || !isValidUUID(storeId)) {
      return res.status(400).json({ error: 'Invalid store ID' });
    }
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({ error: 'A reason for reversal is required' });
    }

    // Owner check - verify requester is an owner for this store's business
    if (!reversedBy || !isValidUUID(reversedBy)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    // reversedBy may be a staff_id (from currentUser.id) or user_id — check both
    const ownerCheck = await pool.query(`
      SELECT u.user_id, u.user_type, s.business_id
      FROM users u
      JOIN stores s ON s.business_id = u.business_id
      WHERE s.store_id = $2 AND u.user_type = 'owner' AND u.status = 'active'
        AND (u.user_id = $1 OR u.user_id IN (SELECT user_id FROM staff WHERE staff_id = $1))
    `, [reversedBy, storeId]);

    if (ownerCheck.rows.length === 0) {
      return res.status(403).json({
        error: 'Permission denied',
        message: 'Only business owners can reverse a store closure'
      });
    }

    // Get today's business date for this store
    const { today, now } = await timezoneService.getBusinessDateAndNow(storeId);

    // Find today's closed operation
    const closedOp = await pool.query(
      `SELECT * FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2 AND status = 'closed'`,
      [storeId, today]
    );

    if (closedOp.rows.length === 0) {
      return res.status(400).json({
        error: 'No closed operation found',
        message: 'There is no closed store operation for today to reverse.'
      });
    }

    const operation = closedOp.rows[0];

    await client.query('BEGIN');

    // Build audit snapshot of original closure
    const closureSnapshot = JSON.stringify({
      closed_at: operation.closed_at,
      closed_by: operation.closed_by,
      closing_notes: operation.closing_notes,
      actual_closing_balance: operation.actual_closing_balance,
      expected_closing_balance: operation.expected_closing_balance,
      cash_variance: operation.cash_variance,
      auto_closed: operation.auto_closed
    });
    const auditNote = `\n[CLOSURE REVERSED by ${reversedByName || 'Owner'} at ${now.toISOString()} | Reason: ${reason.trim()} | Original closure: ${closureSnapshot}]`;
    const updatedNotes = (operation.opening_notes || '') + auditNote;

    // Reset store_daily_operations to opened state
    await client.query(`
      UPDATE store_daily_operations
      SET status = 'opened',
          closed_at = NULL,
          closed_by = NULL,
          closing_notes = NULL,
          actual_closing_balance = NULL,
          expected_closing_balance = NULL,
          cash_variance = NULL,
          closing_responsibility_accepted = FALSE,
          auto_closed = FALSE,
          auto_closed_at = NULL,
          opening_notes = $1,
          updated_at = $2
      WHERE store_id = $3 AND operation_date = $4
    `, [updatedNotes, now, storeId, today]);

    // Restore force-clocked-out employees (only those force-logged-out, not manually clocked out)
    const forceClocked = await client.query(`
      SELECT clock_id, staff_id, store_id, current_working_store_id, clock_in_time, break_hours
      FROM employee_clock_records
      WHERE (store_id = $1 OR current_working_store_id = $1)
        AND clock_date = $2
        AND clock_out_method = 'force_logout'
        AND is_deleted = false
    `, [storeId, today]);

    let restoredCount = 0;
    for (const record of forceClocked.rows) {
      // Restore clock record - keep original clock_in_time and break_hours intact
      await client.query(`
        UPDATE employee_clock_records
        SET clock_out_time = NULL,
            clock_out_method = NULL,
            clock_out_gps_lat = NULL,
            clock_out_gps_lng = NULL,
            clock_out_gps_accuracy = NULL,
            actual_hours = NULL,
            break_start_time = NULL,
            status = 'clocked_in',
            clock_out_notes = CONCAT(COALESCE(clock_out_notes, ''), $1::text),
            updated_at = $2
        WHERE clock_id = $3
      `, [` | [Restored by closure reversal at ${now.toISOString()}]`, now, record.clock_id]);

      // Recreate tracking session
      try {
        await client.query(`
          INSERT INTO employee_tracking_sessions
            (staff_id, store_id, clock_record_id, status, tracking_reason, started_at)
          VALUES ($1, $2, $3, 'active', 'closure_reversal', $4)
        `, [record.staff_id, record.current_working_store_id || record.store_id, record.clock_id, now]);
      } catch (trackingError) {
        console.error('Error creating tracking session during reversal (non-fatal):', trackingError);
      }

      restoredCount++;
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: `Store closure reversed successfully. ${restoredCount} employee shift(s) restored.`,
      restoredStaffCount: restoredCount
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error reversing store closure:', error);
    res.status(500).json({ error: 'Failed to reverse store closure' });
  } finally {
    client.release();
  }
});

// Get clocked-in staff for a store (includes employees currently working here, even if assigned elsewhere)
app.get('/api/store-operations/clocked-in-staff/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;

    const result = await pool.query(`
      SELECT ecr.staff_id as "staffId",
             ecr.clock_id as "clockId",
             u.display_name as name,
             ecr.clock_in_time as "clockInTime",
             ecr.clock_date as "clockDate",
             ecr.store_id as "clockInStoreId",
             ecr.current_working_store_id as "currentWorkingStoreId",
             s_clock.store_name as "clockInStoreName",
             s_current.store_name as "currentStoreName"
      FROM employee_clock_records ecr
      JOIN staff st ON st.staff_id = ecr.staff_id
      JOIN users u ON u.user_id = st.user_id
      LEFT JOIN stores s_clock ON s_clock.store_id = ecr.store_id
      LEFT JOIN stores s_current ON s_current.store_id = ecr.current_working_store_id
      WHERE COALESCE(ecr.current_working_store_id, ecr.store_id) = $1
        AND ecr.status = 'clocked_in'
        AND ecr.clock_out_time IS NULL
        AND ecr.is_deleted = false
      ORDER BY ecr.clock_in_time ASC
    `, [storeId]);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching clocked-in staff:', error);
    res.json([]);
  }
});

// Force clock-out all staff at a store
app.post('/api/store-operations/force-clockout-all/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { forcedBy, forcedByName } = req.body;

    // Get current UTC time from timezone service
    const now = await timezoneService.getNowUTC();

    // Find all clocked-in staff at this store
    // Include both: staff who clocked in at this store AND staff currently working here (multi-store employees)
    const clockedInResult = await pool.query(`
      SELECT ecr.clock_id, ecr.staff_id, ecr.clock_in_time, ecr.store_id as original_store_id,
             ecr.current_working_store_id, u.display_name as name
      FROM employee_clock_records ecr
      JOIN staff st ON st.staff_id = ecr.staff_id
      JOIN users u ON u.user_id = st.user_id
      WHERE (ecr.store_id = $1 OR ecr.current_working_store_id = $1)
        AND ecr.status = 'clocked_in'
        AND ecr.clock_out_time IS NULL
        AND ecr.is_deleted = false
    `, [storeId]);

    if (clockedInResult.rows.length === 0) {
      return res.json({ success: true, message: 'No staff to clock out', count: 0 });
    }

    // Force clock-out each staff member
    const clockIds = clockedInResult.rows.map(r => r.clock_id);
    const now_ts = now.getTime();
    
    // Calculate actual hours for each staff member
    await Promise.all(clockedInResult.rows.map(async (record) => {
      const clockInTime = new Date(record.clock_in_time).getTime();
      const actualHours = Math.max(0, (now_ts - clockInTime) / (1000 * 60 * 60));
      
      const noteText = `Force logged out by ${forcedByName || 'Manager'} during store close`;
      await pool.query(`
        UPDATE employee_clock_records
        SET
          clock_out_time = $1,
          clock_out_method = 'force_logout',
          status = 'clocked_out',
          updated_at = $1,
          actual_hours = $3,
          clock_out_notes = CONCAT(COALESCE(clock_out_notes, ''), $4::text)
        WHERE clock_id = $2
      `, [now, record.clock_id, actualHours, noteText]);
    }));

    // End tracking sessions for Live Map
    const staffIds = clockedInResult.rows.map(r => r.staff_id);
    await pool.query(`
      UPDATE employee_tracking_sessions
      SET ended_at = $1, end_reason = 'force_clockout', status = 'ended', updated_at = $1
      WHERE staff_id = ANY($2) AND ended_at IS NULL AND status = 'active'
    `, [now, staffIds]);

    const staffNames = clockedInResult.rows.map(r => r.name).join(', ');
    res.json({ 
      success: true, 
      message: `Force clocked out ${clockedInResult.rows.length} staff: ${staffNames}`,
      count: clockedInResult.rows.length,
      staff: clockedInResult.rows.map(r => ({ staffId: r.staff_id, name: r.name }))
    });
  } catch (error) {
    console.error('Error force clocking out staff:', error);
    res.status(500).json({ error: 'Failed to force clock out staff' });
  }
});

app.get('/api/store-operations/expected-balance/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const dateParam = req.query.date as string | undefined;
    let today: string;
    let btz: string;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      today = dateParam;
    } else {
      // If store is currently open from a previous day, use that operation date
      const openOp = await pool.query(
        `SELECT operation_date FROM store_daily_operations
         WHERE store_id = $1 AND status = 'opened' AND closed_at IS NULL
         ORDER BY operation_date DESC LIMIT 1`,
        [storeId]
      );
      if (openOp.rows.length > 0) {
        today = openOp.rows[0].operation_date.toISOString().split('T')[0];
      } else {
        const bizDate = await timezoneService.getBusinessDateAndNow(storeId);
        today = bizDate.today;
      }
    }
    // Get business timezone for date-aware queries
    const storeRow = await pool.query('SELECT business_id FROM stores WHERE store_id = $1', [storeId]);
    btz = storeRow.rows[0]?.business_id
      ? await timezoneService.getBusinessTimezone(storeRow.rows[0].business_id)
      : 'Asia/Kolkata';

    // Get opening cash from today's store operation
    const opsResult = await pool.query(
      'SELECT opening_cash FROM store_daily_operations WHERE store_id = $1 AND operation_date = $2',
      [storeId, today]
    );

    const openingCash = parseFloat(opsResult.rows[0]?.opening_cash || 0);

    // Get cash from service sessions (split_payments->>'CASH') — timezone-aware
    const cashResult = await pool.query(`
      SELECT COALESCE(SUM(
        CASE
          WHEN split_payments IS NOT NULL THEN COALESCE((split_payments->>'CASH')::numeric, 0)
          WHEN payment_method = 'CASH' THEN total_amount + COALESCE(tip_amount, 0)
          ELSE 0
        END
      ), 0) as total_cash
      FROM service_history
      WHERE store_id = $1 AND business_date = $2::date AND is_deleted = false
    `, [storeId, today]);

    const todayCash = parseFloat(cashResult.rows[0]?.total_cash || 0);

    // Get approved cash advances (outflow)
    // Hybrid: use store session business date when processed, fallback to IST date of request_date
    const advancesResult = await pool.query(`
      SELECT COALESCE(SUM(cr.amount), 0) as total_advances
      FROM cash_requests cr
      LEFT JOIN store_daily_operations sdo ON sdo.store_id = cr.store_id
        AND sdo.opened_at IS NOT NULL
        AND to_timestamp(cr.processed_at / 1000) >= sdo.opened_at
        AND (sdo.closed_at IS NULL OR to_timestamp(cr.processed_at / 1000) <= sdo.closed_at)
      WHERE cr.store_id = $1 AND cr.status = 'APPROVED'
        AND COALESCE(sdo.operation_date, DATE(to_timestamp(cr.request_date / 1000) AT TIME ZONE 'UTC' AT TIME ZONE $3)) = $2::date
    `, [storeId, today, btz]);

    const totalAdvances = parseFloat(advancesResult.rows[0]?.total_advances || 0);

    // Get store expenses (outflow - type = 'OUT') and cash-ins (inflow - type = 'IN')
    const expensesResult = await pool.query(`
      SELECT COALESCE(SUM(CASE WHEN type = 'OUT' THEN amount ELSE 0 END), 0) as total_expenses,
             COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE 0 END), 0) as total_cash_in
      FROM cash_ops
      WHERE store_id = $1 AND date = $2
    `, [storeId, today]);

    const totalExpenses = parseFloat(expensesResult.rows[0]?.total_expenses || 0);
    const totalCashIn = parseFloat(expensesResult.rows[0]?.total_cash_in || 0);

    // Net Cash in Drawer = Opening + Sales Cash + Cash-Ins - Advances - Expenses
    const expectedBalance = openingCash + todayCash + totalCashIn - totalAdvances - totalExpenses;

    res.json({
      expectedBalance,
      openingCash,
      todayCash,
      totalCashIn,
      totalAdvances,
      totalExpenses
    });
  } catch (error) {
    console.error('Error calculating expected balance:', error);
    res.json({ expectedBalance: 0, openingCash: 0, todayCash: 0, totalCashIn: 0, totalAdvances: 0, totalExpenses: 0 });
  }
});

app.patch('/api/store-operations/update-cash', async (req, res) => {
  try {
    const { storeId, openingCash } = req.body;
    const today = new Date().toISOString().split('T')[0];
    
    await pool.query(`
      UPDATE store_daily_operations 
      SET total_cash_collected = $1, updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $2 AND operation_date = $3
    `, [openingCash || 0, storeId, today]);
    
    res.json({ success: true, message: 'Opening cash updated' });
  } catch (error) {
    console.error('Error updating opening cash:', error);
    res.status(500).json({ error: 'Failed to update opening cash' });
  }
});

// Get store operations history
app.get('/api/store-operations/history', async (req, res) => {
  try {
    const { storeId, startDate, endDate, status, businessId } = req.query;
    const pagination = parsePaginationParams(req.query);

    let query = `
      SELECT
        sdo.id,
        sdo.store_id as "storeId",
        s.store_name as "storeName",
        TO_CHAR(sdo.operation_date, 'YYYY-MM-DD') as "operationDate",
        sdo.opened_at as "openedAt",
        sdo.opened_by as "openedBy",
        COALESCE(
          NULLIF(opened_staff.full_name, ''),
          NULLIF(opened_staff_user.display_name, ''),
          NULLIF(TRIM(CONCAT(COALESCE(opened_staff_user.first_name, ''), ' ', COALESCE(opened_staff_user.last_name, ''))), ''),
          NULLIF(opened_user_direct.display_name, ''),
          NULLIF(TRIM(CONCAT(COALESCE(opened_user_direct.first_name, ''), ' ', COALESCE(opened_user_direct.last_name, ''))), ''),
          NULLIF((regexp_match(COALESCE(sdo.opening_notes, ''), '\\[Opened by ([^\\]]+)\\]'))[1], '')
        ) as "openedByName",
        sdo.closed_at as "closedAt",
        sdo.closed_by as "closedBy",
        COALESCE(
          NULLIF(closed_staff.full_name, ''),
          NULLIF(closed_staff_user.display_name, ''),
          NULLIF(TRIM(CONCAT(COALESCE(closed_staff_user.first_name, ''), ' ', COALESCE(closed_staff_user.last_name, ''))), ''),
          NULLIF(closed_user_direct.display_name, ''),
          NULLIF(TRIM(CONCAT(COALESCE(closed_user_direct.first_name, ''), ' ', COALESCE(closed_user_direct.last_name, ''))), '')
        ) as "closedByName",
        sdo.opening_cash as "openingCash",
        sdo.actual_closing_balance as "closingCash",
        sdo.expected_closing_balance as "expectedClosingBalance",
        sdo.cash_variance as "cashVariance",
        sdo.opening_notes as "openingNotes",
        sdo.closing_notes as "closingNotes",
        sdo.status,
        sdo.auto_closed as "autoClosed",
        sdo.opening_responsibility_accepted as "openingResponsibilityAccepted",
        sdo.closing_responsibility_accepted as "closingResponsibilityAccepted",
        sdo.created_at as "createdAt"
      FROM store_daily_operations sdo
      LEFT JOIN stores s ON sdo.store_id = s.store_id
      LEFT JOIN staff opened_staff ON sdo.opened_by::uuid = opened_staff.staff_id
      LEFT JOIN users opened_staff_user ON opened_staff.user_id = opened_staff_user.user_id
      LEFT JOIN users opened_user_direct ON sdo.opened_by::uuid = opened_user_direct.user_id
      LEFT JOIN staff closed_staff ON sdo.closed_by::uuid = closed_staff.staff_id
      LEFT JOIN users closed_staff_user ON closed_staff.user_id = closed_staff_user.user_id
      LEFT JOIN users closed_user_direct ON sdo.closed_by::uuid = closed_user_direct.user_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (businessId) {
      query += ` AND s.business_id = $${paramIndex++}`;
      params.push(businessId);
    }

    if (storeId) {
      query += ` AND sdo.store_id = $${paramIndex++}`;
      params.push(storeId);
    }

    if (startDate) {
      query += ` AND sdo.operation_date >= $${paramIndex++}`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND sdo.operation_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    if (status) {
      query += ` AND sdo.status = $${paramIndex++}`;
      params.push(status);
    }

    // Get total count
    const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) FROM');
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0]?.count || '0');

    // Add ordering and pagination
    query += ` ORDER BY sdo.operation_date DESC, sdo.opened_at DESC`;
    query += ` LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(pagination.limit, pagination.offset);

    const result = await pool.query(query, params);

    res.json({
      data: result.rows,
      pagination: {
        ...pagination,
        total,
        totalPages: Math.ceil(total / pagination.limit)
      }
    });
  } catch (error) {
    console.error('Error fetching store operations history:', error);
    res.status(500).json({ error: 'Failed to fetch store operations history' });
  }
});

// Get store operations summary statistics
app.get('/api/store-operations/stats', async (req, res) => {
  try {
    const { storeId, startDate, endDate } = req.query;

    let params: any[] = [];
    let paramIndex = 1;
    let whereClause = 'WHERE 1=1';

    if (storeId) {
      whereClause += ` AND store_id = $${paramIndex++}`;
      params.push(storeId);
    }

    if (startDate) {
      whereClause += ` AND operation_date >= $${paramIndex++}`;
      params.push(startDate);
    }

    if (endDate) {
      whereClause += ` AND operation_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    const query = `
      SELECT
        COUNT(*) as "totalOperations",
        COUNT(CASE WHEN status = 'closed' THEN 1 END) as "completedOperations",
        COUNT(CASE WHEN status = 'opened' THEN 1 END) as "pendingOperations",
        COALESCE(SUM(total_cash_collected), 0) as "totalOpeningCash",
        COALESCE(SUM(actual_closing_balance), 0) as "totalClosingCash",
        COALESCE(SUM(COALESCE(cash_variance, 0)), 0) as "totalVariance",
        COUNT(CASE WHEN COALESCE(cash_variance, 0) < 0 THEN 1 END) as "negativeVarianceCount",
        COUNT(CASE WHEN COALESCE(cash_variance, 0) > 0 THEN 1 END) as "positiveVarianceCount",
        COALESCE(AVG(EXTRACT(EPOCH FROM (closed_at - opened_at)) / 3600), 0) as "avgStoreHours"
      FROM store_daily_operations
      ${whereClause}
    `;

    const result = await pool.query(query, params);
    res.json({ data: result.rows[0] });
  } catch (error) {
    console.error('Error fetching store operations stats:', error);
    res.status(500).json({ error: 'Failed to fetch store operations stats' });
  }
});

// ============= COMMISSION API ENDPOINTS =============

// Get commission entries with filters
app.get('/api/commissions', async (req, res) => {
  try {
    const { staffId, storeId, status, sourceType, dateFrom, dateTo, payoutId, businessId } = req.query;
    const pagination = parsePaginationParams(req.query);

    let query = `
      SELECT
        ce.entry_id as "entryId",
        ce.staff_id as "staffId",
        ce.store_id as "storeId",
        ce.source_type as "sourceType",
        ce.source_id as "sourceId",
        ce.service_amount as "serviceAmount",
        ce.tip_amount as "tipAmount",
        ce.commission_type as "commissionType",
        ce.commission_rate as "commissionRate",
        ce.commission_amount as "commissionAmount",
        ce.entry_date as "entryDate",
        ce.description,
        ce.status,
        ce.payout_id as "payoutId",
        ce.created_at as "createdAt",
        u.display_name as "staffName",
        s.store_name as "storeName"
      FROM commission_entries ce
      LEFT JOIN staff st ON ce.staff_id = st.staff_id
      LEFT JOIN users u ON st.user_id = u.user_id
      LEFT JOIN stores s ON ce.store_id = s.store_id
      WHERE ce.is_deleted = false
    `;
    const params: any[] = [];
    const conditions: string[] = [];

    if (businessId) {
      params.push(businessId);
      conditions.push(`s.business_id = $${params.length}`);
    }
    if (staffId) {
      params.push(staffId);
      conditions.push(`ce.staff_id = $${params.length}`);
    }
    if (storeId) {
      params.push(storeId);
      conditions.push(`ce.store_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`ce.status = $${params.length}`);
    }
    if (sourceType) {
      params.push(sourceType);
      conditions.push(`ce.source_type = $${params.length}`);
    }
    if (dateFrom) {
      params.push(dateFrom);
      conditions.push(`ce.entry_date >= $${params.length}`);
    }
    if (dateTo) {
      params.push(dateTo);
      conditions.push(`ce.entry_date <= $${params.length}`);
    }
    if (payoutId) {
      params.push(payoutId);
      conditions.push(`ce.payout_id = $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }

    query += ' ORDER BY ce.entry_date DESC, ce.created_at DESC';
    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(pagination.limit, pagination.offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) FROM commission_entries ce WHERE ce.is_deleted = false`;
    if (conditions.length > 0) {
      countQuery += ' AND ' + conditions.join(' AND ').replace(/\$(\d+)/g, (_, n) => `$${n}`);
    }
    const countResult = await pool.query(countQuery, params.slice(0, -2));

    sendSuccess(res, result.rows.map(row => ({
      ...row,
      serviceAmount: parseFloat(row.serviceAmount),
      tipAmount: parseFloat(row.tipAmount),
      commissionRate: row.commissionRate ? parseFloat(row.commissionRate) : null,
      commissionAmount: parseFloat(row.commissionAmount)
    })), undefined, {
      limit: pagination.limit,
      offset: pagination.offset,
      total: parseInt(countResult.rows[0].count)
    });
  } catch (error) {
    console.error('Error fetching commission entries:', error);
    sendInternalError(res, 'Failed to fetch commission entries');
  }
});

// Process service history to create commission entries
app.post('/api/commissions/calculate', writeLimiter, validate(calculateCommissionSchema), async (req, res) => {
  try {
    const { staffId, storeId, dateFrom, dateTo, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    const result = await commissionService.processServiceHistoryCommissions(
      storeId,
      dateFrom,
      dateTo,
      staffId
    );

    sendSuccess(res, result, `Processed ${result.processed} service records`);
  } catch (error) {
    console.error('Error calculating commissions:', error);
    sendInternalError(res, 'Failed to calculate commissions');
  }
});

// Create manual commission entry (bonus/deduction)
app.post('/api/commissions', writeLimiter, validate(createCommissionEntrySchema), async (req, res) => {
  try {
    const {
      staffId, storeId, sourceType, sourceId, serviceAmount, tipAmount,
      commissionType, commissionRate, commissionAmount, entryDate, description, status, businessId
    } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    const result = await pool.query(`
      INSERT INTO commission_entries (
        staff_id, store_id, source_type, source_id, service_amount, tip_amount,
        commission_type, commission_rate, commission_amount, entry_date, description, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING entry_id as "entryId"
    `, [
      staffId, storeId, sourceType, sourceId || null, serviceAmount || 0, tipAmount || 0,
      commissionType, commissionRate || null, commissionAmount,
      entryDate || new Date().toISOString().split('T')[0], description || null, status || 'pending'
    ]);

    sendCreated(res, { entryId: result.rows[0].entryId }, 'Commission entry created');
  } catch (error) {
    console.error('Error creating commission entry:', error);
    sendInternalError(res, 'Failed to create commission entry');
  }
});

// Update commission entry status
app.patch('/api/commissions/:id/status', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, approvedBy } = req.body;

    let query = 'UPDATE commission_entries SET status = $1, updated_at = CURRENT_TIMESTAMP';
    const params: any[] = [status];

    if (status === 'approved' && approvedBy) {
      params.push(approvedBy);
      query += `, approved_by = $${params.length}, approved_at = CURRENT_TIMESTAMP`;
    }

    params.push(id);
    query += ` WHERE entry_id = $${params.length} RETURNING entry_id`;

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Commission entry');
    }

    sendSuccess(res, { entryId: id }, 'Commission entry updated');
  } catch (error) {
    console.error('Error updating commission entry:', error);
    sendInternalError(res, 'Failed to update commission entry');
  }
});

// Get earnings summary for a staff member
app.get('/api/commissions/staff/:staffId/earnings', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { period, date, dateFrom, dateTo } = req.query;

    const summary = await commissionService.getEarningsSummary(
      staffId,
      (period as any) || 'monthly',
      date as string,
      dateFrom as string,
      dateTo as string
    );

    sendSuccess(res, summary);
  } catch (error) {
    console.error('Error fetching earnings summary:', error);
    sendInternalError(res, 'Failed to fetch earnings summary');
  }
});

// Get earnings breakdown by store for a staff member (multi-store employees)
app.get('/api/commissions/staff/:staffId/earnings-by-store', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { dateFrom, dateTo } = req.query;

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    // Default to current month if no dates provided
    const now = new Date();
    const startDate = dateFrom ? new Date(dateFrom as string) : new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = dateTo ? new Date(dateTo as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Get earnings grouped by store from service_history
    const earningsResult = await pool.query(`
      SELECT 
        sh.store_id as "storeId",
        s.store_name as "storeName",
        COUNT(DISTINCT sh.id) as "totalSessions",
        COALESCE(SUM(sh.total_amount), 0) as "totalRevenue",
        COALESCE(SUM(sh.tip_amount), 0) as "totalTips",
        COALESCE(
          (SELECT SUM(ce.commission_amount) 
           FROM commission_entries ce 
           WHERE ce.staff_id = $1 
             AND ce.store_id = sh.store_id
             AND ce.service_date >= $2 
             AND ce.service_date <= $3
             AND ce.is_deleted = false
          ), 0
        ) as "totalCommission"
      FROM service_history sh
      LEFT JOIN stores s ON s.store_id = sh.store_id
      WHERE sh.employee_id = $1
        AND sh.start_time >= $2
        AND sh.start_time <= $3
        AND sh.store_id IS NOT NULL
      GROUP BY sh.store_id, s.store_name
      ORDER BY "totalRevenue" DESC
    `, [staffId, startDate.toISOString(), endDate.toISOString()]);

    // Get hours worked per store from clock records and switches
    const hoursResult = await pool.query(`
      WITH shift_stores AS (
        -- Initial clock-in period per shift
        SELECT 
          ecr.staff_id,
          ecr.store_id,
          ecr.clock_in_time as start_time,
          COALESCE(
            (SELECT MIN(ess.switched_at) FROM employee_store_switches ess WHERE ess.clock_record_id = ecr.clock_id),
            ecr.clock_out_time,
            CURRENT_TIMESTAMP
          ) as end_time
        FROM employee_clock_records ecr
        WHERE ecr.staff_id = $1
          AND ecr.clock_date >= $2
          AND ecr.clock_date <= $3
          AND ecr.is_deleted = false
        
        UNION ALL
        
        -- Each store switch period
        SELECT 
          ess.staff_id,
          ess.to_store_id as store_id,
          ess.switched_at as start_time,
          COALESCE(
            (SELECT MIN(e2.switched_at) FROM employee_store_switches e2 
             WHERE e2.clock_record_id = ess.clock_record_id AND e2.switched_at > ess.switched_at),
            (SELECT clock_out_time FROM employee_clock_records WHERE clock_id = ess.clock_record_id),
            CURRENT_TIMESTAMP
          ) as end_time
        FROM employee_store_switches ess
        WHERE ess.staff_id = $1
          AND DATE(ess.switched_at) >= $2
          AND DATE(ess.switched_at) <= $3
      )
      SELECT 
        ss.store_id as "storeId",
        s.store_name as "storeName",
        ROUND(SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600.0)::numeric, 2) as "hoursWorked"
      FROM shift_stores ss
      LEFT JOIN stores s ON s.store_id = ss.store_id
      WHERE ss.store_id IS NOT NULL
      GROUP BY ss.store_id, s.store_name
      ORDER BY "hoursWorked" DESC
    `, [staffId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]);

    // Combine earnings and hours data
    const storeMap = new Map<string, any>();
    
    earningsResult.rows.forEach(row => {
      storeMap.set(row.storeId, {
        storeId: row.storeId,
        storeName: row.storeName,
        totalSessions: parseInt(row.totalSessions) || 0,
        totalRevenue: parseFloat(row.totalRevenue) || 0,
        totalTips: parseFloat(row.totalTips) || 0,
        totalCommission: parseFloat(row.totalCommission) || 0,
        hoursWorked: 0
      });
    });

    hoursResult.rows.forEach(row => {
      if (storeMap.has(row.storeId)) {
        storeMap.get(row.storeId).hoursWorked = parseFloat(row.hoursWorked) || 0;
      } else {
        storeMap.set(row.storeId, {
          storeId: row.storeId,
          storeName: row.storeName,
          totalSessions: 0,
          totalRevenue: 0,
          totalTips: 0,
          totalCommission: 0,
          hoursWorked: parseFloat(row.hoursWorked) || 0
        });
      }
    });

    const storeBreakdown = Array.from(storeMap.values());
    
    // Calculate totals
    const totals = storeBreakdown.reduce((acc, store) => ({
      totalSessions: acc.totalSessions + store.totalSessions,
      totalRevenue: acc.totalRevenue + store.totalRevenue,
      totalTips: acc.totalTips + store.totalTips,
      totalCommission: acc.totalCommission + store.totalCommission,
      hoursWorked: acc.hoursWorked + store.hoursWorked
    }), { totalSessions: 0, totalRevenue: 0, totalTips: 0, totalCommission: 0, hoursWorked: 0 });

    sendSuccess(res, {
      staffId,
      period: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0]
      },
      storeBreakdown,
      totals
    });
  } catch (error) {
    console.error('Error fetching earnings by store:', error);
    sendInternalError(res, 'Failed to fetch earnings by store');
  }
});

// Get all payouts
app.get('/api/commissions/payouts', async (req, res) => {
  try {
    const { staffId, storeId, status, periodFrom, periodTo } = req.query;
    const pagination = parsePaginationParams(req.query);

    let query = `
      SELECT
        cp.payout_id as "payoutId",
        cp.staff_id as "staffId",
        cp.store_id as "storeId",
        cp.period_start as "periodStart",
        cp.period_end as "periodEnd",
        cp.total_services as "totalServices",
        cp.total_commission as "totalCommission",
        cp.total_tips as "totalTips",
        cp.deductions,
        cp.bonuses,
        cp.net_amount as "netAmount",
        cp.payment_method as "paymentMethod",
        cp.payment_reference as "paymentReference",
        cp.status,
        cp.approved_at as "approvedAt",
        cp.paid_at as "paidAt",
        cp.created_at as "createdAt",
        u.display_name as "staffName",
        s.store_name as "storeName"
      FROM commission_payouts cp
      LEFT JOIN staff st ON cp.staff_id = st.staff_id
      LEFT JOIN users u ON st.user_id = u.user_id
      LEFT JOIN stores s ON cp.store_id = s.store_id
      WHERE cp.is_deleted = false
    `;
    const params: any[] = [];
    const conditions: string[] = [];

    if (staffId) {
      params.push(staffId);
      conditions.push(`cp.staff_id = $${params.length}`);
    }
    if (storeId) {
      params.push(storeId);
      conditions.push(`cp.store_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`cp.status = $${params.length}`);
    }
    if (periodFrom) {
      params.push(periodFrom);
      conditions.push(`cp.period_start >= $${params.length}`);
    }
    if (periodTo) {
      params.push(periodTo);
      conditions.push(`cp.period_end <= $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }

    query += ' ORDER BY cp.created_at DESC';
    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(pagination.limit, pagination.offset);

    const result = await pool.query(query, params);

    sendSuccess(res, result.rows.map(row => ({
      ...row,
      totalServices: parseFloat(row.totalServices),
      totalCommission: parseFloat(row.totalCommission),
      totalTips: parseFloat(row.totalTips),
      deductions: parseFloat(row.deductions),
      bonuses: parseFloat(row.bonuses),
      netAmount: parseFloat(row.netAmount)
    })));
  } catch (error) {
    console.error('Error fetching payouts:', error);
    sendInternalError(res, 'Failed to fetch payouts');
  }
});

// Create a payout batch
app.post('/api/commissions/payouts', writeLimiter, validate(createPayoutSchema), async (req, res) => {
  try {
    const { staffId, storeId, periodStart, periodEnd, deductions, bonuses, paymentMethod, notes, businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    const result = await commissionService.createPayout(staffId, periodStart, periodEnd, {
      storeId,
      deductions,
      bonuses,
      paymentMethod,
      notes
    });

    sendCreated(res, result, 'Payout created successfully');
  } catch (error: any) {
    console.error('Error creating payout:', error);
    if (error.message?.includes('No commission entries')) {
      return sendBadRequest(res, error.message);
    }
    sendInternalError(res, 'Failed to create payout');
  }
});

// Process payout (approve/pay/cancel)
app.patch('/api/commissions/payouts/:id/process', writeLimiter, validate(processPayoutSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, processedBy, paymentMethod, paymentReference, notes } = req.body;

    await commissionService.processPayout(id, status, processedBy, {
      paymentMethod,
      paymentReference,
      notes
    });

    sendSuccess(res, { payoutId: id }, `Payout ${status} successfully`);
  } catch (error) {
    console.error('Error processing payout:', error);
    sendInternalError(res, 'Failed to process payout');
  }
});

// Get commission rules
app.get('/api/commissions/rules', async (req, res) => {
  try {
    const { staffId, storeId, activeOnly } = req.query;

    let query = `
      SELECT
        rule_id as "ruleId",
        staff_id as "staffId",
        store_id as "storeId",
        rule_name as "ruleName",
        commission_type as "commissionType",
        base_percentage as "basePercentage",
        flat_amount as "flatAmount",
        min_service_amount as "minServiceAmount",
        tier_structure as "tierStructure",
        tip_share_percentage as "tipSharePercentage",
        is_active as "isActive",
        effective_from as "effectiveFrom",
        effective_to as "effectiveTo",
        priority,
        created_at as "createdAt"
      FROM commission_rules
      WHERE is_deleted = false
    `;
    const params: any[] = [];

    if (staffId) {
      params.push(staffId);
      query += ` AND (staff_id = $${params.length} OR staff_id IS NULL)`;
    }
    if (storeId) {
      params.push(storeId);
      query += ` AND (store_id = $${params.length} OR store_id IS NULL)`;
    }
    if (activeOnly === 'true') {
      // Get business date using store timezone if available, otherwise default
      const tz = storeId
        ? await timezoneService.getStoreTimezone(storeId as string)
        : TimezoneService.getDefaultTimezone();
      const today = await timezoneService.getBusinessDateForTimezone(tz);
      params.push(today);
      const todayParam = `$${params.length}`;
      query += ` AND is_active = true AND effective_from <= ${todayParam} AND (effective_to IS NULL OR effective_to >= ${todayParam})`;
    }

    query += ' ORDER BY priority DESC, created_at DESC';

    const result = await pool.query(query, params);

    sendSuccess(res, result.rows.map(row => ({
      ...row,
      basePercentage: row.basePercentage ? parseFloat(row.basePercentage) : null,
      flatAmount: row.flatAmount ? parseFloat(row.flatAmount) : null,
      minServiceAmount: row.minServiceAmount ? parseFloat(row.minServiceAmount) : null,
      tipSharePercentage: parseFloat(row.tipSharePercentage)
    })));
  } catch (error) {
    console.error('Error fetching commission rules:', error);
    sendInternalError(res, 'Failed to fetch commission rules');
  }
});

// Create commission rule
app.post('/api/commissions/rules', writeLimiter, async (req, res) => {
  try {
    const {
      staffId, storeId, ruleName, commissionType, basePercentage, flatAmount,
      minServiceAmount, tierStructure, tipSharePercentage, effectiveFrom, effectiveTo, priority, businessId
    } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    const result = await pool.query(`
      INSERT INTO commission_rules (
        staff_id, store_id, rule_name, commission_type, base_percentage, flat_amount,
        min_service_amount, tier_structure, tip_share_percentage, effective_from, effective_to, priority
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING rule_id as "ruleId"
    `, [
      staffId || null,
      storeId || null,
      ruleName,
      commissionType,
      basePercentage || null,
      flatAmount || null,
      minServiceAmount || null,
      tierStructure ? JSON.stringify(tierStructure) : null,
      tipSharePercentage ?? 100,
      effectiveFrom || new Date().toISOString().split('T')[0],
      effectiveTo || null,
      priority ?? 0
    ]);

    sendCreated(res, { ruleId: result.rows[0].ruleId }, 'Commission rule created');
  } catch (error) {
    console.error('Error creating commission rule:', error);
    sendInternalError(res, 'Failed to create commission rule');
  }
});

// Update commission rule
app.put('/api/commissions/rules/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      ruleName, commissionType, basePercentage, flatAmount, minServiceAmount,
      tierStructure, tipSharePercentage, effectiveFrom, effectiveTo, priority, isActive, businessId
    } = req.body;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify commission rule belongs to this business
    const ruleCheck = await pool.query(
      'SELECT rule_id FROM commission_rules WHERE rule_id = $1 AND business_id = $2',
      [id, businessId]
    );

    if (ruleCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Commission rule not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE commission_rules SET
        rule_name = COALESCE($1, rule_name),
        commission_type = COALESCE($2, commission_type),
        base_percentage = $3,
        flat_amount = $4,
        min_service_amount = $5,
        tier_structure = $6,
        tip_share_percentage = COALESCE($7, tip_share_percentage),
        effective_from = COALESCE($8, effective_from),
        effective_to = $9,
        priority = COALESCE($10, priority),
        is_active = COALESCE($11, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE rule_id = $12
      RETURNING rule_id
    `, [
      ruleName,
      commissionType,
      basePercentage,
      flatAmount,
      minServiceAmount,
      tierStructure ? JSON.stringify(tierStructure) : null,
      tipSharePercentage,
      effectiveFrom,
      effectiveTo,
      priority,
      isActive,
      id
    ]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Commission rule');
    }

    sendSuccess(res, { ruleId: id }, 'Commission rule updated');
  } catch (error) {
    console.error('Error updating commission rule:', error);
    sendInternalError(res, 'Failed to update commission rule');
  }
});

// Delete commission rule (soft delete)
app.delete('/api/commissions/rules/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Verify commission rule belongs to this business
    const ruleCheck = await pool.query(
      'SELECT rule_id FROM commission_rules WHERE rule_id = $1 AND business_id = $2',
      [id, businessId]
    );

    if (ruleCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Commission rule not found or does not belong to this business' });
    }

    const result = await pool.query(`
      UPDATE commission_rules SET is_deleted = true, is_active = false, updated_at = CURRENT_TIMESTAMP
      WHERE rule_id = $1 RETURNING rule_id
    `, [id]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Commission rule');
    }

    sendSuccess(res, { deleted: true }, 'Commission rule deleted');
  } catch (error) {
    console.error('Error deleting commission rule:', error);
    sendInternalError(res, 'Failed to delete commission rule');
  }
});

// ============= NOTIFICATION API ENDPOINTS =============

// Send notification using template
app.post('/api/notifications/send', writeLimiter, validate(sendNotificationSchema), async (req, res) => {
  try {
    const { templateCode, recipientPhone, recipientEmail, recipientName, variables, entityType, entityId } = req.body;

    const result = await notificationService.sendNotification({
      templateCode,
      recipientPhone,
      recipientEmail,
      recipientName,
      variables,
      entityType,
      entityId
    });

    if (result.success) {
      sendSuccess(res, {
        smsSent: result.smsSent,
        emailSent: result.emailSent,
        smsMessageId: result.smsMessageId,
        emailMessageId: result.emailMessageId
      }, 'Notification sent successfully');
    } else {
      sendBadRequest(res, result.errors.join('; '));
    }
  } catch (error: any) {
    console.error('Error sending notification:', error);
    sendInternalError(res, 'Failed to send notification');
  }
});

// Send test notification
app.post('/api/notifications/test', writeLimiter, validate(sendTestNotificationSchema), async (req, res) => {
  try {
    const { templateCode, recipientPhone, recipientEmail } = req.body;

    const result = await notificationService.sendNotification({
      templateCode,
      recipientPhone,
      recipientEmail,
      variables: {
        customerName: 'Test Customer',
        storeName: 'Test Store',
        storePhone: '9876543210',
        storeAddress: 'Test Address',
        date: new Date().toLocaleDateString('en-IN'),
        time: '10:00 AM',
        appointmentNumber: 'TEST123'
      },
      entityType: 'test',
      entityId: `test_${Date.now()}`
    });

    sendSuccess(res, result, 'Test notification sent');
  } catch (error: any) {
    console.error('Error sending test notification:', error);
    sendInternalError(res, 'Failed to send test notification');
  }
});

// Schedule notification
app.post('/api/notifications/schedule', writeLimiter, validate(scheduleNotificationSchema), async (req, res) => {
  try {
    const { entityType, entityId, templateCode, recipientPhone, recipientEmail, variables, scheduledFor } = req.body;

    const scheduleId = await notificationService.scheduleNotification({
      entityType,
      entityId,
      templateCode,
      recipientPhone,
      recipientEmail,
      variables,
      scheduledFor: new Date(scheduledFor)
    });

    sendCreated(res, { scheduleId }, 'Notification scheduled');
  } catch (error: any) {
    console.error('Error scheduling notification:', error);
    sendInternalError(res, error.message || 'Failed to schedule notification');
  }
});

// Send appointment confirmation
app.post('/api/notifications/appointment/:appointmentId/confirm', writeLimiter, async (req, res) => {
  try {
    const { appointmentId } = req.params;

    const result = await notificationService.sendAppointmentConfirmation(appointmentId);

    if (result.success) {
      sendSuccess(res, result, 'Confirmation sent');
    } else {
      sendBadRequest(res, result.errors.join('; '));
    }
  } catch (error: any) {
    console.error('Error sending confirmation:', error);
    sendInternalError(res, 'Failed to send confirmation');
  }
});

// Send no-show follow-up
app.post('/api/notifications/appointment/:appointmentId/noshow', writeLimiter, async (req, res) => {
  try {
    const { appointmentId } = req.params;

    const result = await notificationService.sendNoShowFollowup(appointmentId);

    if (result.success) {
      sendSuccess(res, result, 'No-show follow-up sent');
    } else {
      sendBadRequest(res, result.errors.join('; '));
    }
  } catch (error: any) {
    console.error('Error sending no-show follow-up:', error);
    sendInternalError(res, 'Failed to send no-show follow-up');
  }
});

// Cancel scheduled notifications for an entity
app.delete('/api/notifications/scheduled/:entityType/:entityId', writeLimiter, async (req, res) => {
  try {
    const { entityType, entityId } = req.params;

    const cancelled = await notificationService.cancelScheduledNotifications(entityType, entityId);

    sendSuccess(res, { cancelled }, `Cancelled ${cancelled} scheduled notifications`);
  } catch (error: any) {
    console.error('Error cancelling notifications:', error);
    sendInternalError(res, 'Failed to cancel notifications');
  }
});

// Get notification logs
app.get('/api/notifications/logs', async (req, res) => {
  try {
    const { entityType, entityId, notificationType, status, dateFrom, dateTo, recipientPhone, recipientEmail } = req.query;
    const pagination = parsePaginationParams(req.query);

    let query = `
      SELECT
        log_id as "logId",
        entity_type as "entityType",
        entity_id as "entityId",
        notification_type as "notificationType",
        template_code as "templateCode",
        recipient_name as "recipientName",
        recipient_phone as "recipientPhone",
        recipient_email as "recipientEmail",
        subject,
        status,
        provider,
        error_message as "errorMessage",
        sent_at as "sentAt",
        created_at as "createdAt"
      FROM notification_logs
      WHERE 1=1
    `;
    const params: any[] = [];

    if (entityType) {
      params.push(entityType);
      query += ` AND entity_type = $${params.length}`;
    }
    if (entityId) {
      params.push(entityId);
      query += ` AND entity_id = $${params.length}`;
    }
    if (notificationType) {
      params.push(notificationType);
      query += ` AND notification_type = $${params.length}`;
    }
    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    if (dateFrom) {
      params.push(dateFrom);
      query += ` AND DATE(created_at) >= $${params.length}`;
    }
    if (dateTo) {
      params.push(dateTo);
      query += ` AND DATE(created_at) <= $${params.length}`;
    }
    if (recipientPhone) {
      params.push(recipientPhone);
      query += ` AND recipient_phone = $${params.length}`;
    }
    if (recipientEmail) {
      params.push(recipientEmail);
      query += ` AND recipient_email = $${params.length}`;
    }

    // Get total count
    const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) FROM');
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count, 10);

    query += ' ORDER BY created_at DESC';
    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(pagination.limit, pagination.offset);

    const result = await pool.query(query, params);

    sendSuccess(res, result.rows, undefined, {
      limit: pagination.limit,
      offset: pagination.offset,
      total
    });
  } catch (error: any) {
    console.error('Error fetching notification logs:', error);
    sendInternalError(res, 'Failed to fetch notification logs');
  }
});

// Get entity notification logs
app.get('/api/notifications/logs/:entityType/:entityId', async (req, res) => {
  try {
    const { entityType, entityId } = req.params;

    const logs = await notificationService.getNotificationLogs(entityType, entityId);

    sendSuccess(res, logs);
  } catch (error: any) {
    console.error('Error fetching entity notification logs:', error);
    sendInternalError(res, 'Failed to fetch notification logs');
  }
});

// Get notification templates
app.get('/api/notifications/templates', async (req, res) => {
  try {
    const { notificationType, activeOnly } = req.query;

    let query = `
      SELECT
        template_id as "templateId",
        template_code as "templateCode",
        notification_type as "notificationType",
        template_name as "templateName",
        subject,
        body_template as "bodyTemplate",
        msg91_template_id as "msg91TemplateId",
        variables,
        is_active as "isActive",
        is_system as "isSystem",
        created_at as "createdAt"
      FROM notification_templates
      WHERE 1=1
    `;
    const params: any[] = [];

    if (notificationType) {
      params.push(notificationType);
      query += ` AND notification_type = $${params.length}`;
    }
    if (activeOnly === 'true') {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY template_code';

    const result = await pool.query(query, params);

    sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching templates:', error);
    sendInternalError(res, 'Failed to fetch templates');
  }
});

// Create notification template
app.post('/api/notifications/templates', writeLimiter, validate(createTemplateSchema), async (req, res) => {
  try {
    const { templateCode, notificationType, templateName, subject, bodyTemplate, msg91TemplateId, variables } = req.body;

    const result = await pool.query(`
      INSERT INTO notification_templates (
        template_code, notification_type, template_name, subject,
        body_template, msg91_template_id, variables
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING template_id as "templateId"
    `, [
      templateCode,
      notificationType,
      templateName,
      subject || null,
      bodyTemplate,
      msg91TemplateId || null,
      variables ? JSON.stringify(variables) : null
    ]);

    // Clear template cache
    notificationService.clearTemplateCache();

    sendCreated(res, { templateId: result.rows[0].templateId }, 'Template created');
  } catch (error: any) {
    console.error('Error creating template:', error);
    if (error.code === '23505') {
      return sendBadRequest(res, 'Template with this code already exists');
    }
    sendInternalError(res, 'Failed to create template');
  }
});

// Update notification template
app.put('/api/notifications/templates/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { templateName, notificationType, subject, bodyTemplate, msg91TemplateId, variables, isActive } = req.body;

    // Check if system template
    const checkResult = await pool.query(
      'SELECT is_system FROM notification_templates WHERE template_id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return sendNotFound(res, 'Template');
    }

    if (checkResult.rows[0].is_system) {
      return sendBadRequest(res, 'System templates cannot be modified');
    }

    const result = await pool.query(`
      UPDATE notification_templates SET
        template_name = COALESCE($1, template_name),
        notification_type = COALESCE($2, notification_type),
        subject = $3,
        body_template = COALESCE($4, body_template),
        msg91_template_id = $5,
        variables = $6,
        is_active = COALESCE($7, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE template_id = $8
      RETURNING template_id
    `, [
      templateName,
      notificationType,
      subject,
      bodyTemplate,
      msg91TemplateId,
      variables ? JSON.stringify(variables) : null,
      isActive,
      id
    ]);

    // Clear template cache
    notificationService.clearTemplateCache();

    sendSuccess(res, { templateId: id }, 'Template updated');
  } catch (error: any) {
    console.error('Error updating template:', error);
    sendInternalError(res, 'Failed to update template');
  }
});

// Delete notification template
app.delete('/api/notifications/templates/:id', writeLimiter, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if system template
    const checkResult = await pool.query(
      'SELECT is_system FROM notification_templates WHERE template_id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return sendNotFound(res, 'Template');
    }

    if (checkResult.rows[0].is_system) {
      return sendBadRequest(res, 'System templates cannot be deleted');
    }

    await pool.query('DELETE FROM notification_templates WHERE template_id = $1', [id]);

    // Clear template cache
    notificationService.clearTemplateCache();

    sendSuccess(res, { deleted: true }, 'Template deleted');
  } catch (error: any) {
    console.error('Error deleting template:', error);
    sendInternalError(res, 'Failed to delete template');
  }
});

// Get/Update notification preferences
app.get('/api/notifications/preferences/:entityType/:entityId', async (req, res) => {
  try {
    const { entityType, entityId } = req.params;

    const result = await pool.query(`
      SELECT
        preference_id as "preferenceId",
        entity_type as "entityType",
        entity_id as "entityId",
        sms_enabled as "smsEnabled",
        email_enabled as "emailEnabled",
        reminder_1day as "reminder1day",
        reminder_1hour as "reminder1hour",
        promotional
      FROM notification_preferences
      WHERE entity_type = $1 AND entity_id = $2
    `, [entityType, entityId]);

    if (result.rows.length === 0) {
      // Return default preferences
      return sendSuccess(res, {
        entityType,
        entityId,
        smsEnabled: true,
        emailEnabled: true,
        reminder1day: true,
        reminder1hour: true,
        promotional: false
      });
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching preferences:', error);
    sendInternalError(res, 'Failed to fetch preferences');
  }
});

app.put('/api/notifications/preferences', writeLimiter, validate(updatePreferencesSchema), async (req, res) => {
  try {
    const { entityType, entityId, smsEnabled, emailEnabled, reminder1day, reminder1hour, promotional } = req.body;

    const result = await pool.query(`
      INSERT INTO notification_preferences (
        entity_type, entity_id, sms_enabled, email_enabled,
        reminder_1day, reminder_1hour, promotional
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (entity_type, entity_id) DO UPDATE SET
        sms_enabled = COALESCE($3, notification_preferences.sms_enabled),
        email_enabled = COALESCE($4, notification_preferences.email_enabled),
        reminder_1day = COALESCE($5, notification_preferences.reminder_1day),
        reminder_1hour = COALESCE($6, notification_preferences.reminder_1hour),
        promotional = COALESCE($7, notification_preferences.promotional),
        updated_at = CURRENT_TIMESTAMP
      RETURNING preference_id as "preferenceId"
    `, [
      entityType,
      entityId,
      smsEnabled ?? true,
      emailEnabled ?? true,
      reminder1day ?? true,
      reminder1hour ?? true,
      promotional ?? false
    ]);

    sendSuccess(res, { preferenceId: result.rows[0].preferenceId }, 'Preferences updated');
  } catch (error: any) {
    console.error('Error updating preferences:', error);
    sendInternalError(res, 'Failed to update preferences');
  }
});

// Process scheduled notifications (called by cron or manually)
app.post('/api/notifications/process-scheduled', writeLimiter, async (req, res) => {
  try {
    const result = await notificationService.processScheduledNotifications();
    sendSuccess(res, result, `Processed ${result.processed} notifications`);
  } catch (error: any) {
    console.error('Error processing scheduled notifications:', error);
    sendInternalError(res, 'Failed to process scheduled notifications');
  }
});

// ================================================
// RECURRING APPOINTMENTS ENDPOINTS
// ================================================

// Create recurring series
app.post('/api/appointments/recurring', writeLimiter, validate(createRecurringSeriesSchema), async (req, res) => {
  try {
    const series = await recurringService.createSeries(req.body);
    sendCreated(res, series, 'Recurring series created');
  } catch (error: any) {
    console.error('Error creating recurring series:', error);
    sendInternalError(res, 'Failed to create recurring series');
  }
});

// Get recurring series list
app.get('/api/appointments/recurring', async (req, res) => {
  try {
    const { storeId, status, staffId, customerPhone, limit, offset } = req.query;

    if (!storeId) {
      return sendBadRequest(res, 'storeId is required');
    }

    const result = await recurringService.getSeriesByStore(storeId as string, {
      status: status as string,
      staffId: staffId as string,
      customerPhone: customerPhone as string,
      limit: limit ? parseInt(limit as string, 10) : 20,
      offset: offset ? parseInt(offset as string, 10) : 0
    });

    sendSuccess(res, result.series, undefined, {
      limit: limit ? parseInt(limit as string, 10) : 20,
      offset: offset ? parseInt(offset as string, 10) : 0,
      total: result.total
    });
  } catch (error: any) {
    console.error('Error fetching recurring series:', error);
    sendInternalError(res, 'Failed to fetch recurring series');
  }
});

// Get single recurring series with occurrences
app.get('/api/appointments/recurring/:seriesId', async (req, res) => {
  try {
    const { seriesId } = req.params;
    const { includeCompleted } = req.query;

    const series = await recurringService.getSeriesById(seriesId);
    if (!series) {
      return sendNotFound(res, 'Recurring series');
    }

    const occurrences = await recurringService.getSeriesOccurrences(seriesId, {
      includeCompleted: includeCompleted === 'true',
      limit: 50
    });

    sendSuccess(res, { ...series, occurrences });
  } catch (error: any) {
    console.error('Error fetching recurring series:', error);
    sendInternalError(res, 'Failed to fetch recurring series');
  }
});

// Update recurring series
app.put('/api/appointments/recurring/:seriesId', writeLimiter, validate(updateRecurringSeriesSchema), async (req, res) => {
  try {
    const { seriesId } = req.params;

    const series = await recurringService.updateSeries(seriesId, req.body);
    if (!series) {
      return sendNotFound(res, 'Recurring series');
    }

    sendSuccess(res, series, 'Series updated');
  } catch (error: any) {
    console.error('Error updating recurring series:', error);
    sendInternalError(res, 'Failed to update recurring series');
  }
});

// Cancel recurring series
app.delete('/api/appointments/recurring/:seriesId', writeLimiter, async (req, res) => {
  try {
    const { seriesId } = req.params;
    const { reason } = req.query;

    await recurringService.cancelSeries(seriesId, reason as string);

    sendSuccess(res, { cancelled: true }, 'Series cancelled');
  } catch (error: any) {
    console.error('Error cancelling recurring series:', error);
    sendInternalError(res, 'Failed to cancel recurring series');
  }
});

// Generate more occurrences for a series
app.post('/api/appointments/recurring/:seriesId/generate', writeLimiter, validate(generateOccurrencesSchema), async (req, res) => {
  try {
    const { seriesId } = req.params;
    const { count, fromDate } = req.body;

    const appointments = await recurringService.generateOccurrences(seriesId, count || 10, fromDate);

    sendSuccess(res, appointments, `Generated ${appointments.length} occurrences`);
  } catch (error: any) {
    console.error('Error generating occurrences:', error);
    if (error.message.includes('not found')) {
      return sendNotFound(res, 'Recurring series');
    }
    if (error.message.includes('inactive')) {
      return sendBadRequest(res, error.message);
    }
    sendInternalError(res, 'Failed to generate occurrences');
  }
});

// Add exception to series (skip, modify, cancel specific occurrence)
app.post('/api/appointments/recurring/:seriesId/exceptions', writeLimiter, validate(addExceptionSchema), async (req, res) => {
  try {
    const { seriesId } = req.params;

    const exceptionId = await recurringService.addException({
      seriesId,
      ...req.body
    });

    sendCreated(res, { exceptionId }, 'Exception added');
  } catch (error: any) {
    console.error('Error adding exception:', error);
    sendInternalError(res, 'Failed to add exception');
  }
});

// Skip a single occurrence by appointment ID
app.patch('/api/appointments/:appointmentId/skip', writeLimiter, validate(skipOccurrenceSchema), async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { reason } = req.body;

    await recurringService.skipOccurrence(appointmentId, reason);

    sendSuccess(res, { skipped: true }, 'Occurrence skipped');
  } catch (error: any) {
    console.error('Error skipping occurrence:', error);
    if (error.message.includes('not found')) {
      return sendNotFound(res, 'Recurring appointment');
    }
    sendInternalError(res, 'Failed to skip occurrence');
  }
});

// Check for conflicts on given dates
app.post('/api/appointments/check-conflicts', validate(checkConflictsSchema), async (req, res) => {
  try {
    const { storeId, staffId, dates, time, durationMinutes } = req.body;

    const conflicts = await recurringService.checkConflicts(
      storeId,
      staffId,
      dates,
      time,
      durationMinutes
    );

    const hasAnyConflict = conflicts.some(c => c.hasConflict);

    sendSuccess(res, { conflicts, hasAnyConflict });
  } catch (error: any) {
    console.error('Error checking conflicts:', error);
    sendInternalError(res, 'Failed to check conflicts');
  }
});

// Calculate next dates based on recurrence pattern (preview)
app.post('/api/appointments/recurring/preview-dates', validate(calculateNextDatesSchema), async (req, res) => {
  try {
    const { recurrenceType, recurrenceInterval, recurrenceDaysOfWeek, dayOfMonth, startDate, count, endDate } = req.body;

    const dates = recurringService.calculateNextDates(
      recurrenceType,
      recurrenceInterval || 1,
      recurrenceDaysOfWeek,
      dayOfMonth,
      startDate,
      count || 10,
      endDate
    );

    sendSuccess(res, { dates, count: dates.length });
  } catch (error: any) {
    console.error('Error calculating dates:', error);
    sendInternalError(res, 'Failed to calculate dates');
  }
});

// Process auto-creation for all active series (called by cron or manually)
app.post('/api/appointments/recurring/process-auto-creation', writeLimiter, async (req, res) => {
  try {
    const result = await recurringService.processAutoCreation();
    sendSuccess(res, result, `Processed ${result.processed} series, created ${result.created} appointments`);
  } catch (error: any) {
    console.error('Error processing auto-creation:', error);
    sendInternalError(res, 'Failed to process auto-creation');
  }
});

// ================================================
// BUSINESS NOTIFICATION SETTINGS ENDPOINTS
// ================================================

// Get business notification settings
app.get('/api/settings/notifications', async (req, res) => {
  try {
    // First, try to get existing settings
    let result = await pool.query(`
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
        quiet_hours_end as "quietHoursEnd",
        COALESCE(geofence_required_for_store_open, true) as "geofenceRequiredForStoreOpen",
        COALESCE(geofence_required_for_clock_in, true) as "geofenceRequiredForClockIn",
        COALESCE(store_closing_reminder_enabled, true) as "storeClosingReminderEnabled",
        COALESCE(store_closing_reminder_minutes, 15) as "storeClosingReminderMinutes",
        COALESCE(owner_reminder_enabled, true) as "ownerReminderEnabled",
        COALESCE(owner_reminder_interval_minutes, 15) as "ownerReminderIntervalMinutes",
        COALESCE(auto_close_enabled, true) as "autoCloseEnabled",
        COALESCE(auto_close_after_minutes, 120) as "autoCloseAfterMinutes",
        updated_at as "updatedAt"
      FROM business_notification_settings
      LIMIT 1
    `);

    // If no settings exist, create default settings
    if (result.rows.length === 0) {
      result = await pool.query(`
        INSERT INTO business_notification_settings (business_id)
        VALUES (NULL)
        RETURNING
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
          quiet_hours_end as "quietHoursEnd",
          COALESCE(geofence_required_for_store_open, true) as "geofenceRequiredForStoreOpen",
          COALESCE(geofence_required_for_clock_in, true) as "geofenceRequiredForClockIn",
          COALESCE(store_closing_reminder_enabled, true) as "storeClosingReminderEnabled",
          COALESCE(store_closing_reminder_minutes, 15) as "storeClosingReminderMinutes",
          COALESCE(owner_reminder_enabled, true) as "ownerReminderEnabled",
          COALESCE(owner_reminder_interval_minutes, 15) as "ownerReminderIntervalMinutes",
          COALESCE(auto_close_enabled, true) as "autoCloseEnabled",
          COALESCE(auto_close_after_minutes, 120) as "autoCloseAfterMinutes",
          updated_at as "updatedAt"
      `);
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching notification settings:', error);
    sendInternalError(res, 'Failed to fetch notification settings');
  }
});

// Update business notification settings
app.put('/api/settings/notifications', writeLimiter, validate(updateNotificationSettingsSchema), async (req, res) => {
  try {
    const {
      notificationsEnabled,
      customerSmsEnabled,
      customerEmailEnabled,
      customerAppointmentConfirmation,
      customerReminder1day,
      customerReminder1hour,
      customerNoshowFollowup,
      customerPromotional,
      staffSmsEnabled,
      staffEmailEnabled,
      staffScheduleUpdates,
      staffAppointmentAlerts,
      reminder1dayTime,
      reminder1hourEnabledHours,
      maxSmsPerCustomerDay,
      maxEmailPerCustomerDay,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
      geofenceRequiredForStoreOpen,
      geofenceRequiredForClockIn
    } = req.body;

    // Build dynamic update query
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    const fieldMap: Record<string, string> = {
      notificationsEnabled: 'notifications_enabled',
      customerSmsEnabled: 'customer_sms_enabled',
      customerEmailEnabled: 'customer_email_enabled',
      customerAppointmentConfirmation: 'customer_appointment_confirmation',
      customerReminder1day: 'customer_reminder_1day',
      customerReminder1hour: 'customer_reminder_1hour',
      customerNoshowFollowup: 'customer_noshow_followup',
      customerPromotional: 'customer_promotional',
      staffSmsEnabled: 'staff_sms_enabled',
      staffEmailEnabled: 'staff_email_enabled',
      staffScheduleUpdates: 'staff_schedule_updates',
      staffAppointmentAlerts: 'staff_appointment_alerts',
      reminder1dayTime: 'reminder_1day_time',
      reminder1hourEnabledHours: 'reminder_1hour_enabled_hours',
      maxSmsPerCustomerDay: 'max_sms_per_customer_day',
      maxEmailPerCustomerDay: 'max_email_per_customer_day',
      quietHoursEnabled: 'quiet_hours_enabled',
      quietHoursStart: 'quiet_hours_start',
      quietHoursEnd: 'quiet_hours_end',
      geofenceRequiredForStoreOpen: 'geofence_required_for_store_open',
      geofenceRequiredForClockIn: 'geofence_required_for_clock_in',
      storeClosingReminderEnabled: 'store_closing_reminder_enabled',
      storeClosingReminderMinutes: 'store_closing_reminder_minutes',
      ownerReminderEnabled: 'owner_reminder_enabled',
      ownerReminderIntervalMinutes: 'owner_reminder_interval_minutes',
      autoCloseEnabled: 'auto_close_enabled',
      autoCloseAfterMinutes: 'auto_close_after_minutes'
    };

    for (const [key, dbColumn] of Object.entries(fieldMap)) {
      const value = req.body[key];
      if (value !== undefined) {
        updates.push(`${dbColumn} = $${paramIndex}`);
        params.push(key === 'reminder1hourEnabledHours' ? JSON.stringify(value) : value);
        paramIndex++;
      }
    }

    if (updates.length === 0) {
      return sendBadRequest(res, 'No settings to update');
    }

    // First ensure a settings row exists
    await pool.query(`
      INSERT INTO business_notification_settings (business_id)
      SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM business_notification_settings)
    `);

    // Update settings
    const result = await pool.query(`
      UPDATE business_notification_settings
      SET ${updates.join(', ')}
      RETURNING
        setting_id as "settingId",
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
        quiet_hours_enabled as "quietHoursEnabled",
        updated_at as "updatedAt"
    `, params);

    sendSuccess(res, result.rows[0], 'Notification settings updated');
  } catch (error: any) {
    console.error('Error updating notification settings:', error);
    sendInternalError(res, 'Failed to update notification settings');
  }
});

// Quick toggle endpoint for common settings
app.patch('/api/settings/notifications/toggle/:setting', writeLimiter, async (req, res) => {
  try {
    const { setting } = req.params;
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return sendBadRequest(res, 'enabled must be a boolean');
    }

    const allowedSettings: Record<string, string> = {
      'notifications': 'notifications_enabled',
      'customer-sms': 'customer_sms_enabled',
      'customer-email': 'customer_email_enabled',
      'customer-reminders': 'customer_reminder_1day',
      'staff-sms': 'staff_sms_enabled',
      'staff-email': 'staff_email_enabled',
      'quiet-hours': 'quiet_hours_enabled'
    };

    const dbColumn = allowedSettings[setting];
    if (!dbColumn) {
      return sendBadRequest(res, `Invalid setting: ${setting}`);
    }

    // Ensure settings row exists
    await pool.query(`
      INSERT INTO business_notification_settings (business_id)
      SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM business_notification_settings)
    `);

    const result = await pool.query(`
      UPDATE business_notification_settings
      SET ${dbColumn} = $1
      RETURNING setting_id as "settingId", ${dbColumn} as "value"
    `, [enabled]);

    sendSuccess(res, {
      setting,
      enabled: result.rows[0].value
    }, `${setting} ${enabled ? 'enabled' : 'disabled'}`);
  } catch (error: any) {
    console.error('Error toggling notification setting:', error);
    sendInternalError(res, 'Failed to toggle notification setting');
  }
});

// ==========================================
// SYSTEM SETTINGS ENDPOINTS
// ==========================================

// Get store configurations for system settings
app.get('/api/settings/system/stores', async (req, res) => {
  try {
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        store_id as "storeId",
        store_name as "storeName",
        opening_time as "openingTime",
        closing_time as "closingTime",
        timezone,
        geofence_radius_meters as "geofenceRadiusMeters",
        total_chairs as "totalChairs",
        accepts_walkins as "acceptsWalkins",
        accepts_online_booking as "acceptsOnlineBooking",
        auto_close_enabled as "autoCloseEnabled",
        auto_close_after_minutes as "autoCloseAfterMinutes",
        latitude,
        longitude
      FROM stores
      WHERE ($1::uuid IS NULL OR business_id = $1)
        AND is_active = true
      ORDER BY store_name
    `, [businessId || null]);

    sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching store configs:', error);
    sendInternalError(res, 'Failed to fetch store configurations');
  }
});

// Update individual store configuration
app.put('/api/settings/system/stores/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const {
      openingTime, closingTime, timezone, geofenceRadiusMeters,
      totalChairs, acceptsWalkins, acceptsOnlineBooking,
      autoCloseEnabled, autoCloseAfterMinutes, businessId,
      latitude, longitude
    } = req.body;

    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid Store ID format');
    }

    // Verify store belongs to business
    if (businessId) {
      const check = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (check.rows.length === 0) {
        return sendNotFound(res, 'Store');
      }
    }

    const result = await pool.query(`
      UPDATE stores SET
        opening_time = COALESCE($1, opening_time),
        closing_time = COALESCE($2, closing_time),
        timezone = COALESCE($3, timezone),
        geofence_radius_meters = COALESCE($4, geofence_radius_meters),
        total_chairs = COALESCE($5, total_chairs),
        accepts_walkins = COALESCE($6, accepts_walkins),
        accepts_online_booking = COALESCE($7, accepts_online_booking),
        auto_close_enabled = COALESCE($8, auto_close_enabled),
        auto_close_after_minutes = COALESCE($9, auto_close_after_minutes),
        latitude = COALESCE($10, latitude),
        longitude = COALESCE($11, longitude),
        updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $12
      RETURNING store_id as "storeId", store_name as "storeName"
    `, [
      openingTime || null, closingTime || null, timezone || null,
      geofenceRadiusMeters ?? null, totalChairs ?? null,
      acceptsWalkins ?? null, acceptsOnlineBooking ?? null,
      autoCloseEnabled ?? null, autoCloseAfterMinutes ?? null,
      latitude ?? null, longitude ?? null,
      storeId
    ]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Store');
    }

    sendSuccess(res, result.rows[0], 'Store configuration updated');
  } catch (error: any) {
    console.error('Error updating store config:', error);
    sendInternalError(res, 'Failed to update store configuration');
  }
});

// Get location tracking configuration
app.get('/api/settings/system/tracking', async (req, res) => {
  try {
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        geofence_radius_meters as "geofenceRadiusMeters",
        geofence_buffer_meters as "geofenceBufferMeters",
        location_update_interval_seconds as "locationUpdateIntervalSeconds",
        pre_shift_tracking_enabled as "preShiftTrackingEnabled",
        pre_shift_tracking_minutes as "preShiftTrackingMinutes",
        stop_tracking_on_clock_out as "stopTrackingOnClockOut",
        stop_tracking_on_store_close as "stopTrackingOnStoreClose",
        grace_period_after_shift_minutes as "gracePeriodAfterShiftMinutes",
        notify_on_geofence_exit as "notifyOnGeofenceExit",
        violation_threshold_minutes as "violationThresholdMinutes",
        max_violations_per_day as "maxViolationsPerDay",
        track_only_during_work_hours as "trackOnlyDuringWorkHours",
        allow_employee_to_pause as "allowEmployeeToPause",
        is_enabled as "isEnabled"
      FROM location_tracking_config
      WHERE ($1::uuid IS NULL OR business_id = $1)
      ORDER BY store_id NULLS FIRST
      LIMIT 1
    `, [businessId || null]);

    sendSuccess(res, result.rows[0] || {});
  } catch (error: any) {
    console.error('Error fetching tracking config:', error);
    sendInternalError(res, 'Failed to fetch tracking configuration');
  }
});

// Update location tracking configuration
app.put('/api/settings/system/tracking', async (req, res) => {
  try {
    const {
      businessId, geofenceRadiusMeters, geofenceBufferMeters,
      locationUpdateIntervalSeconds, preShiftTrackingEnabled, preShiftTrackingMinutes,
      stopTrackingOnClockOut, stopTrackingOnStoreClose, gracePeriodAfterShiftMinutes,
      notifyOnGeofenceExit, violationThresholdMinutes, maxViolationsPerDay,
      trackOnlyDuringWorkHours, allowEmployeeToPause, isEnabled
    } = req.body;

    // Upsert: try update first, then insert
    const existing = await pool.query(
      'SELECT config_id FROM location_tracking_config WHERE business_id = $1 AND store_id IS NULL',
      [businessId]
    );

    let result;
    if (existing.rows.length > 0) {
      result = await pool.query(`
        UPDATE location_tracking_config SET
          geofence_radius_meters = $1,
          geofence_buffer_meters = $2,
          location_update_interval_seconds = $3,
          pre_shift_tracking_enabled = $4,
          pre_shift_tracking_minutes = $5,
          stop_tracking_on_clock_out = $6,
          stop_tracking_on_store_close = $7,
          grace_period_after_shift_minutes = $8,
          notify_on_geofence_exit = $9,
          violation_threshold_minutes = $10,
          max_violations_per_day = $11,
          track_only_during_work_hours = $12,
          allow_employee_to_pause = $13,
          is_enabled = $14,
          updated_at = CURRENT_TIMESTAMP
        WHERE business_id = $15 AND store_id IS NULL
        RETURNING config_id
      `, [
        geofenceRadiusMeters, geofenceBufferMeters, locationUpdateIntervalSeconds,
        preShiftTrackingEnabled, preShiftTrackingMinutes,
        stopTrackingOnClockOut, stopTrackingOnStoreClose, gracePeriodAfterShiftMinutes,
        notifyOnGeofenceExit, violationThresholdMinutes, maxViolationsPerDay,
        trackOnlyDuringWorkHours, allowEmployeeToPause, isEnabled,
        businessId
      ]);
    } else {
      result = await pool.query(`
        INSERT INTO location_tracking_config (
          business_id,
          geofence_radius_meters, geofence_buffer_meters, location_update_interval_seconds,
          pre_shift_tracking_enabled, pre_shift_tracking_minutes,
          stop_tracking_on_clock_out, stop_tracking_on_store_close, grace_period_after_shift_minutes,
          notify_on_geofence_exit, violation_threshold_minutes, max_violations_per_day,
          track_only_during_work_hours, allow_employee_to_pause, is_enabled
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING config_id
      `, [
        businessId,
        geofenceRadiusMeters, geofenceBufferMeters, locationUpdateIntervalSeconds,
        preShiftTrackingEnabled, preShiftTrackingMinutes,
        stopTrackingOnClockOut, stopTrackingOnStoreClose, gracePeriodAfterShiftMinutes,
        notifyOnGeofenceExit, violationThresholdMinutes, maxViolationsPerDay,
        trackOnlyDuringWorkHours, allowEmployeeToPause, isEnabled
      ]);
    }

    sendSuccess(res, result.rows[0], 'Tracking configuration updated');
  } catch (error: any) {
    console.error('Error updating tracking config:', error);
    sendInternalError(res, 'Failed to update tracking configuration');
  }
});

// Get cash management / closing settings
app.get('/api/settings/system/cash', async (req, res) => {
  try {
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        auto_approve_threshold as "autoApproveThreshold",
        require_physical_count as "requirePhysicalCount",
        require_closing_confirmation as "requireClosingConfirmation",
        allow_variance_without_approval as "allowVarianceWithoutApproval",
        escalation_threshold as "escalationThreshold",
        notify_on_variance as "notifyOnVariance",
        notify_on_large_variance as "notifyOnLargeVariance",
        large_variance_threshold as "largeVarianceThreshold",
        COALESCE(high_value_advance_threshold, 5000) as "highValueAdvanceThreshold"
      FROM store_closing_settings
      WHERE business_id = $1
      LIMIT 1
    `, [businessId]);

    sendSuccess(res, result.rows[0] || {});
  } catch (error: any) {
    console.error('Error fetching cash settings:', error);
    sendInternalError(res, 'Failed to fetch cash management settings');
  }
});

// Update cash management / closing settings
app.put('/api/settings/system/cash', async (req, res) => {
  try {
    const {
      businessId, autoApproveThreshold, requirePhysicalCount,
      requireClosingConfirmation, allowVarianceWithoutApproval,
      escalationThreshold, notifyOnVariance, notifyOnLargeVariance,
      largeVarianceThreshold, highValueAdvanceThreshold
    } = req.body;

    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    // Upsert
    const existing = await pool.query(
      'SELECT setting_id FROM store_closing_settings WHERE business_id = $1',
      [businessId]
    );

    let result;
    if (existing.rows.length > 0) {
      result = await pool.query(`
        UPDATE store_closing_settings SET
          auto_approve_threshold = $1,
          require_physical_count = $2,
          require_closing_confirmation = $3,
          allow_variance_without_approval = $4,
          escalation_threshold = $5,
          notify_on_variance = $6,
          notify_on_large_variance = $7,
          large_variance_threshold = $8,
          high_value_advance_threshold = $9,
          updated_at = CURRENT_TIMESTAMP
        WHERE business_id = $10
        RETURNING setting_id
      `, [
        autoApproveThreshold, requirePhysicalCount, requireClosingConfirmation,
        allowVarianceWithoutApproval, escalationThreshold,
        notifyOnVariance, notifyOnLargeVariance, largeVarianceThreshold,
        highValueAdvanceThreshold || 5000,
        businessId
      ]);
    } else {
      result = await pool.query(`
        INSERT INTO store_closing_settings (
          business_id, auto_approve_threshold, require_physical_count,
          require_closing_confirmation, allow_variance_without_approval,
          escalation_threshold, notify_on_variance, notify_on_large_variance,
          large_variance_threshold, high_value_advance_threshold
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING setting_id
      `, [
        businessId, autoApproveThreshold, requirePhysicalCount,
        requireClosingConfirmation, allowVarianceWithoutApproval,
        escalationThreshold, notifyOnVariance, notifyOnLargeVariance,
        largeVarianceThreshold, highValueAdvanceThreshold || 5000
      ]);
    }

    sendSuccess(res, result.rows[0], 'Cash management settings updated');
  } catch (error: any) {
    console.error('Error updating cash settings:', error);
    sendInternalError(res, 'Failed to update cash management settings');
  }
});

// ==========================================
// BILLING / TAX SETTINGS ENDPOINTS
// ==========================================

// Get billing/tax settings (GST)
app.get('/api/settings/system/billing', async (req, res) => {
  try {
    const { businessId } = req.query;

    const result = await pool.query(`
      SELECT
        COALESCE(gst_enabled, false) as "gstEnabled",
        COALESCE(gst_rate, 18.00) as "gstRate",
        gstin as "gstin",
        COALESCE(tax_label, 'GST') as "taxLabel"
      FROM business_notification_settings
      WHERE business_id = $1
      LIMIT 1
    `, [businessId]);

    sendSuccess(res, result.rows[0] || { gstEnabled: false, gstRate: 18, gstin: null, taxLabel: 'GST' });
  } catch (error: any) {
    console.error('Error fetching billing settings:', error);
    sendInternalError(res, 'Failed to fetch billing settings');
  }
});

// Update billing/tax settings (GST)
app.put('/api/settings/system/billing', async (req, res) => {
  try {
    const { businessId, gstEnabled, gstRate, gstin, taxLabel } = req.body;

    if (!businessId) {
      return sendBadRequest(res, 'businessId is required');
    }

    if (gstRate !== undefined && (gstRate < 0 || gstRate > 100)) {
      return sendBadRequest(res, 'GST rate must be between 0 and 100');
    }

    // Upsert into business_notification_settings
    const existing = await pool.query(
      'SELECT setting_id FROM business_notification_settings WHERE business_id = $1',
      [businessId]
    );

    if (existing.rows.length > 0) {
      await pool.query(`
        UPDATE business_notification_settings SET
          gst_enabled = COALESCE($1, gst_enabled),
          gst_rate = COALESCE($2, gst_rate),
          gstin = COALESCE($3, gstin),
          tax_label = COALESCE($4, tax_label),
          updated_at = CURRENT_TIMESTAMP
        WHERE business_id = $5
      `, [gstEnabled, gstRate, gstin, taxLabel, businessId]);
    } else {
      await pool.query(`
        INSERT INTO business_notification_settings (business_id, gst_enabled, gst_rate, gstin, tax_label)
        VALUES ($1, $2, $3, $4, $5)
      `, [businessId, gstEnabled ?? false, gstRate ?? 18, gstin ?? null, taxLabel ?? 'GST']);
    }

    sendSuccess(res, { gstEnabled, gstRate, gstin, taxLabel }, 'Billing settings updated');
  } catch (error: any) {
    console.error('Error updating billing settings:', error);
    sendInternalError(res, 'Failed to update billing settings');
  }
});

// ==========================================
// LOYALTY SETTINGS ENDPOINTS
// ==========================================

// Get loyalty/rewards settings
app.get('/api/settings/loyalty', async (req, res) => {
  try {
    const { businessId } = req.query;

    let result = await pool.query(`
      SELECT
        setting_id as "settingId",
        business_id as "businessId",
        is_enabled as "isEnabled",
        points_per_rupee as "pointsPerRupee",
        COALESCE(points_per_visit, 10) as "pointsPerVisit",
        COALESCE(earn_mode, 'per_visit') as "earnMode",
        COALESCE(redemption_value, 1.0) as "redemptionValue",
        COALESCE(min_redemption_points, 10) as "minRedemptionPoints",
        COALESCE(max_redemption_percentage, 50) as "maxRedemptionPercentage",
        COALESCE(points_expiry_days, 365) as "pointsExpiryDays",
        COALESCE(reminder_enabled, FALSE) as "reminderEnabled",
        COALESCE(reminder_interval_days, 25) as "reminderIntervalDays",
        reminder_message_template as "reminderMessageTemplate",
        updated_at as "updatedAt"
      FROM loyalty_settings
      ${businessId ? 'WHERE business_id = $1' : ''}
      LIMIT 1
    `, businessId ? [businessId] : []);

    if (result.rows.length === 0) {
      // Create default settings
      const insertParams = businessId ? [businessId] : [];
      result = await pool.query(`
        INSERT INTO loyalty_settings (business_id, is_enabled, points_per_visit, earn_mode, redemption_value, min_redemption_points, max_redemption_percentage, points_expiry_days, reminder_enabled, reminder_interval_days)
        VALUES (${businessId ? '$1' : 'NULL'}, FALSE, 10, 'per_visit', 1.0, 10, 50, 365, FALSE, 25)
        RETURNING
          setting_id as "settingId",
          business_id as "businessId",
          is_enabled as "isEnabled",
          points_per_rupee as "pointsPerRupee",
          points_per_visit as "pointsPerVisit",
          earn_mode as "earnMode",
          redemption_value as "redemptionValue",
          min_redemption_points as "minRedemptionPoints",
          max_redemption_percentage as "maxRedemptionPercentage",
          points_expiry_days as "pointsExpiryDays",
          reminder_enabled as "reminderEnabled",
          reminder_interval_days as "reminderIntervalDays",
          reminder_message_template as "reminderMessageTemplate",
          updated_at as "updatedAt"
      `, insertParams);
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching loyalty settings:', error);
    sendInternalError(res, 'Failed to fetch loyalty settings');
  }
});

// Update loyalty/rewards settings
app.put('/api/settings/loyalty', writeLimiter, async (req, res) => {
  try {
    const { businessId } = req.body;

    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    const fieldMap: Record<string, string> = {
      isEnabled: 'is_enabled',
      pointsPerRupee: 'points_per_rupee',
      pointsPerVisit: 'points_per_visit',
      earnMode: 'earn_mode',
      redemptionValue: 'redemption_value',
      minRedemptionPoints: 'min_redemption_points',
      maxRedemptionPercentage: 'max_redemption_percentage',
      pointsExpiryDays: 'points_expiry_days',
      reminderEnabled: 'reminder_enabled',
      reminderIntervalDays: 'reminder_interval_days',
      reminderMessageTemplate: 'reminder_message_template'
    };

    for (const [key, dbColumn] of Object.entries(fieldMap)) {
      const value = req.body[key];
      if (value !== undefined) {
        updates.push(`${dbColumn} = $${paramIndex}`);
        params.push(value);
        paramIndex++;
      }
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');

    if (updates.length <= 1) {
      return sendBadRequest(res, 'No settings to update');
    }

    // Ensure a settings row exists (upsert)
    if (businessId) {
      await pool.query(`
        INSERT INTO loyalty_settings (business_id)
        VALUES ($1)
        ON CONFLICT (business_id) DO NOTHING
      `, [businessId]);
    } else {
      await pool.query(`
        INSERT INTO loyalty_settings (business_id)
        SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM loyalty_settings)
      `);
    }

    const whereClause = businessId
      ? `WHERE business_id = $${paramIndex}`
      : '';
    if (businessId) {
      params.push(businessId);
    }

    const result = await pool.query(`
      UPDATE loyalty_settings
      SET ${updates.join(', ')}
      ${whereClause}
      RETURNING
        setting_id as "settingId",
        is_enabled as "isEnabled",
        points_per_rupee as "pointsPerRupee",
        points_per_visit as "pointsPerVisit",
        earn_mode as "earnMode",
        redemption_value as "redemptionValue",
        min_redemption_points as "minRedemptionPoints",
        max_redemption_percentage as "maxRedemptionPercentage",
        points_expiry_days as "pointsExpiryDays",
        reminder_enabled as "reminderEnabled",
        reminder_interval_days as "reminderIntervalDays",
        updated_at as "updatedAt"
    `, params);

    sendSuccess(res, result.rows[0], 'Loyalty settings updated');
  } catch (error: any) {
    console.error('Error updating loyalty settings:', error);
    sendInternalError(res, 'Failed to update loyalty settings');
  }
});

// ==========================================
// DISCOUNT SETTINGS ENDPOINTS
// ==========================================

// Get discount settings (auto-creates defaults if none exist)
app.get('/api/settings/discounts', async (req, res) => {
  try {
    const { businessId } = req.query;

    let result = await pool.query(`
      SELECT
        setting_id as "settingId",
        business_id as "businessId",
        is_enabled as "isEnabled",
        allowed_percentages as "allowedPercentages",
        permission_scope as "permissionScope",
        require_reason as "requireReason",
        allow_custom_amount as "allowCustomAmount",
        max_discount_percentage as "maxDiscountPercentage",
        updated_at as "updatedAt"
      FROM discount_settings
      ${businessId ? 'WHERE business_id = $1' : ''}
      LIMIT 1
    `, businessId ? [businessId] : []);

    if (result.rows.length === 0) {
      const insertParams = businessId ? [businessId] : [];
      result = await pool.query(`
        INSERT INTO discount_settings (business_id, is_enabled, allowed_percentages, permission_scope, require_reason, allow_custom_amount, max_discount_percentage)
        VALUES (${businessId ? '$1' : 'NULL'}, FALSE, '[5,10,15,20,25,30,40,50]'::jsonb, 'all_stores', TRUE, FALSE, 30)
        RETURNING
          setting_id as "settingId",
          business_id as "businessId",
          is_enabled as "isEnabled",
          allowed_percentages as "allowedPercentages",
          permission_scope as "permissionScope",
          require_reason as "requireReason",
          allow_custom_amount as "allowCustomAmount",
          max_discount_percentage as "maxDiscountPercentage",
          updated_at as "updatedAt"
      `, insertParams);
    }

    const settings = result.rows[0];

    // Fetch store permissions
    let storePermissions: any[] = [];
    if (businessId) {
      const storeResult = await pool.query(`
        SELECT dsp.store_id as "storeId", s.store_name as "storeName"
        FROM discount_store_permissions dsp
        LEFT JOIN stores s ON s.store_id = dsp.store_id
        WHERE dsp.business_id = $1
      `, [businessId]);
      storePermissions = storeResult.rows;
    }

    // Fetch employee permissions
    let employeePermissions: any[] = [];
    if (businessId) {
      const empResult = await pool.query(`
        SELECT dep.staff_id as "staffId", COALESCE(u.display_name, u.first_name || ' ' || u.last_name) as "staffName"
        FROM discount_employee_permissions dep
        LEFT JOIN staff st ON st.staff_id = dep.staff_id
        LEFT JOIN users u ON u.user_id = st.user_id
        WHERE dep.business_id = $1
      `, [businessId]);
      employeePermissions = empResult.rows;
    }

    sendSuccess(res, { ...settings, storePermissions, employeePermissions });
  } catch (error: any) {
    console.error('Error fetching discount settings:', error);
    sendInternalError(res, 'Failed to fetch discount settings');
  }
});

// Update discount settings
app.put('/api/settings/discounts', writeLimiter, async (req, res) => {
  try {
    const { businessId, storePermissions, employeePermissions } = req.body;

    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    const fieldMap: Record<string, string> = {
      isEnabled: 'is_enabled',
      allowedPercentages: 'allowed_percentages',
      permissionScope: 'permission_scope',
      requireReason: 'require_reason',
      allowCustomAmount: 'allow_custom_amount',
      maxDiscountPercentage: 'max_discount_percentage'
    };

    for (const [key, dbColumn] of Object.entries(fieldMap)) {
      const value = req.body[key];
      if (value !== undefined) {
        if (key === 'allowedPercentages') {
          updates.push(`${dbColumn} = $${paramIndex}::jsonb`);
          params.push(JSON.stringify(value));
        } else {
          updates.push(`${dbColumn} = $${paramIndex}`);
          params.push(value);
        }
        paramIndex++;
      }
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');

    if (updates.length <= 1) {
      return sendBadRequest(res, 'No settings to update');
    }

    // Ensure a settings row exists for this business
    if (businessId) {
      // Check if a row already exists for this business
      const existing = await pool.query(
        'SELECT setting_id FROM discount_settings WHERE business_id = $1 LIMIT 1',
        [businessId]
      );
      if (existing.rows.length === 0) {
        // Claim any orphan NULL row for this business, or create new
        const claimed = await pool.query(
          'UPDATE discount_settings SET business_id = $1 WHERE business_id IS NULL RETURNING setting_id',
          [businessId]
        );
        if (claimed.rows.length === 0) {
          await pool.query(
            'INSERT INTO discount_settings (business_id) VALUES ($1) ON CONFLICT (business_id) DO NOTHING',
            [businessId]
          );
        }
      }
    } else {
      await pool.query(`
        INSERT INTO discount_settings (business_id)
        SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM discount_settings)
      `);
    }

    const whereClause = businessId
      ? `WHERE business_id = $${paramIndex}`
      : 'WHERE business_id IS NULL';
    if (businessId) {
      params.push(businessId);
    }

    const result = await pool.query(`
      UPDATE discount_settings
      SET ${updates.join(', ')}
      ${whereClause}
      RETURNING
        setting_id as "settingId",
        is_enabled as "isEnabled",
        allowed_percentages as "allowedPercentages",
        permission_scope as "permissionScope",
        require_reason as "requireReason",
        allow_custom_amount as "allowCustomAmount",
        max_discount_percentage as "maxDiscountPercentage",
        updated_at as "updatedAt"
    `, params);

    // Replace store permissions
    if (businessId && storePermissions !== undefined) {
      await pool.query('DELETE FROM discount_store_permissions WHERE business_id = $1', [businessId]);
      if (Array.isArray(storePermissions) && storePermissions.length > 0) {
        const values = storePermissions.map((_: any, i: number) => `($1, $${i + 2})`).join(', ');
        const storeIds = storePermissions.map((sp: any) => sp.storeId);
        await pool.query(
          `INSERT INTO discount_store_permissions (business_id, store_id) VALUES ${values} ON CONFLICT DO NOTHING`,
          [businessId, ...storeIds]
        );
      }
    }

    // Replace employee permissions
    if (businessId && employeePermissions !== undefined) {
      await pool.query('DELETE FROM discount_employee_permissions WHERE business_id = $1', [businessId]);
      if (Array.isArray(employeePermissions) && employeePermissions.length > 0) {
        const values = employeePermissions.map((_: any, i: number) => `($1, $${i + 2})`).join(', ');
        const staffIds = employeePermissions.map((ep: any) => ep.staffId);
        await pool.query(
          `INSERT INTO discount_employee_permissions (business_id, staff_id) VALUES ${values} ON CONFLICT DO NOTHING`,
          [businessId, ...staffIds]
        );
      }
    }

    sendSuccess(res, result.rows[0], 'Discount settings updated');
  } catch (error: any) {
    console.error('Error updating discount settings:', error);
    sendInternalError(res, 'Failed to update discount settings');
  }
});

// Check discount eligibility at checkout
app.get('/api/discount-eligibility', async (req, res) => {
  try {
    const { businessId, storeId, staffId } = req.query;

    if (!businessId) {
      return sendSuccess(res, { eligible: false, allowedPercentages: [] });
    }

    const settingsResult = await pool.query(`
      SELECT is_enabled, allowed_percentages, permission_scope, allow_custom_amount, max_discount_percentage
      FROM discount_settings
      WHERE business_id = $1
      LIMIT 1
    `, [businessId]);

    if (settingsResult.rows.length === 0 || !settingsResult.rows[0].is_enabled) {
      return sendSuccess(res, { eligible: false, allowedPercentages: [], allowCustomAmount: false, maxDiscountPercentage: 30 });
    }

    const { allowed_percentages, permission_scope, allow_custom_amount, max_discount_percentage } = settingsResult.rows[0];
    const extraFields = { allowCustomAmount: allow_custom_amount || false, maxDiscountPercentage: parseFloat(max_discount_percentage) || 30 };

    if (permission_scope === 'all_stores') {
      return sendSuccess(res, { eligible: true, allowedPercentages: allowed_percentages || [], ...extraFields });
    }

    if (permission_scope === 'specific_stores' && storeId) {
      const check = await pool.query(
        'SELECT 1 FROM discount_store_permissions WHERE business_id = $1 AND store_id = $2 LIMIT 1',
        [businessId, storeId]
      );
      return sendSuccess(res, {
        eligible: check.rows.length > 0,
        allowedPercentages: check.rows.length > 0 ? (allowed_percentages || []) : [],
        ...extraFields
      });
    }

    if (permission_scope === 'per_employee' && staffId) {
      const check = await pool.query(
        'SELECT 1 FROM discount_employee_permissions WHERE business_id = $1 AND staff_id = $2 LIMIT 1',
        [businessId, staffId]
      );
      return sendSuccess(res, {
        eligible: check.rows.length > 0,
        allowedPercentages: check.rows.length > 0 ? (allowed_percentages || []) : [],
        ...extraFields
      });
    }

    sendSuccess(res, { eligible: false, allowedPercentages: [], allowCustomAmount: false, maxDiscountPercentage: 30 });
  } catch (error: any) {
    console.error('Error checking discount eligibility:', error);
    sendInternalError(res, 'Failed to check discount eligibility');
  }
});

// ==========================================
// LOCATION TRACKING ENDPOINTS
// ==========================================

// Check if employee should be tracked (called on app launch/clock-in)
app.get('/api/location/tracking-eligibility/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    const eligibility = await locationTrackingService.checkTrackingEligibility(staffId);
    sendSuccess(res, eligibility);
  } catch (error: any) {
    console.error('Error checking tracking eligibility:', error);
    sendInternalError(res, 'Failed to check tracking eligibility');
  }
});

// Get active tracking session
app.get('/api/location/session/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    const session = await locationTrackingService.getActiveSession(staffId);
    sendSuccess(res, session);
  } catch (error: any) {
    console.error('Error getting tracking session:', error);
    sendInternalError(res, 'Failed to get tracking session');
  }
});

// Start tracking session
app.post('/api/location/session/start/:staffId', writeLimiter, validate(startTrackingSchema), async (req, res) => {
  try {
    const { staffId } = req.params;
    const { storeId: requestedStoreId, reason, clockRecordId, scheduledShiftStart } = req.body;

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    // Resolve to staff's current assigned store
    const storeId = await resolveStaffStore(staffId, requestedStoreId);

    const session = await locationTrackingService.startTrackingSession(
      staffId,
      storeId,
      reason,
      clockRecordId,
      scheduledShiftStart ? new Date(scheduledShiftStart) : undefined
    );

    sendCreated(res, session, 'Tracking session started');
  } catch (error: any) {
    console.error('Error starting tracking session:', error);
    sendInternalError(res, 'Failed to start tracking session');
  }
});

// End tracking session
app.post('/api/location/session/end/:staffId', writeLimiter, validate(endTrackingSchema), async (req, res) => {
  try {
    const { staffId } = req.params;
    const { reason } = req.body;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    await locationTrackingService.endTrackingSession(staffId, reason);
    sendSuccess(res, { ended: true }, 'Tracking session ended');
  } catch (error: any) {
    console.error('Error ending tracking session:', error);
    sendInternalError(res, 'Failed to end tracking session');
  }
});

// Log location update (main tracking endpoint)
app.post('/api/location/update/:staffId', writeLimiter, validate(locationUpdateSchema), async (req, res) => {
  try {
    const { staffId } = req.params;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    const result = await locationTrackingService.logLocation({
      staffId,
      ...req.body
    });

    sendSuccess(res, result);
  } catch (error: any) {
    console.error('Error logging location:', error);
    sendInternalError(res, 'Failed to log location');
  }
});

// Check geofence status without logging
app.post('/api/location/geofence-check', validate(geofenceCheckSchema), async (req, res) => {
  try {
    const { storeId, latitude, longitude } = req.body;

    const status = await locationTrackingService.checkGeofence(
      { latitude, longitude },
      storeId
    );

    sendSuccess(res, status);
  } catch (error: any) {
    console.error('Error checking geofence:', error);
    sendInternalError(res, 'Failed to check geofence');
  }
});

// Get location history for an employee
app.get('/api/location/history/:staffId', validate(locationHistoryQuerySchema, 'query'), async (req, res) => {
  try {
    const { staffId } = req.params;
    const validatedQuery = (req as any).validatedQuery;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    const history = await locationTrackingService.getLocationHistory(
      staffId,
      new Date(validatedQuery.startDate),
      new Date(validatedQuery.endDate),
      validatedQuery.limit || 100
    );

    sendSuccess(res, history);
  } catch (error: any) {
    console.error('Error getting location history:', error);
    sendInternalError(res, 'Failed to get location history');
  }
});

// Get violation summary for an employee
app.get('/api/location/violations/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { startDate, endDate } = req.query;
    
    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const summary = await locationTrackingService.getViolationSummary(staffId, start, end);
    sendSuccess(res, summary);
  } catch (error: any) {
    console.error('Error getting violation summary:', error);
    sendInternalError(res, 'Failed to get violation summary');
  }
});

// Acknowledge a geofence violation
app.patch('/api/location/violations/:violationId/acknowledge', writeLimiter, validate(acknowledgeViolationSchema), async (req, res) => {
  try {
    const { violationId } = req.params;
    const { explanation } = req.body;
    const acknowledgedBy = req.headers['x-user-id'] as string;
    
    if (!isValidUUID(violationId)) {
      return sendBadRequest(res, 'Invalid violation ID');
    }

    const result = await pool.query(`
      UPDATE geofence_violations
      SET acknowledged = TRUE,
          acknowledged_at = CURRENT_TIMESTAMP,
          acknowledged_by = $2,
          explanation = $3,
          status = 'excused'
      WHERE violation_id = $1
      RETURNING violation_id as "violationId", acknowledged, explanation
    `, [violationId, acknowledgedBy || null, explanation]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Violation');
    }

    sendSuccess(res, result.rows[0], 'Violation acknowledged');
  } catch (error: any) {
    console.error('Error acknowledging violation:', error);
    sendInternalError(res, 'Failed to acknowledge violation');
  }
});

// Assign store opening duty
app.post('/api/location/store-opening-duty', writeLimiter, validate(storeOpeningDutySchema), async (req, res) => {
  try {
    const { staffId, storeId, dayOfWeek, preShiftMinutes } = req.body;

    const result = await locationTrackingService.assignStoreOpeningDuty(
      staffId,
      storeId,
      dayOfWeek,
      preShiftMinutes
    );

    sendCreated(res, result, 'Store opening duty assigned');
  } catch (error: any) {
    console.error('Error assigning store opening duty:', error);
    sendInternalError(res, 'Failed to assign store opening duty');
  }
});

// Get store opening duties for a store
app.get('/api/location/store-opening-duties/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    
    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    const result = await pool.query(`
      SELECT 
        sod.duty_id as "dutyId",
        sod.staff_id as "staffId",
        sod.day_of_week as "dayOfWeek",
        sod.pre_shift_tracking_minutes as "preShiftTrackingMinutes",
        sod.effective_from as "effectiveFrom",
        sod.effective_until as "effectiveUntil",
        s.employee_code as "employeeCode",
        COALESCE(u.first_name || ' ' || u.last_name, s.employee_code) as "employeeName"
      FROM store_opening_duties sod
      JOIN staff s ON s.staff_id = sod.staff_id
      LEFT JOIN users u ON u.user_id = s.user_id
      WHERE sod.store_id = $1 AND sod.is_active = TRUE
      ORDER BY sod.day_of_week
    `, [storeId]);

    sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error getting store opening duties:', error);
    sendInternalError(res, 'Failed to get store opening duties');
  }
});

// Remove store opening duty
app.delete('/api/location/store-opening-duty/:dutyId', writeLimiter, async (req, res) => {
  try {
    const { dutyId } = req.params;
    
    if (!isValidUUID(dutyId)) {
      return sendBadRequest(res, 'Invalid duty ID');
    }

    await pool.query(`
      UPDATE store_opening_duties
      SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE duty_id = $1
    `, [dutyId]);

    sendSuccess(res, { deleted: true }, 'Store opening duty removed');
  } catch (error: any) {
    console.error('Error removing store opening duty:', error);
    sendInternalError(res, 'Failed to remove store opening duty');
  }
});

// Get tracking config for a store
app.get('/api/location/config/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    
    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    const config = await locationTrackingService.getTrackingConfig(storeId);
    sendSuccess(res, config);
  } catch (error: any) {
    console.error('Error getting tracking config:', error);
    sendInternalError(res, 'Failed to get tracking config');
  }
});

// Update tracking config for a store
app.put('/api/location/config/:storeId', writeLimiter, validate(trackingConfigSchema), async (req, res) => {
  try {
    const { storeId } = req.params;
    
    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    const config = await locationTrackingService.updateTrackingConfig(storeId, req.body);
    sendSuccess(res, config, 'Tracking config updated');
  } catch (error: any) {
    console.error('Error updating tracking config:', error);
    sendInternalError(res, 'Failed to update tracking config');
  }
});

// ==========================================
// OWNER LIVE TRACKING ENDPOINTS
// ==========================================

// Get live employee locations for a single store (Owner only)
app.get('/api/location/live/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    
    if (!isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid store ID');
    }

    // TODO: Add role check - only owners should access this
    // For now, we'll rely on frontend to restrict access

    const liveData = await locationTrackingService.getLiveEmployeeLocations(storeId);
    sendSuccess(res, liveData);
  } catch (error: any) {
    console.error('Error getting live locations:', error);
    sendInternalError(res, 'Failed to get live locations');
  }
});

// Get live tracking summary for multiple stores (Owner dashboard overview)
app.get('/api/location/live-summary', async (req, res) => {
  try {
    const { storeIds } = req.query;
    
    if (!storeIds || typeof storeIds !== 'string') {
      return sendBadRequest(res, 'storeIds query parameter required (comma-separated UUIDs)');
    }

    const storeIdArray = storeIds.split(',').filter(id => isValidUUID(id.trim()));
    
    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'No valid store IDs provided');
    }

    const summary = await locationTrackingService.getLiveLocationsAllStores(storeIdArray);
    sendSuccess(res, summary);
  } catch (error: any) {
    console.error('Error getting live summary:', error);
    sendInternalError(res, 'Failed to get live tracking summary');
  }
});

// ==========================================
// TRACKING ANOMALY ENDPOINTS
// ==========================================

// Log a tracking anomaly (when employee declines break while outside geofence)
app.post('/api/tracking/anomaly', writeLimiter, async (req, res) => {
  try {
    const {
      staffId,
      storeId,
      anomalyType = 'geofence_exit_no_break',
      latitude,
      longitude,
      distanceFromStoreMeters,
      breakOffered,
      breakDeclined,
      employeeResponse,
      deviceId,
      deviceType,
      batteryLevel
    } = req.body;

    if (!staffId || !storeId) {
      return sendBadRequest(res, 'staffId and storeId are required');
    }

    // Get active tracking session
    const sessionResult = await pool.query(`
      SELECT session_id, clock_record_id FROM employee_tracking_sessions
      WHERE staff_id = $1 AND status = 'active'
      ORDER BY started_at DESC LIMIT 1
    `, [staffId]);

    const sessionId = sessionResult.rows[0]?.session_id;
    const clockRecordId = sessionResult.rows[0]?.clock_record_id;

    // Determine severity based on distance
    let severity = 'low';
    if (distanceFromStoreMeters > 500) severity = 'high';
    else if (distanceFromStoreMeters > 200) severity = 'medium';

    // Insert anomaly
    const result = await pool.query(`
      INSERT INTO tracking_anomalies (
        staff_id, store_id, tracking_session_id, clock_record_id,
        anomaly_type, latitude, longitude, distance_from_store_meters,
        break_offered, break_declined, employee_response,
        device_id, device_type, battery_level, severity
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING anomaly_id, detected_at
    `, [
      staffId, storeId, sessionId, clockRecordId,
      anomalyType, latitude, longitude, distanceFromStoreMeters,
      breakOffered, breakDeclined, employeeResponse,
      deviceId, deviceType, batteryLevel, severity
    ]);

    sendCreated(res, {
      anomalyId: result.rows[0].anomaly_id,
      detectedAt: result.rows[0].detected_at,
      severity,
      message: 'Anomaly logged successfully'
    });
  } catch (error: any) {
    console.error('Error logging tracking anomaly:', error);
    sendInternalError(res, 'Failed to log tracking anomaly');
  }
});

// Get tracking anomalies for a store (manager view)
app.get('/api/tracking/anomalies/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const {
      status,
      reviewed,
      startDate,
      endDate,
      staffId,
      limit = '50',
      offset = '0'
    } = req.query;

    let query = `
      SELECT
        ta.anomaly_id as "anomalyId",
        ta.staff_id as "staffId",
        ta.store_id as "storeId",
        ta.anomaly_type as "anomalyType",
        ta.detected_at as "detectedAt",
        ta.resolved_at as "resolvedAt",
        ta.duration_minutes as "durationMinutes",
        ta.latitude,
        ta.longitude,
        ta.distance_from_store_meters as "distanceFromStoreMeters",
        ta.break_offered as "breakOffered",
        ta.break_declined as "breakDeclined",
        ta.employee_response as "employeeResponse",
        ta.reviewed,
        ta.reviewed_at as "reviewedAt",
        ta.review_notes as "reviewNotes",
        ta.action_taken as "actionTaken",
        ta.severity,
        ta.status,
        COALESCE(u.first_name || ' ' || u.last_name, s.employee_code) as "employeeName",
        s.employee_code as "employeeCode",
        s.photo_url as "photoUrl"
      FROM tracking_anomalies ta
      JOIN staff s ON s.staff_id = ta.staff_id
      LEFT JOIN users u ON u.user_id = s.user_id
      WHERE ta.store_id = $1
    `;
    const params: any[] = [storeId];
    let paramIndex = 2;

    if (status) {
      query += ` AND ta.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (reviewed !== undefined) {
      query += ` AND ta.reviewed = $${paramIndex}`;
      params.push(reviewed === 'true');
      paramIndex++;
    }

    if (startDate) {
      query += ` AND ta.detected_at >= $${paramIndex}`;
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      query += ` AND ta.detected_at <= $${paramIndex}`;
      params.push(endDate);
      paramIndex++;
    }

    if (staffId) {
      query += ` AND ta.staff_id = $${paramIndex}`;
      params.push(staffId);
      paramIndex++;
    }

    query += ` ORDER BY ta.detected_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(parseInt(limit as string), parseInt(offset as string));

    const result = await pool.query(query, params);

    // Get total count for pagination
    const countResult = await pool.query(`
      SELECT COUNT(*) as total FROM tracking_anomalies WHERE store_id = $1
    `, [storeId]);

    sendSuccess(res, {
      anomalies: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit: parseInt(limit as string),
      offset: parseInt(offset as string)
    });
  } catch (error: any) {
    console.error('Error fetching tracking anomalies:', error);
    sendInternalError(res, 'Failed to fetch tracking anomalies');
  }
});

// Get anomaly summary for an employee
app.get('/api/tracking/anomalies/employee/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { startDate, endDate } = req.query;

    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const end = endDate || new Date().toISOString();

    const result = await pool.query(`
      SELECT
        COUNT(*) as "totalAnomalies",
        COUNT(*) FILTER (WHERE break_declined = TRUE) as "breakDeclinedCount",
        COUNT(*) FILTER (WHERE status = 'active') as "activeAnomalies",
        COUNT(*) FILTER (WHERE reviewed = FALSE) as "unreviewedCount",
        AVG(distance_from_store_meters) as "avgDistanceMeters",
        MAX(distance_from_store_meters) as "maxDistanceMeters"
      FROM tracking_anomalies
      WHERE staff_id = $1 AND detected_at >= $2 AND detected_at <= $3
    `, [staffId, start, end]);

    const recentResult = await pool.query(`
      SELECT
        anomaly_id as "anomalyId",
        anomaly_type as "anomalyType",
        detected_at as "detectedAt",
        distance_from_store_meters as "distanceFromStoreMeters",
        severity,
        status
      FROM tracking_anomalies
      WHERE staff_id = $1
      ORDER BY detected_at DESC
      LIMIT 10
    `, [staffId]);

    sendSuccess(res, {
      summary: {
        ...result.rows[0],
        avgDistanceMeters: Math.round(parseFloat(result.rows[0].avgDistanceMeters) || 0),
        maxDistanceMeters: Math.round(parseFloat(result.rows[0].maxDistanceMeters) || 0)
      },
      recentAnomalies: recentResult.rows
    });
  } catch (error: any) {
    console.error('Error fetching employee anomaly summary:', error);
    sendInternalError(res, 'Failed to fetch anomaly summary');
  }
});

// Review/update a tracking anomaly (manager action)
app.patch('/api/tracking/anomaly/:anomalyId', writeLimiter, async (req, res) => {
  try {
    const { anomalyId } = req.params;
    const { reviewedBy, reviewNotes, actionTaken, status } = req.body;

    const result = await pool.query(`
      UPDATE tracking_anomalies
      SET
        reviewed = TRUE,
        reviewed_at = CURRENT_TIMESTAMP,
        reviewed_by = $2,
        review_notes = $3,
        action_taken = $4,
        status = COALESCE($5, status),
        updated_at = CURRENT_TIMESTAMP
      WHERE anomaly_id = $1
      RETURNING anomaly_id as "anomalyId", reviewed_at as "reviewedAt", status
    `, [anomalyId, reviewedBy, reviewNotes, actionTaken, status]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Anomaly not found');
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating tracking anomaly:', error);
    sendInternalError(res, 'Failed to update tracking anomaly');
  }
});

// ==========================================
// ADVANCED ANALYTICS ENDPOINTS
// ==========================================

// Get KPI summary with period comparison
app.get('/api/analytics/kpis', async (req, res) => {
  try {
    const { storeId, storeIds, startDate, endDate, compareWith = 'previous_period' } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    // Previous period for comparison
    const prevStart = new Date(start.getTime() - daysDiff * 24 * 60 * 60 * 1000);
    const prevEnd = new Date(start.getTime() - 1);

    // Current period stats - support multiple stores
    const currentResult = await pool.query(`
      SELECT
        COUNT(DISTINCT id) as total_sessions,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(tip_amount), 0) as total_tips,
        COUNT(DISTINCT client_phone) as unique_clients,
        COALESCE(AVG(total_amount), 0) as avg_ticket,
        COUNT(DISTINCT employee_id) as active_staff,
        COUNT(DISTINCT CASE WHEN session_type = 'WALK_IN' THEN id END) as walk_in_sessions,
        COUNT(DISTINCT CASE WHEN session_type = 'ONLINE_BOOKING' THEN id END) as online_sessions
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
    `, [storeIdArray, start.toISOString(), end.toISOString()]);

    // Previous period stats
    const prevResult = await pool.query(`
      SELECT
        COUNT(DISTINCT id) as total_sessions,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COUNT(DISTINCT client_phone) as unique_clients,
        COALESCE(AVG(total_amount), 0) as avg_ticket
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
    `, [storeIdArray, prevStart.toISOString(), prevEnd.toISOString()]);

    // New clients in current period (first-time visitors)
    const newClientsResult = await pool.query(`
      WITH first_visits AS (
        SELECT client_phone, MIN(end_time) as first_visit
        FROM service_history
        WHERE store_id = ANY($1)
        GROUP BY client_phone
      )
      SELECT COUNT(*) as new_clients
      FROM first_visits
      WHERE first_visit >= $2 AND first_visit <= $3
    `, [storeIdArray, start.toISOString(), end.toISOString()]);

    const current = currentResult.rows[0];
    const prev = prevResult.rows[0];

    const calculateChange = (curr: number, previous: number) => {
      if (previous === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - previous) / previous) * 100 * 10) / 10;
    };

    sendSuccess(res, {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0],
        days: daysDiff
      },
      kpis: {
        revenue: {
          value: parseFloat(current.total_revenue) || 0,
          previousValue: parseFloat(prev.total_revenue) || 0,
          change: calculateChange(parseFloat(current.total_revenue) || 0, parseFloat(prev.total_revenue) || 0)
        },
        sessions: {
          value: parseInt(current.total_sessions) || 0,
          previousValue: parseInt(prev.total_sessions) || 0,
          change: calculateChange(parseInt(current.total_sessions) || 0, parseInt(prev.total_sessions) || 0)
        },
        avgTicket: {
          value: parseFloat(current.avg_ticket) || 0,
          previousValue: parseFloat(prev.avg_ticket) || 0,
          change: calculateChange(parseFloat(current.avg_ticket) || 0, parseFloat(prev.avg_ticket) || 0)
        },
        uniqueClients: {
          value: parseInt(current.unique_clients) || 0,
          previousValue: parseInt(prev.unique_clients) || 0,
          change: calculateChange(parseInt(current.unique_clients) || 0, parseInt(prev.unique_clients) || 0)
        },
        newClients: {
          value: parseInt(newClientsResult.rows[0].new_clients) || 0
        },
        tips: {
          value: parseFloat(current.total_tips) || 0
        },
        walkInSessions: parseInt(current.walk_in_sessions) || 0,
        onlineSessions: parseInt(current.online_sessions) || 0
      }
    });
  } catch (error: any) {
    console.error('Error fetching analytics KPIs:', error);
    sendInternalError(res, 'Failed to fetch KPIs');
  }
});

// Get staff performance comparison
app.get('/api/analytics/staff-comparison', async (req, res) => {
  try {
    const { storeId, storeIds, startDate, endDate } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const result = await pool.query(`
      SELECT
        sh.employee_id as "staffId",
        sh.employee_name as "staffName",
        s.avatar_url as "avatar",
        COUNT(DISTINCT sh.id) as "totalSessions",
        COALESCE(SUM(sh.total_amount), 0) as "totalRevenue",
        COALESCE(SUM(sh.tip_amount), 0) as "totalTips",
        COALESCE(AVG(sh.total_amount), 0) as "avgTicket",
        COUNT(DISTINCT sh.client_phone) as "uniqueClients"
      FROM service_history sh
      LEFT JOIN staff s ON sh.employee_id::uuid = s.staff_id
      WHERE sh.store_id = ANY($1)
        AND sh.end_time >= $2 AND sh.end_time <= $3
        AND sh.employee_id IS NOT NULL
      GROUP BY sh.employee_id, sh.employee_name, s.avatar_url
      ORDER BY "totalRevenue" DESC
    `, [storeIdArray, start.toISOString(), end.toISOString()]);

    // Calculate rankings
    const staffData = result.rows.map((row, index) => ({
      ...row,
      rank: index + 1,
      totalRevenue: parseFloat(row.totalRevenue) || 0,
      totalTips: parseFloat(row.totalTips) || 0,
      avgTicket: parseFloat(row.avgTicket) || 0,
      totalSessions: parseInt(row.totalSessions) || 0,
      uniqueClients: parseInt(row.uniqueClients) || 0
    }));

    sendSuccess(res, {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      },
      staff: staffData,
      totals: {
        totalRevenue: staffData.reduce((sum, s) => sum + s.totalRevenue, 0),
        totalSessions: staffData.reduce((sum, s) => sum + s.totalSessions, 0),
        staffCount: staffData.length
      }
    });
  } catch (error: any) {
    console.error('Error fetching staff comparison:', error);
    sendInternalError(res, 'Failed to fetch staff comparison');
  }
});

// Get individual staff deep dive
app.get('/api/analytics/staff/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { startDate, endDate, storeId, storeIds } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] | null = null;
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    // Overall stats
    let query = `
      SELECT
        COUNT(DISTINCT id) as "totalSessions",
        COALESCE(SUM(total_amount), 0) as "totalRevenue",
        COALESCE(SUM(tip_amount), 0) as "totalTips",
        COALESCE(AVG(total_amount), 0) as "avgTicket",
        COUNT(DISTINCT client_phone) as "uniqueClients",
        COUNT(DISTINCT DATE(end_time)) as "activeDays"
      FROM service_history
      WHERE employee_id = $1
        AND end_time >= $2 AND end_time <= $3
    `;
    const params: any[] = [staffId, start.toISOString(), end.toISOString()];

    if (storeIdArray && storeIdArray.length > 0) {
      query += ` AND store_id = ANY($4)`;
      params.push(storeIdArray);
    }

    const statsResult = await pool.query(query, params);

    // Daily breakdown
    let dailyQuery = `
      SELECT
        DATE(end_time) as date,
        COUNT(DISTINCT id) as sessions,
        COALESCE(SUM(total_amount), 0) as revenue,
        COALESCE(SUM(tip_amount), 0) as tips
      FROM service_history
      WHERE employee_id = $1
        AND end_time >= $2 AND end_time <= $3
    `;
    const dailyParams: any[] = [staffId, start.toISOString(), end.toISOString()];

    if (storeIdArray && storeIdArray.length > 0) {
      dailyQuery += ` AND store_id = ANY($4)`;
      dailyParams.push(storeIdArray);
    }

    dailyQuery += ` GROUP BY DATE(end_time) ORDER BY date`;

    const dailyResult = await pool.query(dailyQuery, dailyParams);

    // Top services
    let servicesQuery = `
      SELECT
        jsonb_array_elements(services)->>'name' as service_name,
        COUNT(*) as count,
        COALESCE(SUM((jsonb_array_elements(services)->>'price')::numeric), 0) as revenue
      FROM service_history
      WHERE employee_id = $1
        AND end_time >= $2 AND end_time <= $3
    `;
    const servicesParams: any[] = [staffId, start.toISOString(), end.toISOString()];

    if (storeIdArray && storeIdArray.length > 0) {
      servicesQuery += ` AND store_id = ANY($4)`;
      servicesParams.push(storeIdArray);
    }

    servicesQuery += ` GROUP BY service_name ORDER BY count DESC LIMIT 10`;

    const servicesResult = await pool.query(servicesQuery, servicesParams);

    const stats = statsResult.rows[0];

    sendSuccess(res, {
      staffId,
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      },
      summary: {
        totalSessions: parseInt(stats.totalSessions) || 0,
        totalRevenue: parseFloat(stats.totalRevenue) || 0,
        totalTips: parseFloat(stats.totalTips) || 0,
        avgTicket: parseFloat(stats.avgTicket) || 0,
        uniqueClients: parseInt(stats.uniqueClients) || 0,
        activeDays: parseInt(stats.activeDays) || 0,
        avgRevenuePerDay: stats.activeDays > 0
          ? Math.round((parseFloat(stats.totalRevenue) || 0) / parseInt(stats.activeDays))
          : 0
      },
      dailyData: dailyResult.rows.map(r => ({
        date: r.date,
        sessions: parseInt(r.sessions),
        revenue: parseFloat(r.revenue),
        tips: parseFloat(r.tips)
      })),
      topServices: servicesResult.rows.map(r => ({
        name: r.service_name,
        count: parseInt(r.count),
        revenue: parseFloat(r.revenue)
      }))
    });
  } catch (error: any) {
    console.error('Error fetching staff analytics:', error);
    sendInternalError(res, 'Failed to fetch staff analytics');
  }
});

// Get customer retention metrics
app.get('/api/analytics/retention', async (req, res) => {
  try {
    const { storeId, storeIds, startDate, endDate } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    const end = endDate ? new Date(endDate as string) : new Date();
    const start = startDate ? new Date(startDate as string) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    const lookbackStart = new Date(start.getTime() - 60 * 24 * 60 * 60 * 1000);

    // Get clients from previous period (60 days before current period)
    const prevClientsResult = await pool.query(`
      SELECT DISTINCT client_phone
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time < $3
    `, [storeIdArray, lookbackStart.toISOString(), start.toISOString()]);

    const previousClientPhones = new Set(prevClientsResult.rows.map(r => r.client_phone));

    // Get clients in current period
    const currentClientsResult = await pool.query(`
      SELECT
        client_phone,
        MIN(end_time) as first_visit,
        MAX(end_time) as last_visit,
        COUNT(DISTINCT id) as visits,
        COALESCE(SUM(total_amount), 0) as total_spent
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
      GROUP BY client_phone
    `, [storeIdArray, start.toISOString(), end.toISOString()]);

    let returningClients = 0;
    let newClients = 0;
    let totalVisits = 0;
    let totalRevenue = 0;

    currentClientsResult.rows.forEach(client => {
      if (previousClientPhones.has(client.client_phone)) {
        returningClients++;
      } else {
        newClients++;
      }
      totalVisits += parseInt(client.visits);
      totalRevenue += parseFloat(client.total_spent);
    });

    const totalCurrentClients = currentClientsResult.rows.length;
    const retentionRate = previousClientPhones.size > 0
      ? Math.round((returningClients / previousClientPhones.size) * 100 * 10) / 10
      : 0;

    sendSuccess(res, {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      },
      metrics: {
        totalClients: totalCurrentClients,
        newClients,
        returningClients,
        previousPeriodClients: previousClientPhones.size,
        retentionRate,
        churnRate: 100 - retentionRate,
        avgVisitsPerClient: totalCurrentClients > 0
          ? Math.round((totalVisits / totalCurrentClients) * 10) / 10
          : 0,
        avgRevenuePerClient: totalCurrentClients > 0
          ? Math.round(totalRevenue / totalCurrentClients)
          : 0,
        totalRevenue: Math.round(totalRevenue)
      }
    });
  } catch (error: any) {
    console.error('Error fetching retention analytics:', error);
    sendInternalError(res, 'Failed to fetch retention analytics');
  }
});

// Get service trends
app.get('/api/analytics/services-trend', async (req, res) => {
  try {
    const { storeId, storeIds, startDate, endDate, limit = 10 } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const prevStart = new Date(start.getTime() - daysDiff * 24 * 60 * 60 * 1000);
    const prevEnd = new Date(start.getTime() - 1);

    // Current period services
    const currentResult = await pool.query(`
      SELECT
        jsonb_array_elements(services)->>'name' as service_name,
        COUNT(*) as count,
        COALESCE(SUM((jsonb_array_elements(services)->>'price')::numeric), 0) as revenue
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
      GROUP BY service_name
      ORDER BY count DESC
      LIMIT $4
    `, [storeIdArray, start.toISOString(), end.toISOString(), limit]);

    // Previous period for comparison
    const prevResult = await pool.query(`
      SELECT
        jsonb_array_elements(services)->>'name' as service_name,
        COUNT(*) as count
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
      GROUP BY service_name
    `, [storeIdArray, prevStart.toISOString(), prevEnd.toISOString()]);

    const prevCounts: Record<string, number> = {};
    prevResult.rows.forEach(r => {
      prevCounts[r.service_name] = parseInt(r.count);
    });

    const trends = currentResult.rows.map(row => {
      const prevCount = prevCounts[row.service_name] || 0;
      const currCount = parseInt(row.count);
      let trendDirection = 'stable';
      let trendPercent = 0;

      if (prevCount > 0) {
        trendPercent = Math.round(((currCount - prevCount) / prevCount) * 100);
        if (trendPercent > 5) trendDirection = 'up';
        else if (trendPercent < -5) trendDirection = 'down';
      } else if (currCount > 0) {
        trendDirection = 'up';
        trendPercent = 100;
      }

      return {
        serviceName: row.service_name,
        count: currCount,
        revenue: parseFloat(row.revenue),
        previousCount: prevCount,
        trendDirection,
        trendPercent
      };
    });

    sendSuccess(res, {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      },
      services: trends
    });
  } catch (error: any) {
    console.error('Error fetching service trends:', error);
    sendInternalError(res, 'Failed to fetch service trends');
  }
});

// Get revenue forecast (simple linear projection)
app.get('/api/analytics/forecast', async (req, res) => {
  try {
    const { storeId, storeIds, days = 7 } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    // Get last 30 days of data for trend calculation
    const historicalResult = await pool.query(`
      SELECT
        DATE(end_time) as date,
        COALESCE(SUM(total_amount), 0) as revenue,
        COUNT(DISTINCT id) as sessions
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= NOW() - INTERVAL '30 days'
      GROUP BY DATE(end_time)
      ORDER BY date
    `, [storeIdArray]);

    const data = historicalResult.rows.map(r => ({
      date: r.date,
      revenue: parseFloat(r.revenue),
      sessions: parseInt(r.sessions)
    }));

    if (data.length < 7) {
      return sendSuccess(res, {
        message: 'Insufficient data for forecast',
        historical: data,
        forecast: []
      });
    }

    // Simple linear regression for revenue
    const n = data.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = data.reduce((sum, d) => sum + d.revenue, 0);
    const sumXY = data.reduce((sum, d, i) => sum + i * d.revenue, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Generate forecast
    const forecast = [];
    const forecastDays = parseInt(days as string);
    const lastDate = new Date(data[data.length - 1].date);

    for (let i = 1; i <= forecastDays; i++) {
      const forecastDate = new Date(lastDate);
      forecastDate.setDate(forecastDate.getDate() + i);

      const predictedRevenue = Math.max(0, intercept + slope * (n + i - 1));
      const avgSessionRevenue = sumY / data.reduce((sum, d) => sum + d.sessions, 0);
      const predictedSessions = avgSessionRevenue > 0
        ? Math.round(predictedRevenue / avgSessionRevenue)
        : 0;

      forecast.push({
        date: forecastDate.toISOString().split('T')[0],
        predictedRevenue: Math.round(predictedRevenue),
        predictedSessions,
        confidence: Math.max(0.5, 0.9 - (i * 0.05)) // Confidence decreases with time
      });
    }

    // Calculate trend
    const avgDailyRevenue = sumY / n;
    const trend = slope > 0 ? 'up' : slope < 0 ? 'down' : 'stable';
    const dailyGrowthRate = avgDailyRevenue > 0 ? (slope / avgDailyRevenue) * 100 : 0;

    sendSuccess(res, {
      historical: data.slice(-14), // Last 14 days for chart
      forecast,
      summary: {
        trend,
        avgDailyRevenue: Math.round(avgDailyRevenue),
        dailyGrowthRate: Math.round(dailyGrowthRate * 10) / 10,
        projectedWeeklyRevenue: Math.round(forecast.reduce((sum, f) => sum + f.predictedRevenue, 0))
      }
    });
  } catch (error: any) {
    console.error('Error generating forecast:', error);
    sendInternalError(res, 'Failed to generate forecast');
  }
});

// ==========================================
// STAFF SCHEDULING ENDPOINTS
// ==========================================

// Get shifts for a store/date range
app.get('/api/shifts', async (req, res) => {
  try {
    const { storeId, startDate, endDate, staffId, status, businessId } = req.query;

    if (!storeId && !businessId) {
      return sendBadRequest(res, 'Store ID or Business ID is required');
    }

    let query = `
      SELECT
        ss.shift_id as "shiftId",
        ss.staff_id as "staffId",
        s.full_name as "staffName",
        s.avatar_url as "avatar",
        ss.store_id as "storeId",
        ss.shift_date as "shiftDate",
        ss.start_time as "startTime",
        ss.end_time as "endTime",
        ss.break_minutes as "breakMinutes",
        ss.status,
        ss.is_opening_shift as "isOpeningShift",
        ss.is_closing_shift as "isClosingShift",
        ss.position_type as "positionType",
        ss.notes,
        ss.actual_start_time as "actualStartTime",
        ss.actual_end_time as "actualEndTime"
      FROM staff_shifts ss
      LEFT JOIN staff s ON ss.staff_id = s.staff_id
      LEFT JOIN stores st ON ss.store_id = st.store_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (businessId) {
      query += ` AND st.business_id = $${paramIndex++}`;
      params.push(businessId);
    }

    if (storeId) {
      query += ` AND ss.store_id = $${paramIndex++}`;
      params.push(storeId);
    }

    if (startDate) {
      query += ` AND ss.shift_date >= $${paramIndex++}`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND ss.shift_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    if (staffId) {
      query += ` AND ss.staff_id = $${paramIndex++}`;
      params.push(staffId);
    }

    if (status) {
      query += ` AND ss.status = $${paramIndex++}`;
      params.push(status);
    }

    query += ` ORDER BY ss.shift_date, ss.start_time`;

    const result = await pool.query(query, params);
    sendSuccess(res, { shifts: result.rows });
  } catch (error: any) {
    console.error('Error fetching shifts:', error);
    sendInternalError(res, 'Failed to fetch shifts');
  }
});

// Create a new shift
app.post('/api/shifts', writeLimiter, async (req, res) => {
  try {
    const {
      staffId, storeId, shiftDate, startTime, endTime,
      breakMinutes, isOpeningShift, isClosingShift, positionType, notes, createdBy, businessId
    } = req.body;

    if (!staffId || !storeId || !shiftDate || !startTime || !endTime) {
      return sendBadRequest(res, 'Missing required fields');
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
    if (storeCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Store does not belong to this business' });
    }

    const result = await pool.query(`
      INSERT INTO staff_shifts (
        staff_id, store_id, shift_date, start_time, end_time,
        break_minutes, is_opening_shift, is_closing_shift, position_type, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING shift_id as "shiftId"
    `, [
      staffId, storeId, shiftDate, startTime, endTime,
      breakMinutes || 0, isOpeningShift || false, isClosingShift || false,
      positionType, notes, createdBy
    ]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      return sendBadRequest(res, 'Shift already exists for this staff member on this date');
    }
    console.error('Error creating shift:', error);
    sendInternalError(res, 'Failed to create shift');
  }
});

// Update a shift
app.put('/api/shifts/:shiftId', writeLimiter, async (req, res) => {
  try {
    const { shiftId } = req.params;
    const {
      startTime, endTime, breakMinutes, status,
      isOpeningShift, isClosingShift, positionType, notes,
      actualStartTime, actualEndTime
    } = req.body;

    const result = await pool.query(`
      UPDATE staff_shifts
      SET
        start_time = COALESCE($2, start_time),
        end_time = COALESCE($3, end_time),
        break_minutes = COALESCE($4, break_minutes),
        status = COALESCE($5, status),
        is_opening_shift = COALESCE($6, is_opening_shift),
        is_closing_shift = COALESCE($7, is_closing_shift),
        position_type = COALESCE($8, position_type),
        notes = COALESCE($9, notes),
        actual_start_time = COALESCE($10, actual_start_time),
        actual_end_time = COALESCE($11, actual_end_time),
        updated_at = CURRENT_TIMESTAMP
      WHERE shift_id = $1
      RETURNING shift_id as "shiftId", status
    `, [
      shiftId, startTime, endTime, breakMinutes, status,
      isOpeningShift, isClosingShift, positionType, notes,
      actualStartTime, actualEndTime
    ]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Shift not found');
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating shift:', error);
    sendInternalError(res, 'Failed to update shift');
  }
});

// Delete a shift
app.delete('/api/shifts/:shiftId', writeLimiter, async (req, res) => {
  try {
    const { shiftId } = req.params;

    const result = await pool.query(`
      DELETE FROM staff_shifts WHERE shift_id = $1 RETURNING shift_id
    `, [shiftId]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Shift not found');
    }

    sendSuccess(res, { deleted: true });
  } catch (error: any) {
    console.error('Error deleting shift:', error);
    sendInternalError(res, 'Failed to delete shift');
  }
});

// Get weekly schedule view
app.get('/api/shifts/weekly/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { weekStart } = req.query;

    const startDate = weekStart ? new Date(weekStart as string) : new Date();
    // Adjust to Monday
    const dayOfWeek = startDate.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startDate.setDate(startDate.getDate() + mondayOffset);

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 6);

    const result = await pool.query(`
      SELECT
        ss.shift_id as "shiftId",
        ss.staff_id as "staffId",
        s.full_name as "staffName",
        s.avatar_url as "avatar",
        ss.shift_date as "shiftDate",
        ss.start_time as "startTime",
        ss.end_time as "endTime",
        ss.status,
        ss.is_opening_shift as "isOpeningShift",
        ss.is_closing_shift as "isClosingShift"
      FROM staff_shifts ss
      LEFT JOIN staff s ON ss.staff_id = s.staff_id
      WHERE ss.store_id = $1
        AND ss.shift_date >= $2
        AND ss.shift_date <= $3
      ORDER BY ss.shift_date, ss.start_time
    `, [storeId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]);

    // Group by date
    const weekSchedule: Record<string, any[]> = {};
    for (let i = 0; i < 7; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      weekSchedule[date.toISOString().split('T')[0]] = [];
    }

    result.rows.forEach(shift => {
      const dateKey = new Date(shift.shiftDate).toISOString().split('T')[0];
      if (weekSchedule[dateKey]) {
        weekSchedule[dateKey].push(shift);
      }
    });

    sendSuccess(res, {
      weekStart: startDate.toISOString().split('T')[0],
      weekEnd: endDate.toISOString().split('T')[0],
      schedule: weekSchedule
    });
  } catch (error: any) {
    console.error('Error fetching weekly schedule:', error);
    sendInternalError(res, 'Failed to fetch weekly schedule');
  }
});

// Get shift swap requests
app.get('/api/shift-swaps', async (req, res) => {
  try {
    const { storeId, staffId, status, businessId } = req.query;

    let query = `
      SELECT
        sr.swap_id as "swapId",
        sr.original_shift_id as "originalShiftId",
        sr.requesting_staff_id as "requestingStaffId",
        rs.full_name as "requestingStaffName",
        sr.swap_type as "swapType",
        sr.target_staff_id as "targetStaffId",
        ts.full_name as "targetStaffName",
        sr.status,
        sr.reason,
        sr.expires_at as "expiresAt",
        sr.created_at as "createdAt",
        os.shift_date as "shiftDate",
        os.start_time as "startTime",
        os.end_time as "endTime"
      FROM shift_swap_requests sr
      JOIN staff_shifts os ON sr.original_shift_id = os.shift_id
      LEFT JOIN staff rs ON sr.requesting_staff_id = rs.staff_id
      LEFT JOIN staff ts ON sr.target_staff_id = ts.staff_id
      LEFT JOIN stores st ON os.store_id = st.store_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (businessId) {
      query += ` AND st.business_id = $${paramIndex++}`;
      params.push(businessId);
    }

    if (storeId) {
      query += ` AND os.store_id = $${paramIndex++}`;
      params.push(storeId);
    }

    if (staffId) {
      query += ` AND (sr.requesting_staff_id = $${paramIndex} OR sr.target_staff_id = $${paramIndex++})`;
      params.push(staffId);
    }

    if (status) {
      query += ` AND sr.status = $${paramIndex++}`;
      params.push(status);
    }

    query += ` ORDER BY sr.created_at DESC`;

    const result = await pool.query(query, params);
    sendSuccess(res, { swapRequests: result.rows });
  } catch (error: any) {
    console.error('Error fetching swap requests:', error);
    sendInternalError(res, 'Failed to fetch swap requests');
  }
});

// Create shift swap request
app.post('/api/shift-swaps', writeLimiter, async (req, res) => {
  try {
    const {
      originalShiftId, requestingStaffId, swapType, targetStaffId,
      targetShiftId, reason, expiresAt, businessId
    } = req.body;

    if (!originalShiftId || !requestingStaffId || !swapType) {
      return sendBadRequest(res, 'Missing required fields');
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate shift belongs to businessId
    const shiftCheck = await pool.query(`
      SELECT ss.shift_id FROM staff_shifts ss
      JOIN stores st ON ss.store_id = st.store_id
      WHERE ss.shift_id = $1 AND st.business_id = $2
    `, [originalShiftId, businessId]);
    if (shiftCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Shift does not belong to this business' });
    }

    const result = await pool.query(`
      INSERT INTO shift_swap_requests (
        original_shift_id, requesting_staff_id, swap_type,
        target_staff_id, target_shift_id, reason, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING swap_id as "swapId"
    `, [
      originalShiftId, requestingStaffId, swapType,
      targetStaffId, targetShiftId, reason, expiresAt
    ]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error: any) {
    console.error('Error creating swap request:', error);
    sendInternalError(res, 'Failed to create swap request');
  }
});

// Update swap request status
app.put('/api/shift-swaps/:swapId', writeLimiter, async (req, res) => {
  try {
    const { swapId } = req.params;
    const { status, respondedBy, responderNotes, approvedBy } = req.body;

    const result = await pool.query(`
      UPDATE shift_swap_requests
      SET
        status = COALESCE($2, status),
        responded_by = COALESCE($3, responded_by),
        responded_at = CASE WHEN $3 IS NOT NULL THEN CURRENT_TIMESTAMP ELSE responded_at END,
        responder_notes = COALESCE($4, responder_notes),
        approved_by = COALESCE($5, approved_by),
        approved_at = CASE WHEN $5 IS NOT NULL THEN CURRENT_TIMESTAMP ELSE approved_at END,
        updated_at = CURRENT_TIMESTAMP
      WHERE swap_id = $1
      RETURNING swap_id as "swapId", status
    `, [swapId, status, respondedBy, responderNotes, approvedBy]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Swap request not found');
    }

    sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating swap request:', error);
    sendInternalError(res, 'Failed to update swap request');
  }
});

// Get leave requests
app.get('/api/leaves', async (req, res) => {
  try {
    const { storeId, staffId, status, startDate, endDate, businessId } = req.query;

    let query = `
      SELECT
        lr.leave_id as "leaveId",
        lr.staff_id as "staffId",
        COALESCE(u.display_name, s.full_name, 'Staff') as "staffName",
        lr.leave_type as "leaveType",
        lr.start_date as "startDate",
        lr.end_date as "endDate",
        lr.half_day_start as "halfDayStart",
        lr.half_day_end as "halfDayEnd",
        lr.total_days as "totalDays",
        lr.reason,
        lr.status,
        lr.reviewed_by as "reviewedBy",
        COALESCE(ru.display_name, r.full_name) as "reviewedByName",
        lr.reviewed_at as "reviewedAt",
        lr.review_notes as "reviewNotes",
        lr.created_at as "createdAt",
        lr.store_id as "storeId",
        st.store_name as "storeName"
      FROM leave_requests lr
      LEFT JOIN staff s ON lr.staff_id = s.staff_id
      LEFT JOIN users u ON s.user_id = u.user_id
      LEFT JOIN staff r ON lr.reviewed_by = r.staff_id
      LEFT JOIN users ru ON COALESCE(r.user_id, lr.reviewed_by) = ru.user_id
      LEFT JOIN stores st ON lr.store_id = st.store_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (businessId) {
      query += ` AND (st.business_id = $${paramIndex} OR s.business_id = $${paramIndex})`;
      params.push(businessId);
      paramIndex++;
    }

    if (storeId) {
      query += ` AND lr.store_id = $${paramIndex++}`;
      params.push(storeId);
    }

    if (staffId) {
      query += ` AND lr.staff_id = $${paramIndex++}`;
      params.push(staffId);
    }

    if (status) {
      query += ` AND lr.status = $${paramIndex++}`;
      params.push(status);
    }

    if (startDate) {
      query += ` AND lr.end_date >= $${paramIndex++}`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND lr.start_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    query += ` ORDER BY lr.start_date DESC`;

    const result = await pool.query(query, params);
    sendSuccess(res, { leaves: result.rows });
  } catch (error: any) {
    console.error('Error fetching leave requests:', error);
    sendInternalError(res, 'Failed to fetch leave requests');
  }
});

// Create leave request
app.post('/api/leaves', writeLimiter, async (req, res) => {
  try {
    const {
      staffId, storeId, leaveType, startDate, endDate,
      halfDayStart, halfDayEnd, reason, businessId,
      submittedByOwner, ownerStaffId
    } = req.body;

    if (!staffId || !leaveType || !startDate || !endDate) {
      return sendBadRequest(res, 'Missing required fields');
    }

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Validate storeId belongs to businessId
    if (storeId) {
      const storeCheck = await pool.query('SELECT store_id FROM stores WHERE store_id = $1 AND business_id = $2', [storeId, businessId]);
      if (storeCheck.rows.length === 0) {
        return res.status(400).json({ error: 'Store does not belong to this business' });
      }
    }

    // Calculate total days
    const start = new Date(startDate);
    const end = new Date(endDate);
    let totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (halfDayStart) totalDays -= 0.5;
    if (halfDayEnd) totalDays -= 0.5;

    const leaveStatus = submittedByOwner ? 'approved' : 'pending';
    const reviewedBy = submittedByOwner ? (ownerStaffId || null) : null;
    const reviewedAt = submittedByOwner ? new Date() : null;

    const result = await pool.query(`
      INSERT INTO leave_requests (
        staff_id, store_id, leave_type, start_date, end_date,
        half_day_start, half_day_end, total_days, reason,
        status, reviewed_by, reviewed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING leave_id as "leaveId"
    `, [
      staffId, storeId, leaveType, startDate, endDate,
      halfDayStart || false, halfDayEnd || false, totalDays, reason,
      leaveStatus, reviewedBy, reviewedAt
    ]);

    res.status(201).json({ success: true, data: result.rows[0] });

    // Notify only the business owner(s) about the new leave request
    try {
      const staffName = (await pool.query(`SELECT COALESCE(u.display_name, s.full_name, 'Staff') as name FROM staff s LEFT JOIN users u ON s.user_id = u.user_id WHERE s.staff_id = $1`, [staffId])).rows[0]?.name || 'Staff';
      const startD = new Date(startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const endD = new Date(endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      const dateLabel = startDate === endDate ? startD : `${startD} — ${endD}`;
      // Only notify owners (they approve leaves) — not managers from other stores
      const owners = await pool.query(`
        SELECT DISTINCT u.user_id FROM users u
        WHERE u.business_id = $1 AND u.user_type = 'owner'
          AND u.user_id NOT IN (SELECT COALESCE(s2.user_id, '00000000-0000-0000-0000-000000000000') FROM staff s2 WHERE s2.staff_id = $2)
      `, [businessId, staffId]);
      for (const owner of owners.rows) {
        await createInAppNotification({
          businessId: businessId as string,
          recipientUserId: owner.user_id,
          title: 'Leave Request',
          body: `${staffName} requested ${leaveType} leave for ${dateLabel}`,
          type: 'leave_request',
          entityType: 'leave',
          entityId: result.rows[0].leaveId,
        });
      }
    } catch (notifErr) { console.error('Leave notification error:', notifErr); }
  } catch (error: any) {
    console.error('Error creating leave request:', error);
    sendInternalError(res, 'Failed to create leave request');
  }
});

// Update leave request status
app.put('/api/leaves/:leaveId/status', writeLimiter, async (req, res) => {
  try {
    const { leaveId } = req.params;
    const { status, reviewedBy, reviewNotes } = req.body;

    if (!status || !['approved', 'rejected', 'cancelled'].includes(status)) {
      return sendBadRequest(res, 'Invalid status');
    }

    // Block self-approval (employee can't approve their own leave)
    if (status === 'approved' && reviewedBy) {
      const leaveOwner = await pool.query('SELECT staff_id FROM leave_requests WHERE leave_id = $1', [leaveId]);
      if (leaveOwner.rows.length > 0 && leaveOwner.rows[0].staff_id === reviewedBy) {
        return res.status(403).json({ error: 'Self-approval not allowed', message: 'You cannot approve your own leave request.' });
      }
    }

    // Conflict detection: warn if other staff at the same store have approved leave on overlapping dates
    const { forceApprove } = req.body;
    if (status === 'approved' && !forceApprove) {
      const leaveInfo = await pool.query(
        'SELECT staff_id, store_id, start_date, end_date FROM leave_requests WHERE leave_id = $1', [leaveId]
      );
      if (leaveInfo.rows.length > 0) {
        const li = leaveInfo.rows[0];
        const conflicts = await pool.query(`
          SELECT DISTINCT COALESCE(u.display_name, s.full_name, 'Staff') as name, lr.start_date, lr.end_date
          FROM leave_requests lr
          JOIN staff s ON lr.staff_id = s.staff_id
          LEFT JOIN users u ON s.user_id = u.user_id
          WHERE lr.store_id = $1 AND lr.status = 'approved'
            AND lr.staff_id != $2 AND lr.leave_id != $5
            AND lr.start_date <= $4 AND lr.end_date >= $3
        `, [li.store_id, li.staff_id, li.start_date, li.end_date, leaveId]);

        if (conflicts.rows.length > 0) {
          const names = conflicts.rows.map(c => c.name);
          return res.status(409).json({
            error: 'leave_conflict',
            message: `${conflicts.rows.length} staff already approved for overlapping dates: ${names.join(', ')}. Approve anyway?`,
            conflicts: conflicts.rows.map(c => ({
              name: c.name,
              startDate: c.start_date,
              endDate: c.end_date,
            })),
          });
        }
      }
    }

    const result = await pool.query(`
      UPDATE leave_requests
      SET
        status = $2,
        reviewed_by = $3,
        reviewed_at = CURRENT_TIMESTAMP,
        review_notes = $4,
        updated_at = CURRENT_TIMESTAMP
      WHERE leave_id = $1
      RETURNING leave_id as "leaveId", status
    `, [leaveId, status, reviewedBy, reviewNotes]);

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Leave request not found');
    }

    sendSuccess(res, result.rows[0]);

    // Notify the employee about approval/rejection
    try {
      const leaveInfo = await pool.query(
        `SELECT lr.staff_id, lr.leave_type, lr.start_date, lr.end_date, s.user_id, st.business_id
         FROM leave_requests lr JOIN staff s ON lr.staff_id = s.staff_id JOIN stores st ON lr.store_id = st.store_id
         WHERE lr.leave_id = $1`, [leaveId]
      );
      if (leaveInfo.rows.length > 0) {
        const info = leaveInfo.rows[0];
        const startD = new Date(info.start_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        const endD = new Date(info.end_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        const dateLabel = info.start_date === info.end_date ? startD : `${startD} — ${endD}`;
        await createInAppNotification({
          businessId: info.business_id,
          recipientUserId: info.user_id,
          title: status === 'approved' ? 'Leave Approved' : 'Leave Rejected',
          body: `Your ${info.leave_type} leave for ${dateLabel} has been ${status}`,
          type: 'leave_status',
          entityType: 'leave',
          entityId: leaveId,
        });
      }
    } catch (notifErr) { console.error('Leave status notification error:', notifErr); }
  } catch (error: any) {
    console.error('Error updating leave status:', error);
    sendInternalError(res, 'Failed to update leave status');
  }
});

// Get leave balances for a staff member
app.get('/api/leaves/balances/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { year } = req.query;

    const currentYear = year || new Date().getFullYear();

    const result = await pool.query(`
      SELECT
        leave_type as "leaveType",
        allocated_days as "allocatedDays",
        used_days as "usedDays",
        pending_days as "pendingDays",
        carried_over_days as "carriedOverDays",
        remaining_days as "remainingDays"
      FROM leave_balances
      WHERE staff_id = $1 AND year = $2
      ORDER BY leave_type
    `, [staffId, currentYear]);

    sendSuccess(res, { balances: result.rows });
  } catch (error: any) {
    console.error('Error fetching leave balances:', error);
    sendInternalError(res, 'Failed to fetch leave balances');
  }
});

// Get coverage status for a store
app.get('/api/coverage/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const { date } = req.query;

    const targetDate = date ? new Date(date as string) : new Date();
    const dayOfWeek = targetDate.getDay();

    // Get requirements
    const reqResult = await pool.query(`
      SELECT
        start_time as "startTime",
        end_time as "endTime",
        min_staff as "minStaff",
        ideal_staff as "idealStaff",
        position_type as "positionType",
        is_critical as "isCritical"
      FROM coverage_requirements
      WHERE store_id = $1 AND day_of_week = $2
      ORDER BY start_time
    `, [storeId, dayOfWeek]);

    // Get scheduled shifts for that date
    const shiftResult = await pool.query(`
      SELECT
        start_time as "startTime",
        end_time as "endTime",
        COUNT(*) as "scheduledCount"
      FROM staff_shifts
      WHERE store_id = $1
        AND shift_date = $2
        AND status IN ('scheduled', 'confirmed', 'in_progress')
      GROUP BY start_time, end_time
    `, [storeId, targetDate.toISOString().split('T')[0]]);

    const scheduledMap: Record<string, number> = {};
    shiftResult.rows.forEach(s => {
      scheduledMap[`${s.startTime}-${s.endTime}`] = parseInt(s.scheduledCount);
    });

    const coverage = reqResult.rows.map(req => {
      const key = `${req.startTime}-${req.endTime}`;
      const scheduled = scheduledMap[key] || 0;
      let status = 'adequate';
      if (scheduled < req.minStaff) {
        status = req.isCritical ? 'critical' : 'warning';
      }
      return {
        ...req,
        scheduled,
        status
      };
    });

    sendSuccess(res, {
      date: targetDate.toISOString().split('T')[0],
      coverage
    });
  } catch (error: any) {
    console.error('Error fetching coverage:', error);
    sendInternalError(res, 'Failed to fetch coverage');
  }
});

// Get peak hours heatmap data
app.get('/api/analytics/peak-hours', async (req, res) => {
  try {
    const { storeId, storeIds, startDate, endDate } = req.query;

    // Support both single storeId and comma-separated storeIds for multi-store owners
    let storeIdArray: string[] = [];
    if (storeIds) {
      storeIdArray = (storeIds as string).split(',').filter(id => id.trim());
    } else if (storeId) {
      storeIdArray = [storeId as string];
    }

    if (storeIdArray.length === 0) {
      return sendBadRequest(res, 'Store ID is required');
    }

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const result = await pool.query(`
      SELECT
        EXTRACT(DOW FROM end_time) as day_of_week,
        EXTRACT(HOUR FROM end_time) as hour,
        COUNT(DISTINCT id) as sessions,
        COALESCE(SUM(total_amount), 0) as revenue
      FROM service_history
      WHERE store_id = ANY($1)
        AND end_time >= $2 AND end_time <= $3
      GROUP BY EXTRACT(DOW FROM end_time), EXTRACT(HOUR FROM end_time)
      ORDER BY day_of_week, hour
    `, [storeIdArray, start.toISOString(), end.toISOString()]);

    // Create heatmap grid (7 days x 24 hours)
    const heatmap: any[][] = Array(7).fill(null).map(() =>
      Array(24).fill(null).map(() => ({ sessions: 0, revenue: 0 }))
    );

    let maxSessions = 0;
    result.rows.forEach(row => {
      const day = parseInt(row.day_of_week);
      const hour = parseInt(row.hour);
      const sessions = parseInt(row.sessions);
      heatmap[day][hour] = {
        sessions,
        revenue: parseFloat(row.revenue)
      };
      if (sessions > maxSessions) maxSessions = sessions;
    });

    // Find peak hours
    const peakHours: any[] = [];
    result.rows
      .sort((a, b) => parseInt(b.sessions) - parseInt(a.sessions))
      .slice(0, 5)
      .forEach(row => {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        peakHours.push({
          day: dayNames[parseInt(row.day_of_week)],
          hour: `${row.hour}:00`,
          sessions: parseInt(row.sessions),
          revenue: parseFloat(row.revenue)
        });
      });

    sendSuccess(res, {
      period: {
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0]
      },
      heatmap,
      maxSessions,
      peakHours
    });
  } catch (error: any) {
    console.error('Error fetching peak hours:', error);
    sendInternalError(res, 'Failed to fetch peak hours data');
  }
});

// ============================================================================
// STORE INSIGHTS & RECOMMENDATIONS ENDPOINTS
// ============================================================================

const insightsEngine = new InsightsEngine(pool);

// Generate insights for a business
app.post('/api/insights/generate', async (req, res) => {
  try {
    const { businessId, storeIds, periodDays = 90 } = req.body;
    if (!businessId) return sendBadRequest(res, 'Business ID is required');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Mark previous active batches as superseded
      await client.query(
        `UPDATE recommendation_batches SET status = 'superseded' WHERE business_id = $1 AND status = 'active'`,
        [businessId]
      );

      const periodStart = new Date();
      periodStart.setDate(periodStart.getDate() - periodDays);

      // Create new batch
      const batchResult = await client.query(
        `INSERT INTO recommendation_batches (business_id, analysis_period_start, analysis_period_end, status)
         VALUES ($1, $2, NOW(), 'active') RETURNING batch_id`,
        [businessId, periodStart]
      );
      const batchId = batchResult.rows[0].batch_id;

      // Run analysis
      const recommendations = await insightsEngine.analyze(businessId, storeIds || null, periodDays);

      // Insert recommendations
      for (const rec of recommendations) {
        await client.query(
          `INSERT INTO store_recommendations
            (business_id, store_id, batch_id, recommendation_type, category, title, description,
             impact_description, estimated_impact_percent, estimated_impact_amount, priority,
             confidence_score, current_values, suggested_values, supporting_data, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW() + INTERVAL '30 days')`,
          [businessId, rec.storeId, batchId, rec.recommendationType, rec.category,
           rec.title, rec.description, rec.impactDescription, rec.estimatedImpactPercent,
           rec.estimatedImpactAmount, rec.priority, rec.confidenceScore,
           JSON.stringify(rec.currentValues), JSON.stringify(rec.suggestedValues),
           JSON.stringify(rec.supportingData)]
        );
      }

      // Update batch counts
      await client.query(
        `UPDATE recommendation_batches SET total_recommendations = $1 WHERE batch_id = $2`,
        [recommendations.length, batchId]
      );

      await client.query('COMMIT');

      // Fetch full batch with recommendations
      const fullBatch = await pool.query(
        `SELECT rb.*, json_agg(sr ORDER BY sr.priority DESC, sr.estimated_impact_amount DESC NULLS LAST) as recommendations
         FROM recommendation_batches rb
         LEFT JOIN store_recommendations sr ON sr.batch_id = rb.batch_id
         WHERE rb.batch_id = $1
         GROUP BY rb.batch_id`,
        [batchId]
      );

      sendSuccess(res, fullBatch.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error generating insights:', error);
    sendInternalError(res, 'Failed to generate insights');
  }
});

// Get recommendations
app.get('/api/insights/recommendations', async (req, res) => {
  try {
    const { businessId, storeId, status, category } = req.query;
    if (!businessId) return sendBadRequest(res, 'Business ID is required');

    let conditions = ['sr.business_id = $1', "rb.status = 'active'"];
    const params: any[] = [businessId];
    let paramIdx = 2;

    if (storeId) {
      conditions.push(`(sr.store_id = $${paramIdx} OR sr.store_id IS NULL)`);
      params.push(storeId);
      paramIdx++;
    }
    if (status) {
      conditions.push(`sr.status = $${paramIdx}`);
      params.push(status);
      paramIdx++;
    }
    if (category) {
      conditions.push(`sr.category = $${paramIdx}`);
      params.push(category);
      paramIdx++;
    }

    const result = await pool.query(
      `SELECT sr.*, rb.analysis_period_start, rb.analysis_period_end, rb.created_at as batch_created_at,
              s.store_name
       FROM store_recommendations sr
       JOIN recommendation_batches rb ON rb.batch_id = sr.batch_id
       LEFT JOIN stores s ON s.store_id = sr.store_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY
         CASE sr.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
         sr.estimated_impact_amount DESC NULLS LAST`,
      params
    );

    // Summary stats
    const summary = await pool.query(
      `SELECT
         COUNT(*) as total,
         COUNT(*) FILTER (WHERE sr.status = 'pending') as pending,
         COUNT(*) FILTER (WHERE sr.status = 'approved') as approved,
         COUNT(*) FILTER (WHERE sr.status = 'applied') as applied,
         COUNT(*) FILTER (WHERE sr.status = 'rejected') as rejected,
         COALESCE(SUM(sr.estimated_impact_amount) FILTER (WHERE sr.status IN ('pending','approved')), 0) as total_impact
       FROM store_recommendations sr
       JOIN recommendation_batches rb ON rb.batch_id = sr.batch_id
       WHERE sr.business_id = $1 AND rb.status = 'active'`,
      [businessId]
    );

    sendSuccess(res, {
      recommendations: result.rows.map(r => ({
        recommendationId: r.recommendation_id,
        businessId: r.business_id,
        storeId: r.store_id,
        storeName: r.store_name || 'All Stores',
        batchId: r.batch_id,
        recommendationType: r.recommendation_type,
        category: r.category,
        title: r.title,
        description: r.description,
        impactDescription: r.impact_description,
        estimatedImpactPercent: parseFloat(r.estimated_impact_percent) || 0,
        estimatedImpactAmount: parseFloat(r.estimated_impact_amount) || 0,
        priority: r.priority,
        confidenceScore: parseFloat(r.confidence_score) || 0,
        currentValues: r.current_values,
        suggestedValues: r.suggested_values,
        supportingData: r.supporting_data,
        status: r.status,
        approvedAt: r.approved_at,
        appliedAt: r.applied_at,
        appliedResult: r.applied_result,
        rejectedReason: r.rejected_reason,
        expiresAt: r.expires_at,
        createdAt: r.created_at,
        periodStart: r.analysis_period_start,
        periodEnd: r.analysis_period_end,
      })),
      summary: summary.rows[0],
    });
  } catch (error: any) {
    console.error('Error fetching recommendations:', error);
    sendInternalError(res, 'Failed to fetch recommendations');
  }
});

// Bulk approve/reject recommendations
app.put('/api/insights/recommendations/bulk-action', async (req, res) => {
  try {
    const { businessId, recommendationIds, action, rejectedReason, edits } = req.body;
    if (!businessId || !recommendationIds?.length || !['approve', 'reject'].includes(action)) {
      return sendBadRequest(res, 'Business ID, recommendation IDs, and valid action required');
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected';

    // Apply any user edits to suggested values/impact before status change
    if (edits && typeof edits === 'object') {
      for (const [recId, edit] of Object.entries(edits) as [string, any][]) {
        await pool.query(
          `UPDATE store_recommendations
           SET suggested_values = $1, estimated_impact_amount = $2, impact_description = $3
           WHERE recommendation_id = $4 AND business_id = $5 AND status = 'pending'`,
          [JSON.stringify(edit.suggestedValues), edit.estimatedImpactAmount, edit.impactDescription, recId, businessId]
        );
      }
    }

    await pool.query(
      `UPDATE store_recommendations
       SET status = $1, approved_at = CASE WHEN $1 = 'approved' THEN NOW() ELSE approved_at END,
           approved_by = CASE WHEN $1 = 'approved' THEN $2::uuid ELSE approved_by END,
           rejected_reason = $3
       WHERE recommendation_id = ANY($4) AND business_id = $2 AND status = 'pending'`,
      [newStatus, businessId, rejectedReason || null, recommendationIds]
    );

    // Update batch counts
    await pool.query(
      `UPDATE recommendation_batches rb SET
         approved_count = (SELECT COUNT(*) FROM store_recommendations WHERE batch_id = rb.batch_id AND status = 'approved'),
         rejected_count = (SELECT COUNT(*) FROM store_recommendations WHERE batch_id = rb.batch_id AND status = 'rejected')
       WHERE business_id = $1 AND status = 'active'`,
      [businessId]
    );

    sendSuccess(res, { updated: recommendationIds.length });
  } catch (error: any) {
    console.error('Error updating recommendations:', error);
    sendInternalError(res, 'Failed to update recommendations');
  }
});

// Apply approved recommendations
app.post('/api/insights/apply', async (req, res) => {
  try {
    const { businessId, recommendationIds } = req.body;
    if (!businessId || !recommendationIds?.length) {
      return sendBadRequest(res, 'Business ID and recommendation IDs required');
    }

    const recs = await pool.query(
      `SELECT * FROM store_recommendations
       WHERE recommendation_id = ANY($1) AND business_id = $2 AND status = 'approved'`,
      [recommendationIds, businessId]
    );

    const client = await pool.connect();
    let appliedCount = 0;

    try {
      await client.query('BEGIN');

      for (const rec of recs.rows) {
        let appliedResult: any = { previousValues: {} };

        if (rec.recommendation_type === 'price_increase' || rec.recommendation_type === 'price_decrease') {
          const serviceId = rec.current_values?.serviceId;
          const newPrice = rec.suggested_values?.price;
          if (serviceId && newPrice && rec.store_id) {
            // Get current custom price
            const existing = await client.query(
              `SELECT custom_price FROM store_services WHERE store_id = $1 AND service_id = $2`,
              [rec.store_id, serviceId]
            );

            if (existing.rows.length > 0) {
              appliedResult.previousValues.customPrice = existing.rows[0].custom_price;
              await client.query(
                `UPDATE store_services SET custom_price = $1, updated_at = NOW() WHERE store_id = $2 AND service_id = $3`,
                [newPrice, rec.store_id, serviceId]
              );
            } else {
              appliedResult.previousValues.customPrice = null;
              await client.query(
                `INSERT INTO store_services (store_id, service_id, custom_price, is_available) VALUES ($1, $2, $3, true)`,
                [rec.store_id, serviceId, newPrice]
              );
            }
            appliedResult.action = 'price_updated';
          }
        } else if (rec.recommendation_type === 'combo_suggestion') {
          const comboName = rec.suggested_values?.comboName;
          const comboPrice = rec.suggested_values?.comboPrice;
          if (comboName && comboPrice) {
            const serviceCode = `COMBO-${Date.now()}`;
            const newService = await client.query(
              `INSERT INTO services (business_id, service_code, service_name, base_price, status)
               VALUES ($1, $2, $3, $4, 'active') RETURNING service_id`,
              [businessId, serviceCode, comboName, comboPrice]
            );
            if (rec.store_id) {
              await client.query(
                `INSERT INTO store_services (store_id, service_id, custom_price, is_available) VALUES ($1, $2, $3, true)`,
                [rec.store_id, newService.rows[0].service_id, comboPrice]
              );
            }
            appliedResult.action = 'combo_created';
            appliedResult.serviceId = newService.rows[0].service_id;
          }
        } else if (rec.recommendation_type === 'discount_strategy') {
          if (rec.suggested_values?.reminderEnabled !== undefined) {
            const existing = await client.query(
              `SELECT reminder_enabled FROM loyalty_settings WHERE business_id = $1`,
              [businessId]
            );
            if (existing.rows.length > 0) {
              appliedResult.previousValues.reminderEnabled = existing.rows[0].reminder_enabled;
              await client.query(
                `UPDATE loyalty_settings SET reminder_enabled = $1 WHERE business_id = $2`,
                [rec.suggested_values.reminderEnabled, businessId]
              );
            }
            appliedResult.action = 'loyalty_updated';
          } else {
            appliedResult.action = 'advisory_noted';
          }
        } else {
          appliedResult.action = 'advisory_noted';
        }

        await client.query(
          `UPDATE store_recommendations SET status = 'applied', applied_at = NOW(), applied_result = $1
           WHERE recommendation_id = $2`,
          [JSON.stringify(appliedResult), rec.recommendation_id]
        );
        appliedCount++;
      }

      // Update batch counts
      await client.query(
        `UPDATE recommendation_batches rb SET
           applied_count = (SELECT COUNT(*) FROM store_recommendations WHERE batch_id = rb.batch_id AND status = 'applied')
         WHERE business_id = $1 AND status = 'active'`,
        [businessId]
      );

      await client.query('COMMIT');
      sendSuccess(res, { appliedCount });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error applying recommendations:', error);
    sendInternalError(res, 'Failed to apply recommendations');
  }
});

// Get insights history
app.get('/api/insights/history', async (req, res) => {
  try {
    const { businessId, limit = '10' } = req.query;
    if (!businessId) return sendBadRequest(res, 'Business ID is required');

    const result = await pool.query(
      `SELECT rb.*,
         COUNT(sr.recommendation_id) as total_recs,
         COUNT(*) FILTER (WHERE sr.status = 'applied') as applied,
         COUNT(*) FILTER (WHERE sr.status = 'approved') as approved,
         COUNT(*) FILTER (WHERE sr.status = 'rejected') as rejected
       FROM recommendation_batches rb
       LEFT JOIN store_recommendations sr ON sr.batch_id = rb.batch_id
       WHERE rb.business_id = $1
       GROUP BY rb.batch_id
       ORDER BY rb.created_at DESC
       LIMIT $2`,
      [businessId, parseInt(limit as string)]
    );

    sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching insights history:', error);
    sendInternalError(res, 'Failed to fetch insights history');
  }
});

// Revert an applied recommendation
app.post('/api/insights/revert/:recommendationId', async (req, res) => {
  try {
    const { recommendationId } = req.params;
    const { businessId } = req.body;
    if (!businessId) return sendBadRequest(res, 'Business ID is required');

    const rec = await pool.query(
      `SELECT * FROM store_recommendations WHERE recommendation_id = $1 AND business_id = $2 AND status = 'applied'`,
      [recommendationId, businessId]
    );

    if (rec.rows.length === 0) return sendBadRequest(res, 'Recommendation not found or not applied');

    const r = rec.rows[0];
    const result = r.applied_result;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (result?.action === 'price_updated' && r.store_id && r.current_values?.serviceId) {
        if (result.previousValues?.customPrice === null) {
          await client.query(
            `DELETE FROM store_services WHERE store_id = $1 AND service_id = $2`,
            [r.store_id, r.current_values.serviceId]
          );
        } else {
          await client.query(
            `UPDATE store_services SET custom_price = $1, updated_at = NOW() WHERE store_id = $2 AND service_id = $3`,
            [result.previousValues.customPrice, r.store_id, r.current_values.serviceId]
          );
        }
      } else if (result?.action === 'combo_created' && result.serviceId) {
        await client.query(`UPDATE services SET status = 'inactive', is_deleted = true WHERE service_id = $1`, [result.serviceId]);
        await client.query(`DELETE FROM store_services WHERE service_id = $1`, [result.serviceId]);
      } else if (result?.action === 'loyalty_updated' && result.previousValues?.reminderEnabled !== undefined) {
        await client.query(
          `UPDATE loyalty_settings SET reminder_enabled = $1 WHERE business_id = $2`,
          [result.previousValues.reminderEnabled, businessId]
        );
      }

      await client.query(
        `UPDATE store_recommendations SET status = 'reverted' WHERE recommendation_id = $1`,
        [recommendationId]
      );

      await client.query('COMMIT');
      sendSuccess(res, { reverted: true });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error reverting recommendation:', error);
    sendInternalError(res, 'Failed to revert recommendation');
  }
});

// ============================================================================
// CLOCK IN/OUT ENDPOINTS
// ============================================================================

// Get active shift for a staff member (for restoring shift on login)
app.get('/api/clock/status/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    // Find active clock-in record within last 48 hours (handles overnight shifts)
    // Time window prevents returning very old orphaned records from system issues
    const result = await pool.query(`
      SELECT
        ecr.clock_id as "clockId",
        ecr.staff_id as "staffId",
        ecr.store_id as "storeId",
        ecr.current_working_store_id as "currentWorkingStoreId",
        ecr.clock_date as "clockDate",
        ecr.clock_in_time as "clockInTime",
        ecr.clock_out_time as "clockOutTime",
        ecr.status,
        ecr.break_hours as "breakHours",
        ecr.break_start_time as "breakStartTime",
        ecr.break_reason as "breakReason",
        s.store_name as "storeName",
        cs.store_name as "currentWorkingStoreName"
      FROM employee_clock_records ecr
      JOIN stores s ON ecr.store_id = s.store_id
      LEFT JOIN stores cs ON ecr.current_working_store_id = cs.store_id
      WHERE ecr.staff_id = $1
        AND ecr.status = 'clocked_in'
        AND ecr.clock_out_time IS NULL
        AND ecr.is_deleted = false
        AND ecr.clock_in_time >= NOW() - INTERVAL '48 hours'
      ORDER BY ecr.clock_in_time DESC
      LIMIT 1
    `, [staffId]);

    if (result.rows.length === 0) {
      return sendSuccess(res, { activeShift: null });
    }

    const row = result.rows[0];
    
    // Get store switch count for this shift
    let switchCount = 0;
    try {
      const switchResult = await pool.query(`
        SELECT COUNT(*) as count FROM employee_store_switches WHERE clock_record_id = $1
      `, [row.clockId]);
      switchCount = parseInt(switchResult.rows[0].count) || 0;
    } catch (err) {
      // Ignore if table doesn't exist yet
    }

    sendSuccess(res, {
      activeShift: {
        clockId: row.clockId,
        staffId: row.staffId,
        storeId: row.storeId,
        currentWorkingStoreId: row.currentWorkingStoreId || row.storeId,
        currentWorkingStoreName: row.currentWorkingStoreName || row.storeName,
        clockDate: row.clockDate,
        clockInTime: new Date(row.clockInTime).getTime(),
        clockOutTime: row.clockOutTime ? new Date(row.clockOutTime).getTime() : null,
        status: row.status,
        breakHours: parseFloat(row.breakHours || 0),
        breakStartTime: row.breakStartTime ? new Date(row.breakStartTime).getTime() : null,
        breakReason: row.breakReason || null,
        storeName: row.storeName,
        storeSwitchCount: switchCount
      }
    });
  } catch (error) {
    console.error('Error fetching clock status:', error);
    sendInternalError(res, 'Failed to fetch clock status');
  }
});

// Get clock history for an employee
app.get('/api/clock/history/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { limit = 30, startDate, endDate } = req.query;

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid staff ID');
    }

    let query = `
      SELECT
        ecr.clock_id as "clockId",
        ecr.staff_id as "staffId",
        ecr.store_id as "storeId",
        s.store_name as "storeName",
        s.opening_time as "storeOpeningTime",
        s.closing_time as "storeClosingTime",
        ecr.clock_date as "clockDate",
        ecr.clock_in_time as "clockInTime",
        ecr.clock_out_time as "clockOutTime",
        ecr.break_hours as "breakHours",
        ecr.break_reason as "breakReason",
        ecr.actual_hours as "totalHours",
        ecr.clock_in_method as "clockInMethod",
        ecr.clock_out_method as "clockOutMethod",
        ecr.clock_out_notes as "clockOutNotes",
        ecr.current_working_store_id as "currentWorkingStoreId",
        cs.store_name as "currentWorkingStoreName",
        ecr.status
      FROM employee_clock_records ecr
      JOIN stores s ON ecr.store_id = s.store_id
      LEFT JOIN stores cs ON ecr.current_working_store_id = cs.store_id
      WHERE ecr.staff_id = $1 AND ecr.is_deleted = false
    `;
    const params: any[] = [staffId];

    if (startDate) {
      params.push(startDate);
      query += ` AND ecr.clock_date >= $${params.length}`;
    }

    if (endDate) {
      params.push(endDate);
      query += ` AND ecr.clock_date <= $${params.length}`;
    }

    query += ` ORDER BY ecr.clock_date DESC, ecr.clock_in_time DESC`;
    
    params.push(parseInt(limit as string) || 30);
    query += ` LIMIT $${params.length}`;

    const result = await pool.query(query, params);

    // Fetch store switch counts for each record
    const records = await Promise.all(result.rows.map(async (row) => {
      let switchCount = 0;
      try {
        const switchResult = await pool.query(`
          SELECT COUNT(*) as count FROM employee_store_switches WHERE clock_record_id = $1
        `, [row.clockId]);
        switchCount = parseInt(switchResult.rows[0].count) || 0;
      } catch (err) {
        // Ignore if table doesn't exist yet
      }

      return {
        ...row,
        clockInTime: row.clockInTime,
        clockOutTime: row.clockOutTime,
        breakHours: parseFloat(row.breakHours || 0),
        totalHours: row.totalHours ? parseFloat(row.totalHours) : null,
        storeSwitchCount: switchCount
      };
    }));

    sendSuccess(res, records);
  } catch (error) {
    console.error('Error fetching clock history:', error);
    sendInternalError(res, 'Failed to fetch clock history');
  }
});

// Clock in
app.post('/api/clock/in', writeLimiter, async (req, res) => {
  try {
    const { staffId, storeId: requestedStoreId, latitude, longitude, accuracy, method } = req.body;
    let storeId = requestedStoreId;

    if (!staffId || !storeId) {
      return sendBadRequest(res, 'Staff ID and Store ID are required');
    }

    if (!isValidUUID(staffId) || !isValidUUID(storeId)) {
      return sendBadRequest(res, 'Invalid Staff ID or Store ID format');
    }

    // Resolve to staff's current assigned store (handles post-transfer stale storeId)
    storeId = await resolveStaffStore(staffId, storeId);

    // Get store timezone and business ID via timezone service
    const storeInfoResult = await pool.query(`
      SELECT st.business_id
      FROM stores s
      JOIN staff st ON st.business_id = s.business_id
      WHERE s.store_id = $1 AND st.staff_id = $2
    `, [storeId, staffId]);

    if (storeInfoResult.rows.length === 0) {
      return sendBadRequest(res, 'Store or staff member not found');
    }

    const businessId = storeInfoResult.rows[0].business_id;

    // Get business date and UTC now via timezone service
    const { today, now } = await timezoneService.getBusinessDateAndNow(storeId);

    // Check if store is open before allowing clock-in
    const storeStatusCheck = await pool.query(
      'SELECT operational_status FROM stores WHERE store_id = $1',
      [storeId]
    );
    if (storeStatusCheck.rows[0]?.operational_status !== 'open') {
      return sendBadRequest(res, 'Store must be opened before clocking in. Please open the store first.');
    }

    // Check if already clocked in today (single shift per day, regardless of store)
    const existingResult = await pool.query(`
      SELECT clock_id, status, clock_out_time, store_id, current_working_store_id
      FROM employee_clock_records
      WHERE staff_id = $1 AND clock_date = $2 AND is_deleted = false
      ORDER BY clock_in_time DESC
      LIMIT 1
    `, [staffId, today]);

    let result;

    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];
      if (existing.status === 'clocked_in' && !existing.clock_out_time) {
        return sendBadRequest(res, 'Already clocked in for today');
      }

      // User already clocked out today, reset the record for a new shift
      // Get active store session's operation_date for cross-midnight tracking
      const activeSessionRes2 = await pool.query(`
        SELECT operation_date FROM store_daily_operations
        WHERE store_id = $1 AND status = 'opened' AND opened_at IS NOT NULL AND closed_at IS NULL
        ORDER BY operation_date DESC LIMIT 1
      `, [storeId]);
      const sessionOpDate2 = activeSessionRes2.rows[0]?.operation_date || today;

      result = await pool.query(`
        UPDATE employee_clock_records
        SET
          store_id = $1,
          current_working_store_id = $1,
          clock_in_time = $2,
          clock_in_gps_lat = $3,
          clock_in_gps_lng = $4,
          clock_in_gps_accuracy = $5,
          clock_in_method = $6,
          clock_out_time = NULL,
          clock_out_gps_lat = NULL,
          clock_out_gps_lng = NULL,
          clock_out_gps_accuracy = NULL,
          clock_out_method = NULL,
          status = 'clocked_in',
          actual_hours = NULL,
          break_hours = 0,
          updated_at = $2,
          session_operation_date = $8
        WHERE clock_id = $7
        RETURNING
          clock_id as "clockId",
          staff_id as "staffId",
          store_id as "storeId",
          current_working_store_id as "currentWorkingStoreId",
          clock_date as "clockDate",
          clock_in_time as "clockInTime",
          status
      `, [
        storeId,
        now,
        latitude || null, longitude || null, accuracy || null,
        method || 'app',
        existing.clock_id,
        sessionOpDate2
      ]);
    } else {
      // Create new clock-in record (with session_operation_date from active store session)
      // Get the active store session's operation_date for cross-midnight tracking
      const activeSessionRes = await pool.query(`
        SELECT operation_date FROM store_daily_operations
        WHERE store_id = $1 AND status = 'opened' AND opened_at IS NOT NULL AND closed_at IS NULL
        ORDER BY operation_date DESC LIMIT 1
      `, [storeId]);
      const sessionOpDate = activeSessionRes.rows[0]?.operation_date || today;

      result = await pool.query(`
        INSERT INTO employee_clock_records (
          staff_id, store_id, current_working_store_id, business_id, clock_date, clock_in_time,
          clock_in_gps_lat, clock_in_gps_lng, clock_in_gps_accuracy,
          clock_in_method, status, session_operation_date
        ) VALUES ($1, $2, $2, $3, $4, $5, $6, $7, $8, $9, 'clocked_in', $10)
        RETURNING
          clock_id as "clockId",
          staff_id as "staffId",
          store_id as "storeId",
          current_working_store_id as "currentWorkingStoreId",
          clock_date as "clockDate",
          clock_in_time as "clockInTime",
          status
      `, [
        staffId, storeId, businessId, today, now,
        latitude || null, longitude || null, accuracy || null,
        method || 'app', sessionOpDate
      ]);
    }

    const row = result.rows[0];

    // Clear any leftover active sessions from previous shifts (prevents stale session restoration)
    try {
      const deletedSessions = await pool.query(
        `DELETE FROM active_sessions WHERE staff_id = $1 AND status = 'active' RETURNING session_id`,
        [staffId]
      );
      if (deletedSessions.rowCount && deletedSessions.rowCount > 0) {
        console.log(`Cleared ${deletedSessions.rowCount} stale active session(s) on clock-in for staff ${staffId}`);
      }
    } catch (sessionClearError) {
      console.error('Error clearing stale sessions on clock-in (non-fatal):', sessionClearError);
    }

    // Create/update tracking session for Live Map
    try {
      // End any existing active tracking sessions for this staff member
      await pool.query(`
        UPDATE employee_tracking_sessions
        SET status = 'ended', ended_at = NOW(), end_reason = 'new_clock_in', updated_at = NOW()
        WHERE staff_id = $1 AND status = 'active'
      `, [staffId]);

      // Create new active tracking session
      await pool.query(`
        INSERT INTO employee_tracking_sessions
          (staff_id, store_id, clock_record_id, status, tracking_reason, started_at)
        VALUES ($1, $2, $3, 'active', 'clock_in', NOW())
      `, [staffId, storeId, row.clockId]);
    } catch (trackingError) {
      console.error('Error creating tracking session (non-fatal):', trackingError);
      // Don't fail the clock-in if tracking session creation fails
    }

    sendCreated(res, {
      clockId: row.clockId,
      staffId: row.staffId,
      storeId: row.storeId,
      currentWorkingStoreId: row.currentWorkingStoreId || row.storeId,
      clockDate: row.clockDate,
      clockInTime: new Date(row.clockInTime).getTime(),
      status: row.status
    }, 'Clocked in successfully');
  } catch (error) {
    console.error('Error clocking in:', error);
    sendInternalError(res, 'Failed to clock in');
  }
});

// Clock out
app.post('/api/clock/out', writeLimiter, async (req, res) => {
  try {
    const { staffId, clockId, latitude, longitude, accuracy, method, breakHours } = req.body;

    if (!staffId) {
      return sendBadRequest(res, 'Staff ID is required');
    }

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    // Get the staff's current working store timezone
    const storeTimezoneResult = await pool.query(`
      SELECT COALESCE(ecr.current_working_store_id, ecr.store_id) as active_store_id
      FROM employee_clock_records ecr
      WHERE ecr.staff_id = $1 AND ecr.status = 'clocked_in' AND ecr.clock_out_time IS NULL
      ORDER BY ecr.clock_in_time DESC
      LIMIT 1
    `, [staffId]);

    const activeStoreId = storeTimezoneResult.rows[0]?.active_store_id;

    // Get business date and UTC now via timezone service
    const { today, now } = activeStoreId
      ? await timezoneService.getBusinessDateAndNow(activeStoreId)
      : { today: new Date().toISOString().split('T')[0], now: new Date() };

    // Find active clock-in record
    // Cross-midnight fix: don't filter by clock_date — employee may have clocked in
    // on a previous date and still be working (e.g., clocked in Mar 18, clocking out 1 AM Mar 19)
    let whereClause = 'staff_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
    let params: any[] = [staffId];

    if (clockId && isValidUUID(clockId)) {
      whereClause = 'clock_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
      params = [clockId];
    }

    const existingResult = await pool.query(`
      SELECT clock_id, clock_in_time
      FROM employee_clock_records
      WHERE ${whereClause}
      ORDER BY clock_in_time DESC
      LIMIT 1
    `, params);

    if (existingResult.rows.length === 0) {
      return sendBadRequest(res, 'No active clock-in record found');
    }

    const activeClockId = existingResult.rows[0].clock_id;
    const clockInTime = new Date(existingResult.rows[0].clock_in_time);

    // Calculate actual hours worked (both now and clockInTime are proper JS Dates in UTC)
    const actualHoursRaw = (now.getTime() - clockInTime.getTime()) / (1000 * 60 * 60);
    const breakHoursNum = parseFloat(breakHours || 0);
    const actualHours = Math.max(0, actualHoursRaw - breakHoursNum);

    // Update clock record with clock-out info
    const result = await pool.query(`
      UPDATE employee_clock_records
      SET
        clock_out_time = $1,
        clock_out_gps_lat = $2,
        clock_out_gps_lng = $3,
        clock_out_gps_accuracy = $4,
        clock_out_method = $5,
        break_hours = $6,
        actual_hours = $7,
        status = 'clocked_out',
        updated_at = $1
      WHERE clock_id = $8
      RETURNING
        clock_id as "clockId",
        staff_id as "staffId",
        store_id as "storeId",
        clock_date as "clockDate",
        clock_in_time as "clockInTime",
        clock_out_time as "clockOutTime",
        actual_hours as "actualHours",
        break_hours as "breakHours",
        status
    `, [
      now,
      latitude || null, longitude || null, accuracy || null,
      method || 'app',
      breakHoursNum,
      actualHours,
      activeClockId
    ]);

    const row = result.rows[0];

    // End tracking session for Live Map
    try {
      await pool.query(`
        UPDATE employee_tracking_sessions
        SET status = 'ended', ended_at = NOW(), end_reason = 'clock_out', updated_at = NOW()
        WHERE staff_id = $1 AND status = 'active'
      `, [staffId]);
    } catch (trackingError) {
      console.error('Error ending tracking session (non-fatal):', trackingError);
    }

    // Clear any active sessions on clock-out (server-side safety net)
    try {
      await pool.query(
        `DELETE FROM active_sessions WHERE staff_id = $1`,
        [staffId]
      );
    } catch (sessionClearError) {
      console.error('Error clearing sessions on clock-out (non-fatal):', sessionClearError);
    }

    // Check if this was the last employee clocked in at this store
    let isLastEmployee = false;
    try {
      const activeStoreId = row.currentWorkingStoreId || row.storeId;
      const remainingStaff = await pool.query(`
        SELECT COUNT(*) as remaining FROM employee_clock_records
        WHERE (store_id = $1 OR current_working_store_id = $1)
          AND status = 'clocked_in' AND clock_out_time IS NULL AND is_deleted = false
      `, [activeStoreId]);
      isLastEmployee = parseInt(remainingStaff.rows[0]?.remaining || '0') === 0;
    } catch (e) { /* non-fatal */ }

    sendSuccess(res, {
      isLastEmployee,
      clockId: row.clockId,
      staffId: row.staffId,
      storeId: row.storeId,
      clockDate: row.clockDate,
      clockInTime: new Date(row.clockInTime).getTime(),
      clockOutTime: new Date(row.clockOutTime).getTime(),
      actualHours: parseFloat(row.actualHours),
      breakHours: parseFloat(row.breakHours),
      status: row.status
    }, 'Clocked out successfully');
  } catch (error) {
    console.error('Error clocking out:', error);
    sendInternalError(res, 'Failed to clock out');
  }
});

// Start break - saves break start time
app.post('/api/clock/break/start', writeLimiter, async (req, res) => {
  try {
    const { staffId, clockId, breakReason } = req.body;

    if (!staffId) {
      return sendBadRequest(res, 'Staff ID is required');
    }

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    const today = new Date().toISOString().split('T')[0];
    const breakStartTime = new Date();

    let whereClause = 'staff_id = $1 AND clock_date = $2 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
    let params: any[] = [staffId, today];

    if (clockId && isValidUUID(clockId)) {
      whereClause = 'clock_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
      params = [clockId];
    }

    const result = await pool.query(`
      UPDATE employee_clock_records
      SET break_start_time = $${params.length + 1}, break_reason = $${params.length + 2}, updated_at = CURRENT_TIMESTAMP
      WHERE ${whereClause}
      RETURNING clock_id as "clockId", break_start_time as "breakStartTime", break_hours as "breakHours", break_reason as "breakReason"
    `, [...params, breakStartTime, breakReason || null]);

    if (result.rows.length === 0) {
      return sendBadRequest(res, 'No active clock-in record found');
    }

    sendSuccess(res, {
      clockId: result.rows[0].clockId,
      breakStartTime: new Date(result.rows[0].breakStartTime).getTime(),
      breakHours: parseFloat(result.rows[0].breakHours || 0),
      breakReason: result.rows[0].breakReason || null
    }, 'Break started');
  } catch (error) {
    console.error('Error starting break:', error);
    sendInternalError(res, 'Failed to start break');
  }
});

// End break - clears break start time and updates total break hours
app.post('/api/clock/break/end', writeLimiter, async (req, res) => {
  try {
    const { staffId, clockId, breakHours } = req.body;

    if (!staffId) {
      return sendBadRequest(res, 'Staff ID is required');
    }

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    const today = new Date().toISOString().split('T')[0];

    let whereClause = 'staff_id = $1 AND clock_date = $2 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
    let params: any[] = [staffId, today];

    if (clockId && isValidUUID(clockId)) {
      whereClause = 'clock_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
      params = [clockId];
    }

    const result = await pool.query(`
      UPDATE employee_clock_records
      SET break_start_time = NULL, break_reason = NULL, break_hours = $${params.length + 1}, updated_at = CURRENT_TIMESTAMP
      WHERE ${whereClause}
      RETURNING clock_id as "clockId", break_hours as "breakHours"
    `, [...params, parseFloat(breakHours || 0)]);

    if (result.rows.length === 0) {
      return sendBadRequest(res, 'No active clock-in record found');
    }

    sendSuccess(res, {
      clockId: result.rows[0].clockId,
      breakHours: parseFloat(result.rows[0].breakHours)
    }, 'Break ended');
  } catch (error) {
    console.error('Error ending break:', error);
    sendInternalError(res, 'Failed to end break');
  }
});

// Switch working store during active shift (multi-store employees)
app.post('/api/clock/switch-store', writeLimiter, async (req, res) => {
  try {
    const { staffId, targetStoreId, latitude, longitude, accuracy, reason } = req.body;

    if (!staffId || !targetStoreId) {
      return sendBadRequest(res, 'Staff ID and Target Store ID are required');
    }

    if (!isValidUUID(staffId) || !isValidUUID(targetStoreId)) {
      return sendBadRequest(res, 'Invalid Staff ID or Store ID format');
    }

    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();

    // 1. Find active clock-in record
    // Cross-midnight fix: don't filter by clock_date
    const clockResult = await pool.query(`
      SELECT clock_id, store_id, current_working_store_id, business_id, status
      FROM employee_clock_records
      WHERE staff_id = $1 AND status = 'clocked_in'
        AND clock_out_time IS NULL AND is_deleted = false
      ORDER BY clock_in_time DESC
      LIMIT 1
    `, [staffId]);

    if (clockResult.rows.length === 0) {
      return sendBadRequest(res, 'No active clock-in record found. Please clock in first.');
    }

    const clockRecord = clockResult.rows[0];
    const fromStoreId = clockRecord.current_working_store_id || clockRecord.store_id;

    if (fromStoreId === targetStoreId) {
      return sendBadRequest(res, 'Already working at this store');
    }

    // 2. Check if employee is assigned to target store
    const targetTz = await timezoneService.getStoreTimezone(targetStoreId);
    const targetToday = await timezoneService.getBusinessDateForTimezone(targetTz);
    const assignmentResult = await pool.query(`
      SELECT assignment_id, assignment_type
      FROM staff_store_assignments
      WHERE staff_id = $1 AND store_id = $2 AND status = 'active'
        AND (effective_to IS NULL OR effective_to >= $3::date)
    `, [staffId, targetStoreId, targetToday]);

    if (assignmentResult.rows.length === 0) {
      return sendBadRequest(res, 'You are not assigned to the target store');
    }

    // 3. Check for active session - must complete before switching
    const sessionResult = await pool.query(`
      SELECT session_id FROM active_sessions WHERE staff_id = $1
    `, [staffId]);

    if (sessionResult.rows.length > 0) {
      return sendBadRequest(res, 'Please complete your current service session before switching stores');
    }

    // 4. Validate geofence - employee must be within target store's geofence
    let distanceMeters: number | null = null;

    if (latitude && longitude) {
      const storeResult = await pool.query(`
        SELECT latitude, longitude, geofence_radius_meters, store_name
        FROM stores WHERE store_id = $1
      `, [targetStoreId]);

      if (storeResult.rows.length > 0) {
        const store = storeResult.rows[0];
        if (store.latitude && store.longitude) {
          // Calculate distance using Haversine formula
          const EARTH_RADIUS_METERS = 6371000;
          const lat1Rad = latitude * Math.PI / 180;
          const lat2Rad = store.latitude * Math.PI / 180;
          const deltaLat = (store.latitude - latitude) * Math.PI / 180;
          const deltaLng = (store.longitude - longitude) * Math.PI / 180;

          const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
                    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
                    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          distanceMeters = EARTH_RADIUS_METERS * c;

          const geofenceRadius = store.geofence_radius_meters || 100;
          const bufferMeters = 20; // Allow 20m buffer

          if (distanceMeters > (geofenceRadius + bufferMeters)) {
            return sendBadRequest(res,
              `You must be within ${geofenceRadius}m of ${store.store_name} to switch. Current distance: ${Math.round(distanceMeters)}m`
            );
          }
        }
      }
    } else {
      // Location required for geofence validation
      return sendBadRequest(res, 'Location is required to switch stores');
    }

    // 5. Record the store switch
    const switchResult = await pool.query(`
      INSERT INTO employee_store_switches (
        clock_record_id, staff_id, from_store_id, to_store_id,
        switched_at, gps_lat, gps_lng, gps_accuracy,
        is_within_geofence, distance_from_store_meters, switch_reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING switch_id as "switchId"
    `, [
      clockRecord.clock_id, staffId, fromStoreId, targetStoreId,
      now, latitude, longitude, accuracy || null,
      true, distanceMeters, reason || null
    ]);

    // 6. Update current working store on clock record
    await pool.query(`
      UPDATE employee_clock_records
      SET current_working_store_id = $1, updated_at = $2
      WHERE clock_id = $3
    `, [targetStoreId, now, clockRecord.clock_id]);

    // 7. Update tracking session - end old, create new
    try {
      // End existing tracking session
      await pool.query(`
        UPDATE employee_tracking_sessions
        SET status = 'ended', ended_at = NOW(), end_reason = 'store_switch', updated_at = NOW()
        WHERE staff_id = $1 AND status = 'active'
      `, [staffId]);

      // Create new tracking session for target store
      await pool.query(`
        INSERT INTO employee_tracking_sessions
          (staff_id, store_id, clock_record_id, status, tracking_reason, started_at)
        VALUES ($1, $2, $3, 'active', 'store_switch', NOW())
      `, [staffId, targetStoreId, clockRecord.clock_id]);
    } catch (trackingError) {
      console.error('Error updating tracking session (non-fatal):', trackingError);
    }

    // Get store names for response
    const storeNames = await pool.query(`
      SELECT store_id, store_name FROM stores WHERE store_id IN ($1, $2)
    `, [fromStoreId, targetStoreId]);

    const storeNameMap: Record<string, string> = {};
    storeNames.rows.forEach(row => {
      storeNameMap[row.store_id] = row.store_name;
    });

    sendSuccess(res, {
      switchId: switchResult.rows[0].switchId,
      clockId: clockRecord.clock_id,
      fromStoreId,
      fromStoreName: storeNameMap[fromStoreId],
      toStoreId: targetStoreId,
      toStoreName: storeNameMap[targetStoreId],
      switchedAt: new Date(now).getTime()
    }, `Switched to ${storeNameMap[targetStoreId] || 'new store'} successfully`);
  } catch (error) {
    console.error('Error switching store:', error);
    sendInternalError(res, 'Failed to switch store');
  }
});

// Get store switch history for a shift
app.get('/api/clock/switch-history/:staffId', async (req, res) => {
  try {
    const { staffId } = req.params;
    const { clockId, date } = req.query;

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    let clockRecordId = clockId;

    // If no clockId provided, get today's active clock record
    if (!clockRecordId) {
      const dateStr = (date as string) || new Date().toISOString().split('T')[0];
      const clockResult = await pool.query(`
        SELECT clock_id FROM employee_clock_records
        WHERE staff_id = $1 AND clock_date = $2 AND is_deleted = false
        ORDER BY clock_in_time DESC LIMIT 1
      `, [staffId, dateStr]);

      if (clockResult.rows.length === 0) {
        return sendSuccess(res, { switches: [], storeHours: [] }, 'No clock record found');
      }
      clockRecordId = clockResult.rows[0].clock_id;
    }

    // Get switch history
    const switchesResult = await pool.query(`
      SELECT 
        ess.switch_id as "switchId",
        ess.clock_record_id as "clockRecordId",
        ess.from_store_id as "fromStoreId",
        fs.store_name as "fromStoreName",
        ess.to_store_id as "toStoreId",
        ts.store_name as "toStoreName",
        ess.switched_at as "switchedAt",
        ess.gps_lat as "gpsLat",
        ess.gps_lng as "gpsLng",
        ess.is_within_geofence as "isWithinGeofence",
        ess.switch_reason as "switchReason"
      FROM employee_store_switches ess
      LEFT JOIN stores fs ON fs.store_id = ess.from_store_id
      LEFT JOIN stores ts ON ts.store_id = ess.to_store_id
      WHERE ess.clock_record_id = $1
      ORDER BY ess.switched_at ASC
    `, [clockRecordId]);

    // Get hours worked per store using the database function
    let storeHours: any[] = [];
    try {
      const hoursResult = await pool.query(`
        SELECT * FROM get_shift_hours_by_store($1)
      `, [clockRecordId]);
      storeHours = hoursResult.rows.map(row => ({
        storeId: row.store_id,
        storeName: row.store_name,
        startTime: row.start_time ? new Date(row.start_time).getTime() : null,
        endTime: row.end_time ? new Date(row.end_time).getTime() : null,
        hoursWorked: parseFloat(row.hours_worked) || 0
      }));
    } catch (err) {
      console.error('Error getting store hours (function may not exist):', err);
    }

    sendSuccess(res, {
      switches: switchesResult.rows.map(row => ({
        ...row,
        switchedAt: new Date(row.switchedAt).getTime()
      })),
      storeHours
    });
  } catch (error) {
    console.error('Error fetching switch history:', error);
    sendInternalError(res, 'Failed to fetch switch history');
  }
});

// Update break time for active shift (legacy endpoint)
app.patch('/api/clock/break', writeLimiter, async (req, res) => {
  try {
    const { staffId, clockId, breakHours } = req.body;

    if (!staffId) {
      return sendBadRequest(res, 'Staff ID is required');
    }

    if (!isValidUUID(staffId)) {
      return sendBadRequest(res, 'Invalid Staff ID format');
    }

    const today = new Date().toISOString().split('T')[0];

    // Find active clock-in record
    // Cross-midnight fix: don't filter by clock_date
    let whereClause = 'staff_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
    let params: any[] = [staffId];

    if (clockId && isValidUUID(clockId)) {
      whereClause = 'clock_id = $1 AND status = \'clocked_in\' AND clock_out_time IS NULL AND is_deleted = false';
      params = [clockId];
    }

    const result = await pool.query(`
      UPDATE employee_clock_records
      SET break_hours = $${params.length + 1}, updated_at = CURRENT_TIMESTAMP
      WHERE ${whereClause}
      RETURNING clock_id as "clockId", break_hours as "breakHours"
    `, [...params, parseFloat(breakHours || 0)]);

    if (result.rows.length === 0) {
      return sendBadRequest(res, 'No active clock-in record found');
    }

    sendSuccess(res, {
      clockId: result.rows[0].clockId,
      breakHours: parseFloat(result.rows[0].breakHours)
    }, 'Break time updated');
  } catch (error) {
    console.error('Error updating break time:', error);
    sendInternalError(res, 'Failed to update break time');
  }
});

// ==========================================
// PRODUCT INVENTORY & SALES API ENDPOINTS
// ==========================================

// Get all products for a business
app.get('/api/products', async (req, res) => {
  try {
    const { businessId, category, active, search, storeId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let query = `
      SELECT
        p.product_id as "productId",
        p.name,
        p.description,
        p.category,
        p.brand,
        p.sku,
        p.unit,
        p.mrp,
        p.selling_price as "sellingPrice",
        p.cost_price as "costPrice",
        p.hsn_code as "hsnCode",
        p.gst_rate as "gstRate",
        p.barcode,
        p.image_url as "imageUrl",
        p.is_active as "isActive",
        p.display_order as "displayOrder",
        p.created_at as "createdAt",
        p.vendor_id as "vendorId",
        v.name as "vendorName"
    `;

    // Include inventory if storeId is provided
    if (storeId) {
      query += `,
        COALESCE(pi.current_stock, 0) as "currentStock",
        COALESCE(pi.reorder_level, 5) as "reorderLevel",
        pi.last_restocked_at as "lastRestockedAt"
      FROM products p
      LEFT JOIN vendors v ON v.vendor_id = p.vendor_id AND v.is_deleted = false
      LEFT JOIN product_inventory pi ON p.product_id = pi.product_id AND pi.store_id = $2
      WHERE p.business_id = $1 AND p.is_deleted = false
      `;
    } else {
      query += `
      FROM products p
      LEFT JOIN vendors v ON v.vendor_id = p.vendor_id AND v.is_deleted = false
      WHERE p.business_id = $1 AND p.is_deleted = false
      `;
    }

    const params: any[] = [businessId];
    if (storeId) params.push(storeId);

    if (category) {
      params.push(category);
      query += ` AND p.category = $${params.length}`;
    }

    if (active !== undefined) {
      params.push(active === 'true');
      query += ` AND p.is_active = $${params.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length} OR p.barcode ILIKE $${params.length})`;
    }

    query += ' ORDER BY p.display_order, p.name';

    const result = await pool.query(query, params);
    
    // Also fetch inventory for all products
    const inventoryResult = await pool.query(`
      SELECT 
        pi.product_id as "productId",
        pi.store_id as "storeId",
        s.store_name as "storeName",
        pi.current_stock as "currentStock",
        pi.reorder_level as "reorderLevel",
        pi.max_stock_level as "maxStockLevel",
        pi.last_restocked_at as "lastRestockedAt",
        pi.last_sold_at as "lastSoldAt"
      FROM product_inventory pi
      JOIN stores s ON s.store_id = pi.store_id
      JOIN products p ON p.product_id = pi.product_id
      WHERE p.business_id = $1 AND p.is_deleted = false
      ORDER BY s.store_name
    `, [businessId]);

    // Group inventory by product_id
    const inventory: Record<string, any[]> = {};
    for (const row of inventoryResult.rows) {
      if (!inventory[row.productId]) {
        inventory[row.productId] = [];
      }
      inventory[row.productId].push(row);
    }

    res.json({ products: result.rows, inventory });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Create a new product
app.post('/api/products', async (req, res) => {
  try {
    const {
      businessId, name, description, category, brand, sku, unit,
      mrp, sellingPrice, costPrice, hsnCode, gstRate, barcode, imageUrl,
      createdBy, vendorId
    } = req.body;

    if (!businessId || !name || !mrp || !sellingPrice) {
      return res.status(400).json({ error: 'businessId, name, mrp, and sellingPrice are required' });
    }

    const result = await pool.query(`
      INSERT INTO products (
        business_id, name, description, category, brand, sku, unit,
        mrp, selling_price, cost_price, hsn_code, gst_rate, barcode, image_url, created_by, vendor_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING product_id as "productId"
    `, [
      businessId, name, description, category, brand, sku || null, unit || 'piece',
      mrp, sellingPrice, costPrice, hsnCode, gstRate || 18.00, barcode || null, imageUrl, createdBy,
      vendorId || null
    ]);

    res.status(201).json({
      success: true,
      productId: result.rows[0].productId,
      message: 'Product created successfully'
    });
  } catch (error: any) {
    console.error('Error creating product:', error);
    if (error.constraint === 'uq_product_sku_business') {
      return res.status(400).json({ error: 'SKU already exists for this business' });
    }
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update a product
app.put('/api/products/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const {
      name, description, category, brand, sku, unit,
      mrp, sellingPrice, costPrice, hsnCode, gstRate, barcode, imageUrl, isActive, displayOrder, vendorId
    } = req.body;

    const result = await pool.query(`
      UPDATE products SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        brand = COALESCE($4, brand),
        sku = COALESCE($5, sku),
        unit = COALESCE($6, unit),
        mrp = COALESCE($7, mrp),
        selling_price = COALESCE($8, selling_price),
        cost_price = COALESCE($9, cost_price),
        hsn_code = COALESCE($10, hsn_code),
        gst_rate = COALESCE($11, gst_rate),
        barcode = COALESCE($12, barcode),
        image_url = COALESCE($13, image_url),
        is_active = COALESCE($14, is_active),
        display_order = COALESCE($15, display_order),
        vendor_id = $16,
        updated_at = CURRENT_TIMESTAMP
      WHERE product_id = $17
      RETURNING product_id as "productId"
    `, [name, description, category, brand, sku, unit, mrp, sellingPrice, costPrice, hsnCode, gstRate, barcode, imageUrl, isActive, displayOrder, vendorId || null, productId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ success: true, message: 'Product updated successfully' });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete a product (soft delete)
app.delete('/api/products/:productId', async (req, res) => {
  try {
    const { productId } = req.params;

    await pool.query(`
      UPDATE products SET is_deleted = true, is_active = false, updated_at = CURRENT_TIMESTAMP
      WHERE product_id = $1
    `, [productId]);

    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// ==========================================
// VENDOR API ENDPOINTS
// ==========================================

// Get all vendors for a business
app.get('/api/vendors', async (req, res) => {
  try {
    const { businessId, search, isActive, limit, offset } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let countQuery = `SELECT COUNT(*) FROM vendors WHERE business_id = $1 AND is_deleted = false`;
    let query = `
      SELECT
        v.vendor_id as "vendorId",
        v.business_id as "businessId",
        v.name,
        v.contact_name as "contactName",
        v.phone,
        v.email,
        v.address,
        v.city,
        v.state,
        v.pincode,
        v.gst_number as "gstNumber",
        v.payment_terms as "paymentTerms",
        v.notes,
        v.is_active as "isActive",
        v.created_at as "createdAt",
        COALESCE(pc.product_count, 0)::int as "productCount",
        COALESCE(oc.total_ordered, 0)::numeric as "totalOrdered"
      FROM vendors v
      LEFT JOIN (
        SELECT vendor_id, COUNT(*) as product_count
        FROM products WHERE is_deleted = false
        GROUP BY vendor_id
      ) pc ON pc.vendor_id = v.vendor_id
      LEFT JOIN (
        SELECT vendor_id, SUM(quantity * unit_price) as total_ordered
        FROM product_orders
        GROUP BY vendor_id
      ) oc ON oc.vendor_id = v.vendor_id
      WHERE v.business_id = $1 AND v.is_deleted = false
    `;

    const params: any[] = [businessId];
    const countParams: any[] = [businessId];

    if (isActive !== undefined) {
      params.push(isActive === 'true');
      countParams.push(isActive === 'true');
      query += ` AND v.is_active = $${params.length}`;
      countQuery += ` AND is_active = $${countParams.length}`;
    }

    if (search) {
      params.push(`%${search}%`);
      countParams.push(`%${search}%`);
      query += ` AND (v.name ILIKE $${params.length} OR v.phone ILIKE $${params.length} OR v.email ILIKE $${params.length} OR v.city ILIKE $${params.length} OR v.contact_name ILIKE $${params.length})`;
      countQuery += ` AND (name ILIKE $${countParams.length} OR phone ILIKE $${countParams.length} OR email ILIKE $${countParams.length} OR city ILIKE $${countParams.length} OR contact_name ILIKE $${countParams.length})`;
    }

    query += ' ORDER BY v.name';

    if (limit) {
      params.push(parseInt(limit as string));
      query += ` LIMIT $${params.length}`;
    }
    if (offset) {
      params.push(parseInt(offset as string));
      query += ` OFFSET $${params.length}`;
    }

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, countParams)
    ]);

    res.json({
      vendors: result.rows,
      total: parseInt(countResult.rows[0].count)
    });
  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json({ error: 'Failed to fetch vendors' });
  }
});

// Create a new vendor
app.post('/api/vendors', async (req, res) => {
  try {
    const {
      businessId, name, contactName, phone, email, address,
      city, state, pincode, gstNumber, paymentTerms, notes, createdBy
    } = req.body;

    if (!businessId || !name) {
      return res.status(400).json({ error: 'businessId and name are required' });
    }

    const result = await pool.query(`
      INSERT INTO vendors (
        business_id, name, contact_name, phone, email, address,
        city, state, pincode, gst_number, payment_terms, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING vendor_id as "vendorId"
    `, [
      businessId, name, contactName, phone, email, address,
      city, state, pincode, gstNumber, paymentTerms, notes, createdBy || null
    ]);

    res.status(201).json({
      success: true,
      vendorId: result.rows[0].vendorId,
      message: 'Vendor created successfully'
    });
  } catch (error) {
    console.error('Error creating vendor:', error);
    res.status(500).json({ error: 'Failed to create vendor' });
  }
});

// Get vendor detail with products and recent orders
app.get('/api/vendors/:vendorId', async (req, res) => {
  try {
    const { vendorId } = req.params;

    const vendorResult = await pool.query(`
      SELECT
        v.vendor_id as "vendorId",
        v.business_id as "businessId",
        v.name,
        v.contact_name as "contactName",
        v.phone,
        v.email,
        v.address,
        v.city,
        v.state,
        v.pincode,
        v.gst_number as "gstNumber",
        v.payment_terms as "paymentTerms",
        v.notes,
        v.is_active as "isActive",
        v.created_at as "createdAt"
      FROM vendors v
      WHERE v.vendor_id = $1 AND v.is_deleted = false
    `, [vendorId]);

    if (vendorResult.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    const [productsResult, ordersResult, statsResult, inventoryResult, paymentsResult, returnsResult] = await Promise.all([
      pool.query(`
        SELECT p.product_id as "productId", p.name, p.category, p.brand, p.sku, p.unit,
          p.selling_price as "sellingPrice", p.cost_price as "costPrice", p.is_active as "isActive",
          COALESCE(SUM(pi.current_stock), 0)::numeric as "totalStock",
          MIN(pi.reorder_level)::numeric as "reorderLevel"
        FROM products p
        LEFT JOIN product_inventory pi ON p.product_id = pi.product_id
        WHERE p.vendor_id = $1 AND p.is_deleted = false
        GROUP BY p.product_id
        ORDER BY p.name
      `, [vendorId]),
      pool.query(`
        SELECT
          po.order_id as "orderId",
          po.product_id as "productId",
          p.name as "productName",
          po.store_id as "storeId",
          s.store_name as "storeName",
          po.order_date as "orderDate",
          po.quantity,
          po.unit_price as "unitPrice",
          po.total_amount as "totalAmount",
          po.notes,
          po.created_at as "createdAt",
          po.created_by as "createdById",
          COALESCE(u.display_name, stf.full_name) as "receivedBy"
        FROM product_orders po
        LEFT JOIN products p ON p.product_id = po.product_id
        LEFT JOIN stores s ON s.store_id = po.store_id
        LEFT JOIN staff stf ON stf.staff_id = po.created_by
        LEFT JOIN users u ON stf.user_id = u.user_id
        WHERE po.vendor_id = $1
        ORDER BY po.order_date DESC
        LIMIT 50
      `, [vendorId]),
      pool.query(`
        SELECT
          COUNT(DISTINCT po.order_id) as "totalOrders",
          COALESCE(SUM(po.quantity * po.unit_price), 0) as "totalAmount",
          MAX(po.order_date) as "lastOrderDate"
        FROM product_orders po WHERE po.vendor_id = $1
      `, [vendorId]),
      pool.query(`
        SELECT pi.product_id as "productId", pi.store_id as "storeId", s.store_name as "storeName",
          pi.current_stock as "currentStock", pi.reorder_level as "reorderLevel"
        FROM product_inventory pi
        JOIN stores s ON s.store_id = pi.store_id
        WHERE pi.product_id IN (SELECT product_id FROM products WHERE vendor_id = $1 AND is_deleted = false)
        ORDER BY s.store_name
      `, [vendorId]),
      pool.query(`
        SELECT id, amount, description, date, created_at as "createdAt"
        FROM cash_ops
        WHERE vendor_id = $1 AND type = 'OUT'
        ORDER BY date DESC, created_at DESC
        LIMIT 50
      `, [vendorId]),
      pool.query(`
        SELECT sm.product_id as "productId", sm.quantity, sm.notes, sm.created_at as "createdAt",
          COALESCE(u.display_name, stf.full_name) as "returnedBy"
        FROM stock_movements sm
        LEFT JOIN staff stf ON stf.staff_id = sm.created_by
        LEFT JOIN users u ON stf.user_id = u.user_id
        WHERE sm.product_id IN (SELECT product_id FROM products WHERE vendor_id = $1 AND is_deleted = false)
          AND sm.movement_type = 'return'
        ORDER BY sm.created_at DESC
        LIMIT 50
      `, [vendorId])
    ]);

    // Group inventory by productId
    const inventoryByProduct: Record<string, any[]> = {};
    for (const inv of inventoryResult.rows) {
      if (!inventoryByProduct[inv.productId]) inventoryByProduct[inv.productId] = [];
      inventoryByProduct[inv.productId].push(inv);
    }

    // Group returns by productId
    const returnsByProduct: Record<string, any[]> = {};
    for (const r of returnsResult.rows) {
      if (!returnsByProduct[r.productId]) returnsByProduct[r.productId] = [];
      returnsByProduct[r.productId].push({
        quantity: Math.abs(parseFloat(r.quantity) || 0),
        notes: r.notes, returnedBy: r.returnedBy,
        createdAt: r.createdAt,
      });
    }

    const payments = paymentsResult.rows.map(r => ({
      id: r.id, amount: parseFloat(r.amount) || 0, description: r.description,
      date: r.date, createdAt: r.createdAt,
    }));
    const totalPaid = payments.reduce((s, p) => s + p.amount, 0);

    res.json({
      vendor: vendorResult.rows[0],
      products: productsResult.rows,
      orders: ordersResult.rows,
      stats: statsResult.rows[0],
      inventory: inventoryByProduct,
      returns: returnsByProduct,
      payments,
      totalPaid,
    });
  } catch (error) {
    console.error('Error fetching vendor detail:', error);
    res.status(500).json({ error: 'Failed to fetch vendor detail' });
  }
});

// Pay vendor — creates expense entry
app.post('/api/vendors/:vendorId/pay', writeLimiter, async (req, res) => {
  try {
    const { vendorId } = req.params;
    const { businessId, storeId, amount, notes, recordedBy } = req.body;
    if (!businessId || !storeId || !amount || amount <= 0) {
      return sendBadRequest(res, 'businessId, storeId, amount required');
    }

    // Get vendor name
    const vendor = await pool.query('SELECT name FROM vendors WHERE vendor_id = $1', [vendorId]);
    const vendorName = vendor.rows[0]?.name || 'Vendor';

    // Find supplies category
    const suppliesCat = await pool.query(
      `SELECT category_id FROM expense_categories WHERE LOWER(name) = 'supplies' AND (business_id IS NULL OR business_id = $1) ORDER BY business_id NULLS LAST LIMIT 1`,
      [businessId]
    );
    const categoryId = suppliesCat.rows.length > 0 ? suppliesCat.rows[0].category_id : null;

    await pool.query(
      `INSERT INTO cash_ops (store_id, type, operation_type, category, amount, description, recorded_by, date, category_id, vendor_id)
       VALUES ($1, 'OUT', 'OUT', $2, $3, $4, $5, CURRENT_DATE, $6, $7)`,
      [storeId, categoryId ? 'Supplies' : 'Vendor Payment', amount, `Payment to ${vendorName}${notes ? ': ' + notes : ''}`, recordedBy || null, categoryId, vendorId]
    );

    sendSuccess(res, { message: 'Payment recorded', amount });
  } catch (error) {
    console.error('Error recording vendor payment:', error);
    sendInternalError(res, 'Failed to record vendor payment');
  }
});

// Update a vendor
app.put('/api/vendors/:vendorId', async (req, res) => {
  try {
    const { vendorId } = req.params;
    const {
      name, contactName, phone, email, address,
      city, state, pincode, gstNumber, paymentTerms, notes, isActive
    } = req.body;

    const result = await pool.query(`
      UPDATE vendors SET
        name = COALESCE($1, name),
        contact_name = COALESCE($2, contact_name),
        phone = COALESCE($3, phone),
        email = COALESCE($4, email),
        address = COALESCE($5, address),
        city = COALESCE($6, city),
        state = COALESCE($7, state),
        pincode = COALESCE($8, pincode),
        gst_number = COALESCE($9, gst_number),
        payment_terms = COALESCE($10, payment_terms),
        notes = COALESCE($11, notes),
        is_active = COALESCE($12, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE vendor_id = $13 AND is_deleted = false
      RETURNING vendor_id as "vendorId"
    `, [name, contactName, phone, email, address, city, state, pincode, gstNumber, paymentTerms, notes, isActive, vendorId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Vendor not found' });
    }

    res.json({ success: true, message: 'Vendor updated successfully' });
  } catch (error) {
    console.error('Error updating vendor:', error);
    res.status(500).json({ error: 'Failed to update vendor' });
  }
});

// Delete a vendor (soft delete)
app.delete('/api/vendors/:vendorId', async (req, res) => {
  try {
    const { vendorId } = req.params;

    // Check if vendor has any orders
    const orderCheck = await pool.query(
      'SELECT COUNT(*)::int as count FROM product_orders WHERE vendor_id = $1',
      [vendorId]
    );
    const hasOrders = (orderCheck.rows[0]?.count || 0) > 0;

    if (hasOrders) {
      // Deactivate only — preserve order history
      await pool.query(`
        UPDATE vendors SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE vendor_id = $1
      `, [vendorId]);
      res.json({ success: true, deleted: false, deactivated: true, message: 'Vendor has orders and was deactivated instead of deleted' });
    } else {
      // No orders — safe to soft-delete
      await pool.query(`
        UPDATE vendors SET is_deleted = true, is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE vendor_id = $1
      `, [vendorId]);
      res.json({ success: true, deleted: true, deactivated: false, message: 'Vendor deleted successfully' });
    }
  } catch (error) {
    console.error('Error deleting vendor:', error);
    res.status(500).json({ error: 'Failed to delete vendor' });
  }
});

// ==========================================
// PRODUCT ORDER API ENDPOINTS
// ==========================================

// Get product orders
app.get('/api/product-orders', async (req, res) => {
  try {
    const { businessId, vendorId, productId, startDate, endDate, limit, offset } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let query = `
      SELECT
        po.order_id as "orderId",
        po.vendor_id as "vendorId",
        v.name as "vendorName",
        po.product_id as "productId",
        p.name as "productName",
        po.store_id as "storeId",
        s.store_name as "storeName",
        po.order_date as "orderDate",
        po.quantity,
        po.unit_price as "unitPrice",
        po.total_amount as "totalAmount",
        po.notes,
        po.created_at as "createdAt",
        st.first_name || ' ' || st.last_name as "createdByName"
      FROM product_orders po
      LEFT JOIN vendors v ON v.vendor_id = po.vendor_id
      LEFT JOIN products p ON p.product_id = po.product_id
      LEFT JOIN stores s ON s.store_id = po.store_id
      LEFT JOIN staff st ON st.staff_id = po.created_by
      WHERE po.business_id = $1
    `;

    const params: any[] = [businessId];

    if (vendorId) {
      params.push(vendorId);
      query += ` AND po.vendor_id = $${params.length}`;
    }
    if (productId) {
      params.push(productId);
      query += ` AND po.product_id = $${params.length}`;
    }
    if (startDate) {
      params.push(startDate);
      query += ` AND po.order_date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND po.order_date <= $${params.length}`;
    }

    query += ' ORDER BY po.order_date DESC, po.created_at DESC';

    if (limit) {
      params.push(parseInt(limit as string));
      query += ` LIMIT $${params.length}`;
    }
    if (offset) {
      params.push(parseInt(offset as string));
      query += ` OFFSET $${params.length}`;
    }

    const result = await pool.query(query, params);
    res.json({ orders: result.rows });
  } catch (error) {
    console.error('Error fetching product orders:', error);
    res.status(500).json({ error: 'Failed to fetch product orders' });
  }
});

// Get order history for a specific product
app.get('/api/products/:productId/orders', async (req, res) => {
  try {
    const { productId } = req.params;
    const { limit } = req.query;

    const result = await pool.query(`
      SELECT
        po.order_id as "orderId",
        po.vendor_id as "vendorId",
        v.name as "vendorName",
        po.store_id as "storeId",
        s.store_name as "storeName",
        po.order_date as "orderDate",
        po.quantity,
        po.unit_price as "unitPrice",
        po.total_amount as "totalAmount",
        po.notes,
        po.created_at as "createdAt"
      FROM product_orders po
      LEFT JOIN vendors v ON v.vendor_id = po.vendor_id
      LEFT JOIN stores s ON s.store_id = po.store_id
      WHERE po.product_id = $1
      ORDER BY po.order_date DESC
      LIMIT $2
    `, [productId, limit ? parseInt(limit as string) : 50]);

    res.json({ orders: result.rows });
  } catch (error) {
    console.error('Error fetching product orders:', error);
    res.status(500).json({ error: 'Failed to fetch product orders' });
  }
});

// Create a product order
app.post('/api/product-orders', async (req, res) => {
  try {
    const {
      businessId, vendorId, productId, storeId,
      orderDate, quantity, unitPrice, notes, createdBy,
      autoAdjustStock, isCredit
    } = req.body;

    if (!businessId || !vendorId || !productId || !quantity || !unitPrice) {
      return res.status(400).json({ error: 'businessId, vendorId, productId, quantity, and unitPrice are required' });
    }

    const result = await pool.query(`
      INSERT INTO product_orders (
        business_id, vendor_id, product_id, store_id,
        order_date, quantity, unit_price, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING order_id as "orderId", total_amount as "totalAmount"
    `, [
      businessId, vendorId, productId, storeId || null,
      orderDate || new Date().toISOString().split('T')[0],
      quantity, unitPrice, notes, createdBy || null
    ]);

    // Auto-adjust stock if requested and storeId is provided
    if (autoAdjustStock && storeId) {
      const currentResult = await pool.query(
        `SELECT current_stock FROM product_inventory WHERE product_id = $1 AND store_id = $2`,
        [productId, storeId]
      );
      const currentStock = currentResult.rows.length > 0 ? parseFloat(currentResult.rows[0].current_stock) : 0;
      const newStock = currentStock + parseFloat(quantity);

      await pool.query(`
        INSERT INTO product_inventory (product_id, store_id, current_stock, last_restocked_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (product_id, store_id) DO UPDATE SET
          current_stock = $3,
          last_restocked_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      `, [productId, storeId, newStock]);

      await pool.query(`
        INSERT INTO stock_movements (product_id, store_id, business_id, movement_type, quantity, stock_before, stock_after, notes, created_by)
        VALUES ($1, $2, $3, 'purchase', $4, $5, $6, $7, $8)
      `, [productId, storeId, businessId, quantity, currentStock, newStock, `Order from vendor`, createdBy || null]);
    }

    // Auto-create expense entry when a store is selected (skip for credit/on-account orders)
    if (storeId && !isCredit) {
      try {
        const totalAmount = result.rows[0].totalAmount;
        const orderDateForDb = orderDate || new Date().toISOString().split('T')[0];

        // Fetch product name, category, and vendor name
        const infoResult = await pool.query(`
          SELECT p.name AS product_name, p.category AS product_category, v.name AS vendor_name
          FROM products p
          LEFT JOIN vendors v ON v.vendor_id = $2
          WHERE p.id = $1
        `, [productId, vendorId]);
        const info = infoResult.rows[0] || {};
        const productName = info.product_name || 'Product';
        const productCategory = info.product_category ? ` (${info.product_category})` : '';
        const vendorName = info.vendor_name || 'Vendor';
        const expenseDesc = `Product order: ${productName}${productCategory} x${quantity} from ${vendorName}`;

        // Look up the global "Supplies" expense category
        const suppliesCat = await pool.query(
          `SELECT category_id FROM expense_categories WHERE LOWER(name) = 'supplies' AND (business_id IS NULL OR business_id = $1) ORDER BY business_id NULLS LAST LIMIT 1`,
          [businessId]
        );
        const suppliesCategoryId = suppliesCat.rows.length > 0 ? suppliesCat.rows[0].category_id : null;

        await pool.query(
          `INSERT INTO cash_ops (store_id, type, operation_type, category, amount, description, recorded_by, date, category_id)
           VALUES ($1, 'OUT', 'OUT', $2, $3, $4, $5, $6, $7)`,
          [storeId, suppliesCategoryId ? 'Supplies' : 'Product Order', totalAmount, expenseDesc, createdBy || null, orderDateForDb, suppliesCategoryId]
        );
      } catch (expErr) {
        console.error('Auto-expense creation failed (non-blocking):', expErr);
      }
    }

    res.status(201).json({
      success: true,
      orderId: result.rows[0].orderId,
      totalAmount: result.rows[0].totalAmount,
      message: 'Order logged successfully'
    });
  } catch (error) {
    console.error('Error creating product order:', error);
    res.status(500).json({ error: 'Failed to create product order' });
  }
});

// Batch receive order — multiple products from a vendor in one order
app.post('/api/product-orders/batch', writeLimiter, async (req, res) => {
  try {
    const { businessId, vendorId, storeId, orderDate, items, createdBy } = req.body;
    if (!businessId || !vendorId || !storeId || !items?.length) {
      return sendBadRequest(res, 'businessId, vendorId, storeId, items[] required');
    }

    let orderCount = 0;
    let totalAmount = 0;

    for (const item of items) {
      const { productId, quantity, unitPrice } = item;
      if (!productId || !quantity || quantity <= 0) continue;

      // Insert product_orders row
      await pool.query(`
        INSERT INTO product_orders (business_id, vendor_id, product_id, store_id, order_date, quantity, unit_price, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [businessId, vendorId, productId, storeId, orderDate || new Date(), quantity, unitPrice || 0, createdBy || null]);

      // Auto-adjust stock
      const currentInv = await pool.query(
        'SELECT current_stock FROM product_inventory WHERE product_id = $1 AND store_id = $2',
        [productId, storeId]
      );
      const currentStock = currentInv.rows.length > 0 ? parseFloat(currentInv.rows[0].current_stock) : 0;
      const newStock = currentStock + parseFloat(quantity);

      await pool.query(`
        INSERT INTO product_inventory (product_id, store_id, current_stock, last_restocked_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (product_id, store_id) DO UPDATE SET
          current_stock = $3, last_restocked_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      `, [productId, storeId, newStock]);

      // Log stock movement
      await pool.query(`
        INSERT INTO stock_movements (product_id, store_id, business_id, movement_type, quantity, stock_before, stock_after, notes, created_by)
        VALUES ($1, $2, $3, 'purchase', $4, $5, $6, $7, $8)
      `, [productId, storeId, businessId, quantity, currentStock, newStock, `Order from vendor`, createdBy || null]);

      orderCount++;
      totalAmount += (parseFloat(quantity) * (parseFloat(unitPrice) || 0));
    }

    sendSuccess(res, { orderCount, totalAmount, message: `${orderCount} products received` });
  } catch (error) {
    console.error('Error batch ordering:', error);
    sendInternalError(res, 'Failed to process batch order');
  }
});

// Update a product order
app.put('/api/product-orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { vendorId, productId, storeId, orderDate, quantity, unitPrice, notes } = req.body;

    const result = await pool.query(`
      UPDATE product_orders SET
        vendor_id = COALESCE($1, vendor_id),
        product_id = COALESCE($2, product_id),
        store_id = COALESCE($3, store_id),
        order_date = COALESCE($4, order_date),
        quantity = COALESCE($5, quantity),
        unit_price = COALESCE($6, unit_price),
        notes = COALESCE($7, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE order_id = $8
      RETURNING order_id as "orderId"
    `, [vendorId, productId, storeId, orderDate, quantity, unitPrice, notes, orderId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ success: true, message: 'Order updated successfully' });
  } catch (error) {
    console.error('Error updating product order:', error);
    res.status(500).json({ error: 'Failed to update product order' });
  }
});

// Delete a product order
app.delete('/api/product-orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await pool.query(`DELETE FROM product_orders WHERE order_id = $1 RETURNING order_id`, [orderId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Error deleting product order:', error);
    res.status(500).json({ error: 'Failed to delete product order' });
  }
});

// Get inventory levels for a store
app.get('/api/inventory', async (req, res) => {
  try {
    const { storeId, businessId, lowStockOnly } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let query = `
      SELECT
        pi.inventory_id as "inventoryId",
        pi.product_id as "productId",
        pi.store_id as "storeId",
        pi.current_stock as "currentStock",
        pi.reorder_level as "reorderLevel",
        pi.max_stock_level as "maxStockLevel",
        pi.last_restocked_at as "lastRestockedAt",
        pi.last_sold_at as "lastSoldAt",
        p.name as "productName",
        p.sku,
        p.category,
        p.unit,
        p.selling_price as "sellingPrice",
        s.store_name as "storeName"
      FROM product_inventory pi
      JOIN products p ON pi.product_id = p.product_id
      JOIN stores s ON pi.store_id = s.store_id
      WHERE p.business_id = $1 AND p.is_deleted = false
    `;

    const params: any[] = [businessId];

    if (storeId) {
      params.push(storeId);
      query += ` AND pi.store_id = $${params.length}`;
    }

    if (lowStockOnly === 'true') {
      query += ` AND pi.current_stock <= pi.reorder_level`;
    }

    query += ' ORDER BY p.name';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

// Get low stock alerts
app.get('/api/inventory/low-stock', async (req, res) => {
  try {
    const { businessId, storeId, acknowledged } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let query = `
      SELECT
        lsa.alert_id as "alertId",
        lsa.product_id as "productId",
        lsa.store_id as "storeId",
        lsa.current_stock as "currentStock",
        lsa.reorder_level as "reorderLevel",
        lsa.alert_type as "alertType",
        lsa.is_acknowledged as "isAcknowledged",
        lsa.created_at as "createdAt",
        p.name as "productName",
        p.sku,
        s.store_name as "storeName"
      FROM low_stock_alerts lsa
      JOIN products p ON lsa.product_id = p.product_id
      JOIN stores s ON lsa.store_id = s.store_id
      WHERE lsa.business_id = $1 AND lsa.resolved_at IS NULL
    `;

    const params: any[] = [businessId];

    if (storeId) {
      params.push(storeId);
      query += ` AND lsa.store_id = $${params.length}`;
    }

    if (acknowledged !== undefined) {
      params.push(acknowledged === 'true');
      query += ` AND lsa.is_acknowledged = $${params.length}`;
    }

    query += ' ORDER BY lsa.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching low stock alerts:', error);
    res.status(500).json({ error: 'Failed to fetch low stock alerts' });
  }
});

// Adjust inventory manually
app.post('/api/inventory/adjust', async (req, res) => {
  try {
    const { productId, storeId, businessId, adjustment, reason, adjustedBy, movementType } = req.body;

    if (!productId || !storeId || !businessId || adjustment === undefined) {
      return res.status(400).json({ error: 'productId, storeId, businessId, and adjustment are required' });
    }

    // Get current stock
    const currentResult = await pool.query(`
      SELECT current_stock FROM product_inventory WHERE product_id = $1 AND store_id = $2
    `, [productId, storeId]);

    let currentStock = 0;
    if (currentResult.rows.length > 0) {
      currentStock = parseFloat(currentResult.rows[0].current_stock);
    }

    const newStock = currentStock + parseFloat(adjustment);

    // Upsert inventory
    await pool.query(`
      INSERT INTO product_inventory (product_id, store_id, current_stock)
      VALUES ($1, $2, $3)
      ON CONFLICT (product_id, store_id) DO UPDATE SET
        current_stock = $3,
        last_restocked_at = CASE WHEN $4 > 0 THEN CURRENT_TIMESTAMP ELSE product_inventory.last_restocked_at END,
        updated_at = CURRENT_TIMESTAMP
    `, [productId, storeId, Math.max(0, newStock), adjustment]);

    // Log stock movement (created_by is optional - pass NULL if not a valid UUID)
    const isValidUUID = adjustedBy && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(adjustedBy);
    await pool.query(`
      INSERT INTO stock_movements (product_id, store_id, business_id, movement_type, quantity, stock_before, stock_after, notes, created_by)
      VALUES ($1, $2, $3, $9, $4, $5, $6, $7, $8)
    `, [productId, storeId, businessId, adjustment, currentStock, newStock, reason, isValidUUID ? adjustedBy : null, movementType || 'adjustment']);

    res.json({
      success: true,
      message: 'Inventory adjusted successfully',
      newStock: Math.max(0, newStock)
    });
  } catch (error) {
    console.error('Error adjusting inventory:', error);
    res.status(500).json({ error: 'Failed to adjust inventory' });
  }
});

// Record a product sale
app.post('/api/product-sales', async (req, res) => {
  try {
    const {
      businessId, storeId, items, customerName, customerPhone, customerEmail,
      discountAmount, discountReason, paymentMethod, splitPayments, linkedSessionId, notes, soldBy
    } = req.body;

    if (!businessId || !storeId || !items || items.length === 0) {
      return res.status(400).json({ error: 'businessId, storeId, and items are required' });
    }

    // Block if store is closed
    const { closed } = await isStoreClosed(storeId);
    if (closed) return res.status(403).json({ error: STORE_CLOSED_MSG });

    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;

    for (const item of items) {
      const itemTotal = item.unitPrice * item.quantity;
      subtotal += itemTotal;
      if (item.taxRate) {
        taxAmount += (itemTotal * item.taxRate) / 100;
      }
    }

    const totalAmount = subtotal + taxAmount - (discountAmount || 0);

    // Generate sale number
    const saleNumber = `PS-${Date.now()}`;

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create sale record
      const saleResult = await client.query(`
        INSERT INTO product_sales (
          business_id, store_id, sale_number, customer_name, customer_phone, customer_email,
          subtotal, discount_amount, discount_reason, tax_amount, total_amount,
          payment_method, split_payments, linked_session_id, notes, sold_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING sale_id as "saleId"
      `, [
        businessId, storeId, saleNumber, customerName, customerPhone, customerEmail,
        subtotal, discountAmount || 0, discountReason, taxAmount, totalAmount,
        paymentMethod, splitPayments ? JSON.stringify(splitPayments) : null, linkedSessionId, notes, soldBy
      ]);

      const saleId = saleResult.rows[0].saleId;

      // Insert sale items and deduct inventory
      for (const item of items) {
        const itemTotal = (item.unitPrice * item.quantity) - (item.discount || 0);
        const itemTax = item.taxRate ? (itemTotal * item.taxRate) / 100 : 0;

        await client.query(`
          INSERT INTO product_sale_items (
            sale_id, product_id, product_name, quantity, unit_price, discount, tax_rate, tax_amount, total_amount
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [saleId, item.productId, item.productName, item.quantity, item.unitPrice, item.discount || 0, item.taxRate || 0, itemTax, itemTotal + itemTax]);

        // Deduct stock from inventory
        await client.query(`
          UPDATE product_inventory
          SET current_stock = GREATEST(current_stock - $1, 0), updated_at = NOW()
          WHERE product_id = $2 AND store_id = $3
        `, [item.quantity, item.productId, storeId]);
      }

      await client.query('COMMIT');

      res.status(201).json({
        success: true,
        saleId,
        saleNumber,
        totalAmount,
        message: 'Sale recorded successfully'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error recording product sale:', error);
    res.status(500).json({ error: 'Failed to record product sale' });
  }
});

// Get product sales history
app.get('/api/product-sales', async (req, res) => {
  try {
    const { businessId, storeId, startDate, endDate, limit, offset } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    let query = `
      SELECT
        ps.sale_id as "saleId",
        ps.sale_number as "saleNumber",
        ps.sale_date as "saleDate",
        ps.customer_name as "customerName",
        ps.customer_phone as "customerPhone",
        ps.subtotal,
        ps.discount_amount as "discountAmount",
        ps.tax_amount as "taxAmount",
        ps.total_amount as "totalAmount",
        ps.payment_method as "paymentMethod",
        ps.status,
        ps.store_id as "storeId",
        s.store_name as "storeName",
        COALESCE(u.display_name, st.full_name) as "soldByName",
        ps.sold_by as "soldBy",
        (SELECT json_agg(json_build_object(
          'productName', psi.product_name,
          'quantity', psi.quantity,
          'unitPrice', psi.unit_price,
          'totalAmount', psi.total_amount,
          'productId', psi.product_id
        )) FROM product_sale_items psi WHERE psi.sale_id = ps.sale_id) as items
      FROM product_sales ps
      JOIN stores s ON ps.store_id = s.store_id
      LEFT JOIN staff st ON ps.sold_by = st.staff_id
      LEFT JOIN users u ON st.user_id = u.user_id
      WHERE ps.business_id = $1
        AND ps.status NOT IN ('voided', 'cancelled')
        AND NOT EXISTS (
          SELECT 1 FROM service_history sh
          WHERE sh.id = ps.linked_session_id
            AND (sh.status = 'cancelled' OR sh.is_deleted = true)
        )
    `;

    const params: any[] = [businessId];

    if (storeId) {
      params.push(storeId);
      query += ` AND ps.store_id = $${params.length}`;
    }

    if (startDate) {
      params.push(startDate);
      query += ` AND DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') >= $${params.length}::date`;
    }

    if (endDate) {
      params.push(endDate);
      query += ` AND DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') <= $${params.length}::date`;
    }

    query += ' ORDER BY ps.sale_date DESC';

    if (limit) {
      params.push(parseInt(limit as string));
      query += ` LIMIT $${params.length}`;
    }

    if (offset) {
      params.push(parseInt(offset as string));
      query += ` OFFSET $${params.length}`;
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching product sales:', error);
    res.status(500).json({ error: 'Failed to fetch product sales' });
  }
});

// Product P&L / Stock summary
app.get('/api/product-sales/summary', async (req, res) => {
  try {
    const { businessId, storeId, month } = req.query;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const now = new Date();
    const monthStr = (month as string) || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [y, m] = monthStr.split('-').map(Number);
    const monthStart = `${monthStr}-01`;
    const monthEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;

    // Get all active products with inventory
    let productQuery = `
      SELECT p.product_id, p.name, p.category, p.brand, p.selling_price, p.cost_price,
             p.vendor_id, v.name as vendor_name,
             pi.current_stock, pi.store_id, s.store_name
      FROM products p
      LEFT JOIN product_inventory pi ON p.product_id = pi.product_id
      LEFT JOIN stores s ON pi.store_id = s.store_id
      LEFT JOIN vendors v ON p.vendor_id = v.vendor_id
      WHERE p.business_id = $1 AND p.is_deleted = false AND p.is_active = true
        AND pi.store_id IS NOT NULL
    `;
    const productParams: any[] = [businessId];
    if (storeId) {
      productParams.push(storeId);
      productQuery += ` AND pi.store_id = $${productParams.length}`;
    }
    productQuery += ' ORDER BY p.category, p.name';

    const products = await pool.query(productQuery, productParams);

    // Get sales for the month
    let salesQuery = `
      SELECT psi.product_id, SUM(psi.quantity) as sold, SUM(psi.total_amount) as revenue
      FROM product_sale_items psi
      JOIN product_sales ps ON psi.sale_id = ps.sale_id
      WHERE ps.business_id = $1
        AND DATE(ps.sale_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') BETWEEN $2::date AND $3::date
    `;
    const salesParams: any[] = [businessId, monthStart, monthEnd];
    if (storeId) {
      salesParams.push(storeId);
      salesQuery += ` AND ps.store_id = $${salesParams.length}`;
    }
    salesQuery += ' GROUP BY psi.product_id';

    const sales = await pool.query(salesQuery, salesParams);
    const salesMap: Record<string, { sold: number; revenue: number }> = {};
    sales.rows.forEach(r => {
      salesMap[r.product_id] = { sold: parseFloat(r.sold) || 0, revenue: parseFloat(r.revenue) || 0 };
    });

    // Get purchases (stock_movements) for the month
    let purchaseQuery = `
      SELECT sm.product_id, SUM(sm.quantity) as purchased,
             SUM(COALESCE(sm.total_value, sm.quantity * COALESCE(sm.unit_price, 0))) as purchase_cost
      FROM stock_movements sm
      WHERE sm.business_id = $1 AND sm.movement_type = 'purchase'
        AND sm.created_at::date BETWEEN $2::date AND $3::date
    `;
    const purchaseParams: any[] = [businessId, monthStart, monthEnd];
    if (storeId) {
      purchaseParams.push(storeId);
      purchaseQuery += ` AND sm.store_id = $${purchaseParams.length}`;
    }
    purchaseQuery += ' GROUP BY sm.product_id';

    const purchases = await pool.query(purchaseQuery, purchaseParams);
    const purchaseMap: Record<string, { purchased: number; purchaseCost: number }> = {};
    purchases.rows.forEach(r => {
      purchaseMap[r.product_id] = { purchased: parseFloat(r.purchased) || 0, purchaseCost: parseFloat(r.purchase_cost) || 0 };
    });

    // Build summary per product
    const summary = products.rows.map(p => {
      const sellingPrice = parseFloat(p.selling_price) || 0;
      const costPrice = parseFloat(p.cost_price) || 0;
      const currentStock = parseFloat(p.current_stock) || 0;
      const sale = salesMap[p.product_id] || { sold: 0, revenue: 0 };
      const purchase = purchaseMap[p.product_id] || { purchased: 0, purchaseCost: 0 };
      const costOfSold = sale.sold * costPrice;
      const profit = sale.revenue - costOfSold;
      const margin = sale.revenue > 0 ? (profit / sale.revenue * 100) : 0;
      // Credit: total purchased cost (if purchaseCost is 0, calculate from qty × cost_price)
      const totalPurchaseCost = purchase.purchaseCost > 0 ? purchase.purchaseCost : purchase.purchased * costPrice;

      return {
        productId: p.product_id,
        name: p.name,
        category: p.category,
        brand: p.brand,
        vendorName: p.vendor_name,
        storeId: p.store_id,
        storeName: p.store_name,
        sellingPrice,
        costPrice,
        currentStock,
        purchased: purchase.purchased,
        totalPurchaseCost,
        sold: sale.sold,
        revenue: sale.revenue,
        costOfSold,
        profit,
        margin: Math.round(margin * 10) / 10,
      };
    });

    res.json({ success: true, data: summary, month: monthStr });
  } catch (error) {
    console.error('Error fetching product sales summary:', error);
    res.status(500).json({ error: 'Failed to fetch product sales summary' });
  }
});

// ==================== SALARY SETTINGS ENDPOINTS ====================

app.get('/api/salary-settings', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');
    const result = await pool.query('SELECT * FROM salary_settings WHERE business_id = $1', [businessId]);
    if (result.rows.length === 0) {
      return sendSuccess(res, { allowedLeavesPerMonth: 1, leaveCalculationBasis: 30, salaryPayDay: 8, fiscalPeriodType: 'monthly_calendar', fiscalPeriodStartDay: 1, fiscalReferenceDate: null });
    }
    const r = result.rows[0];
    sendSuccess(res, {
      allowedLeavesPerMonth: r.allowed_leaves_per_month,
      leaveCalculationBasis: r.leave_calculation_basis,
      salaryPayDay: r.salary_pay_day,
      fiscalPeriodType: r.fiscal_period_type || 'monthly_calendar',
      fiscalPeriodStartDay: r.fiscal_period_start_day ?? 1,
      fiscalReferenceDate: r.fiscal_reference_date || null,
    });
  } catch (error) {
    sendInternalError(res, 'Failed to fetch salary settings');
  }
});

app.put('/api/salary-settings', async (req, res) => {
  try {
    const { businessId, allowedLeavesPerMonth, leaveCalculationBasis, salaryPayDay, fiscalPeriodType, fiscalPeriodStartDay, fiscalReferenceDate } = req.body;
    if (!businessId) return sendBadRequest(res, 'businessId is required');
    await pool.query(`
      INSERT INTO salary_settings (business_id, allowed_leaves_per_month, leave_calculation_basis, salary_pay_day, fiscal_period_type, fiscal_period_start_day, fiscal_reference_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (business_id) DO UPDATE SET
        allowed_leaves_per_month = $2, leave_calculation_basis = $3, salary_pay_day = $4,
        fiscal_period_type = COALESCE($5, salary_settings.fiscal_period_type),
        fiscal_period_start_day = COALESCE($6, salary_settings.fiscal_period_start_day),
        fiscal_reference_date = COALESCE($7, salary_settings.fiscal_reference_date),
        updated_at = NOW()
    `, [businessId, allowedLeavesPerMonth ?? 1, leaveCalculationBasis ?? 30, salaryPayDay ?? 8, fiscalPeriodType || 'monthly_calendar', fiscalPeriodStartDay ?? 1, fiscalReferenceDate || null]);
    sendSuccess(res, { message: 'Salary settings updated' });
  } catch (error) {
    sendInternalError(res, 'Failed to update salary settings');
  }
});

// ==================== FISCAL PERIOD ENDPOINT ====================

app.get('/api/fiscal-period', async (req, res) => {
  try {
    const { businessId, date } = req.query;
    if (!businessId) return sendBadRequest(res, 'businessId is required');

    const config = await fiscalPeriodService.getConfig(businessId as string);
    const targetDate = date ? new Date(date as string) : new Date();

    const current = fiscalPeriodService.getPeriodForDate(config, targetDate);
    const prevDate = new Date(current.start);
    prevDate.setDate(prevDate.getDate() - 1);
    const previous = fiscalPeriodService.getPeriodForDate(config, prevDate);

    const pending = await fiscalPeriodService.getPendingSalaryPeriod(businessId as string);
    const advanceWindow = fiscalPeriodService.getAdvanceWindow(config, pending);

    sendSuccess(res, {
      config: {
        type: config.type,
        startDay: config.startDay,
        referenceDate: config.referenceDate,
        payDay: config.payDay,
      },
      current,
      previous,
      pending,
      advanceWindow,
    });
  } catch (error) {
    console.error('Error fetching fiscal period:', error);
    sendInternalError(res, 'Failed to fetch fiscal period');
  }
});

// ==================== SALARY DISBURSEMENT ENDPOINTS ====================

// Get disbursements for a period
app.get('/api/salary-disbursements', async (req, res) => {
  try {
    const { businessId, periodStart, periodEnd, storeId } = req.query;
    if (!businessId || !periodStart || !periodEnd) return sendBadRequest(res, 'businessId, periodStart, periodEnd required');

    const result = await pool.query(`
      SELECT sd.*, s.full_name as staff_name_resolved
      FROM salary_disbursements sd
      LEFT JOIN staff s ON s.staff_id = sd.staff_id
      WHERE sd.business_id = $1 AND sd.period_start = $2 AND sd.period_end = $3
        AND sd.is_deleted = false
        AND ($4::uuid IS NULL OR sd.store_id = $4::uuid)
      ORDER BY sd.staff_name
    `, [businessId, periodStart, periodEnd, storeId || null]);

    const totalDisbursed = result.rows.reduce((sum, r) => sum + (parseFloat(r.net_payout) || 0), 0);

    // Build per-staff totals for partial disbursement tracking
    const staffTotals: Record<string, number> = {};
    for (const r of result.rows) {
      staffTotals[r.staff_id] = (staffTotals[r.staff_id] || 0) + (parseFloat(r.net_payout) || 0);
    }

    sendSuccess(res, {
      disbursements: result.rows.map(r => ({
        id: r.id,
        staffId: r.staff_id,
        staffName: r.staff_name || r.staff_name_resolved || 'Staff',
        storeId: r.store_id,
        grossSalary: parseFloat(r.gross_salary) || 0,
        totalAdvances: parseFloat(r.total_advances) || 0,
        leaveDeductions: parseFloat(r.leave_deductions) || 0,
        commissions: parseFloat(r.commissions) || 0,
        netPayout: parseFloat(r.net_payout) || 0,
        paymentMethod: r.payment_method,
        disbursedAt: r.disbursed_at,
        notes: r.notes,
      })),
      staffTotals,
      totalDisbursed,
      count: result.rows.length,
    });
  } catch (error) {
    console.error('Error fetching salary disbursements:', error);
    sendInternalError(res, 'Failed to fetch salary disbursements');
  }
});

// Record individual disbursement
app.post('/api/salary-disbursements', async (req, res) => {
  try {
    const { businessId, storeId, staffId, staffName, periodStart, periodEnd,
            grossSalary, totalAdvances, leaveDeductions, commissions, netPayout,
            paymentMethod, disbursedBy, notes } = req.body;
    if (!businessId || !storeId || !staffId || !periodStart || !periodEnd || netPayout === undefined) {
      return sendBadRequest(res, 'businessId, storeId, staffId, periodStart, periodEnd, netPayout required');
    }

    const result = await pool.query(`
      INSERT INTO salary_disbursements (business_id, store_id, staff_id, staff_name, period_start, period_end,
        gross_salary, total_advances, leave_deductions, commissions, net_payout, payment_method, disbursed_by, notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING id
    `, [businessId, storeId, staffId, staffName || '', periodStart, periodEnd,
        grossSalary || 0, totalAdvances || 0, leaveDeductions || 0, commissions || 0,
        netPayout, paymentMethod || 'CASH', disbursedBy || null, notes || null]);

    sendSuccess(res, { id: result.rows[0].id, message: 'Salary disbursed' });
  } catch (error) {
    console.error('Error recording salary disbursement:', error);
    sendInternalError(res, 'Failed to record salary disbursement');
  }
});

// Bulk disburse all staff for a period (from salary summary data)
app.post('/api/salary-disbursements/bulk', async (req, res) => {
  try {
    const { businessId, storeId, periodStart, periodEnd, disbursements, disbursedBy, paymentMethod } = req.body;
    if (!businessId || !periodStart || !periodEnd || !disbursements?.length) {
      return sendBadRequest(res, 'businessId, periodStart, periodEnd, disbursements[] required');
    }

    let disbursedCount = 0;
    let totalAmount = 0;
    for (const d of disbursements) {
      const amount = d.netPayout || 0;
      if (amount <= 0) continue;

      await pool.query(`
        INSERT INTO salary_disbursements (business_id, store_id, staff_id, staff_name, period_start, period_end,
          gross_salary, total_advances, leave_deductions, commissions, net_payout, payment_method, disbursed_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      `, [businessId, d.storeId || storeId, d.staffId, d.staffName || '', periodStart, periodEnd,
          d.grossSalary || 0, d.totalAdvances || 0, d.leaveDeductions || 0, d.commissions || 0,
          amount, paymentMethod || 'CASH', disbursedBy || null]);

      disbursedCount++;
      totalAmount += amount;
    }

    sendSuccess(res, { disbursedCount, totalAmount, message: `${disbursedCount} salaries disbursed` });
  } catch (error) {
    console.error('Error bulk disbursing salaries:', error);
    sendInternalError(res, 'Failed to bulk disburse salaries');
  }
});

// ==================== SALARY LEAVE OVERRIDES ====================

// Get leave overrides for a business + month
app.get('/api/salary-leave-overrides', async (req, res) => {
  try {
    const { businessId, periodMonth } = req.query;
    if (!businessId || !periodMonth) {
      return sendBadRequest(res, 'businessId and periodMonth (YYYY-MM) required');
    }
    const result = await pool.query(
      `SELECT staff_id as "staffId", store_id as "storeId", original_deductible_days as "originalDays",
              overridden_days as "overriddenDays", updated_at as "updatedAt"
       FROM salary_leave_overrides
       WHERE business_id = $1 AND period_month = $2`,
      [businessId, periodMonth]
    );
    // Return as a map keyed by staffId for easy lookup
    const overrides: Record<string, number> = {};
    for (const row of result.rows) {
      overrides[row.staffId] = row.overriddenDays;
    }
    sendSuccess(res, { overrides, rows: result.rows });
  } catch (error) {
    console.error('Error fetching salary leave overrides:', error);
    sendInternalError(res, 'Failed to fetch leave overrides');
  }
});

// Upsert a leave override
app.put('/api/salary-leave-overrides', async (req, res) => {
  try {
    const { businessId, staffId, storeId, periodMonth, originalDeductibleDays, overriddenDays, overriddenBy } = req.body;
    if (!businessId || !staffId || !storeId || !periodMonth || overriddenDays === undefined) {
      return sendBadRequest(res, 'businessId, staffId, storeId, periodMonth, overriddenDays required');
    }
    await pool.query(
      `INSERT INTO salary_leave_overrides (business_id, staff_id, store_id, period_month, original_deductible_days, overridden_days, overridden_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (business_id, staff_id, store_id, period_month)
       DO UPDATE SET overridden_days = $6, overridden_by = $7, updated_at = NOW()`,
      [businessId, staffId, storeId, periodMonth, originalDeductibleDays || 0, overriddenDays, overriddenBy || null]
    );
    sendSuccess(res, { message: 'Leave override saved' });
  } catch (error) {
    console.error('Error saving salary leave override:', error);
    sendInternalError(res, 'Failed to save leave override');
  }
});

// ==================== CREDIT REPORT ENDPOINTS ====================

// Get outstanding credits (unsettled)
app.get('/api/credit-report', async (req, res) => {
  try {
    const { businessId, storeId, status } = req.query;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const showSettled = status === 'settled';
    const showAll = status === 'all';

    let query = `
      SELECT
        sh.id as "sessionId",
        sh.client_name as "clientName",
        sh.client_phone as "clientPhone",
        sh.total_amount as "totalAmount",
        COALESCE((sh.split_payments->>'CREDIT')::numeric, sh.total_amount) as "creditAmount",
        sh.payment_method as "paymentMethod",
        sh.split_payments as "splitPayments",
        sh.employee_name as "employeeName",
        sh.employee_id as "employeeId",
        sh.store_id as "storeId",
        s.store_name as "storeName",
        sh.services,
        sh.business_date as "businessDate",
        sh.created_at as "createdAt",
        cs.settlement_id as "settlementId",
        cs.settlement_amount as "settlementAmount",
        cs.settlement_method as "settlementMethod",
        cs.settled_at as "settledAt",
        cs.settled_by as "settledBy",
        COALESCE(su.display_name, 'Unknown') as "settledByName"
      FROM service_history sh
      JOIN stores s ON sh.store_id = s.store_id
      LEFT JOIN credit_settlements cs ON sh.id = cs.session_id
      LEFT JOIN staff ss ON cs.settled_by = ss.staff_id
      LEFT JOIN users su ON ss.user_id = su.user_id
      WHERE s.business_id = $1
        AND sh.is_deleted = false
        AND (sh.payment_method = 'CREDIT' OR (sh.split_payments IS NOT NULL AND (sh.split_payments->>'CREDIT')::numeric > 0))
    `;
    const params: any[] = [businessId];

    if (storeId) {
      params.push(storeId);
      query += ` AND sh.store_id = $${params.length}`;
    }

    if (!showAll) {
      if (showSettled) {
        query += ' AND cs.settlement_id IS NOT NULL';
      } else {
        query += ' AND cs.settlement_id IS NULL';
      }
    }

    query += ' ORDER BY sh.business_date DESC, sh.created_at DESC';

    const result = await pool.query(query, params);

    const rows = result.rows.map(r => ({
      ...r,
      totalAmount: parseFloat(r.totalAmount) || 0,
      creditAmount: parseFloat(r.creditAmount) || 0,
      settlementAmount: r.settlementAmount ? parseFloat(r.settlementAmount) : null,
      services: Array.isArray(r.services) ? r.services.map((svc: any) => svc.name || svc.serviceName || '').filter(Boolean).join(', ') : '',
      businessDate: r.businessDate,
      isSettled: !!r.settlementId,
    }));

    // Summary
    const totalCredit = rows.filter(r => !r.isSettled).reduce((s, r) => s + r.creditAmount, 0);
    const totalSettled = rows.filter(r => r.isSettled).reduce((s, r) => s + (r.settlementAmount || r.creditAmount), 0);

    res.json({ success: true, data: rows, summary: { totalOutstanding: totalCredit, totalSettled, count: rows.length } });
  } catch (error) {
    console.error('Error fetching credit report:', error);
    res.status(500).json({ error: 'Failed to fetch credit report' });
  }
});

// Get credit limit for business
app.get('/api/credit-report/limit', async (req, res) => {
  try {
    const { businessId } = req.query;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });
    const result = await pool.query('SELECT credit_limit FROM business_notification_settings WHERE business_id = $1', [businessId]);
    res.json({ creditLimit: parseFloat(result.rows[0]?.credit_limit) || 1000 });
  } catch (error) {
    res.json({ creditLimit: 1000 });
  }
});

// Update credit limit
app.put('/api/credit-report/limit', async (req, res) => {
  try {
    const { businessId, creditLimit } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });
    await pool.query('UPDATE business_notification_settings SET credit_limit = $1 WHERE business_id = $2', [creditLimit || 1000, businessId]);
    res.json({ success: true, creditLimit: creditLimit || 1000 });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update credit limit' });
  }
});

// Check customer outstanding credit
app.get('/api/credit-report/customer-outstanding', async (req, res) => {
  try {
    const { businessId, phone } = req.query;
    if (!businessId || !phone) return res.status(400).json({ error: 'businessId and phone required' });
    const result = await pool.query(`
      SELECT COALESCE(SUM((sh.split_payments->>'CREDIT')::numeric), 0) as outstanding
      FROM service_history sh
      JOIN stores s ON sh.store_id = s.store_id
      LEFT JOIN credit_settlements cs ON sh.id = cs.session_id
      WHERE s.business_id = $1 AND sh.client_phone = $2
        AND (sh.payment_method = 'CREDIT' OR (sh.split_payments->>'CREDIT')::numeric > 0)
        AND sh.is_deleted = false AND cs.settlement_id IS NULL
    `, [businessId, phone]);
    res.json({ outstanding: parseFloat(result.rows[0]?.outstanding) || 0 });
  } catch (error) {
    res.json({ outstanding: 0 });
  }
});

// Settle a credit transaction
app.post('/api/credit-report/settle', async (req, res) => {
  try {
    const { sessionId, businessId, storeId, settlementMethod, settledBy, notes } = req.body;
    if (!sessionId || !businessId) return res.status(400).json({ error: 'sessionId and businessId required' });

    // Get the credit session
    const session = await pool.query(`
      SELECT id, client_name, client_phone, total_amount, split_payments, payment_method, store_id, business_date, created_at
      FROM service_history WHERE id = $1 AND is_deleted = false
    `, [sessionId]);

    if (session.rows.length === 0) return res.status(404).json({ error: 'Session not found' });

    const sess = session.rows[0];
    const creditAmount = sess.split_payments ? parseFloat(sess.split_payments.CREDIT || 0) : parseFloat(sess.total_amount);

    if (creditAmount <= 0) return res.status(400).json({ error: 'No credit amount on this session' });

    // Check if already settled
    const existing = await pool.query('SELECT settlement_id FROM credit_settlements WHERE session_id = $1', [sessionId]);
    if (existing.rows.length > 0) return res.status(400).json({ error: 'Already settled' });

    // Get business date for settlement
    const resolvedStoreId = storeId || sess.store_id;
    const bizDate = await timezoneService.getBusinessDateAndNow(resolvedStoreId);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create settlement record
      await client.query(`
        INSERT INTO credit_settlements (session_id, business_id, store_id, customer_name, customer_phone,
          credit_amount, settlement_amount, settlement_method, settled_by, settlement_date, notes)
        VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10)
      `, [sessionId, businessId, resolvedStoreId, sess.client_name, sess.client_phone,
          creditAmount, settlementMethod || 'CASH', settledBy || null, bizDate.today, notes || null]);

      // Record as cash-in to Galla (only for CASH — UPI/CARD/ONLINE don't go to drawer)
      if (settlementMethod === 'CASH' || !settlementMethod) {
        // Validate recorded_by exists in staff table
        let validSettledBy = settledBy || null;
        if (validSettledBy) {
          const staffCheck = await client.query('SELECT staff_id FROM staff WHERE staff_id = $1', [validSettledBy]);
          if (staffCheck.rows.length === 0) validSettledBy = null;
        }
        await client.query(`
          INSERT INTO cash_ops (store_id, type, operation_type, category, amount, description, recorded_by, date)
          VALUES ($1, 'IN', 'IN', 'Credit Settlement', $2, $3, $4, $5)
        `, [resolvedStoreId, creditAmount,
            `Credit settled: ${sess.client_name || 'Customer'} (${sess.business_date ? new Date(sess.business_date).toLocaleDateString('en-IN') : 'N/A'})`,
            validSettledBy, bizDate.today]);
      }

      await client.query('COMMIT');
      res.json({ success: true, message: 'Credit settled successfully' });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error settling credit:', error);
    res.status(500).json({ error: 'Failed to settle credit' });
  }
});

// Get product categories
app.get('/api/products/categories', async (req, res) => {
  try {
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    const result = await pool.query(`
      SELECT DISTINCT category, COUNT(*) as "productCount"
      FROM products
      WHERE business_id = $1 AND is_deleted = false AND category IS NOT NULL
      GROUP BY category
      ORDER BY category
    `, [businessId]);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching product categories:', error);
    res.status(500).json({ error: 'Failed to fetch product categories' });
  }
});

// ==========================================
// CUSTOMER KIOSK & LOYALTY API ENDPOINTS
// ==========================================

// Kiosk self-registration
app.post('/api/kiosk/register', async (req, res) => {
  try {
    const {
      businessId, storeId, phone, name, place, gender, dob, email,
      customerCode, registrationSource
    } = req.body;

    if (!businessId || !phone || !name) {
      return res.status(400).json({ error: 'businessId, phone, and name are required' });
    }

    // Check if store is open before allowing registration
    if (storeId) {
      const storeStatusResult = await pool.query(`
        SELECT CASE WHEN opened_at IS NOT NULL AND closed_at IS NULL THEN true ELSE false END as "isOpen"
        FROM store_daily_operations
        WHERE store_id = $1 AND (status = 'opened' OR (opened_at IS NOT NULL AND closed_at IS NULL))
        ORDER BY operation_date DESC
        LIMIT 1
      `, [storeId]);
      
      const isStoreOpen = storeStatusResult.rows.length > 0 && storeStatusResult.rows[0].isOpen;
      if (!isStoreOpen) {
        return res.status(400).json({ error: 'Store is currently closed. Please try again during business hours.' });
      }
    }

    // Clean phone number
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ error: 'Invalid phone number' });
    }

    // Generate unique customer code using timestamp + random chars
    const generateUniqueCode = () => {
      const timestamp = Date.now().toString(36).toUpperCase(); // Base36 timestamp
      const random = Math.random().toString(36).substring(2, 5).toUpperCase(); // Random 3 chars
      return (timestamp.slice(-4) + random).substring(0, 6); // 6 char code
    };

    // Check if customer exists
    const existingResult = await pool.query(
      'SELECT client_phone, customer_code FROM client_profiles WHERE client_phone = $1 AND business_id = $2',
      [cleanPhone, businessId]
    );

    const isNewCustomer = existingResult.rows.length === 0;
    let code = customerCode;

    if (isNewCustomer) {
      // Generate unique code for new customer
      if (!code) {
        code = generateUniqueCode();
        // Ensure uniqueness
        let attempts = 0;
        while (attempts < 5) {
          const codeCheck = await pool.query(
            'SELECT customer_code FROM client_profiles WHERE customer_code = $1 AND business_id = $2',
            [code, businessId]
          );
          if (codeCheck.rows.length === 0) break;
          code = generateUniqueCode();
          attempts++;
        }
      }

      // Create new customer with ON CONFLICT handling
      await pool.query(`
        INSERT INTO client_profiles (
          business_id, client_phone, client_name, client_email, date_of_birth, place,
          gender, customer_code, registration_source, loyalty_points, total_visits
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, 1)
        ON CONFLICT (client_phone, business_id) DO UPDATE SET
          client_name = EXCLUDED.client_name,
          place = COALESCE(EXCLUDED.place, client_profiles.place),
          gender = COALESCE(EXCLUDED.gender, client_profiles.gender),
          client_email = COALESCE(EXCLUDED.client_email, client_profiles.client_email),
          updated_at = CURRENT_TIMESTAMP
      `, [businessId, cleanPhone, name, email, dob, place, gender || null, code, registrationSource || 'kiosk']);

      // Award first visit bonus if loyalty is enabled
      const loyaltySettings = await pool.query(
        'SELECT is_enabled, first_visit_bonus FROM loyalty_settings WHERE business_id = $1',
        [businessId]
      );

      if (loyaltySettings.rows.length > 0 && loyaltySettings.rows[0].is_enabled && loyaltySettings.rows[0].first_visit_bonus > 0) {
        const bonus = loyaltySettings.rows[0].first_visit_bonus;
        await pool.query(`
          UPDATE client_profiles SET loyalty_points = $1, lifetime_points = $1
          WHERE client_phone = $2 AND business_id = $3
        `, [bonus, cleanPhone, businessId]);

        await pool.query(`
          INSERT INTO loyalty_transactions (
            business_id, store_id, client_phone, transaction_type, points,
            balance_after, reference_type, description
          ) VALUES ($1, $2, $3, 'bonus', $4, $4, 'first_visit', 'Welcome bonus for first registration')
        `, [businessId, storeId, cleanPhone, bonus]);
      }
    } else {
      // Update existing customer and get their existing code
      const visitDate = await timezoneService.getBusinessDate(storeId);
      const updateResult = await pool.query(`
        UPDATE client_profiles SET
          client_name = COALESCE($1, client_name),
          place = COALESCE($2, place),
          client_email = COALESCE($3, client_email),
          gender = COALESCE($7, gender),
          total_visits = COALESCE(total_visits, 0) + 1,
          last_visit_date = $6::date,
          updated_at = CURRENT_TIMESTAMP
        WHERE client_phone = $4 AND business_id = $5
        RETURNING customer_code
      `, [name, place, email, cleanPhone, businessId, visitDate, gender || null]);

      // Use existing customer code
      if (updateResult.rows.length > 0 && updateResult.rows[0].customer_code) {
        code = updateResult.rows[0].customer_code;
      }
    }

    // Log kiosk registration
    await pool.query(`
      INSERT INTO kiosk_registrations (
        business_id, store_id, client_phone, client_name, customer_code, is_new_customer, registration_method
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [businessId, storeId, cleanPhone, name, code, isNewCustomer, registrationSource || 'kiosk']);

    res.status(201).json({
      success: true,
      customerCode: code,
      isNewCustomer,
      message: isNewCustomer ? 'Registration successful' : 'Welcome back!'
    });
  } catch (error: any) {
    console.error('Error in kiosk registration:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Kiosk check-in - adds customer to the waiting queue (bookings tab)
console.log('[DEBUG] Registering /api/kiosk/checkin route');
app.post('/api/kiosk/checkin', async (req, res) => {
  console.log('[DEBUG] /api/kiosk/checkin called');
  try {
    const {
      businessId, storeId, customerPhone, customerName,
      customerEmail, preferredStaffId, services
    } = req.body;

    if (!businessId || !storeId || !customerPhone || !customerName) {
      return res.status(400).json({ error: 'businessId, storeId, customerPhone, and customerName are required' });
    }

    // Check if store is open before allowing check-in
    const storeStatusResult = await pool.query(`
      SELECT CASE WHEN opened_at IS NOT NULL AND closed_at IS NULL THEN true ELSE false END as "isOpen"
      FROM store_daily_operations
      WHERE store_id = $1 AND (status = 'opened' OR (opened_at IS NOT NULL AND closed_at IS NULL))
      ORDER BY operation_date DESC
      LIMIT 1
    `, [storeId]);
    
    const isStoreOpen = storeStatusResult.rows.length > 0 && storeStatusResult.rows[0].isOpen;
    if (!isStoreOpen) {
      return res.status(400).json({ error: 'Store is currently closed. Please try again during business hours.' });
    }

    // Clean phone number
    const cleanPhone = customerPhone.replace(/\D/g, '');

    // Calculate estimated duration and amount from services
    let totalDuration = 30; // Default 30 minutes
    let estimatedAmount = 0;
    let servicesJson = '[]';

    if (services && services.length > 0) {
      totalDuration = services.reduce((sum: number, s: any) => sum + (s.duration || 15), 0);
      estimatedAmount = services.reduce((sum: number, s: any) => sum + (s.price || 0), 0);
      servicesJson = JSON.stringify(services.map((svc: any, idx: number) => ({
        name: svc.name,
        duration: svc.duration || 15,
        price: svc.price || 0,
        sequence: idx + 1,
        status: 'booked'
      })));
    }

    // Generate appointment number
    const appointmentNumber = `KIOSK${Date.now().toString().slice(-8)}`;

    // Current date and time
    const now = new Date();
    const appointmentDate = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0]; // HH:MM:SS format

    // Create appointment with 'checked_in' status
    const result = await pool.query(
      `INSERT INTO appointments (
        business_id, store_id, customer_name, customer_phone, customer_email,
        preferred_staff_id, booking_source, appointment_number,
        appointment_date, appointment_start_time,
        total_duration_minutes, estimated_amount, services,
        status, confirmation_status, confirmed_at
      ) VALUES ($1, $2, $3, $4, $5, $6, 'kiosk', $7, $8, $9, $10, $11, $12, 'checked_in', 'confirmed', CURRENT_TIMESTAMP)
      RETURNING appointment_id as "appointmentId", appointment_number as "appointmentNumber"`,
      [businessId, storeId, customerName, cleanPhone, customerEmail || null,
       preferredStaffId || null, appointmentNumber,
       appointmentDate, currentTime, totalDuration, estimatedAmount, servicesJson]
    );

    res.status(201).json({
      success: true,
      appointmentId: result.rows[0].appointmentId,
      appointmentNumber: result.rows[0].appointmentNumber,
      message: 'Check-in successful! Please wait to be called.'
    });
  } catch (error: any) {
    console.error('Error in kiosk check-in:', error);
    res.status(500).json({ error: 'Check-in failed' });
  }
});

// Quick lookup by customer code or phone
app.get('/api/customers/code/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    // Search by customer code or last 6 digits of phone
    const result = await pool.query(`
      SELECT
        client_phone as "clientPhone",
        client_name as "clientName",
        email,
        customer_code as "customerCode",
        place,
        loyalty_points as "loyaltyPoints",
        total_visits as "totalVisits",
        last_visit_date as "lastVisitDate",
        preferred_staff_id as "preferredStaffId"
      FROM client_profiles
      WHERE business_id = $1
        AND (customer_code = $2 OR client_phone LIKE $3)
      LIMIT 1
    `, [businessId, code, `%${code}`]);

    if (result.rows.length === 0) {
      return res.json({ found: false });
    }

    res.json({
      found: true,
      customer: result.rows[0]
    });
  } catch (error) {
    console.error('Error looking up customer by code:', error);
    res.status(500).json({ error: 'Lookup failed' });
  }
});

// Get loyalty points balance
app.get('/api/loyalty/:phone/balance', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    const result = await pool.query(`
      SELECT
        loyalty_points as "currentPoints",
        lifetime_points as "lifetimePoints"
      FROM client_profiles
      WHERE client_phone = $1 AND business_id = $2
    `, [phone, businessId]);

    if (result.rows.length === 0) {
      return res.json({ currentPoints: 0, lifetimePoints: 0 });
    }

    // Get settings for point value
    const settings = await pool.query(
      'SELECT redemption_value, min_redemption_points FROM loyalty_settings WHERE business_id = $1',
      [businessId]
    );

    const redemptionValue = settings.rows[0]?.redemption_value || 0.1;
    const minRedemption = settings.rows[0]?.min_redemption_points || 100;

    res.json({
      currentPoints: result.rows[0].currentPoints || 0,
      lifetimePoints: result.rows[0].lifetimePoints || 0,
      pointValue: redemptionValue,
      minRedemption,
      redeemableValue: Math.floor((result.rows[0].currentPoints || 0) * redemptionValue)
    });
  } catch (error) {
    console.error('Error fetching loyalty balance:', error);
    res.status(500).json({ error: 'Failed to fetch balance' });
  }
});

// Award loyalty points (called after service completion)
app.post('/api/loyalty/:phone/earn', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId, storeId, billAmount, referenceType, referenceId, createdBy } = req.body;

    if (!businessId || !billAmount) {
      return res.status(400).json({ error: 'businessId and billAmount are required' });
    }

    // Get loyalty settings
    const settings = await pool.query(
      'SELECT is_enabled, points_per_rupee, COALESCE(points_per_visit, 10) as points_per_visit, COALESCE(earn_mode, \'per_visit\') as earn_mode, require_min_bill_for_earn, points_expiry_days FROM loyalty_settings WHERE business_id = $1',
      [businessId]
    );

    if (settings.rows.length === 0 || !settings.rows[0].is_enabled) {
      return res.json({ success: true, pointsEarned: 0, message: 'Loyalty program not enabled' });
    }

    const { points_per_rupee, points_per_visit, earn_mode, require_min_bill_for_earn, points_expiry_days } = settings.rows[0];

    // Check minimum bill requirement
    if (billAmount < (require_min_bill_for_earn || 0)) {
      return res.json({ success: true, pointsEarned: 0, message: 'Bill amount below minimum' });
    }

    // Calculate points based on earn mode
    const pointsEarned = earn_mode === 'per_visit'
      ? (points_per_visit || 10)
      : Math.floor(billAmount * (points_per_rupee || 0));

    if (!pointsEarned || pointsEarned <= 0) {
      return res.json({ success: true, pointsEarned: 0 });
    }

    // Calculate expiry date
    let expiresAt = null;
    if (points_expiry_days > 0) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + points_expiry_days);
    }

    // Atomic update — avoids race condition on concurrent requests
    const loyaltyVisitDate = storeId
      ? await timezoneService.getBusinessDate(storeId)
      : await timezoneService.getBusinessDateForTimezone(TimezoneService.getDefaultTimezone());
    const updateResult = await pool.query(`
      UPDATE client_profiles SET
        loyalty_points = COALESCE(loyalty_points, 0) + $1,
        lifetime_points = COALESCE(lifetime_points, 0) + $1,
        total_spent = COALESCE(total_spent, 0) + $2,
        last_visit_date = $5::date,
        total_visits = COALESCE(total_visits, 0) + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE client_phone = $3 AND business_id = $4
      RETURNING loyalty_points as "newBalance"
    `, [pointsEarned, billAmount, phone, businessId, loyaltyVisitDate]);

    const newBalance = updateResult.rows[0]?.newBalance || pointsEarned;

    // Log transaction
    await pool.query(`
      INSERT INTO loyalty_transactions (
        business_id, store_id, client_phone, transaction_type, points,
        balance_after, reference_type, reference_id, bill_amount, description, created_by, expires_at
      ) VALUES ($1, $2, $3, 'earn', $4, $5, $6, $7, $8, $9, $10, $11)
    `, [
      businessId, storeId, phone, pointsEarned, newBalance,
      referenceType || 'service', referenceId, billAmount,
      `Earned ${pointsEarned} points on ₹${billAmount} bill`,
      createdBy, expiresAt
    ]);

    res.json({
      success: true,
      pointsEarned,
      newBalance,
      expiresAt
    });
  } catch (error) {
    console.error('Error awarding loyalty points:', error);
    res.status(500).json({ error: 'Failed to award points' });
  }
});

// Redeem loyalty points
app.post('/api/loyalty/:phone/redeem', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId, storeId, pointsToRedeem, billAmount, referenceId, createdBy } = req.body;

    if (!businessId || !pointsToRedeem || !billAmount) {
      return res.status(400).json({ error: 'businessId, pointsToRedeem, and billAmount are required' });
    }

    // Get settings
    const settings = await pool.query(
      'SELECT is_enabled, redemption_value, min_redemption_points, max_redemption_percentage FROM loyalty_settings WHERE business_id = $1',
      [businessId]
    );

    if (settings.rows.length === 0 || !settings.rows[0].is_enabled) {
      return res.status(400).json({ error: 'Loyalty program not enabled' });
    }

    const {
      redemption_value,
      min_redemption_points,
      max_redemption_percentage
    } = settings.rows[0];

    // Use atomic UPDATE with RETURNING to prevent race conditions
    // The WHERE clause ensures sufficient points; LEAST caps to available balance
    const maxPointsForBill = (redemption_value || 0) > 0
      ? Math.floor((billAmount * max_redemption_percentage / 100) / redemption_value)
      : 0;
    const requestedPoints = Math.min(pointsToRedeem, maxPointsForBill);

    const updateResult = await pool.query(`
      UPDATE client_profiles SET
        loyalty_points = loyalty_points - $1,
        updated_at = CURRENT_TIMESTAMP
      WHERE client_phone = $2 AND business_id = $3
        AND loyalty_points >= $4
        AND loyalty_points >= $1
      RETURNING loyalty_points as "newBalance"
    `, [requestedPoints, phone, businessId, min_redemption_points || 0]);

    if (updateResult.rows.length === 0) {
      const checkResult = await pool.query(
        'SELECT loyalty_points FROM client_profiles WHERE client_phone = $1 AND business_id = $2',
        [phone, businessId]
      );
      const currentPoints = checkResult.rows[0]?.loyalty_points || 0;
      if (currentPoints < (min_redemption_points || 0)) {
        return res.status(400).json({
          error: `Minimum ${min_redemption_points} points required`,
          currentPoints
        });
      }
      return res.status(400).json({ error: 'Insufficient points', currentPoints });
    }

    const actualPoints = requestedPoints;
    const newBalance = updateResult.rows[0].newBalance;
    const discount = actualPoints * (redemption_value || 0);

    // Log transaction
    await pool.query(`
      INSERT INTO loyalty_transactions (
        business_id, store_id, client_phone, transaction_type, points,
        balance_after, reference_type, reference_id, bill_amount, description, created_by
      ) VALUES ($1, $2, $3, 'redeem', $4, $5, 'redemption', $6, $7, $8, $9)
    `, [
      businessId, storeId, phone, -actualPoints, newBalance,
      referenceId, billAmount,
      `Redeemed ${actualPoints} points for ₹${discount} discount`,
      createdBy
    ]);

    res.json({
      success: true,
      pointsRedeemed: actualPoints,
      discount,
      newBalance
    });
  } catch (error) {
    console.error('Error redeeming loyalty points:', error);
    res.status(500).json({ error: 'Failed to redeem points' });
  }
});

// Get loyalty transaction history
app.get('/api/loyalty/:phone/history', async (req, res) => {
  try {
    const { phone } = req.params;
    const { businessId, limit, offset } = req.query;

    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    const result = await pool.query(`
      SELECT
        transaction_id as "transactionId",
        transaction_type as "type",
        points,
        balance_after as "balanceAfter",
        reference_type as "referenceType",
        bill_amount as "billAmount",
        description,
        created_at as "createdAt"
      FROM loyalty_transactions
      WHERE client_phone = $1 AND business_id = $2
      ORDER BY created_at DESC
      LIMIT $3 OFFSET $4
    `, [phone, businessId, limit || 50, offset || 0]);

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching loyalty history:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// ==========================================
// KNOWLEDGE BASE (HELP CENTER) PUBLIC API
// ==========================================

// List visible categories with folder/article counts
app.get('/api/kb/categories', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.category_id, c.name, c.slug, c.description, c.icon, c.sort_order,
        (SELECT COUNT(*) FROM kb_folders f WHERE f.category_id = c.category_id AND f.is_visible = true) as folder_count,
        (SELECT COUNT(*) FROM kb_articles a
          JOIN kb_folders f ON a.folder_id = f.folder_id
          WHERE f.category_id = c.category_id AND a.status = 'published' AND f.is_visible = true) as article_count
      FROM kb_categories c
      WHERE c.is_visible = true
      ORDER BY c.sort_order, c.name
    `);
    return sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching KB categories:', error);
    return sendInternalError(res);
  }
});

// Single category with its folders
app.get('/api/kb/categories/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const catResult = await pool.query(
      `SELECT category_id, name, slug, description, icon FROM kb_categories WHERE slug = $1 AND is_visible = true`,
      [slug]
    );
    if (catResult.rows.length === 0) return sendNotFound(res, 'Category');

    const category = catResult.rows[0];
    const folders = await pool.query(`
      SELECT f.folder_id, f.name, f.slug, f.description, f.sort_order,
        (SELECT COUNT(*) FROM kb_articles a WHERE a.folder_id = f.folder_id AND a.status = 'published') as article_count
      FROM kb_folders f
      WHERE f.category_id = $1 AND f.is_visible = true
      ORDER BY f.sort_order, f.name
    `, [category.category_id]);

    return sendSuccess(res, { ...category, folders: folders.rows });
  } catch (error: any) {
    console.error('Error fetching KB category:', error);
    return sendInternalError(res);
  }
});

// Single folder with published articles
app.get('/api/kb/folders/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const folderResult = await pool.query(`
      SELECT f.folder_id, f.name, f.slug, f.description,
        c.category_id, c.name as category_name, c.slug as category_slug
      FROM kb_folders f
      JOIN kb_categories c ON f.category_id = c.category_id
      WHERE f.slug = $1 AND f.is_visible = true
    `, [slug]);
    if (folderResult.rows.length === 0) return sendNotFound(res, 'Folder');

    const folder = folderResult.rows[0];
    const articles = await pool.query(`
      SELECT article_id, title, slug, excerpt, view_count, published_at, tags
      FROM kb_articles
      WHERE folder_id = $1 AND status = 'published'
      ORDER BY published_at DESC
    `, [folder.folder_id]);

    return sendSuccess(res, { ...folder, articles: articles.rows });
  } catch (error: any) {
    console.error('Error fetching KB folder:', error);
    return sendInternalError(res);
  }
});

// Full article (increments view_count)
app.get('/api/kb/articles/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const result = await pool.query(`
      UPDATE kb_articles SET view_count = view_count + 1, updated_at = updated_at
      WHERE slug = $1 AND status = 'published'
      RETURNING article_id, title, slug, content, excerpt, author_name, view_count,
        helpful_yes, helpful_no, tags, video_url, published_at, folder_id
    `, [slug]);
    if (result.rows.length === 0) return sendNotFound(res, 'Article');

    const article = result.rows[0];
    // Get breadcrumb info
    const breadcrumb = await pool.query(`
      SELECT f.name as folder_name, f.slug as folder_slug,
        c.name as category_name, c.slug as category_slug
      FROM kb_folders f
      JOIN kb_categories c ON f.category_id = c.category_id
      WHERE f.folder_id = $1
    `, [article.folder_id]);

    return sendSuccess(res, {
      ...article,
      ...(breadcrumb.rows[0] || {})
    });
  } catch (error: any) {
    console.error('Error fetching KB article:', error);
    return sendInternalError(res);
  }
});

// Full-text search
app.get('/api/kb/search', async (req, res) => {
  try {
    const q = (req.query.q as string || '').trim();
    if (!q || q.length < 2) return sendBadRequest(res, 'Search query must be at least 2 characters');

    // Convert query to tsquery format: split words and join with &
    const tsQuery = q.split(/\s+/).filter(Boolean).map(w => w + ':*').join(' & ');

    const result = await pool.query(`
      SELECT a.article_id, a.title, a.slug, a.excerpt, a.view_count, a.published_at, a.tags,
        f.name as folder_name, f.slug as folder_slug,
        c.name as category_name, c.slug as category_slug,
        ts_headline('english', a.content, to_tsquery('english', $1), 'StartSel=<mark>, StopSel=</mark>, MaxWords=60, MinWords=20') as snippet,
        ts_rank(to_tsvector('english', coalesce(a.title, '') || ' ' || coalesce(a.content, '')), to_tsquery('english', $1)) as rank
      FROM kb_articles a
      JOIN kb_folders f ON a.folder_id = f.folder_id
      JOIN kb_categories c ON f.category_id = c.category_id
      WHERE a.status = 'published'
        AND f.is_visible = true
        AND c.is_visible = true
        AND to_tsvector('english', coalesce(a.title, '') || ' ' || coalesce(a.content, '')) @@ to_tsquery('english', $1)
      ORDER BY rank DESC
      LIMIT 20
    `, [tsQuery]);

    return sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error searching KB:', error);
    return sendInternalError(res);
  }
});

// Article feedback (helpful yes/no)
app.post('/api/kb/articles/:articleId/feedback', async (req, res) => {
  try {
    const { articleId } = req.params;
    const { vote } = req.body;
    if (!isValidUUID(articleId)) return sendBadRequest(res, 'Invalid article ID');
    if (vote !== 'yes' && vote !== 'no') return sendBadRequest(res, 'Vote must be "yes" or "no"');

    const column = vote === 'yes' ? 'helpful_yes' : 'helpful_no';
    const result = await pool.query(
      `UPDATE kb_articles SET ${column} = ${column} + 1 WHERE article_id = $1 AND status = 'published' RETURNING helpful_yes, helpful_no`,
      [articleId]
    );
    if (result.rows.length === 0) return sendNotFound(res, 'Article');

    return sendSuccess(res, result.rows[0], 'Thank you for your feedback!');
  } catch (error: any) {
    console.error('Error submitting KB feedback:', error);
    return sendInternalError(res);
  }
});

// Popular articles (top 10 most viewed)
app.get('/api/kb/popular', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT a.article_id, a.title, a.slug, a.excerpt, a.view_count, a.published_at,
        f.name as folder_name, f.slug as folder_slug,
        c.name as category_name, c.slug as category_slug
      FROM kb_articles a
      JOIN kb_folders f ON a.folder_id = f.folder_id
      JOIN kb_categories c ON f.category_id = c.category_id
      WHERE a.status = 'published' AND f.is_visible = true AND c.is_visible = true
      ORDER BY a.view_count DESC
      LIMIT 10
    `);
    return sendSuccess(res, result.rows);
  } catch (error: any) {
    console.error('Error fetching popular KB articles:', error);
    return sendInternalError(res);
  }
});

// ==========================================
// KNOWLEDGE BASE ADMIN API (SuperAdmin)
// ==========================================

// List all articles (including drafts) with pagination
app.get('/api/superadmin/kb/articles', async (req, res) => {
  try {
    const pagination = parsePaginationParams(req.query);
    const { status, search } = req.query;

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (status && (status === 'published' || status === 'draft')) {
      params.push(status);
      whereClause += ` AND a.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (a.title ILIKE $${params.length} OR a.excerpt ILIKE $${params.length})`;
    }

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM kb_articles a ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const orderBy = buildOrderByClause(pagination, 'kb_articles', 'updated_at');
    const result = await pool.query(`
      SELECT a.article_id, a.title, a.slug, a.excerpt, a.status, a.view_count,
        a.helpful_yes, a.helpful_no, a.tags, a.created_at, a.updated_at, a.published_at,
        f.name as folder_name, f.slug as folder_slug,
        c.name as category_name, c.slug as category_slug
      FROM kb_articles a
      JOIN kb_folders f ON a.folder_id = f.folder_id
      JOIN kb_categories c ON f.category_id = c.category_id
      ${whereClause}
      ORDER BY a.updated_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, pagination.limit, pagination.offset]);

    return sendSuccess(res, result.rows, undefined, { limit: pagination.limit, offset: pagination.offset, total });
  } catch (error: any) {
    console.error('Error fetching admin KB articles:', error);
    return sendInternalError(res);
  }
});

// Create article
app.post('/api/superadmin/kb/articles', writeLimiter, async (req, res) => {
  try {
    const { title, folderId, content, excerpt, tags, videoUrl, status } = req.body;
    if (!title || !folderId) return sendBadRequest(res, 'Title and folderId are required');
    if (!isValidUUID(folderId)) return sendBadRequest(res, 'Invalid folder ID');

    // Generate slug from title
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
    const articleStatus = status === 'published' ? 'published' : 'draft';
    const publishedAt = articleStatus === 'published' ? new Date().toISOString() : null;
    const autoExcerpt = excerpt || (content || '').replace(/[#*_`>\[\]()!|]/g, '').substring(0, 200);

    const result = await pool.query(`
      INSERT INTO kb_articles (folder_id, title, slug, content, excerpt, tags, video_url, status, published_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [folderId, title, slug, content || '', autoExcerpt, tags || [], videoUrl || null, articleStatus, publishedAt]);

    return sendCreated(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error creating KB article:', error);
    return sendInternalError(res);
  }
});

// Update article
app.patch('/api/superadmin/kb/articles/:articleId', writeLimiter, async (req, res) => {
  try {
    const { articleId } = req.params;
    if (!isValidUUID(articleId)) return sendBadRequest(res, 'Invalid article ID');

    const { title, folderId, content, excerpt, tags, videoUrl, status } = req.body;
    const fields: string[] = [];
    const params: any[] = [];

    if (title !== undefined) { params.push(title); fields.push(`title = $${params.length}`); }
    if (folderId !== undefined) {
      if (!isValidUUID(folderId)) return sendBadRequest(res, 'Invalid folder ID');
      params.push(folderId); fields.push(`folder_id = $${params.length}`);
    }
    if (content !== undefined) { params.push(content); fields.push(`content = $${params.length}`); }
    if (excerpt !== undefined) { params.push(excerpt); fields.push(`excerpt = $${params.length}`); }
    if (tags !== undefined) { params.push(tags); fields.push(`tags = $${params.length}`); }
    if (videoUrl !== undefined) { params.push(videoUrl || null); fields.push(`video_url = $${params.length}`); }
    if (status !== undefined) {
      params.push(status);
      fields.push(`status = $${params.length}`);
      if (status === 'published') {
        fields.push(`published_at = COALESCE(published_at, CURRENT_TIMESTAMP)`);
      }
    }

    if (fields.length === 0) return sendBadRequest(res, 'No fields to update');

    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(articleId);

    const result = await pool.query(
      `UPDATE kb_articles SET ${fields.join(', ')} WHERE article_id = $${params.length} RETURNING *`,
      params
    );
    if (result.rows.length === 0) return sendNotFound(res, 'Article');

    return sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating KB article:', error);
    return sendInternalError(res);
  }
});

// Delete article
app.delete('/api/superadmin/kb/articles/:articleId', writeLimiter, async (req, res) => {
  try {
    const { articleId } = req.params;
    if (!isValidUUID(articleId)) return sendBadRequest(res, 'Invalid article ID');

    const result = await pool.query('DELETE FROM kb_articles WHERE article_id = $1 RETURNING article_id', [articleId]);
    if (result.rows.length === 0) return sendNotFound(res, 'Article');

    return sendSuccess(res, { deleted: true });
  } catch (error: any) {
    console.error('Error deleting KB article:', error);
    return sendInternalError(res);
  }
});

// Create category
app.post('/api/superadmin/kb/categories', writeLimiter, async (req, res) => {
  try {
    const { name, description, icon, sortOrder } = req.body;
    if (!name) return sendBadRequest(res, 'Name is required');

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const result = await pool.query(`
      INSERT INTO kb_categories (name, slug, description, icon, sort_order)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [name, slug, description || '', icon || 'HelpCircle', sortOrder || 0]);

    return sendCreated(res, result.rows[0]);
  } catch (error: any) {
    if (error.code === '23505') return sendBadRequest(res, 'A category with this name already exists');
    console.error('Error creating KB category:', error);
    return sendInternalError(res);
  }
});

// Update category
app.patch('/api/superadmin/kb/categories/:categoryId', writeLimiter, async (req, res) => {
  try {
    const { categoryId } = req.params;
    if (!isValidUUID(categoryId)) return sendBadRequest(res, 'Invalid category ID');

    const { name, description, icon, sortOrder, isVisible } = req.body;
    const fields: string[] = [];
    const params: any[] = [];

    if (name !== undefined) { params.push(name); fields.push(`name = $${params.length}`); }
    if (description !== undefined) { params.push(description); fields.push(`description = $${params.length}`); }
    if (icon !== undefined) { params.push(icon); fields.push(`icon = $${params.length}`); }
    if (sortOrder !== undefined) { params.push(sortOrder); fields.push(`sort_order = $${params.length}`); }
    if (isVisible !== undefined) { params.push(isVisible); fields.push(`is_visible = $${params.length}`); }

    if (fields.length === 0) return sendBadRequest(res, 'No fields to update');

    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(categoryId);

    const result = await pool.query(
      `UPDATE kb_categories SET ${fields.join(', ')} WHERE category_id = $${params.length} RETURNING *`,
      params
    );
    if (result.rows.length === 0) return sendNotFound(res, 'Category');

    return sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating KB category:', error);
    return sendInternalError(res);
  }
});

// Delete category (cascades to folders and articles)
app.delete('/api/superadmin/kb/categories/:categoryId', writeLimiter, async (req, res) => {
  try {
    const { categoryId } = req.params;
    if (!isValidUUID(categoryId)) return sendBadRequest(res, 'Invalid category ID');

    const result = await pool.query('DELETE FROM kb_categories WHERE category_id = $1 RETURNING category_id', [categoryId]);
    if (result.rows.length === 0) return sendNotFound(res, 'Category');

    return sendSuccess(res, { deleted: true });
  } catch (error: any) {
    console.error('Error deleting KB category:', error);
    return sendInternalError(res);
  }
});

// List all categories with folders (admin view, includes hidden)
app.get('/api/superadmin/kb/categories', async (req, res) => {
  try {
    const categories = await pool.query(`
      SELECT c.category_id, c.name, c.slug, c.description, c.icon, c.sort_order, c.is_visible,
        (SELECT COUNT(*) FROM kb_folders f WHERE f.category_id = c.category_id) as folder_count,
        (SELECT COUNT(*) FROM kb_articles a JOIN kb_folders f ON a.folder_id = f.folder_id WHERE f.category_id = c.category_id) as article_count
      FROM kb_categories c
      ORDER BY c.sort_order, c.name
    `);

    // For each category, get folders
    const result = [];
    for (const cat of categories.rows) {
      const folders = await pool.query(`
        SELECT f.folder_id, f.name, f.slug, f.description, f.sort_order, f.is_visible,
          (SELECT COUNT(*) FROM kb_articles a WHERE a.folder_id = f.folder_id) as article_count
        FROM kb_folders f
        WHERE f.category_id = $1
        ORDER BY f.sort_order, f.name
      `, [cat.category_id]);
      result.push({ ...cat, folders: folders.rows });
    }

    return sendSuccess(res, result);
  } catch (error: any) {
    console.error('Error fetching admin KB categories:', error);
    return sendInternalError(res);
  }
});

// Create folder
app.post('/api/superadmin/kb/folders', writeLimiter, async (req, res) => {
  try {
    const { categoryId, name, description, sortOrder } = req.body;
    if (!name || !categoryId) return sendBadRequest(res, 'Name and categoryId are required');
    if (!isValidUUID(categoryId)) return sendBadRequest(res, 'Invalid category ID');

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
    const result = await pool.query(`
      INSERT INTO kb_folders (category_id, name, slug, description, sort_order)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [categoryId, name, slug, description || '', sortOrder || 0]);

    return sendCreated(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error creating KB folder:', error);
    return sendInternalError(res);
  }
});

// Update folder
app.patch('/api/superadmin/kb/folders/:folderId', writeLimiter, async (req, res) => {
  try {
    const { folderId } = req.params;
    if (!isValidUUID(folderId)) return sendBadRequest(res, 'Invalid folder ID');

    const { name, description, sortOrder, isVisible, categoryId } = req.body;
    const fields: string[] = [];
    const params: any[] = [];

    if (name !== undefined) { params.push(name); fields.push(`name = $${params.length}`); }
    if (description !== undefined) { params.push(description); fields.push(`description = $${params.length}`); }
    if (sortOrder !== undefined) { params.push(sortOrder); fields.push(`sort_order = $${params.length}`); }
    if (isVisible !== undefined) { params.push(isVisible); fields.push(`is_visible = $${params.length}`); }
    if (categoryId !== undefined) {
      if (!isValidUUID(categoryId)) return sendBadRequest(res, 'Invalid category ID');
      params.push(categoryId); fields.push(`category_id = $${params.length}`);
    }

    if (fields.length === 0) return sendBadRequest(res, 'No fields to update');

    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(folderId);

    const result = await pool.query(
      `UPDATE kb_folders SET ${fields.join(', ')} WHERE folder_id = $${params.length} RETURNING *`,
      params
    );
    if (result.rows.length === 0) return sendNotFound(res, 'Folder');

    return sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error updating KB folder:', error);
    return sendInternalError(res);
  }
});

// Delete folder (cascades to articles)
app.delete('/api/superadmin/kb/folders/:folderId', writeLimiter, async (req, res) => {
  try {
    const { folderId } = req.params;
    if (!isValidUUID(folderId)) return sendBadRequest(res, 'Invalid folder ID');

    const result = await pool.query('DELETE FROM kb_folders WHERE folder_id = $1 RETURNING folder_id', [folderId]);
    if (result.rows.length === 0) return sendNotFound(res, 'Folder');

    return sendSuccess(res, { deleted: true });
  } catch (error: any) {
    console.error('Error deleting KB folder:', error);
    return sendInternalError(res);
  }
});

// ============================================================================
// RECEIPTS ENDPOINTS
// ============================================================================

// Save/Create receipt
app.post('/api/receipts', writeLimiter, async (req, res) => {
  try {
    const { appointmentId, storeId, customerName, customerPhone, staffId, staffName, receiptNumber, amount, paymentMethod, rewardsPoints, notes, services, gstSkipped, discountPercentage, discountAmount, discountReason } = req.body;

    if (!appointmentId || !storeId || !customerName || !receiptNumber || amount === undefined) {
      return sendError(res, 400, 'MISSING_FIELDS', 'Missing required fields');
    }

    const result = await pool.query(
      `INSERT INTO receipts (
        appointment_id, store_id, customer_name, customer_phone, staff_id, staff_name,
        receipt_number, amount, payment_method, rewards_points, notes, services, gst_skipped,
        discount_percentage, discount_amount, discount_reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *`,
      [appointmentId, storeId, customerName, customerPhone || null, staffId || null, staffName || null, receiptNumber, amount, paymentMethod || null, rewardsPoints || 0, notes || null, services ? JSON.stringify(services) : null, gstSkipped || false, discountPercentage || 0, discountAmount || 0, discountReason || null]
    );

    return sendCreated(res, result.rows[0], 'Receipt saved successfully');
  } catch (error: any) {
    console.error('Error creating receipt:', error);
    return sendInternalError(res);
  }
});

// Get receipt by ID
app.get('/api/receipts/:receiptId', async (req, res) => {
  try {
    const { receiptId } = req.params;

    if (!receiptId) {
      return sendError(res, 400, 'MISSING_RECEIPT_ID', 'Receipt ID required');
    }

    const result = await pool.query(
      'SELECT * FROM receipts WHERE receipt_id = $1',
      [receiptId]
    );

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Receipt');
    }

    return sendSuccess(res, result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching receipt:', error);
    return sendInternalError(res);
  }
});

// Get receipts by appointment ID
app.get('/api/receipts/appointment/:appointmentId', async (req, res) => {
  try {
    const { appointmentId } = req.params;

    if (!appointmentId) {
      return sendError(res, 400, 'MISSING_APPOINTMENT_ID', 'Appointment ID required');
    }

    const result = await pool.query(
      'SELECT * FROM receipts WHERE appointment_id = $1 ORDER BY receipt_date DESC',
      [appointmentId]
    );

    // Enrich receipts with linked product sales
    if (result.rows.length > 0) {
      const psResult = await pool.query(
        `SELECT ps.total_amount as sale_total,
                psi.product_name, psi.quantity, psi.unit_price
         FROM product_sales ps
         LEFT JOIN product_sale_items psi ON psi.sale_id = ps.sale_id
         WHERE ps.linked_session_id = $1
           AND ps.status != 'cancelled'`,
        [appointmentId]
      );
      if (psResult.rows.length > 0) {
        const productItems = psResult.rows.filter(r => r.product_name).map(r => ({
          name: r.product_name,
          price: parseFloat(r.unit_price) * parseFloat(r.quantity),
          quantity: parseFloat(r.quantity),
          isProduct: true,
        }));
        const productTotal = parseFloat(psResult.rows[0].sale_total) || 0;
        // Merge product items into the first receipt's services and amount
        const receipt = result.rows[0];
        let services: any[] = [];
        if (receipt.services) {
          services = typeof receipt.services === 'string' ? JSON.parse(receipt.services) : receipt.services;
        }
        services = [...services, ...productItems];
        receipt.services = services;
        receipt.amount = parseFloat(receipt.amount) + productTotal;
      }
    }

    return sendSuccess(res, result.rows, `Found ${result.rows.length} receipts`);
  } catch (error: any) {
    console.error('Error fetching receipts:', error);
    return sendInternalError(res);
  }
});

// Get receipts by store (paginated)
app.get('/api/receipts/store/:storeId', async (req, res) => {
  try {
    const { storeId } = req.params;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const offset = parseInt(req.query.offset as string) || 0;

    if (!storeId) {
      return sendError(res, 400, 'MISSING_STORE_ID', 'Store ID required');
    }

    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) as count FROM receipts WHERE store_id = $1',
      [storeId]
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated receipts
    const result = await pool.query(
      'SELECT * FROM receipts WHERE store_id = $1 ORDER BY receipt_date DESC LIMIT $2 OFFSET $3',
      [storeId, limit, offset]
    );

    return sendSuccess(res, result.rows, `Retrieved ${result.rows.length} of ${total} receipts`, {
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
    });
  } catch (error: any) {
    console.error('Error fetching store receipts:', error);
    return sendInternalError(res);
  }
});

// Update receipt (mark as printed/downloaded)
app.patch('/api/receipts/:receiptId', writeLimiter, async (req, res) => {
  try {
    const { receiptId } = req.params;
    const { isPrinted, isDownloaded, printedBy } = req.body;

    if (!receiptId) {
      return sendError(res, 400, 'MISSING_RECEIPT_ID', 'Receipt ID required');
    }

    const updates = [];
    const values = [];
    let paramCount = 1;

    if (isPrinted !== undefined) {
      const printedAt = isPrinted ? new Date().toISOString() : null;
      updates.push(`is_printed = $${paramCount++}`, `printed_at = $${paramCount++}`);
      values.push(isPrinted, printedAt);
    }

    if (isDownloaded !== undefined) {
      const downloadedAt = isDownloaded ? new Date().toISOString() : null;
      updates.push(`is_downloaded = $${paramCount++}`, `downloaded_at = $${paramCount++}`);
      values.push(isDownloaded, downloadedAt);
    }

    if (printedBy !== undefined) {
      updates.push(`printed_by = $${paramCount++}`);
      values.push(printedBy || null);
    }

    if (updates.length === 0) {
      return sendError(res, 400, 'NO_UPDATES', 'No fields to update');
    }

    updates.push(`updated_at = $${paramCount++}`);
    values.push(new Date().toISOString());
    values.push(receiptId);

    const result = await pool.query(
      `UPDATE receipts SET ${updates.join(', ')} WHERE receipt_id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return sendNotFound(res, 'Receipt');
    }

    return sendSuccess(res, result.rows[0], 'Receipt updated successfully');
  } catch (error: any) {
    console.error('Error updating receipt:', error);
    return sendInternalError(res);
  }
});

// Health check endpoint that doesn't require database
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'salonmate-api',
      version: '1.0.0'
    }
  });
});

// SPA fallback for production (Express 5 requires named wildcard parameter)
if (isProduction) {
  app.get('/*splat', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
  });
}

// Error handling middleware (must be after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
  console.log(`Environment: ${isProduction ? 'production' : 'development'}`);

  // Initialize cron jobs
  // Run every minute to check store closing status
  let closingCronRunning = false;
  cron.schedule('* * * * *', async () => {
    if (closingCronRunning) return;
    closingCronRunning = true;
    try {
      const result = await storeClosingService.processClosingReminders();
      if (result.staffRemindersSent > 0 || result.ownerRemindersSent > 0 || result.autoClosed > 0) {
        console.log(`[Store Closing] Processed: ${result.processed} stores, Staff reminders: ${result.staffRemindersSent}, Owner reminders: ${result.ownerRemindersSent}, Auto-closed: ${result.autoClosed}`);
      }
    } catch (error) {
      console.error('[Store Closing Cron] Error:', error);
    } finally {
      closingCronRunning = false;
    }
  });

  // Run every minute to process scheduled notifications
  let notifCronRunning = false;
  cron.schedule('* * * * *', async () => {
    if (notifCronRunning) return;
    notifCronRunning = true;
    try {
      await notificationService.processScheduledNotifications();
    } catch (error) {
      console.error('[Scheduled Notifications Cron] Error:', error);
    } finally {
      notifCronRunning = false;
    }
  });

  // Midnight auto-close cron DISABLED — stale store records are now handled
  // during the next-day store open flow (user is prompted with cash carry-forward).
  // Orphaned clock records are still cleaned up on startup.
  // cron.schedule('0 0 * * *', async () => { ... });

  // Run orphaned clock record cleanup on startup (store auto-close only via next-day open flow)
  storeClosingService.closeOrphanedClockRecords().then((closedClocks) => {
    if (closedClocks > 0) {
      console.log(`[Startup Cleanup] Auto clocked-out ${closedClocks} orphaned clock records`);
    }
  }).catch(error => {
    console.error('[Startup Cleanup] Error:', error);
  });

  // Run daily at 10 AM to send loyalty reward reminders
  cron.schedule('0 10 * * *', async () => {
    try {
      const result = await loyaltyReminderService.processRecurringReminders();
      if (result.remindersSent > 0) {
        console.log(`[Loyalty Reminder Cron] Sent ${result.remindersSent} reminders (processed ${result.processed} clients)`);
      }
      if (result.errors.length > 0) {
        console.error(`[Loyalty Reminder Cron] ${result.errors.length} errors:`, result.errors.slice(0, 5));
      }
    } catch (error) {
      console.error('[Loyalty Reminder Cron] Error:', error);
    }
  });

  console.log('Cron jobs initialized: store closing reminders, scheduled notifications, loyalty reminders');
});
