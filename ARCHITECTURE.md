# SaloniG - Complete Architecture Document

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Overview](#system-overview)
3. [Technology Stack](#technology-stack)
4. [Application Architecture](#application-architecture)
5. [Frontend Architecture](#frontend-architecture)
6. [Backend Architecture](#backend-architecture)
7. [Database Schema](#database-schema)
8. [API Reference](#api-reference)
9. [Authentication & Authorization](#authentication--authorization)
10. [AI Integration](#ai-integration)
11. [Deployment Architecture](#deployment-architecture)
12. [Security Considerations](#security-considerations)
13. [Data Flow Diagrams](#data-flow-diagrams)

---

## Executive Summary

**SaloniG (SalonMate)** is a comprehensive Professional Barber & Salon Management System designed to streamline operations for multi-store salon businesses. The application provides end-to-end management capabilities including:

- **Staff Management** - Employee profiles, clock-in/out, scheduling, compensation tracking
- **Client Management** - Customer sessions, service history, appointment booking
- **Store Operations** - Multi-store support, daily open/close procedures, cash drawer (Galla) management
- **Service Delivery** - Real-time session tracking, service completion workflows
- **Financial Management** - Payments, tips, commissions, cash requests, employee advances
- **AI-Powered Features** - Style recommendations using Google Gemini AI

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────────┐ │
│  │   Staff Portal  │  │  Client Portal  │  │   Appointments Dashboard    │ │
│  │  (React + TS)   │  │  (React + TS)   │  │       (React + TS)          │ │
│  └────────┬────────┘  └────────┬────────┘  └─────────────┬───────────────┘ │
│           │                    │                         │                  │
│           └────────────────────┼─────────────────────────┘                  │
│                                ▼                                            │
│                    ┌───────────────────────┐                                │
│                    │    Vite Dev Server    │                                │
│                    │    (Port 5000)        │                                │
│                    │    API Proxy → 3001   │                                │
│                    └───────────┬───────────┘                                │
└────────────────────────────────┼────────────────────────────────────────────┘
                                 │
┌────────────────────────────────┼────────────────────────────────────────────┐
│                           API LAYER                                          │
├────────────────────────────────┼────────────────────────────────────────────┤
│                    ┌───────────▼───────────┐                                │
│                    │    Express.js API     │                                │
│                    │    (Port 3001/5000)   │                                │
│                    └───────────┬───────────┘                                │
│                                │                                            │
│    ┌───────────────────────────┼───────────────────────────────────┐        │
│    │                           │                                   │        │
│    ▼                           ▼                                   ▼        │
│ ┌─────────┐            ┌─────────────┐                     ┌─────────────┐  │
│ │ Stores  │            │   Staff     │                     │ Appointments│  │
│ │  API    │            │    API      │                     │     API     │  │
│ └─────────┘            └─────────────┘                     └─────────────┘  │
│                                                                              │
│ ┌─────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│ │Sessions │  │   Cash      │  │  Services   │  │   Store Operations      │  │
│ │  API    │  │   Mgmt API  │  │    API      │  │        API              │  │
│ └─────────┘  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
┌────────────────────────────────┼────────────────────────────────────────────┐
│                           DATA LAYER                                         │
├────────────────────────────────┼────────────────────────────────────────────┤
│                    ┌───────────▼───────────┐                                │
│                    │   PostgreSQL (pg)     │                                │
│                    │   Connection Pool     │                                │
│                    └───────────┬───────────┘                                │
│                                │                                            │
│   ┌────────────────────────────┼────────────────────────────────────┐       │
│   │                            │                                    │       │
│   ▼                            ▼                                    ▼       │
│ ┌──────────────┐    ┌──────────────────┐    ┌──────────────────────────┐   │
│ │   Core       │    │   Operations     │    │    Financial             │   │
│ │   Entities   │    │   Tables         │    │    Tables                │   │
│ └──────────────┘    └──────────────────┘    └──────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Frontend

| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | 19.2.3 | UI Component Library |
| **TypeScript** | ~5.8.2 | Type-safe JavaScript |
| **Vite** | 6.2.0 | Build Tool & Dev Server |
| **Lucide React** | 0.562.0 | Icon Library |
| **TailwindCSS** | (inline) | Utility-first CSS |

### Backend

| Technology | Version | Purpose |
|------------|---------|---------|
| **Node.js** | 20+ | JavaScript Runtime |
| **Express.js** | 5.2.1 | Web Application Framework |
| **TypeScript** | ~5.8.2 | Type-safe JavaScript |
| **tsx** | 4.21.0 | TypeScript Execution |
| **pg** | 8.16.3 | PostgreSQL Client |
| **cors** | 2.8.5 | Cross-Origin Resource Sharing |

### AI/ML

| Technology | Version | Purpose |
|------------|---------|---------|
| **@google/genai** | 1.34.0 | Google Gemini AI Integration |

### Database

| Technology | Purpose |
|------------|---------|
| **PostgreSQL** | Primary Relational Database |

### DevOps & Deployment

| Technology | Purpose |
|------------|---------|
| **Docker** | Containerization |
| **Node.js Alpine** | Production Container Base |
| **Render** | Cloud Platform (render.yaml) |

---

## Application Architecture

### Directory Structure

```
SaloniG/
├── App.tsx                    # Main application component
├── index.tsx                  # React entry point
├── index.html                 # HTML template
├── types.ts                   # TypeScript type definitions
├── constants.ts               # Application constants & mock data
├── vite.config.ts             # Vite configuration
├── tsconfig.json              # TypeScript configuration
├── package.json               # NPM dependencies
├── Dockerfile                 # Container configuration
├── render.yaml                # Render deployment config
│
├── components/                # React UI Components
│   ├── LoginPage.tsx          # Authentication UI
│   ├── ClockPanel.tsx         # Staff clock-in/out
│   ├── ClientSearch.tsx       # Client lookup
│   ├── ActiveSessionView.tsx  # Current service session
│   ├── HistoryView.tsx        # Service history
│   ├── StoreManagement.tsx    # Store CRUD
│   ├── StaffManagement.tsx    # Employee CRUD
│   ├── CashManagement.tsx     # Cash drawer operations
│   ├── ClientPortal.tsx       # Customer-facing portal
│   ├── AppointmentsDashboard.tsx  # Appointment management
│   └── StoreOpenDashboard.tsx # Daily store operations
│
├── server/                    # Backend API
│   └── index.ts               # Express.js server
│
├── services/                  # External service integrations
│   └── geminiService.ts       # Google Gemini AI service
│
├── utils/                     # Utility functions
│   └── time.ts                # Time formatting utilities
│
└── attached_assets/           # Database schemas & assets
    └── *.txt                  # SQL table definitions
```

---

## Frontend Architecture

### Component Hierarchy

```
App.tsx (Root)
│
├── LoginPage.tsx
│   ├── Role-based login (Owner/Manager/Barber)
│   └── Sign-up flow
│
├── ClientPortal.tsx
│   └── Customer-facing booking interface
│
└── Staff Dashboard (authenticated)
    │
    ├── Navigation Bar
    │   ├── Dashboard view
    │   ├── History view
    │   ├── Stores management
    │   ├── Staff management
    │   ├── Cash management
    │   ├── Appointments
    │   └── Store Open/Close
    │
    ├── ClockPanel.tsx
    │   ├── Clock In/Out
    │   ├── Break management
    │   └── Shift timer
    │
    ├── ClientSearch.tsx
    │   ├── Phone-based lookup
    │   ├── New client creation
    │   └── Walk-in/Appointment selection
    │
    ├── ActiveSessionView.tsx
    │   ├── Service selection
    │   ├── Service progress tracking
    │   ├── Payment processing
    │   └── Tip handling
    │
    ├── HistoryView.tsx
    │   ├── Completed sessions list
    │   └── Service details
    │
    ├── StoreManagement.tsx
    │   └── Store CRUD operations
    │
    ├── StaffManagement.tsx
    │   ├── Employee list
    │   ├── Add/Edit employee
    │   └── Assignment management
    │
    ├── CashManagement.tsx
    │   ├── Cash requests
    │   ├── Cash operations (IN/OUT)
    │   └── Approval workflow
    │
    ├── AppointmentsDashboard.tsx
    │   ├── Pending appointments
    │   ├── Confirmed appointments
    │   └── Status management
    │
    └── StoreOpenDashboard.tsx
        ├── Open store procedure
        ├── Close store procedure
        └── Cash reconciliation
```

### State Management

The application uses React's built-in state management with `useState` and `useEffect`:

```typescript
interface BarberState {
  isLoggedIn: boolean;
  currentUser?: Employee;
  status: BarberStatus;              // IDLE | CLOCKED_IN | ON_BREAK
  shiftStartTime?: number;
  lastClockIn?: number;
  totalBreakTime: number;
  breakStartTime?: number;
  activeSession?: ActiveSession;
  incomingSessions: ActiveSession[];  // Online check-in queue
  history: ActiveSession[];
  stores: Store[];
  staff: Employee[];
  cashRequests: CashRequest[];
  cashOps: CashOp[];
}
```

### Key Enums

```typescript
enum BarberStatus {
  IDLE = 'IDLE',
  CLOCKED_IN = 'CLOCKED_IN',
  ON_BREAK = 'ON_BREAK'
}

enum ServiceStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  NO_SHOW = 'NO_SHOW'
}

enum PaymentMethod {
  CASH = 'CASH',
  ONLINE = 'ONLINE',
  UPI = 'UPI',
  NO_SHOW = 'NO_SHOW'
}

enum SessionType {
  WALK_IN = 'WALK_IN',
  ONLINE_BOOKING = 'ONLINE_BOOKING',
  PHONE_BOOKING = 'PHONE_BOOKING'
}
```

---

## Backend Architecture

### Server Configuration

```typescript
// server/index.ts
const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const port = isProduction ? 5000 : 3001;

app.use(cors());
app.use(express.json());

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
```

### Development vs Production

| Aspect | Development | Production |
|--------|-------------|------------|
| **Frontend Port** | 5000 (Vite) | 5000 (Express static) |
| **Backend Port** | 3001 | 5000 |
| **API Proxy** | Vite → Express | Same origin |
| **Static Files** | Vite HMR | Express static |

### Vite Proxy Configuration

```typescript
// vite.config.ts
server: {
  port: 5000,
  host: '0.0.0.0',
  proxy: {
    '/api': {
      target: 'http://localhost:3001',
      changeOrigin: true,
    },
  },
}
```

---

## Database Schema

### Entity Relationship Overview

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           CORE ENTITIES                                   │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │  business_entities  │ ◄──────► │       stores         │              │
│  │    (Multi-tenant)   │   1:N    │   (Locations)        │              │
│  └──────────┬──────────┘          └──────────┬───────────┘              │
│             │                                │                           │
│             │ 1:N                           │ N:M                        │
│             ▼                                ▼                           │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │       users         │ ◄──────► │       staff          │              │
│  │  (Authentication)   │   1:1    │  (Employee Profile)  │              │
│  └──────────┬──────────┘          └──────────┬───────────┘              │
│             │                                │                           │
│             │ 1:N                           │ via staff_store_assignments│
│             ▼                                ▼                           │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │       roles         │          │   services           │              │
│  │   (Permissions)     │          │   (Catalog)          │              │
│  └─────────────────────┘          └──────────────────────┘              │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│                         OPERATIONAL ENTITIES                              │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │   customer_sessions │ ◄──────► │      payments        │              │
│  │   (Service Visits)  │   1:N    │   (Transactions)     │              │
│  └──────────┬──────────┘          └──────────────────────┘              │
│             │                                                            │
│             │ 1:N                                                        │
│             ▼                                                            │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │    appointments     │          │   service_history    │              │
│  │   (Bookings)        │          │   (Completed Work)   │              │
│  └─────────────────────┘          └──────────────────────┘              │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│                         FINANCIAL ENTITIES                                │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │ galla_daily_records │ ◄──────► │   galla_entries      │              │
│  │  (Cash Drawer Day)  │   1:N    │  (Cash Transactions) │              │
│  └─────────────────────┘          └──────────────────────┘              │
│                                                                          │
│  ┌─────────────────────┐          ┌──────────────────────┐              │
│  │  employee_advances  │          │   cash_requests      │              │
│  │  (Salary Advances)  │          │   (Approval Queue)   │              │
│  └─────────────────────┘          └──────────────────────┘              │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────┐
│                           HR ENTITIES                                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    employee_clock_records                        │    │
│  │              (Attendance / Time Tracking)                        │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                        audit_logs                                │    │
│  │               (System-wide Activity Tracking)                    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### Core Tables

#### 1. business_entities
Primary multi-tenant root entity for salon businesses.

| Column | Type | Description |
|--------|------|-------------|
| business_id | UUID | Primary Key |
| business_name | VARCHAR(255) | Legal business name |
| trading_name | VARCHAR(255) | DBA name |
| business_type | ENUM | sole_proprietorship, partnership, pvt_ltd, etc. |
| gstin | VARCHAR(15) | GST Registration Number |
| pan_number | VARCHAR(10) | PAN Card |
| industry_type | ENUM | salon, spa, barbershop, etc. |
| subscription_status | ENUM | active, trial, expired, suspended |
| status | ENUM | active, inactive, suspended, pending_verification |

#### 2. stores
Physical locations belonging to a business.

| Column | Type | Description |
|--------|------|-------------|
| store_id | UUID | Primary Key |
| business_id | UUID | FK → business_entities |
| store_code | VARCHAR(20) | Unique store identifier |
| store_name | VARCHAR(255) | Display name |
| store_type | ENUM | flagship, branch, franchise, kiosk, mobile |
| operating_hours | JSONB | Weekly schedule |
| total_chairs | INTEGER | Capacity |
| operational_status | ENUM | open, closed, temporarily_closed |
| manager_id | UUID | FK → users |

#### 3. users
Authentication and personal information for all user types.

| Column | Type | Description |
|--------|------|-------------|
| user_id | UUID | Primary Key |
| business_id | UUID | FK → business_entities (optional) |
| email | VARCHAR(255) | Unique email |
| phone | VARCHAR(20) | Unique phone |
| password_hash | VARCHAR(255) | Bcrypt hash |
| first_name | VARCHAR(100) | First name |
| last_name | VARCHAR(100) | Last name |
| display_name | VARCHAR(150) | Preferred display name |
| user_type | ENUM | super_admin, business_owner, manager, employee, customer |
| status | ENUM | active, inactive, suspended, pending_verification |

#### 4. staff
Employee profile extending users for salon staff.

| Column | Type | Description |
|--------|------|-------------|
| staff_id | UUID | Primary Key |
| user_id | UUID | FK → users |
| business_id | UUID | FK → business_entities |
| employee_code | VARCHAR(50) | Unique employee ID |
| designation | VARCHAR(100) | Job title |
| department | ENUM | hair, beauty, spa, reception, management |
| employment_type | ENUM | full_time, part_time, contract, freelance |
| skill_level | ENUM | trainee, junior, mid, senior, expert, master |
| pay_type | ENUM | hourly, daily, monthly, commission_only |
| base_salary | DECIMAL(12,2) | Base compensation |
| commission_enabled | BOOLEAN | Commission eligibility |
| commission_percentage | DECIMAL(5,2) | Commission rate |
| tip_eligible | BOOLEAN | Tip eligibility |
| availability_status | ENUM | available, busy, on_break, off_duty |
| rating | DECIMAL(3,2) | Average customer rating |

#### 5. services
Service catalog for the business.

| Column | Type | Description |
|--------|------|-------------|
| service_id | UUID | Primary Key |
| business_id | UUID | FK → business_entities |
| category_id | UUID | FK → service_categories |
| service_code | VARCHAR(50) | SKU |
| service_name | VARCHAR(200) | Display name |
| duration_minutes | INTEGER | Estimated time |
| base_price | DECIMAL(10,2) | Standard price |
| member_price | DECIMAL(10,2) | Discounted price |
| gender_applicable | ENUM | male, female, unisex, child_* |
| commission_percentage | DECIMAL(5,2) | Staff commission |

#### 6. customer_sessions
Active and historical customer visits.

| Column | Type | Description |
|--------|------|-------------|
| session_id | UUID | Primary Key |
| business_id | UUID | FK → business_entities |
| store_id | UUID | FK → stores |
| customer_id | UUID | FK → users (optional for walk-ins) |
| assigned_staff_id | UUID | FK → staff |
| session_code | VARCHAR(20) | Display code |
| session_type | ENUM | appointment, walkin |
| source | ENUM | walk_in, phone, website, app, marketplace |
| check_in_at | TIMESTAMP | Arrival time |
| service_start_at | TIMESTAMP | Service began |
| service_end_at | TIMESTAMP | Service completed |
| total_amount | DECIMAL(12,2) | Bill total |
| tip_amount | DECIMAL(10,2) | Tip received |
| payment_status | ENUM | pending, partial, paid, refunded |
| status | ENUM | booked, confirmed, checked_in, in_progress, completed |

#### 7. appointments
Advance bookings for services.

| Column | Type | Description |
|--------|------|-------------|
| appointment_id | UUID | Primary Key |
| business_id | UUID | FK → business_entities |
| store_id | UUID | FK → stores |
| customer_name | VARCHAR(200) | Client name |
| customer_phone | VARCHAR(20) | Contact number |
| preferred_staff_id | UUID | Requested barber |
| assigned_staff_id | UUID | Confirmed barber |
| appointment_date | DATE | Scheduled date |
| appointment_start_time | TIME | Start time |
| appointment_end_time | TIME | End time |
| status | ENUM | pending, confirmed, checked_in, in_progress, completed, cancelled, no_show |

#### 8. payments
Financial transactions for services.

| Column | Type | Description |
|--------|------|-------------|
| payment_id | UUID | Primary Key |
| session_id | UUID | FK → customer_sessions |
| store_id | UUID | FK → stores |
| payment_number | VARCHAR(50) | Receipt number |
| amount | DECIMAL(12,2) | Service amount |
| tip_amount | DECIMAL(10,2) | Tip included |
| payment_method | ENUM | cash, card, upi, net_banking, wallet |
| status | ENUM | pending, completed, failed, refunded |
| transaction_id | VARCHAR(100) | External reference |

#### 9. galla_entries
Cash drawer (Galla) transaction log.

| Column | Type | Description |
|--------|------|-------------|
| entry_id | UUID | Primary Key |
| daily_record_id | UUID | FK → galla_daily_records |
| store_id | UUID | FK → stores |
| entry_type | ENUM | opening_balance, cash_sale, tip_received, expense, advance_given, closing_balance |
| amount | DECIMAL(12,2) | Transaction amount |
| direction | ENUM | in, out |
| balance_before | DECIMAL(12,2) | Pre-transaction balance |
| balance_after | DECIMAL(12,2) | Post-transaction balance |
| recorded_by | UUID | FK → users |

#### 10. employee_clock_records
Time and attendance tracking.

| Column | Type | Description |
|--------|------|-------------|
| clock_id | UUID | Primary Key |
| staff_id | UUID | FK → staff |
| store_id | UUID | FK → stores |
| clock_date | DATE | Work date |
| clock_in_time | TIMESTAMP | Punch in |
| clock_out_time | TIMESTAMP | Punch out |
| actual_hours | DECIMAL(5,2) | Worked duration |
| is_late | BOOLEAN | Late flag |
| late_minutes | INTEGER | Minutes late |
| status | ENUM | clocked_in, clocked_out, approved |

#### 11. employee_advances
Salary advance requests and tracking.

| Column | Type | Description |
|--------|------|-------------|
| advance_id | UUID | Primary Key |
| staff_id | UUID | FK → staff |
| store_id | UUID | FK → stores |
| advance_type | ENUM | salary_advance, emergency, festival, medical |
| amount | DECIMAL(12,2) | Requested amount |
| repayment_method | ENUM | salary_deduction, cash, installment |
| balance_remaining | DECIMAL(12,2) | Outstanding balance |
| status | ENUM | requested, approved, rejected, disbursed, fully_repaid |

#### 12. audit_logs
System-wide activity logging for compliance.

| Column | Type | Description |
|--------|------|-------------|
| audit_id | UUID | Primary Key |
| event_timestamp | TIMESTAMP | Event time |
| user_id | UUID | Acting user |
| action_type | ENUM | CREATE, READ, UPDATE, DELETE, LOGIN, PAYMENT, etc. |
| entity_type | VARCHAR(100) | Affected table |
| entity_id | UUID | Affected record |
| old_values | JSONB | Before state |
| new_values | JSONB | After state |
| ip_address | VARCHAR(45) | Client IP |

---

## API Reference

### Store APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stores` | List all stores |
| POST | `/api/stores` | Create new store |
| PUT | `/api/stores/:id` | Update store |
| DELETE | `/api/stores/:id` | Delete store |

### Staff APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/staff` | List all staff |
| GET | `/api/staff/:id` | Get staff details |
| POST | `/api/staff` | Create new staff member |
| PUT | `/api/staff/:id` | Update staff member |
| DELETE | `/api/staff/:id` | Soft delete staff |
| GET | `/api/staff/availability` | Get staff availability for store/date |

### Appointment APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/appointments` | List appointments (filterable) |
| POST | `/api/appointments` | Create appointment |
| PATCH | `/api/appointments/:id/status` | Update appointment status |

### Session/Service History APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/service-history` | List completed sessions |
| POST | `/api/service-history` | Record completed service |
| GET | `/api/sessions` | List active sessions |

### Customer APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/customers/lookup?phone=` | Lookup customer by phone |

### Cash Management APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cash-requests` | List cash requests |
| POST | `/api/cash-requests` | Create cash request |
| PUT | `/api/cash-requests/:id` | Approve/reject request |
| GET | `/api/cash-ops` | List cash operations |
| POST | `/api/cash-ops` | Record cash operation |

### Store Operations APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/store-operations/status` | Get all stores' open/close status |
| POST | `/api/store-operations/open` | Open store for day |
| POST | `/api/store-operations/close` | Close store for day |
| GET | `/api/store-operations/expected-balance/:storeId` | Calculate expected cash |
| PATCH | `/api/store-operations/update-cash` | Update opening cash |

### Utility APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/services` | List available services |
| GET | `/api/users` | List users with roles |
| GET | `/api/attendance` | Get attendance records |
| GET | `/api/galla/daily` | Get daily galla records |
| GET | `/health` | Health check endpoint |

---

## Authentication & Authorization

### Role Hierarchy

```
┌───────────────────────────────────────────────────────────────┐
│                    ROLE HIERARCHY                              │
├───────────────────────────────────────────────────────────────┤
│                                                               │
│   Level 1:  SUPER_ADMIN                                       │
│             └── Full system access ["*"]                      │
│                                                               │
│   Level 10: BUSINESS_OWNER                                    │
│             └── business.*, store.*, staff.*, reports.*       │
│                                                               │
│   Level 20: STORE_MANAGER                                     │
│             └── store.view/edit, staff.*, session.*, galla.*  │
│                                                               │
│   Level 30: SENIOR_STAFF                                      │
│             └── session.*, client.*, galla.view/entry         │
│                                                               │
│   Level 35: RECEPTIONIST                                      │
│             └── session.*, client.*, booking.*, payment.*     │
│                                                               │
│   Level 40: STAFF                                             │
│             └── session.own, client.view, clock.*             │
│                                                               │
│   Level 100: CUSTOMER                                         │
│              └── booking.own, profile.own                     │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

### Current Authentication Flow

The application currently uses a simplified role-based login:

1. User selects role (Owner/Manager/Barber)
2. Enters username and password
3. Frontend creates employee object with role permissions
4. State is maintained in React context

### Login Configuration

```typescript
const ROLE_CONFIG = {
  Owner: {
    name: 'Vivek Anand',
    username: 'vivek',
    password: 'owner123'
  },
  Manager: {
    name: 'Vijayan Nambiar',
    username: 'vijayan',
    password: 'manager123',
    roles: ['Manager', 'Barber']  // Multi-role support
  },
  Barber: {
    name: 'Arjun Kumar',
    username: 'arjun',
    password: 'barber123'
  }
};
```

---

## AI Integration

### Google Gemini Service

```typescript
// services/geminiService.ts

export class GeminiService {
  // Style recommendations based on client history
  async getStyleRecommendation(
    clientName: string, 
    serviceHistory: string[]
  ): Promise<string>

  // Post-service summary generation
  async generateSummary(
    services: string[], 
    totalTime: string
  ): Promise<string>
}
```

### Configuration

```typescript
// Environment variables
process.env.API_KEY
process.env.GEMINI_API_KEY

// Model configuration
{
  model: 'gemini-2.0-flash',
  config: {
    temperature: 0.7,      // Creativity level
    maxOutputTokens: 100,  // Response length limit
  }
}
```

### Use Cases

1. **Style Recommendations**: Personalized suggestions based on client's service history
2. **Session Summaries**: Auto-generated thank-you messages after service completion

---

## Deployment Architecture

### Docker Configuration

```dockerfile
# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY --from=builder /app/dist ./dist
EXPOSE 5000
ENV NODE_ENV=production
CMD ["npm", "start"]
```

### Build Process

```json
{
  "scripts": {
    "dev": "tsx server/index.ts & vite",
    "server": "tsx server/index.ts",
    "build": "vite build && tsc server/index.ts --outDir dist/server",
    "start": "NODE_ENV=production node dist/server/index.js"
  }
}
```

### Production Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     PRODUCTION DEPLOYMENT                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────────┐    ┌──────────────────────────────────┐ │
│   │   Load Balancer  │───►│        Container Instance        │ │
│   │   (Render/etc)   │    │                                  │ │
│   └──────────────────┘    │   ┌────────────────────────────┐ │ │
│                           │   │      Express.js Server     │ │ │
│                           │   │         (Port 5000)        │ │ │
│                           │   │                            │ │ │
│                           │   │  • Static file serving     │ │ │
│                           │   │  • API endpoints           │ │ │
│                           │   │  • Database connection     │ │ │
│                           │   └─────────────┬──────────────┘ │ │
│                           │                 │                 │ │
│                           └─────────────────┼─────────────────┘ │
│                                             │                   │
│                                             ▼                   │
│                           ┌──────────────────────────────────┐ │
│                           │     PostgreSQL Database          │ │
│                           │     (Managed Instance)           │ │
│                           └──────────────────────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `NODE_ENV` | Environment (development/production) | Yes |
| `GEMINI_API_KEY` | Google AI API key | No |
| `API_KEY` | Alternative AI key name | No |

---

## Security Considerations

### Current Implementation

1. **CORS**: Enabled for cross-origin requests
2. **Input Validation**: UUID format validation for IDs
3. **SQL Injection Prevention**: Parameterized queries with `pg` client
4. **Soft Deletes**: Data preservation with `is_deleted` flags

### Database Security Features

1. **Audit Logging**: Comprehensive audit_logs table for all actions
2. **Constraint Validation**: 
   - GSTIN format: `'^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'`
   - PAN format: `'^[A-Z]{5}[0-9]{4}[A-Z]{1}$'`
3. **Unique Constraints**: Business-scoped uniqueness for codes
4. **Foreign Key Cascades**: Proper referential integrity

### Recommended Enhancements

1. **JWT Authentication**: Replace session-based auth
2. **Rate Limiting**: API request throttling
3. **HTTPS Enforcement**: TLS/SSL in production
4. **Password Hashing**: Bcrypt implementation in users table
5. **MFA Support**: Schema supports `mfa_enabled`, `mfa_secret`

---

## Data Flow Diagrams

### Customer Walk-in Flow

```
┌─────────┐     ┌──────────┐     ┌────────────┐     ┌─────────────┐
│  Client │────►│  Barber  │────►│   Search   │────►│  New/Return │
│ Arrives │     │ Clocked  │     │   Client   │     │  Detection  │
└─────────┘     │   In     │     └────────────┘     └──────┬──────┘
                └──────────┘                               │
                                                           ▼
┌─────────┐     ┌──────────┐     ┌────────────┐     ┌─────────────┐
│ Payment │◄────│  Service │◄────│  Select    │◄────│   Create    │
│ & Tip   │     │ Complete │     │  Services  │     │   Session   │
└────┬────┘     └──────────┘     └────────────┘     └─────────────┘
     │
     ▼
┌─────────────────────────────────────────────────────────────────┐
│                    service_history (Persisted)                   │
└─────────────────────────────────────────────────────────────────┘
```

### Appointment Booking Flow

```
┌───────────┐     ┌────────────┐     ┌────────────┐     ┌───────────┐
│  Client   │────►│   Select   │────►│   Select   │────►│  Confirm  │
│  Portal   │     │   Store    │     │   Date/    │     │  Booking  │
└───────────┘     │   & Staff  │     │   Time     │     └─────┬─────┘
                  └────────────┘     └────────────┘           │
                                                              ▼
┌───────────┐     ┌────────────┐     ┌────────────┐     ┌───────────┐
│ Complete  │◄────│   Start    │◄────│  Check-In  │◄────│  Pending  │
│ Service   │     │   Service  │     │            │     │  Approval │
└───────────┘     └────────────┘     └────────────┘     └───────────┘
```

### Store Daily Operations Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        DAY START                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐   │
│   │    Open      │────►│   Record     │────►│   Accept     │   │
│   │    Store     │     │   Opening    │     │   Cash       │   │
│   │              │     │   Cash       │     │   Resp.      │   │
│   └──────────────┘     └──────────────┘     └──────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      DURING DAY                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐   │
│   │   Service    │────►│   Cash       │────►│   Cash       │   │
│   │   Sessions   │     │   Inflows    │     │   Outflows   │   │
│   └──────────────┘     └──────────────┘     └──────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        DAY END                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐   │
│   │   Calculate  │────►│   Count      │────►│   Accept     │   │
│   │   Expected   │     │   Actual     │     │   Close      │   │
│   │   Balance    │     │   Cash       │     │   Resp.      │   │
│   └──────────────┘     └──────────────┘     └──────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Appendix: Available Services (Default Catalog)

| ID | Service | Price (₹) | Duration (min) |
|----|---------|-----------|----------------|
| 1 | Hair Cut (Men) | 150 | 30 |
| 2 | Beard Trim & Shape | 80 | 20 |
| 3 | Hair Wash & Conditioning | 100 | 15 |
| 4 | Clean Shave | 60 | 25 |
| 5 | Hair Color | 500 | 60 |
| 6 | Facial | 300 | 30 |
| 7 | Head Massage | 100 | 15 |
| 8 | Hair Cut (Kids) | 100 | 20 |
| 9 | Threading | 30 | 10 |
| 10 | Hair Straightening | 1500 | 90 |

---

## Version History

| Version | Date | Description |
|---------|------|-------------|
| 1.0.0 | January 2026 | Initial architecture document |

---

*Document generated for SaloniG (SalonMate) Professional Barber Management System*
