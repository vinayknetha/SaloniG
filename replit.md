# SalonMate - Professional Barber Management

## Overview
SalonMate is a professional barber shop management application built with React, TypeScript, and Vite. It provides features for staff management, client sessions, cash management, and store operations.

## Localization
The app is localized for Calicut (Kozhikode), Kerala, India:
- All currency displayed in Indian Rupees (₹/INR)
- Store locations in Kozhikode, Kerala
- Indian staff and client names
- Indian phone number formats
- Service prices in INR

## Tech Stack
- **Frontend**: React 19 with TypeScript
- **Backend**: Express.js with TypeScript
- **Database**: PostgreSQL (Neon)
- **Build Tool**: Vite
- **Styling**: Tailwind CSS (CDN)
- **AI Integration**: Google Gemini API (optional)

## Project Structure
```
/
├── components/          # React components
│   ├── ActiveSessionView.tsx
│   ├── CashManagement.tsx
│   ├── ClientPortal.tsx
│   ├── ClientSearch.tsx
│   ├── ClockPanel.tsx
│   ├── HistoryView.tsx
│   ├── LoginPage.tsx
│   ├── StaffManagement.tsx
│   └── StoreManagement.tsx
├── server/
│   └── index.ts         # Express API server
├── services/
│   └── geminiService.ts  # Gemini AI integration
├── utils/
│   └── time.ts
├── App.tsx              # Main application component
├── constants.ts         # App constants
├── index.html           # HTML entry point
├── index.tsx            # React entry point
├── types.ts             # TypeScript type definitions
├── vite.config.ts       # Vite configuration
└── package.json
```

## Database Schema
### Stores Table
- `store_id` (UUID, PRIMARY KEY) - Store identifier
- `business_id` (UUID, FK) - References business_entities (CASCADE delete)
- `store_code`, `store_name` - Store identification
- `store_type` (ENUM) - flagship, branch, franchise, kiosk, mobile
- Address fields: `address_line1`, `address_line2`, `landmark`, `city`, `state`, `pincode`, `country`
- Geo location: `latitude`, `longitude`, `geofence_radius_meters`
- Contact: `store_email`, `store_phone`, `alternate_phone`, `whatsapp_number`
- `operating_hours` (JSONB) - Weekly schedule with open/close times
- Capacity: `total_chairs`, `total_rooms`, `max_concurrent_appointments`
- `manager_id` (UUID, FK) - References users, `manager_name` - Manager info
- Tax/Compliance: `gstin`, `shop_license_number`, `shop_license_expiry`
- Media: `store_images` (JSONB), `cover_image_url`
- Settings: `accepts_walkins`, `accepts_online_booking`, `requires_advance_payment`, `cancellation_policy`
- `operational_status` (ENUM) - open, closed, temporarily_closed, permanently_closed
- `status` (ENUM) - active, inactive, under_renovation, coming_soon
- `legacy_id` - For backward compatibility with old store IDs
- Audit columns and soft delete fields

### Service History Table
- `id` (VARCHAR, PRIMARY KEY) - Session identifier
- `client_id`, `client_name`, `client_phone`, `client_email` - Client info
- `services` (JSONB) - Array of services
- `start_time`, `end_time` (TIMESTAMP) - Session timing
- `total_amount`, `tip_amount` (DECIMAL) - Payment amounts
- `payment_method` (VARCHAR) - Payment method used
- `split_payments` (JSONB) - Split payment data
- `session_type` (VARCHAR) - walk-in or online
- `store_id`, `employee_id`, `employee_name` - Staff/store info

### Business Entities Table
- `business_id` (UUID, PRIMARY KEY) - Business identifier
- `business_name`, `trading_name` - Business names
- `business_type` (ENUM) - sole_proprietorship, partnership, llp, pvt_ltd, public_ltd, trust, other
- `registration_number`, `incorporation_date` - Registration details
- `gstin`, `pan_number`, `tan_number`, `msme_registration`, `shop_establishment_number` - Tax & compliance
- `registered_address_*`, `comm_address_*` - Address fields (line1, line2, city, state, pincode, country)
- `primary_email`, `secondary_email`, `primary_phone`, `secondary_phone`, `website_url` - Contact info
- `industry_type` (ENUM) - salon, spa, barbershop, fitness, wellness, beauty_parlour, unisex_salon, other
- `subscription_plan_id` (UUID, FK) - References subscription_plans
- `subscription_start_date`, `subscription_end_date`, `subscription_status` - Subscription details
- `logo_url`, `brand_color_primary`, `brand_color_secondary` - Branding
- `status` (ENUM) - active, inactive, suspended, pending_verification
- Audit columns: `created_at`, `created_by`, `updated_at`, `updated_by`, `verified_at`, `verified_by`
- Soft delete: `is_deleted`, `deleted_at`, `deleted_by`

