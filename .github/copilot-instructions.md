# SaloniG (SalonMate) - AI Coding Instructions

## Architecture Overview

**Multi-store salon management system** with React 19 frontend + Express.js 5 backend + PostgreSQL.

```
Frontend (Vite :5000) → API Proxy → Backend (:3001) → PostgreSQL
```

- **Frontend**: Single-page React app in root (`App.tsx`, `components/`, `src/`)
- **Backend**: Express server in `server/index.ts` (2800+ lines, contains all API routes)
- **Shared Types**: `types.ts` at root defines all domain models (enums, interfaces)
- **AI Integration**: `services/geminiService.ts` for Google Gemini style recommendations

## Key Development Commands

```bash
npm run dev          # Start both frontend (:5000) + backend (:3001) concurrently
npm run server       # Backend only
npm run db:migrate   # Run database migrations from database/migrations/
npm run test         # Vitest tests
npm run test:coverage # Coverage report
```

## Project Conventions

### API Patterns (server/index.ts)

All endpoints follow this structure:
- Validation via Zod schemas in `server/schemas/*.schema.ts`
- Standardized responses via `server/utils/response.ts` helpers:
  ```typescript
  sendSuccess(res, data, message?, pagination?)
  sendCreated(res, data, message)
  sendError(res, statusCode, errorCode, message)
  sendNotFound(res, resource)
  ```
- Pagination via `server/utils/pagination.ts` (limit/offset with `parsePaginationParams`)

### Adding New API Endpoints

1. Create/update schema in `server/schemas/` using Zod
2. Add route in `server/index.ts` with `validate()` middleware
3. Use `sendSuccess`/`sendError` for consistent responses
4. UUID validation: use `isValidUUID()` helper before DB queries

Example:
```typescript
app.post('/api/resource', validate(createResourceSchema), async (req, res) => {
  // req.body is validated and typed
  sendCreated(res, result, 'Resource created');
});
```

### Frontend Component Patterns

- Components in `components/` at root level (not `src/components/`)
- State contexts in `src/contexts/` (Auth, Toast, AppState, Data)
- Custom hooks in `src/hooks/` (useApi, useDateNavigation, useRoleBasedFiltering)
- TailwindCSS via inline utility classes (no separate CSS files)
- Icons from `lucide-react`

### Type Definitions

All domain types in `types.ts`:
- Use enums for status fields: `BarberStatus`, `ServiceStatus`, `PaymentMethod`, `SessionType`
- Employment types: `EmploymentType`, `PayType`, `CommissionType`, `SkillLevel`, `StaffStatus`
- Keep interfaces matching database schema column naming conventions

### Backend Services (server/services/)

Domain logic separated into service classes:
- `CommissionService` - Tiered commission calculations, earnings summaries
- `NotificationService` - Email/SMS via MSG91
- `RecurringAppointmentService` - Recurring booking patterns
- `LocationTrackingService` - Employee geofencing and live location tracking

Services receive `Pool` instance via constructor injection.

## Location Tracking System

Employee location tracking with geofencing for shift management:

### Tracking Rules
- Employees tracked after clock-in during active shifts
- Pre-shift tracking (configurable, default 60 mins) for store opening duties
- Tracking stops on clock-out or store close
- Geofence radius configurable per store (default 100m with 20m buffer)

### Key Components
- **Backend**: `server/services/locationTrackingService.ts` - Haversine distance calculation, session management
- **Frontend Hook**: `src/hooks/useLocationTracking.ts` - Geolocation API integration
- **Owner Dashboard**: `components/LiveTrackingMap.tsx` - Live employee map (Owner role only)
- **Migration**: `database/migrations/008_employee_location_tracking.sql`

### API Endpoints (Location)
- `GET /api/location/tracking-eligibility/:staffId` - Check if employee should be tracked
- `POST /api/location/update/:staffId` - Log location update with geofence check
- `GET /api/location/live/:storeId` - Owner: Get live employee locations for store
- `GET /api/location/live-summary?storeIds=` - Owner: Multi-store tracking summary

### Database Migrations

SQL files in `database/migrations/` with numeric prefixes (003_, 004_, etc.).
Run with `npm run db:migrate`. Migrations track execution in `schema_migrations` table.

### Testing

- Vitest with React Testing Library
- Setup in `tests/setup.ts` (mocks for matchMedia, IntersectionObserver, fetch)
- API tests in `tests/api/`, component tests in `tests/components/`
- Path aliases: `@components`, `@utils`, `@services`

## Important Files

| Purpose | Location |
|---------|----------|
| All API routes | `server/index.ts` |
| Domain types | `types.ts` |
| Validation schemas | `server/schemas/*.schema.ts` |
| Main React app | `App.tsx` |
| Mock/seed data | `constants.ts` |
| DB table definitions | `attached_assets/*.txt` |

## Environment Variables

Required in `.env`:
- `DATABASE_URL` - PostgreSQL connection string
- `GEMINI_API_KEY` - Google AI API key (optional, graceful fallback)

## Multi-tenancy & Roles

- Users have roles: Owner, Manager, Barber (role-based view filtering)
- Stores are the primary organizational unit
- Staff assignments link employees to stores
- Sessions track which employee performed service at which store