### Subscription Plans Table
- `plan_id` (UUID, PRIMARY KEY) - Plan identifier
- `plan_name`, `plan_code` - Plan identification
- `description` - Plan description
- `price_monthly`, `price_yearly` (DECIMAL) - Pricing
- `max_stores`, `max_employees` (INTEGER) - Plan limits
- `features` (JSONB) - Feature flags
- `is_active` (BOOLEAN) - Plan status
- `created_at`, `updated_at` (TIMESTAMP)

### Business Owners/Partners Table
- `owner_partner_id` (UUID, PRIMARY KEY) - Owner/Partner identifier
- `business_id` (UUID, FK) - References business_entities (CASCADE delete)
- `first_name`, `middle_name`, `last_name` - Personal name
- `date_of_birth`, `gender` (ENUM) - Personal details
- `designation` (ENUM) - owner, co_owner, partner, director, managing_director, ceo, sleeping_partner, investor
- `ownership_percentage` (DECIMAL) - Ownership stake (0-100%)
- `joining_date`, `exit_date` - Tenure
- `pan_number`, `aadhar_number`, `passport_number`, `din_number` - Identification
- `email`, `phone`, `alternate_phone` - Contact info
- `address_*` - Address fields (line1, line2, city, state, pincode, country)
- `photo_url`, `pan_card_url`, `aadhar_card_url`, `address_proof_url` - Document URLs
- `bank_name`, `bank_account_number`, `bank_ifsc_code`, `bank_branch` - Bank details for profit sharing
- `digital_signature_url`, `signature_date` - Digital signature
- `is_authorized_signatory`, `is_primary_contact` (BOOLEAN) - Flags
- `status` (ENUM) - active, inactive, exited
- Audit columns and soft delete fields

### Roles Table
- `role_id` (UUID, PRIMARY KEY) - Role identifier
- `business_id` (UUID, FK, nullable) - References business_entities (NULL for system roles)
- `role_code`, `role_name`, `role_description` - Role identification
- `role_type` (ENUM) - system, business, custom
- `role_level` (INTEGER) - Privilege level (lower = higher privilege)
- `permissions` (JSONB) - Array of permission codes
- `parent_role_id` (UUID, FK) - References roles for inheritance
- `is_default`, `is_assignable` (BOOLEAN) - Role flags
- `status` (ENUM) - active, inactive
- Default system roles: SUPER_ADMIN, BUSINESS_OWNER, STORE_MANAGER, SENIOR_STAFF, STAFF, RECEPTIONIST, CUSTOMER
- Audit columns and soft delete fields

### Users Table
- `user_id` (UUID, PRIMARY KEY) - User identifier
- `business_id` (UUID, FK, nullable) - References business_entities
- Authentication: `email`, `phone`, `password_hash`, `password_salt`, reset tokens
- Personal: `first_name`, `middle_name`, `last_name`, `display_name`, `date_of_birth`, `gender`
- Contact: `alternate_email`, `alternate_phone`, `whatsapp_number`
- Address fields, emergency contact fields
- `user_type` (ENUM) - super_admin, business_owner, manager, employee, receptionist, customer, vendor
- Identification: `pan_number`, `aadhar_number`
- Employment: `employee_code`, `hire_date`, `termination_date`, `termination_reason`
- Preferences: `preferred_language`, `timezone`, `date_format`, `time_format`, `notification_preferences` (JSONB)
- Security: email/phone verification, MFA settings, login tracking
- `status` (ENUM) - active, inactive, suspended, pending_verification, terminated
- Audit columns and soft delete fields

### User Roles Table
- `user_role_id` (UUID, PRIMARY KEY) - Assignment identifier
- `user_id` (UUID, FK) - References users (CASCADE delete)
- `role_id` (UUID, FK) - References roles (CASCADE delete)
- `store_id` (VARCHAR, FK, nullable) - References stores for scoped roles
- `assigned_at`, `assigned_by`, `valid_from`, `valid_until` - Assignment details
- `is_primary` (BOOLEAN) - Primary role flag
- `status` (ENUM) - active, inactive, expired
- Unique constraint on (user_id, role_id, store_id)
- Audit columns and soft delete fields

### Permissions Table
- `permission_id` (UUID, PRIMARY KEY) - Permission identifier
- `permission_code` (VARCHAR, UNIQUE) - Permission code (e.g., 'store.view')
- `permission_name` (VARCHAR) - Human-readable name
- `permission_description` (TEXT) - Description
- `module` (VARCHAR) - Module name (business, store, staff, service, session, galla, reports, clock)
- `category` (VARCHAR) - Category (read, write, delete, operation, approve, export, finance)
- `status` (ENUM) - active, inactive
- 34 default permissions across 8 modules

### Store Daily Operations Table
- `operation_id` (UUID, PRIMARY KEY) - Operation identifier
- `store_id` (UUID, FK) - References stores
- `business_id` (UUID, FK) - References business_entities
- `operation_date` (DATE) - The date of operation
- Opening details: `opened_at`, `opened_by`, `opening_gps_lat/lng`, `opening_photo_url`, `opening_notes`
- Closing details: `closed_at`, `closed_by`, `closing_gps_lat/lng`, `closing_photo_url`, `closing_notes`
- Daily summary: `total_sessions`, `total_revenue`, `total_cash_collected`, `total_digital_payments`, `total_tips`
- `status` (ENUM) - opened, closed, not_opened
- Unique constraint on (store_id, operation_date)
- Audit columns and soft delete fields

### Staff Table
- `staff_id` (UUID, PRIMARY KEY) - Staff identifier
- `user_id` (UUID, FK) - References users (CASCADE delete)
- `business_id` (UUID, FK) - References business_entities
- `primary_store_id` (UUID, FK) - References stores
- `employee_code` (VARCHAR) - Unique per business
- Employment: `designation`, `department` (ENUM), `employment_type` (ENUM), `hire_date`, dates
- Reporting: `reports_to` (UUID, FK) - Self-reference for hierarchy
- Schedule: `default_shift_start/end`, `weekly_off_days` (JSONB)
- Skills: `specializations` (JSONB), `skill_level` (ENUM), `certifications` (JSONB)
- Compensation: `pay_type` (ENUM), `base_salary`, `hourly_rate`, `daily_rate`
- Commission: `commission_enabled`, `commission_percentage`, `commission_type`, `commission_rules` (JSONB)
- Tips: `tip_eligible`, `tip_pool_participant`
- Banking: `bank_name`, `bank_account_number`, `bank_ifsc_code`, `bank_account_holder_name`
- Documents: `resume_url`, `id_proof_url`, `address_proof_url`, `photo_url`
- Performance: `rating`, `total_reviews`, `total_services_completed`
- `availability_status` (ENUM) - available, busy, on_break, off_duty, on_leave
- `status` (ENUM) - active, inactive, on_leave, suspended, terminated, absconding
- Audit columns and soft delete fields

### Staff Store Assignments Table
- `assignment_id` (UUID, PRIMARY KEY) - Assignment identifier
- `staff_id` (UUID, FK) - References staff (CASCADE delete)
- `store_id` (UUID, FK) - References stores (CASCADE delete)
- `assignment_type` (ENUM) - primary, secondary, temporary, floating
- `assigned_from`, `assigned_until` - Assignment period
- Schedule overrides: `shift_start_override`, `shift_end_override`, `weekly_off_override` (JSONB)
- `status` (ENUM) - active, inactive, ended
- Unique constraint on (staff_id, store_id, status)
- Audit columns and soft delete fields

### Cash Requests Table (Galla)
- `id` (VARCHAR, PRIMARY KEY) - Request identifier
- `requester_id`, `requester_name`, `requester_role` - Requester info
- `store_id` (VARCHAR) - Store reference
- `amount` (DECIMAL) - Requested amount
- `reason` (TEXT) - Request reason
- `status` (VARCHAR) - PENDING/APPROVED/REJECTED
- `request_date`, `processed_at` (BIGINT) - Timestamps
- `processed_by` (VARCHAR) - Who processed

### Cash Ops Table (Galla)
- `id` (VARCHAR, PRIMARY KEY) - Operation identifier
- `store_id` (VARCHAR) - Store reference
- `type` (VARCHAR) - IN or OUT
- `category` (VARCHAR) - Operation category
- `amount` (DECIMAL) - Amount
- `description` (TEXT) - Description
- `recorded_by` (VARCHAR) - Who recorded
- `date` (BIGINT) - Timestamp

## API Endpoints
### Stores
- `GET /api/stores` - List all stores
- `POST /api/stores` - Create new store (server generates ID)
- `PUT /api/stores/:id` - Update store
- `DELETE /api/stores/:id` - Delete store

### Service History
- `GET /api/service-history` - List all service history records (optional ?employeeId filter)
- `POST /api/service-history` - Create completed service history record

### Cash Management (Galla)
- `GET /api/cash-requests` - List cash advance requests
- `POST /api/cash-requests` - Create cash request
- `PUT /api/cash-requests/:id` - Update request status (approve/reject)
- `GET /api/cash-ops` - List cash operations
- `POST /api/cash-ops` - Create cash operation (IN/OUT)

## Running the Application
The app runs both backend (port 3001) and frontend (port 5000) with:
```bash
npm run dev
```

Vite proxies `/api` requests to the backend server.

## Configuration
- **Frontend Port**: 5000 (configured in vite.config.ts)
- **Backend Port**: 3001 (server/index.ts)
- **Host**: 0.0.0.0 (allows external access)
- **Allowed Hosts**: All hosts allowed for Replit proxy compatibility

## Optional: Gemini AI
To enable AI-powered style recommendations, set the `GEMINI_API_KEY` environment variable. The app works without it, providing default fallback messages.

## Deployment
Configured as a static site deployment:
- Build command: `npm run build`
- Output directory: `dist`
