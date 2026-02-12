# SaloniG (SalonMate) — Complete Application Flows Reference

> Auto-generated from codebase analysis. Covers all 13 flow categories with entry points, API endpoints, DB tables, status transitions, and side effects.

---

## Table of Contents

1. [Authentication & Authorization](#1-authentication--authorization-flows)
2. [Store Operations](#2-store-operations-flows)
3. [Customer Entry](#3-customer-entry-flows)
4. [Appointment & Session](#4-appointment--session-flows)
5. [Cash & Payment Management](#5-cash--payment-management)
6. [Staff Management](#6-staff-management-flows)
7. [Rewards & Loyalty](#7-rewards--loyalty-flows)
8. [Notification](#8-notification-flows)
9. [Location Tracking](#9-location-tracking-flows)
10. [Product & Inventory](#10-product--inventory-flows)
11. [Reporting & Analytics](#11-reporting--analytics)
12. [Support & Knowledge Base](#12-support--knowledge-base)
13. [Services & Catalog Management](#13-services--catalog-management)

---

## 1. Authentication & Authorization Flows

### 1.1 Login (staff / manager / owner)

| Item | Detail |
|------|--------|
| **User Action** | User enters email + password on login form |
| **Frontend Component** | `components/LoginPage.tsx` → state in `App.tsx` (`appMode`, `authView`) |
| **API Endpoint** | `POST /api/auth/login` (rate-limited via `writeLimiter`, validated via `loginSchema`) |
| **DB Tables** | `users`, `staff`, `staff_store_assignments`, `stores` |
| **Backend Service** | `server/services/authService.ts` → `authenticateUser(email, password, ipAddress)` |
| **Status Transitions** | None (session established on success) |
| **Side Effects** | <ul><li>Role resolution from `user_type` + `designation` (Owner, Manager, ShopIncharge, Barber, Receptionist, SuperAdmin, Accountant)</li><li>Permissions computed: `canOpenStore`, `canCloseStore`, `canViewOpeningCash`, `canApproveAdvances`, `canViewAllStores`, `canConfirmClosing`</li><li>Auth state persisted via `AuthPersistence.save()` in localStorage</li><li>Business ID backfilled on `users` table if missing</li></ul> |

**Role Mapping Logic** (server/index.ts L675–L755):
- `user_type = 'owner'` → role=Owner, roles=[Owner, Manager, Barber], all perms true
- `user_type = 'superadmin'` → role=SuperAdmin
- `user_type = 'accountant'` → role=Accountant, canViewOpeningCash + canConfirmClosing
- `user_type = 'shop_incharge'` → role=ShopIncharge, roles=[ShopIncharge, Manager, Barber]
- Fallback: designation string matching (`manager`, `barber`, `stylist`, `receptionist`)

**Sequence:**
1. `LoginPage` collects email/password
2. `POST /api/auth/login` → `authService.authenticateUser()` checks bcrypt hash
3. If success → queries staff details (stores, designation, permissions)
4. Returns user data with computed role/permissions
5. Frontend: `setBarber({ isLoggedIn: true, currentUser: {...} })`, `setAppMode('staff')`
6. `AuthPersistence.save()` stores session in localStorage
7. Fetches stores/staff/cash/history data in parallel

### 1.2 Forgot Password / Reset Password

| Item | Detail |
|------|--------|
| **User Action** | Clicks "Forgot Password" link on login page |
| **Frontend Component** | `components/auth/ForgotPassword.tsx` → `components/auth/ResetPassword.tsx` |
| **API Endpoints** | `POST /api/auth/forgot-password` (validate `forgotPasswordSchema`), `POST /api/auth/reset-password` (validate `resetPasswordSchema`) |
| **DB Tables** | `users` (password_hash, reset_token, reset_token_expires) |
| **Side Effects** | Reset token generated and emailed. URL with `?reset-token=xxx` parsed on mount in `App.tsx` useEffect. |

**Sequence:**
1. User enters email → `POST /api/auth/forgot-password`
2. Server generates reset token, stores in `users.reset_token`, emails link
3. User clicks email link → `App.tsx` parses URL `reset-token` param
4. Sets `authView='reset-password'`, `appMode='staff'`
5. `ResetPassword` component collects new password
6. `POST /api/auth/reset-password` with token + new password
7. Server validates token, hashes new password, clears token

### 1.3 Signup / Tenant Onboarding

| Item | Detail |
|------|--------|
| **User Action** | New business owner clicks "Get Started" on landing page |
| **Frontend Component** | `components/onboarding/TenantOnboarding.tsx`, `components/PublicLandingPage.tsx` |
| **API Endpoints** | `POST /api/auth/register` (validate `registerSchema`), `POST /api/tenants` (validate `createTenantSchema`), `GET /api/pricing` |
| **DB Tables** | `users`, `businesses`, `stores`, `staff`, `staff_store_assignments` |
| **Backend Service** | `authService.registerBusinessOwner()` |
| **Status Transitions** | Business: `pending_approval` → (SuperAdmin approves) → `ACTIVE` |
| **Side Effects** | <ul><li>Creates business, default store, owner user, staff record, and store assignment in one transaction</li><li>Subscription plan set (BASIC/PRO/ENTERPRISE)</li><li>SuperAdmin approval required (`POST /api/tenants/:id/approve`)</li></ul> |

### 1.4 Passcode Setup & Login

| Item | Detail |
|------|--------|
| **User Action** | After first login, prompted to set up quick passcode (4-6 digit PIN) |
| **Frontend Components** | `components/auth/PasscodeSetup.tsx`, `components/auth/PasscodeLogin.tsx` |
| **API Endpoints** | `POST /api/auth/passcode/setup` → `POST /api/auth/passcode/verify` → `POST /api/auth/passcode/skip` → `GET /api/auth/passcode/status` → `PUT /api/auth/passcode` (change) → `DELETE /api/auth/passcode` (remove) |
| **DB Tables** | `user_passcodes` (user_id, passcode_hash, device_fingerprint) |
| **Backend Service** | `server/services/passcodeService.ts` |

**Sequence:**
1. After successful login, if no passcode exists → show `PasscodeSetup`
2. User chooses 4-6 digit PIN → `POST /api/auth/passcode/setup` with userId + passcode + deviceFingerprint
3. On subsequent visits: device fingerprint checked via `GET /api/auth/device/recognize`
4. If recognized & within 7 days → show `PasscodeLogin` directly
5. Passcode verified → `POST /api/auth/passcode/verify` → full user data returned
6. User can skip setup → `POST /api/auth/passcode/skip`

### 1.5 Trusted Devices

| Item | Detail |
|------|--------|
| **User Action** | View/manage trusted devices in security settings |
| **Frontend Component** | `components/auth/SecuritySettings.tsx` |
| **API Endpoints** | `GET /api/auth/device/check?fingerprint=&userId=` → `GET /api/auth/device/recognize?fingerprint=` → `GET /api/auth/devices?userId=` → `DELETE /api/auth/devices/:deviceId` |
| **DB Tables** | `trusted_devices` (device_id, user_id, fingerprint, device_name, last_used_at) |
| **Backend Service** | `server/services/deviceService.ts` |
| **Side Effects** | Device fingerprint generated via `src/utils/deviceFingerprint.ts`. 7-day expiry for passcode quick-login. |

### 1.6 Impersonation (SuperAdmin)

| Item | Detail |
|------|--------|
| **User Action** | SuperAdmin selects a tenant user to impersonate |
| **Frontend Component** | `components/SuperAdminDashboard.tsx`, `components/ImpersonationBanner.tsx` |
| **API Endpoints** | `POST /api/superadmin/impersonate` → `POST /api/superadmin/impersonate/end` → `GET /api/superadmin/impersonation-history` |
| **DB Tables** | `impersonation_sessions` (session_id, admin_user_id, target_user_id, mode, started_at, ended_at, actions_taken) |
| **Status Transitions** | Session: `active` → `ended` |
| **Side Effects** | <ul><li>Modes: `view_only` or `full_access`</li><li>All actions logged in impersonation_sessions</li><li>Frontend shows `ImpersonationBanner` with "End Impersonation" button</li><li>Original admin context preserved for session restoration</li></ul> |

### 1.7 Role-Based Access

| Item | Detail |
|------|--------|
| **Frontend Hook** | `src/hooks/useRoleBasedFiltering.ts` |
| **Context** | `src/contexts/AuthContext.tsx` → `useAuth()` provides `currentUser.role`, `activeRole`, `switchRole()` |
| **Roles** | `SuperAdmin`, `Owner`, `ShopIncharge`, `Manager`, `Accountant`, `Barber`, `Receptionist` |
| **View Filtering** | Navigation menu items and view permissions controlled in `App.tsx` based on `barber.currentUser?.role` and `barber.currentUser?.roles` |
| **Multi-role** | Owner gets `['Owner', 'Manager', 'Barber']`; can switch active role for different views |

---

## 2. Store Operations Flows

### 2.1 Store Open

| Item | Detail |
|------|--------|
| **User Action** | Manager/Owner opens store for the day, enters opening cash |
| **Frontend Components** | `components/StoreOpenDashboard.tsx`, `components/FirstArrivalStoreOpen.tsx` |
| **API Endpoints** | `POST /api/store-operations/open` → `GET /api/store-operations/status?businessId=` |
| **DB Tables** | `store_daily_operations` (store_id, operation_date, opened_at, opening_cash, opened_by, status) |
| **Status Transitions** | `store_daily_operations.status`: (none) → `opened` |
| **Side Effects** | <ul><li>Only one open per store per day enforced</li><li>Uses store timezone (`Asia/Kolkata` default)</li><li>If first arrival, `FirstArrivalStoreOpen` modal shown</li><li>`opening_responsibility_accepted = true` recorded</li></ul> |

### 2.2 Store Close

| Item | Detail |
|------|--------|
| **User Action** | Manager/Owner closes store, enters closing cash balance |
| **Frontend Components** | `components/StoreClosingConfirmation.tsx`, `components/StoreClosingBanner.tsx` |
| **API Endpoints** | `POST /api/store-operations/close` → `GET /api/store-operations/expected-balance/:storeId` → `GET /api/store-operations/clocked-in-staff/:storeId` → `POST /api/store-operations/force-clockout-all/:storeId` |
| **DB Tables** | `store_daily_operations` (closed_at, actual_closing_balance, expected_closing_balance, cash_variance, closed_by) |
| **Status Transitions** | `store_daily_operations.status`: `opened` → `closed` |
| **Side Effects** | <ul><li>Validates all staff clocked out before closing (unless `forceClose`)</li><li>Cash variance calculated: `actual - expected`</li><li>`StoreClosingBanner` appears 30 min before closing time</li><li>Auto-close via cron (`storeClosingService.processClosingReminders()` runs every minute)</li><li>Force clock-out all staff endpoint available</li></ul> |

**Auto-Close Cron Jobs** (server/index.ts bottom):
- Every minute: `storeClosingService.processClosingReminders()` — sends staff/owner reminders, auto-closes past-due stores
- Midnight: `storeClosingService.closePastUnclosedSessions()` + `closeOrphanedClockRecords()`

### 2.3 Clock-In / Clock-Out

| Item | Detail |
|------|--------|
| **User Action** | Staff clocks in at start of shift, clocks out at end |
| **Frontend Component** | `components/ClockPanel.tsx`, `components/ShiftSummaryModal.tsx` |
| **API Endpoints** | `POST /api/clock/in` → `POST /api/clock/out` → `GET /api/clock/status/:staffId` → `GET /api/clock/history/:staffId` → `POST /api/clock/break/start` → `POST /api/clock/break/end` → `POST /api/clock/switch-store` → `PATCH /api/clock/break` |
| **DB Tables** | `employee_clock_records` (clock_id, staff_id, store_id, current_working_store_id, clock_date, clock_in_time, clock_out_time, break_hours, break_start_time, actual_hours, status, clock_in_gps_*, clock_out_gps_*, clock_in_method, clock_out_method) |
| **Status Transitions** | `employee_clock_records.status`: → `clocked_in` → `on_break` → `clocked_in` → `clocked_out` |
| **Side Effects** | <ul><li>GPS coordinates captured at clock-in/out</li><li>Tracking session created (`employee_tracking_sessions`) for Live Map on clock-in</li><li>Tracking session ended on clock-out</li><li>48-hour window for active shift detection (handles overnight)</li><li>Break time tracked with start/end timestamps</li><li>`ShiftSummaryModal` shown after clock-out with hours, revenue, sessions</li></ul> |

### 2.4 Store Switch (Multi-Store)

| Item | Detail |
|------|--------|
| **User Action** | Employee switches working store during active shift |
| **API Endpoint** | `POST /api/clock/switch-store` → `GET /api/clock/switch-history/:staffId` |
| **DB Tables** | `employee_store_switches` (switch_id, clock_record_id, staff_id, from_store_id, to_store_id, switched_at, gps_*, is_within_geofence, distance_from_store_meters, switch_reason), `employee_clock_records.current_working_store_id` updated |
| **Validations** | <ul><li>Must have active clock-in</li><li>Must be assigned to target store (`staff_store_assignments`)</li><li>No active service session (must complete first)</li><li>Must be within target store's geofence (Haversine distance check)</li></ul> |
| **Side Effects** | Tracking session ended for old store, new one created for target store |

### 2.5 Store Operations History & Stats

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/StoreOperationsHistory.tsx` |
| **API Endpoints** | `GET /api/store-operations/history?businessId=&storeId=&startDate=&endDate=` → `GET /api/store-operations/stats?businessId=&storeId=` |
| **DB Tables** | `store_daily_operations` |

---

## 3. Customer Entry Flows

### 3.1 Kiosk Self-Registration (New Customer)

| Item | Detail |
|------|--------|
| **User Action** | Customer enters phone, name, place, DOB at kiosk tablet |
| **Frontend Component** | `components/CustomerKiosk.tsx` (set via `appMode='kiosk'`) |
| **API Endpoint** | `POST /api/kiosk/register` |
| **DB Tables** | `client_profiles` (client_phone, client_name, customer_code, business_id, registration_source, loyalty_points, total_visits), `kiosk_registrations`, `loyalty_transactions` (for first-visit bonus) |
| **Side Effects** | <ul><li>Generates unique 6-char alphanumeric `customer_code`</li><li>Awards first-visit loyalty bonus if loyalty enabled (`loyalty_settings.first_visit_bonus`)</li><li>Logs registration in `kiosk_registrations` table</li><li>Checks store is open before allowing registration</li></ul> |

### 3.2 Kiosk Check-In (Existing Customer)

| Item | Detail |
|------|--------|
| **User Action** | Existing customer checks in at kiosk, selects services |
| **Frontend Component** | `components/CustomerKiosk.tsx` |
| **API Endpoint** | `POST /api/kiosk/checkin` |
| **DB Tables** | `appointments` (created with status `checked_in`, booking_source `kiosk`) |
| **Status** | Appointment created directly as `checked_in` + `confirmed` |
| **Side Effects** | <ul><li>Checks store is open</li><li>Creates appointment with `KIOSK` prefix number</li><li>Customer appears in bookings/waiting queue for staff</li></ul> |

### 3.3 Online Booking Portal

| Item | Detail |
|------|--------|
| **User Action** | Customer books appointment via public-facing client portal |
| **Frontend Component** | `components/ClientPortal.tsx` (set via `appMode='client'`, `selectedLandingStore`) |
| **API Endpoints** | `GET /api/stores/:storeId/services` → `GET /api/staff/availability?storeId=&date=` → `POST /api/appointments` |
| **DB Tables** | `appointments` (booking_source: `online_website`) |
| **Flow** | Customer selects store → browses services → picks date/time/staff → submits booking |

### 3.4 Walk-In Registration

| Item | Detail |
|------|--------|
| **User Action** | Staff registers walk-in customer via search/create flow |
| **Frontend Component** | `components/ClientSearch.tsx` |
| **API Endpoints** | `GET /api/customers/lookup?phone=&name=&businessId=` → `POST /api/clients` (create new) → `GET /api/clients/:phone` (existing) |
| **DB Tables** | `client_profiles` |
| **Session Type** | `SessionType.WALK_IN` |

### 3.5 Client Search / Lookup

| Item | Detail |
|------|--------|
| **User Action** | Staff searches for customer by phone, name, or customer code |
| **Frontend Component** | `components/ClientSearch.tsx`, `components/clients/` directory |
| **API Endpoints** | `GET /api/customers/lookup?phone=&name=&businessId=` → `GET /api/customers/code/:code?businessId=` → `GET /api/clients?businessId=&search=` → `GET /api/clients/:phone` |
| **DB Tables** | `client_profiles`, `service_history` (for visit stats) |
| **Side Effects** | Returns loyalty points, visit history, preferences, preferred staff |

---

## 4. Appointment & Session Flows

### 4.1 Online Appointment Creation

| Item | Detail |
|------|--------|
| **User Action** | Customer/staff creates new appointment |
| **Frontend Components** | `components/AppointmentsDashboard.tsx`, `components/ClientPortal.tsx` |
| **API Endpoint** | `POST /api/appointments` |
| **DB Tables** | `appointments` (appointment_id, business_id, store_id, customer_name, customer_phone, preferred_staff_id, assigned_staff_id, booking_source, appointment_date, appointment_start_time, appointment_end_time, total_duration_minutes, estimated_amount, services JSONB, status, confirmation_status) |
| **Status Transitions** | → `pending` (default) OR → `confirmed` (if `autoConfirm=true`) |
| **Booking Sources** | `online_website`, `kiosk`, `phone`, `walk_in` |

### 4.2 Appointment Confirmation & Staff Assignment

| Item | Detail |
|------|--------|
| **User Action** | Manager confirms pending appointment and assigns staff |
| **Frontend Component** | `components/AppointmentsDashboard.tsx` |
| **API Endpoints** | `PATCH /api/appointments/:id/status` (status=`confirmed`) → `PATCH /api/appointments/:id/assign` (assignedStaffId) |
| **DB Tables** | `appointments` (assigned_staff_id, confirmed_at, confirmation_status) |
| **Status Transitions** | `pending` → `confirmed` |
| **Side Effects** | `confirmed_at = CURRENT_TIMESTAMP`, `confirmation_status = 'confirmed'` |

### 4.3 Customer Check-In

| Item | Detail |
|------|--------|
| **User Action** | Customer arrives, staff marks as checked in |
| **API Endpoint** | `PATCH /api/appointments/:id/status` (status=`checked_in`) |
| **Status Transitions** | `confirmed` → `checked_in` |
| **Side Effects** | Customer appears in active waiting queue |

### 4.4 Start Service (in_progress)

| Item | Detail |
|------|--------|
| **User Action** | Staff begins service, active session created |
| **Frontend Component** | `components/ActiveSessionView.tsx` |
| **API Endpoints** | `POST /api/active-session` → `PATCH /api/appointments/:id/status` (status=`in_progress`) |
| **DB Tables** | `active_sessions` (session_id, staff_id, client_phone, client_name, store_id, services JSONB, start_time, appointment_id), `appointments` |
| **Status Transitions** | Appointment: `checked_in` → `in_progress`; SessionService status: `PENDING` → `IN_PROGRESS` |
| **Side Effects** | <ul><li>Active session persisted to server + localStorage (`SessionPersistence`)</li><li>Session linkable to appointment via `appointment_id`</li></ul> |

### 4.5 Active Session Management

| Item | Detail |
|------|--------|
| **User Action** | Staff manages services during active session |
| **Frontend Component** | `components/ActiveSessionView.tsx` |
| **API Endpoints** | `GET /api/active-session/:staffId` → `POST /api/active-session` (upsert) → `DELETE /api/active-session/:staffId` |
| **DB Tables** | `active_sessions` |
| **Service Status** | Individual services within session: `PENDING` → `IN_PROGRESS` → `COMPLETED` |
| **Side Effects** | Session auto-syncs between localStorage and server (offline-first with `SessionPersistence`) |

### 4.6 Service Completion & Billing

| Item | Detail |
|------|--------|
| **User Action** | Staff completes all services, selects payment method, finalizes bill |
| **Frontend Component** | `components/ActiveSessionView.tsx`, `components/ReceiptModal.tsx` |
| **API Endpoints** | `POST /api/service-history` (save completed session) → `POST /api/service-history/:id/apply-discount` → `PATCH /api/appointments/:id/status` (status=`completed`) → `POST /api/receipts` → `POST /api/loyalty/:phone/earn` (award points) |
| **DB Tables** | `service_history` (session_id, client_phone, employee_id, store_id, services JSONB, total_amount, tip_amount, payment_method, split_payments, session_type, completed_at), `receipts`, `loyalty_transactions`, `client_profiles` |
| **Status Transitions** | Appointment: `in_progress` → `completed`; `ServiceStatus.COMPLETED` |
| **Payment Methods** | `CASH`, `ONLINE`, `UPI`, `NO_SHOW` (enum `PaymentMethod`). Split payments via `splitPayments: Partial<Record<PaymentMethod, number>>` |
| **Side Effects** | <ul><li>Active session deleted from `active_sessions`</li><li>Session saved to `service_history`</li><li>Loyalty points earned (if enabled)</li><li>Receipt generated</li><li>Commission entry may be created</li><li>Client profile updated (total_visits, total_spent, last_visit_date)</li></ul> |

### 4.7 No-Show Handling

| Item | Detail |
|------|--------|
| **User Action** | Staff marks appointment as no-show |
| **API Endpoints** | `PATCH /api/appointments/:id/status` (status=`no_show`) → `POST /api/notifications/appointment/:appointmentId/noshow` |
| **Status Transitions** | `confirmed` / `checked_in` → `no_show` |
| **Side Effects** | No-show follow-up notification sent to customer (if enabled in business settings) |

### 4.8 Left Without Service

| Item | Detail |
|------|--------|
| **User Action** | Customer left without receiving service |
| **API Endpoint** | `PATCH /api/appointments/:id/status` (status=`cancelled`, cancellationReason=`left_without_service`) |
| **DB Tables** | `appointments`, `audit_logs` |
| **Side Effects** | Audit log entry created with `action_type = 'left_without_service'` |

### 4.9 Recurring Appointments

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/AppointmentsDashboard.tsx` |
| **API Endpoints** | `POST /api/appointments/recurring` → `GET /api/appointments/recurring` → `GET /api/appointments/recurring/:seriesId` → `PUT /api/appointments/recurring/:seriesId` → `DELETE /api/appointments/recurring/:seriesId` → `POST /api/appointments/recurring/:seriesId/generate` → `POST /api/appointments/recurring/:seriesId/exceptions` → `PATCH /api/appointments/:appointmentId/skip` → `POST /api/appointments/check-conflicts` → `POST /api/appointments/recurring/preview-dates` → `POST /api/appointments/recurring/process-auto-creation` |
| **DB Tables** | `recurring_appointment_series`, `recurring_exceptions`, `appointments` (linked via series_id) |
| **Backend Service** | `server/services/recurringAppointmentService.ts` |
| **Side Effects** | <ul><li>Auto-creation processed periodically</li><li>Exceptions can skip/reschedule individual occurrences</li><li>Conflict checking for staff availability</li></ul> |

---

## 5. Cash & Payment Management

### 5.1 Payment Processing

| Item | Detail |
|------|--------|
| **User Action** | Staff selects payment method during billing |
| **Frontend Component** | `components/ActiveSessionView.tsx` (payment modal within) |
| **Supported Methods** | `CASH`, `ONLINE` (card), `UPI`, `NO_SHOW` — plus split payments across multiple methods |
| **DB Tables** | `service_history` (payment_method, split_payments JSONB, total_amount, tip_amount) |
| **Type Definition** | `PaymentMethod` enum, `ActiveSession.splitPayments: Partial<Record<PaymentMethod, number>>` |

### 5.2 Cash Register (Galla) Management

| Item | Detail |
|------|--------|
| **User Action** | View daily cash summary for store |
| **Frontend Component** | `components/CashManagement.tsx` |
| **API Endpoints** | `GET /api/galla/daily?storeId=&date=&businessId=` → `GET /api/store-operations/expected-balance/:storeId` → `PATCH /api/store-operations/update-cash` |
| **DB Tables** | `store_daily_operations` (opening_cash, actual_closing_balance, expected_closing_balance, cash_variance), `cash_ops`, `cash_requests`, `service_history` |
| **Side Effects** | Expected balance calculated from: opening_cash + cash payments - cash expenses - approved cash requests |

### 5.3 Cash Requests (Employee Advances)

| Item | Detail |
|------|--------|
| **User Action** | Employee requests cash advance; Manager approves/rejects |
| **Frontend Component** | `components/CashManagement.tsx` |
| **API Endpoints** | `POST /api/cash-requests` → `GET /api/cash-requests?businessId=&storeId=` → `PUT /api/cash-requests/:id` |
| **DB Tables** | `cash_requests` (requester_id, requester_name, store_id, amount, reason, status, processed_by, processed_at) |
| **Status Transitions** | `PENDING` → `APPROVED` / `REJECTED` |
| **Side Effects** | Approved advances deducted from expected closing balance |

### 5.4 Cash Operations (IN/OUT)

| Item | Detail |
|------|--------|
| **User Action** | Record cash in (deposit) or cash out (expense) |
| **API Endpoints** | `POST /api/cash-ops` → `GET /api/cash-ops?businessId=&storeId=` |
| **DB Tables** | `cash_ops` (type: `IN`/`OUT`, amount, category, description, store_id, performed_by) |

### 5.5 Cash Variance Tracking

| Item | Detail |
|------|--------|
| **Trigger** | Store closing flow |
| **DB Column** | `store_daily_operations.cash_variance` (actual_closing_balance - expected_closing_balance) |
| **Migration** | `020_cash_variance_column.sql` |

### 5.6 Bill Locking/Unlocking

| Item | Detail |
|------|--------|
| **Migration** | `030_bill_locking.sql` |
| **DB Table**: | `service_history` (is_locked, locked_by, locked_at) |
| **Purpose** | Prevents editing of completed bills after a certain period |

### 5.7 Receipt Generation

| Item | Detail |
|------|--------|
| **User Action** | Generate/print/download receipt after service completion |
| **Frontend Component** | `components/ReceiptModal.tsx` |
| **API Endpoints** | `POST /api/receipts` → `GET /api/receipts/:receiptId` → `GET /api/receipts/appointment/:appointmentId` → `GET /api/receipts/store/:storeId` → `PATCH /api/receipts/:receiptId` (mark printed/downloaded) |
| **DB Tables** | `receipts` (receipt_id, appointment_id, store_id, customer_name, receipt_number, amount, payment_method, rewards_points, services JSONB, is_printed, printed_at, is_downloaded, downloaded_at) |

---

## 6. Staff Management Flows

### 6.1 Staff Invitation & Onboarding

| Item | Detail |
|------|--------|
| **User Action** | Owner/Manager sends email invitation to new staff |
| **Frontend Component** | `components/StaffManagement.tsx`, `components/auth/AcceptInvite.tsx` |
| **API Endpoints** | `POST /api/staff/invite` (validate `staffInviteSchema`) → `GET /api/staff/invite/:token` → `POST /api/staff/accept-invite` (validate `acceptInviteSchema`) → `GET /api/staff/invitations` → `DELETE /api/staff/invitations/:id` → `POST /api/staff/invitations/:id/resend` |
| **DB Tables** | `staff_invitations` (token, email, role, store_id, invited_by, status, expires_at), `users`, `staff` |
| **Status Transitions** | Invitation: `pending` → `accepted` / `expired` |
| **Side Effects** | <ul><li>Invitation email sent with link containing `?invite-token=xxx`</li><li>On acceptance: user account created, staff record created, store assignment created</li><li>Token validated and expiry checked</li></ul> |

### 6.2 Staff CRUD & Store Assignment

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/StaffManagement.tsx` |
| **API Endpoints** | `POST /api/staff` → `GET /api/staff?businessId=` → `GET /api/staff/:id` → `PUT /api/staff/:id` → `DELETE /api/staff/:id` → `PUT /api/staff/:id/store-assignment` → `GET /api/stores/:storeId/staff` |
| **DB Tables** | `staff` (staff_id, user_id, business_id, employee_code, first_name, last_name, full_name, designation, department, employment_type, hire_date, skill_level, pay_type, base_salary, commission_enabled, commission_percentage, commission_type, status, photo_url, can_open_store, can_close_store), `staff_store_assignments` (staff_id, store_id, assignment_type: primary/secondary/floating/temporary, status, effective_from, effective_to) |
| **Staff Status** | `active`, `inactive`, `on_leave`, `suspended`, `terminated`, `probation` |

### 6.3 Shift Management

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/shifts?storeId=&startDate=&endDate=` → `POST /api/shifts` → `PUT /api/shifts/:shiftId` → `DELETE /api/shifts/:shiftId` → `GET /api/shifts/weekly/:storeId?weekStart=` |
| **DB Tables** | `staff_shifts` (shift_id, staff_id, store_id, shift_date, start_time, end_time, break_minutes, status, is_opening_shift, is_closing_shift, position_type, actual_start_time, actual_end_time) |
| **Shift Swaps** | `GET /api/shift-swaps` → `POST /api/shift-swaps` → `PUT /api/shift-swaps/:swapId` |
| **DB Tables (swaps)** | `shift_swap_requests` (swap_id, original_shift_id, requesting_staff_id, swap_type, target_staff_id, status, reason, responded_by, approved_by) |
| **Coverage** | `GET /api/coverage/:storeId?date=` — checks min/ideal staff requirements from `coverage_requirements` table |

### 6.4 Leave Management

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/leaves?storeId=&staffId=&status=` → `POST /api/leaves` → `PUT /api/leaves/:leaveId/status` → `GET /api/leaves/balances/:staffId?year=` |
| **DB Tables** | `leave_requests` (leave_id, staff_id, store_id, leave_type, start_date, end_date, half_day_start, half_day_end, total_days, reason, status, reviewed_by, review_notes), `leave_balances` (staff_id, year, leave_type, allocated_days, used_days, pending_days, remaining_days) |
| **Status Transitions** | `pending` → `approved` / `rejected` / `cancelled` |

### 6.5 Commission Calculation

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/EarningsDashboard.tsx` |
| **API Endpoints** | `GET /api/commissions?businessId=&staffId=` → `POST /api/commissions/calculate` → `POST /api/commissions` → `PATCH /api/commissions/:id/status` → `GET /api/commissions/staff/:staffId/earnings` → `GET /api/commissions/staff/:staffId/earnings-by-store` |
| **Commission Rules** | `GET /api/commissions/rules` → `POST /api/commissions/rules` → `PUT /api/commissions/rules/:id` → `DELETE /api/commissions/rules/:id` |
| **Payouts** | `GET /api/commissions/payouts` → `POST /api/commissions/payouts` → `PATCH /api/commissions/payouts/:id/process` |
| **DB Tables** | `commission_entries` (staff_id, service_history_id, service_amount, commission_rate, commission_amount, commission_type, status), `commission_rules` (business_id, rule_type, service_category, min_amount, max_amount, rate, is_tiered), `commission_payouts` (staff_id, payout_amount, period_start, period_end, status) |
| **Backend Service** | `server/services/commissionService.ts` |
| **Commission Types** | `flat_per_service`, `percentage_of_service`, `tiered`, `hybrid` |

### 6.6 Employee Advances

| Item | Detail |
|------|--------|
| **DB Fields** | `staff.advance_balance`, `staff.commission_pending`, `staff.tips_pending`, `staff.net_balance`, `staff.cash_advance_limit` |
| **Managed via** | Cash request system (see 5.3) |

---

## 7. Rewards & Loyalty Flows

### 7.1 Loyalty Points Earning

| Item | Detail |
|------|--------|
| **Trigger** | After service completion (billing) |
| **API Endpoint** | `POST /api/loyalty/:phone/earn` |
| **DB Tables** | `client_profiles` (loyalty_points, lifetime_points, total_spent, total_visits), `loyalty_transactions` (transaction_type: `earn`, points, balance_after, bill_amount, reference_type) |
| **Earn Modes** | `per_visit` (fixed points per visit) OR `per_rupee` (points_per_rupee * bill_amount) |
| **Settings** | From `loyalty_settings` table: `points_per_rupee`, `points_per_visit`, `earn_mode`, `require_min_bill_for_earn`, `points_expiry_days` |

### 7.2 Loyalty Points Redemption

| Item | Detail |
|------|--------|
| **User Action** | Customer redeems points for bill discount |
| **API Endpoint** | `POST /api/loyalty/:phone/redeem` |
| **DB Tables** | `client_profiles`, `loyalty_transactions` (transaction_type: `redeem`, negative points) |
| **Validations** | <ul><li>Minimum points required (`min_redemption_points`)</li><li>Max percentage of bill (`max_redemption_percentage`)</li><li>Sufficient balance check</li></ul> |
| **Calculation** | `discount = actualPoints * redemption_value` |

### 7.3 Loyalty Settings Configuration

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/RewardsSettings.tsx` |
| **API Endpoints** | `GET /api/settings/loyalty` → `PUT /api/settings/loyalty` |
| **DB Tables** | `loyalty_settings` (business_id, is_enabled, points_per_rupee, points_per_visit, earn_mode, first_visit_bonus, redemption_value, min_redemption_points, max_redemption_percentage, points_expiry_days) |

### 7.4 Loyalty Balance & History

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/loyalty/:phone/balance?businessId=` → `GET /api/loyalty/:phone/history?businessId=` |
| **Returns** | currentPoints, lifetimePoints, pointValue, minRedemption, redeemableValue |

### 7.5 Birthday Wishes & Reminders

| Item | Detail |
|------|--------|
| **Backend Service** | `server/services/loyaltyReminderService.ts` |
| **Cron** | Daily at 10 AM: `loyaltyReminderService.processRecurringReminders()` |
| **DB Tables** | `client_profiles` (date_of_birth), `loyalty_transactions` |
| **Side Effects** | Sends birthday/anniversary reminders to eligible customers |

---

## 8. Notification Flows

### 8.1 Architecture

| Item | Detail |
|------|--------|
| **Backend Service** | `server/services/notificationService.ts` |
| **SMS Provider** | `server/services/msg91Service.ts` (MSG91 API) |
| **Email Provider** | `server/services/emailService.ts` |
| **Frontend Component** | `components/NotificationSettings.tsx` |

### 8.2 Appointment Confirmations

| Item | Detail |
|------|--------|
| **Trigger** | Appointment confirmed |
| **API Endpoint** | `POST /api/notifications/appointment/:appointmentId/confirm` |
| **DB Tables** | `notification_logs`, `notification_templates` |
| **Channels** | SMS + Email (per business settings) |

### 8.3 Reminders (1-day, 1-hour)

| Item | Detail |
|------|--------|
| **Trigger** | Scheduled via `POST /api/notifications/schedule` |
| **Processing** | Cron (every minute): `notificationService.processScheduledNotifications()` |
| **DB Tables** | `scheduled_notifications` (entity_type, entity_id, template_code, scheduled_for, status), `notification_logs` |
| **Settings** | `business_notification_settings`: `customer_reminder_1day`, `customer_reminder_1hour`, `reminder_1day_time`, `reminder_1hour_enabled_hours` |

### 8.4 No-Show Follow-ups

| Item | Detail |
|------|--------|
| **API Endpoint** | `POST /api/notifications/appointment/:appointmentId/noshow` |
| **Settings** | `customer_noshow_followup` toggle in business notification settings |

### 8.5 Store Closing Reminders

| Item | Detail |
|------|--------|
| **Backend Service** | `server/services/storeClosingService.ts` |
| **Cron** | Every minute — sends reminders to staff/owner before store closing time |
| **Types** | Staff reminder (30 min before), Owner reminder (at closing time), Auto-close (after grace period) |

### 8.6 Notification Endpoints Summary

| Endpoint | Purpose |
|----------|---------|
| `POST /api/notifications/send` | Send immediate notification |
| `POST /api/notifications/test` | Send test notification |
| `POST /api/notifications/schedule` | Schedule future notification |
| `DELETE /api/notifications/scheduled/:entityType/:entityId` | Cancel scheduled notification |
| `GET /api/notifications/logs` | View notification history |
| `GET /api/notifications/logs/:entityType/:entityId` | Entity-specific logs |
| `GET /api/notifications/templates` | List templates |
| `POST /api/notifications/templates` | Create template |
| `PUT /api/notifications/templates/:id` | Update template |
| `DELETE /api/notifications/templates/:id` | Delete template |
| `GET /api/notifications/preferences/:entityType/:entityId` | Get preferences |
| `PUT /api/notifications/preferences` | Update preferences |
| `POST /api/notifications/process-scheduled` | Manual trigger for processing |

### 8.7 Business Notification Settings

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/settings/notifications` → `PUT /api/settings/notifications` → `PATCH /api/settings/notifications/toggle/:setting` |
| **DB Tables** | `business_notification_settings` (notifications_enabled, customer_sms_enabled, customer_email_enabled, customer_appointment_confirmation, customer_reminder_1day, customer_reminder_1hour, customer_noshow_followup, customer_promotional, staff_sms_enabled, staff_email_enabled, quiet_hours_enabled, quiet_hours_start, quiet_hours_end, max_sms_per_customer_day) |

---

## 9. Location Tracking Flows

### 9.1 Employee Location Tracking

| Item | Detail |
|------|--------|
| **Frontend Hook** | `src/hooks/useLocationTracking.ts` |
| **Backend Service** | `server/services/locationTrackingService.ts` |
| **API Endpoints** | `GET /api/location/tracking-eligibility/:staffId` → `POST /api/location/session/start/:staffId` → `POST /api/location/session/end/:staffId` → `POST /api/location/update/:staffId` → `GET /api/location/session/:staffId` → `GET /api/location/history/:staffId` |
| **DB Tables** | `employee_tracking_sessions` (session_id, staff_id, store_id, clock_record_id, status, tracking_reason, started_at, ended_at), `employee_location_logs` (staff_id, latitude, longitude, accuracy, altitude, heading, speed, device_id, battery_level, is_mock_location) |
| **Tracking Reasons** | `clock_in`, `store_opening_duty`, `manual`, `store_switch` |
| **Session Status** | `active` → `paused` → `ended` |

### 9.2 Geofencing

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/GeofenceExitPrompt.tsx` (uses `useGeofenceExitMonitor`) |
| **API Endpoint** | `POST /api/location/geofence-check` |
| **Backend** | Haversine distance calculation in `locationTrackingService.ts` |
| **Config** | Per-store: `geofence_radius_meters` (default 100m), `geofence_buffer_meters` (20m) |
| **Side Effects** | <ul><li>When employee exits geofence → `GeofenceExitPrompt` shown</li><li>Options: Take Break or Dismiss</li><li>If dismissed → tracking anomaly logged</li></ul> |

### 9.3 Geofence Violations

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/location/violations/:staffId` → `PATCH /api/location/violations/:violationId/acknowledge` |
| **DB Tables** | `geofence_violations` (violation_id, staff_id, store_id, started_at, ended_at, exit_distance_meters, status: active/resolved/excused, acknowledged, explanation) |

### 9.4 Pre-Shift Tracking

| Item | Detail |
|------|--------|
| **Purpose** | Track employees assigned to store opening duty before shift starts |
| **API Endpoints** | `POST /api/location/store-opening-duty` → `GET /api/location/store-opening-duties/:storeId` → `DELETE /api/location/store-opening-duty/:dutyId` |
| **DB Tables** | `store_opening_duties` (duty_id, staff_id, store_id, day_of_week, pre_shift_tracking_minutes, effective_from, is_active) |
| **Config** | `preShiftTrackingMinutes` — configurable per duty (default 60 min) |

### 9.5 Live Tracking Map (Owner)

| Item | Detail |
|------|--------|
| **User Action** | Owner views real-time employee locations on map |
| **Frontend Component** | `components/LiveTrackingMap.tsx` |
| **API Endpoints** | `GET /api/location/live/:storeId` → `GET /api/location/live-summary?storeIds=` |
| **Side Effects** | Polls live data; shows employee positions, geofence circles, connection status |

### 9.6 Tracking Anomalies

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/TrackingAnomalies.tsx` |
| **API Endpoints** | `POST /api/tracking/anomaly` → `GET /api/tracking/anomalies/:storeId` → `GET /api/tracking/anomalies/employee/:staffId` → `PATCH /api/tracking/anomaly/:anomalyId` |
| **DB Tables** | `tracking_anomalies` (anomaly_id, staff_id, store_id, anomaly_type, latitude, longitude, distance_from_store_meters, break_offered, break_declined, employee_response, severity: low/medium/high, status: active/resolved, reviewed, review_notes, action_taken) |
| **Severity Rules** | >500m = high, >200m = medium, else low |

### 9.7 Tracking Configuration

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/location/config/:storeId` → `PUT /api/location/config/:storeId` → `GET /api/settings/system/tracking` → `PUT /api/settings/system/tracking` |
| **Config Fields** | `geofence_radius_meters`, `geofence_buffer_meters`, `location_update_interval_seconds`, `pre_shift_tracking_enabled`, `pre_shift_tracking_minutes`, `stop_tracking_on_clock_out`, `stop_tracking_on_store_close`, `grace_period_after_shift_minutes`, `notify_on_geofence_exit`, `violation_threshold_minutes` |

---

## 10. Product & Inventory Flows

### 10.1 Product Management (CRUD)

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/ProductInventory.tsx` |
| **API Endpoints** | `GET /api/products?businessId=&category=&search=&storeId=` → `POST /api/products` → `PUT /api/products/:productId` → `DELETE /api/products/:productId` (soft delete) → `GET /api/products/categories?businessId=` |
| **DB Tables** | `products` (product_id, business_id, name, description, category, brand, sku, unit, mrp, selling_price, cost_price, hsn_code, gst_rate, barcode, image_url, is_active, is_deleted, display_order) |
| **Migration** | `032_product_inventory.sql`, `033_product_seed_data.sql` |

### 10.2 Inventory & Stock Levels

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/inventory?businessId=&storeId=&lowStockOnly=` → `POST /api/inventory/adjust` |
| **DB Tables** | `product_inventory` (inventory_id, product_id, store_id, current_stock, reorder_level, max_stock_level, last_restocked_at, last_sold_at) |
| **Side Effects** | Adjustment logs movement in `stock_movements` table |

### 10.3 Stock Movements

| Item | Detail |
|------|--------|
| **DB Tables** | `stock_movements` (movement_id, product_id, store_id, business_id, movement_type: `adjustment`/`sale`/`purchase`/`transfer`, quantity, stock_before, stock_after, notes, created_by) |
| **Auto-triggered** | Sale trigger decrements stock via `product_sale_items` insertion |

### 10.4 Store-Level Products & Stock Updates

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/stores/:storeId/products` → `PUT /api/stores/:storeId/products/:productId/stock` |
| **Purpose** | Per-store inventory view and quick stock adjustment |

### 10.5 Low Stock Alerts

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/inventory/low-stock?businessId=&storeId=&acknowledged=` |
| **DB Tables** | `low_stock_alerts` (alert_id, product_id, store_id, business_id, current_stock, reorder_level, alert_type, is_acknowledged, resolved_at) |

### 10.6 Product Sales

| Item | Detail |
|------|--------|
| **API Endpoints** | `POST /api/product-sales` → `GET /api/product-sales?businessId=&storeId=` |
| **DB Tables** | `product_sales` (sale_id, business_id, store_id, sale_number, customer_name, subtotal, discount_amount, tax_amount, total_amount, payment_method, split_payments, linked_session_id, sold_by), `product_sale_items` (sale_id, product_id, quantity, unit_price, discount, tax_rate, total_amount) |

---

## 11. Reporting & Analytics

### 11.1 Dashboard KPIs

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/reporting/` directory |
| **API Endpoint** | `GET /api/analytics/kpis?storeId=&storeIds=&startDate=&endDate=&compareWith=` |
| **Metrics** | Revenue (with period comparison), Sessions count, Avg ticket, Unique clients, New clients, Tips, Walk-in vs Online breakdown |
| **DB Tables** | `service_history` (aggregated) |
| **Period Comparison** | Automatic previous-period calculation for % change |

### 11.2 Staff Performance Comparison

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/staff-comparison?storeId=&storeIds=&startDate=&endDate=` |
| **Returns** | Per-staff: totalSessions, totalRevenue, totalTips, avgTicket, uniqueClients, rank |

### 11.3 Individual Staff Deep Dive

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/staff/:staffId?startDate=&endDate=&storeId=` |
| **Returns** | Summary stats, daily breakdown (date/sessions/revenue/tips), top 10 services |

### 11.4 Customer Retention Analytics

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/retention?storeId=&storeIds=&startDate=&endDate=` |
| **Metrics** | Total clients, new vs returning, retention rate, churn rate, avg visits per client, avg revenue per client |
| **Lookback** | 60-day lookback for previous-period client identification |

### 11.5 Service Trends

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/services-trend?storeId=&storeIds=&startDate=&endDate=&limit=` |
| **Returns** | Per-service: count, revenue, previousCount, trendDirection (up/down/stable), trendPercent |

### 11.6 Revenue Forecast

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/forecast?storeId=&storeIds=&days=` |
| **Method** | Simple linear regression on last 30 days |
| **Returns** | Historical data (14 days), forecast (configurable days), trend, avgDailyRevenue, dailyGrowthRate, projectedWeeklyRevenue, confidence scores |
| **Minimum Data** | Requires 7+ days of data |

### 11.7 Peak Hours Heatmap

| Item | Detail |
|------|--------|
| **API Endpoint** | `GET /api/analytics/peak-hours?storeId=&storeIds=&startDate=&endDate=` |
| **Returns** | 7×24 heatmap grid (day_of_week × hour) with session counts + revenue, top 5 peak hours |

### 11.8 Daily Store/Staff Stats

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/store-operations/stats?businessId=&storeId=` → `GET /api/attendance?businessId=&storeId=&date=` |
| **DB Tables** | `service_history`, `employee_clock_records` |

### 11.9 Multi-Store Support

All analytics endpoints support `storeIds` (comma-separated) for cross-store owner dashboards.

---

## 12. Support & Knowledge Base

### 12.1 Support Ticket Creation

| Item | Detail |
|------|--------|
| **User Action** | User submits support ticket from settings |
| **Frontend Component** | `components/SupportSettings.tsx` |
| **API Endpoint** | `POST /api/support/tickets` |
| **DB Tables** | `support_tickets` (ticket_id, business_id, user_id, subject, description, category, priority, status, assigned_to, resolution_notes), `ticket_replies`, `ticket_attachments` |
| **Status** | `open` → `in_progress` → `resolved` / `closed` |

### 12.2 Ticket Lifecycle

| Item | Detail |
|------|--------|
| **User Endpoints** | `GET /api/support/tickets?businessId=` → `GET /api/support/tickets/:ticketId` → `POST /api/support/tickets/:ticketId/replies` → `PATCH /api/support/tickets/:ticketId` → `POST /api/support/tickets/:ticketId/attachments` |
| **SuperAdmin Endpoints** | `GET /api/superadmin/tickets` → `GET /api/superadmin/tickets/stats` → `GET /api/superadmin/tickets/:ticketId` → `POST /api/superadmin/tickets/:ticketId/replies` → `PATCH /api/superadmin/tickets/:ticketId` → `GET /api/superadmin/tickets/:ticketId/activity` |
| **Attachments** | Up to 5 files per upload via `multer` (`uploadDocument.array('files', 5)`) |
| **Migrations** | `044_support_tickets.sql`, `045_ticket_enhancements.sql` |

### 12.3 Knowledge Base Articles

| Item | Detail |
|------|--------|
| **User Action** | Browse help center articles |
| **Frontend Component** | `components/HelpCenter.tsx` |
| **Public Endpoints** | `GET /api/kb/categories` → `GET /api/kb/categories/:slug` → `GET /api/kb/folders/:slug` → `GET /api/kb/articles/:slug` → `GET /api/kb/search?q=` → `GET /api/kb/popular` → `POST /api/kb/articles/:articleId/feedback` |
| **Admin Endpoints** | `GET /api/superadmin/kb/articles` → `POST /api/superadmin/kb/articles` → `PATCH /api/superadmin/kb/articles/:articleId` → `DELETE /api/superadmin/kb/articles/:articleId` → `GET/POST/PATCH/DELETE /api/superadmin/kb/categories` → `POST/PATCH/DELETE /api/superadmin/kb/folders` |
| **DB Tables** | `kb_categories` (category_id, name, slug, icon, is_visible), `kb_folders` (folder_id, category_id, name, slug, is_visible), `kb_articles` (article_id, folder_id, title, slug, content, excerpt, status: draft/published, view_count, helpful_yes, helpful_no, tags, video_url, published_at) |
| **Features** | <ul><li>Full-text search with `ts_vector/ts_query` and highlighted snippets</li><li>View count tracking (incremented per read)</li><li>Helpful yes/no feedback</li><li>Breadcrumb navigation (category → folder → article)</li></ul> |
| **Migration** | `046_knowledge_base.sql` |

---

## 13. Services & Catalog Management

### 13.1 Service Categories

| Item | Detail |
|------|--------|
| **Frontend Component** | `components/ServicesCatalog.tsx` |
| **API Endpoints** | `GET /api/services/categories?businessId=` → `POST /api/services/categories` → `PUT /api/services/categories/:categoryId` → `DELETE /api/services/categories/:categoryId` |
| **DB Tables** | `service_categories` (category_id, business_id, name, description, display_order, is_active) |
| **Migration** | `017_service_categories.sql` |

### 13.2 Service CRUD

| Item | Detail |
|------|--------|
| **Frontend Components** | `components/ServicesCatalog.tsx`, `components/ServicesList.tsx` |
| **API Endpoints** | `GET /api/services?businessId=` → `GET /api/services/catalog?businessId=` → `POST /api/services` → `PUT /api/services/:serviceId` → `PATCH /api/services/:serviceId/status` → `DELETE /api/services/:serviceId` |
| **DB Tables** | `services` (service_id, business_id, name, category_id, sub_category, price, estimated_duration, description, is_active, display_order) |
| **Migration** | `051_service_sub_category.sql` |

### 13.3 Store-Level Service Configuration

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/stores/:storeId/services` → `PUT /api/stores/:storeId/services` |
| **DB Tables** | `store_services` (store_id, service_id, is_available, custom_price, custom_duration) |
| **Purpose** | Per-store service availability and pricing overrides |

### 13.4 Staff-Service Assignments

| Item | Detail |
|------|--------|
| **Managed via** | `PUT /api/staff/:id` (specializations field), staff profile |
| **DB Fields** | `staff.specializations[]` — array of service/skill specializations |

### 13.5 Pricing Configuration

| Item | Detail |
|------|--------|
| **API Endpoints** | `GET /api/pricing` (public) → `GET /api/superadmin/pricing` → `PATCH /api/superadmin/pricing/:key` |
| **DB Tables** | `pricing_config` |
| **Migration** | `038_pricing_config.sql`, `042_store_registration_pricing.sql` |
| **Scope** | Platform-level pricing (subscription plans), not individual service pricing |

---

## Appendix: Full API Route Map

### Authentication (L618–L1358)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/login` | Login with email/password |
| POST | `/api/auth/register` | Self-service business registration |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password` | Reset password with token |
| GET | `/api/auth/device/check` | Check if device is trusted |
| GET | `/api/auth/device/recognize` | Quick device recognition (7-day) |
| POST | `/api/auth/passcode/setup` | Set up quick passcode |
| POST | `/api/auth/passcode/verify` | Verify passcode login |
| POST | `/api/auth/passcode/skip` | Skip passcode setup |
| GET | `/api/auth/devices` | List trusted devices |
| DELETE | `/api/auth/devices/:deviceId` | Remove trusted device |
| PUT | `/api/auth/passcode` | Change passcode |
| DELETE | `/api/auth/passcode` | Remove passcode |
| GET | `/api/auth/passcode/status` | Check passcode status |
| POST | `/api/auth/change-password` | Change password |

### Profile (L1158–L1282)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/profile` | Get user profile |
| PUT | `/api/profile` | Update profile |
| PUT | `/api/profile/language` | Update language preference |

### Staff Invitations (L1360–L1575)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/staff/invite` | Send staff invitation |
| GET | `/api/staff/invite/:token` | Validate invitation token |
| POST | `/api/staff/accept-invite` | Accept invitation |
| GET | `/api/staff/invitations` | List invitations |
| DELETE | `/api/staff/invitations/:id` | Cancel invitation |
| POST | `/api/staff/invitations/:id/resend` | Resend invitation |

### Tenants/SuperAdmin (L1577–L2833)
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST | `/api/tenants` | List/Create tenants |
| GET/PUT | `/api/tenants/:id` | Get/Update tenant |
| POST | `/api/tenants/:id/approve` | Approve tenant |
| POST | `/api/tenants/:id/reject` | Reject tenant |
| POST | `/api/tenants/:id/extend-trial` | Extend trial |
| GET | `/api/superadmin/users` | All users (SuperAdmin) |
| GET | `/api/pricing` | Public pricing |
| GET/PATCH | `/api/superadmin/pricing` | Admin pricing |
| POST | `/api/superadmin/impersonate` | Start impersonation |
| POST | `/api/superadmin/impersonate/end` | End impersonation |
| GET | `/api/superadmin/impersonation-history` | History |
| GET | `/api/superadmin/global-history` | All service history |
| GET | `/api/superadmin/global-staff` | All staff |
| GET | `/api/superadmin/global-stores` | All stores |

### Support Tickets (L2835–L3654)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/support/tickets` | Create ticket |
| GET | `/api/support/tickets` | List user tickets |
| GET | `/api/support/tickets/:ticketId` | Get ticket |
| POST | `/api/support/tickets/:ticketId/replies` | Add reply |
| PATCH | `/api/support/tickets/:ticketId` | Update ticket |
| POST | `/api/support/tickets/:ticketId/attachments` | Upload attachments |
| GET | `/api/superadmin/tickets` | All tickets (admin) |
| GET | `/api/superadmin/tickets/stats` | Ticket statistics |

### Stores (L3656–L4130)
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST | `/api/stores` | List/Create stores |
| PUT | `/api/stores/:storeId/hours` | Update hours |
| PUT | `/api/stores/:storeId/config` | Update config |
| PUT | `/api/stores/:storeId/services` | Configure services |
| PUT | `/api/stores/:id` | Update store |
| DELETE | `/api/stores/:id` | Delete store |
| GET | `/api/stores/:storeId/available-managers` | Available managers |
| PUT/DELETE | `/api/stores/:storeId/manager` | Assign/Remove manager |

### Service History (L4132–L4400)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/service-history` | List sessions |
| POST | `/api/service-history` | Save completed session |
| POST | `/api/service-history/:id/apply-discount` | Apply discount |
| GET | `/api/service-history/:id` | Get single session |

### Clients (L4402–L5188)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/customers/lookup` | Search customers |
| GET | `/api/clients/:phone` | Get client profile |
| POST | `/api/clients` | Create client |
| PUT | `/api/clients/:phone` | Update client |
| GET | `/api/clients/:phone/history` | Visit history |
| GET/POST | `/api/clients/:phone/notes` | Notes CRUD |
| GET/POST | `/api/clients/:phone/photos` | Photos CRUD |
| GET/POST/DELETE | `/api/clients/:phone/tags` | Tags CRUD |
| GET/POST | `/api/client-tags` | Business tags |
| GET | `/api/clients` | List all clients |

### Appointments (L5239–L5572)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/staff/availability` | Staff availability |
| GET | `/api/appointments` | List appointments |
| POST | `/api/appointments` | Create appointment |
| PATCH | `/api/appointments/:id/status` | Update status |
| PATCH | `/api/appointments/:id/assign` | Assign staff |

### Cash Management (L5574–L5808)
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST | `/api/cash-requests` | List/Create requests |
| PUT | `/api/cash-requests/:id` | Approve/Reject |
| GET/POST | `/api/cash-ops` | Cash operations |

### Staff CRUD (L5810–L6534)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/users` | List users |
| GET | `/api/users/check-exists` | Check user exists |
| GET | `/api/staff` | List staff |
| GET | `/api/staff/:id` | Get staff detail |
| POST | `/api/staff` | Create staff |
| PUT | `/api/staff/:id` | Update staff |
| PUT | `/api/staff/:id/store-assignment` | Update assignment |
| DELETE | `/api/staff/:id` | Delete staff |

### Services Catalog (L6536–L7266)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/services` | List services |
| GET | `/api/stores/:storeId/staff` | Store staff |
| GET | `/api/stores/:storeId/services` | Store services |
| GET | `/api/stores/:storeId/products` | Store products |
| PUT | `/api/stores/:storeId/products/:productId/stock` | Update stock |
| GET/POST/PUT/DELETE | `/api/services/categories` | Categories CRUD |
| GET | `/api/services/catalog` | Full catalog |
| POST/PUT/PATCH/DELETE | `/api/services` | Services CRUD |

### Sessions (L7268–L7494)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/sessions` | Session history |
| GET | `/api/active-session/:staffId` | Get active session |
| POST | `/api/active-session` | Save/Update active session |
| DELETE | `/api/active-session/:staffId` | Delete active session |

### Store Operations (L7495–L8180)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/attendance` | Attendance records |
| GET | `/api/galla/daily` | Daily cash summary |
| GET | `/api/store-operations/status` | All stores status |
| POST | `/api/store-operations/open` | Open store |
| POST | `/api/store-operations/close` | Close store |
| GET | `/api/store-operations/clocked-in-staff/:storeId` | Clocked-in staff |
| POST | `/api/store-operations/force-clockout-all/:storeId` | Force clock-out |
| GET | `/api/store-operations/expected-balance/:storeId` | Expected cash |
| PATCH | `/api/store-operations/update-cash` | Update cash |
| GET | `/api/store-operations/history` | Operations history |
| GET | `/api/store-operations/stats` | Operations stats |

### Commissions (L8182–L8893)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/commissions` | List commissions |
| POST | `/api/commissions/calculate` | Calculate |
| POST | `/api/commissions` | Create entry |
| PATCH | `/api/commissions/:id/status` | Update status |
| GET | `/api/commissions/staff/:staffId/earnings` | Earnings summary |
| GET | `/api/commissions/staff/:staffId/earnings-by-store` | By-store earnings |
| GET/POST | `/api/commissions/payouts` | Payouts CRUD |
| PATCH | `/api/commissions/payouts/:id/process` | Process payout |
| GET/POST/PUT/DELETE | `/api/commissions/rules` | Rules CRUD |

### Notifications (L8895–L9365)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/notifications/send` | Send notification |
| POST | `/api/notifications/test` | Test notification |
| POST | `/api/notifications/schedule` | Schedule notification |
| POST | `/api/notifications/appointment/:id/confirm` | Confirm notification |
| POST | `/api/notifications/appointment/:id/noshow` | No-show notification |
| DELETE | `/api/notifications/scheduled/:type/:id` | Cancel scheduled |
| GET | `/api/notifications/logs` | Logs |
| GET/POST/PUT/DELETE | `/api/notifications/templates` | Templates CRUD |
| GET/PUT | `/api/notifications/preferences` | Preferences |

### Recurring Appointments (L9371–L9578)
| Method | Route | Description |
|--------|-------|-------------|
| POST/GET | `/api/appointments/recurring` | Create/List series |
| GET/PUT/DELETE | `/api/appointments/recurring/:seriesId` | Series CRUD |
| POST | `/api/appointments/recurring/:seriesId/generate` | Generate occurrences |
| POST | `/api/appointments/recurring/:seriesId/exceptions` | Add exception |
| PATCH | `/api/appointments/:id/skip` | Skip occurrence |
| POST | `/api/appointments/check-conflicts` | Check conflicts |
| POST | `/api/appointments/recurring/preview-dates` | Preview dates |

### Settings (L9580–L10262)
| Method | Route | Description |
|--------|-------|-------------|
| GET/PUT | `/api/settings/notifications` | Notification settings |
| PATCH | `/api/settings/notifications/toggle/:setting` | Toggle setting |
| GET/PUT | `/api/settings/system/stores` | Store system settings |
| GET/PUT | `/api/settings/system/tracking` | Tracking settings |
| GET/PUT | `/api/settings/system/cash` | Cash settings |
| GET/PUT | `/api/settings/loyalty` | Loyalty settings |

### Location Tracking (L10265–L10600)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/location/tracking-eligibility/:staffId` | Check eligibility |
| GET | `/api/location/session/:staffId` | Get session |
| POST | `/api/location/session/start/:staffId` | Start tracking |
| POST | `/api/location/session/end/:staffId` | End tracking |
| POST | `/api/location/update/:staffId` | Log location |
| POST | `/api/location/geofence-check` | Check geofence |
| GET | `/api/location/history/:staffId` | Location history |
| GET | `/api/location/violations/:staffId` | Violations |
| PATCH | `/api/location/violations/:violationId/acknowledge` | Acknowledge |
| POST/GET/DELETE | `/api/location/store-opening-duty` | Opening duties |
| GET/PUT | `/api/location/config/:storeId` | Tracking config |
| GET | `/api/location/live/:storeId` | Live locations |
| GET | `/api/location/live-summary` | Multi-store live |

### Analytics (L10850–L11500+)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/analytics/kpis` | KPI summary |
| GET | `/api/analytics/staff-comparison` | Staff comparison |
| GET | `/api/analytics/staff/:staffId` | Staff deep dive |
| GET | `/api/analytics/retention` | Retention metrics |
| GET | `/api/analytics/services-trend` | Service trends |
| GET | `/api/analytics/forecast` | Revenue forecast |
| GET | `/api/analytics/peak-hours` | Peak hours heatmap |

### Clock In/Out (L12000+)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/clock/status/:staffId` | Active shift status |
| GET | `/api/clock/history/:staffId` | Clock history |
| POST | `/api/clock/in` | Clock in |
| POST | `/api/clock/out` | Clock out |
| POST | `/api/clock/break/start` | Start break |
| POST | `/api/clock/break/end` | End break |
| POST | `/api/clock/switch-store` | Switch store |
| GET | `/api/clock/switch-history/:staffId` | Switch history |
| PATCH | `/api/clock/break` | Update break (legacy) |

### Products & Inventory (L13000+)
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST/PUT/DELETE | `/api/products` | Products CRUD |
| GET | `/api/inventory` | Inventory levels |
| GET | `/api/inventory/low-stock` | Low stock alerts |
| POST | `/api/inventory/adjust` | Manual adjustment |
| POST | `/api/product-sales` | Record sale |
| GET | `/api/product-sales` | Sales history |

### Kiosk & Loyalty (L13800+)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/kiosk/register` | Self-registration |
| POST | `/api/kiosk/checkin` | Kiosk check-in |
| GET | `/api/customers/code/:code` | Code lookup |
| GET | `/api/loyalty/:phone/balance` | Points balance |
| POST | `/api/loyalty/:phone/earn` | Award points |
| POST | `/api/loyalty/:phone/redeem` | Redeem points |
| GET | `/api/loyalty/:phone/history` | Transaction history |

### Knowledge Base (L14200+)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/kb/categories` | Public categories |
| GET | `/api/kb/categories/:slug` | Category detail |
| GET | `/api/kb/folders/:slug` | Folder articles |
| GET | `/api/kb/articles/:slug` | Full article |
| GET | `/api/kb/search?q=` | Full-text search |
| GET | `/api/kb/popular` | Popular articles |
| POST | `/api/kb/articles/:id/feedback` | Vote helpful |
| CRUD | `/api/superadmin/kb/*` | Admin management |

### Receipts (L14600+)
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/receipts` | Create receipt |
| GET | `/api/receipts/:receiptId` | Get receipt |
| GET | `/api/receipts/appointment/:id` | By appointment |
| GET | `/api/receipts/store/:storeId` | By store |
| PATCH | `/api/receipts/:receiptId` | Update (print/download) |

---

## Appendix: Database Migrations (Chronological)

| # | File | Purpose |
|---|------|---------|
| 001 | `001_base_schema.sql` | Core tables: users, businesses, stores, staff, appointments, service_history |
| 002 | `002_additional_tables.sql` | Cash ops, cash requests, store daily operations |
| 003 | `003_commission_system.sql` | Commission entries, rules, payouts |
| 004 | `004_notification_system.sql` | Notification templates, logs, scheduled notifications |
| 005 | `005_recurring_appointments.sql` | Recurring series, exceptions |
| 006 | `006_business_notification_settings.sql` | Business notification prefs |
| 007 | `007_notification_settings_updates.sql` | Settings refinements |
| 008 | `008_employee_location_tracking.sql` | Tracking sessions, location logs, geofence violations |
| 009 | `009_tracking_anomalies.sql` | Tracking anomaly detection |
| 010 | `010_client_profiles.sql` | Client profiles, notes, photos, tags |
| 011 | `011_advanced_analytics.sql` | Analytics views/indexes |
| 012 | `012_staff_scheduling.sql` | Staff shifts, swap requests, leave requests, coverage |
| 013 | `013_store_geofence_settings.sql` | Per-store geofence config |
| 014 | `014_break_start_time.sql` | Break tracking field |
| 015 | `015_store_closing_settings.sql` | Auto-close, reminder settings |
| 016 | `016_schema_fixes.sql` | Various schema fixes |
| 017 | `017_service_categories.sql` | Service categories |
| 018-025 | Various | Indexes, coordinates, weekly hours |
| 026 | `026_auth_and_onboarding.sql` | Auth tables, user_type, password_hash |
| 027 | `027_quick_passcode_login.sql` | Passcode/PIN login |
| 028 | `028_impersonation_sessions.sql` | SuperAdmin impersonation |
| 030 | `030_bill_locking.sql` | Bill lock/unlock |
| 031 | `031_closing_confirmation.sql` | Store closing confirmation flow |
| 032-033 | Product inventory | Products, inventory, stock movements, sales |
| 033 | `033_customer_kiosk_loyalty.sql` | Kiosk registration, loyalty system |
| 036 | `036_multi_store_work.sql` | Store switches, multi-store clock records |
| 038 | `038_pricing_config.sql` | Platform pricing |
| 039-042 | Tenant management | Approvals, subscriptions, seat capacity |
| 043 | `043_rewards_system_v2.sql` | Enhanced loyalty/rewards |
| 044-046 | Support & KB | Tickets, knowledge base |
| 047 | `047_appointment_cancellation_audit.sql` | Audit logs |
| 048-050 | Receipts | Receipt table, services column |
| 051 | `051_service_sub_category.sql` | Service sub-categories |

---

## Appendix: Cron Jobs

| Schedule | Service | Purpose |
|----------|---------|---------|
| Every minute | `storeClosingService.processClosingReminders()` | Staff/owner reminders, auto-close stores |
| Every minute | `notificationService.processScheduledNotifications()` | Process queued notifications |
| Daily midnight | `storeClosingService.closePastUnclosedSessions()` | Clean up unclosed store operations |
| Daily midnight | `storeClosingService.closeOrphanedClockRecords()` | Clean up orphaned clock records |
| Daily 10 AM | `loyaltyReminderService.processRecurringReminders()` | Birthday/loyalty reminders |
| On startup | closePastUnclosedSessions + closeOrphanedClockRecords | Startup cleanup |

---

## Appendix: Frontend State Architecture

| Context | File | Purpose |
|---------|------|---------|
| `AuthContext` | `src/contexts/AuthContext.tsx` | Login state, current user, active role, role switching |
| `ToastContext` | `src/contexts/ToastContext.tsx` | Toast notifications |
| `AppStateContext` | `src/contexts/AppStateContext.tsx` | Global app state |
| `DataContext` | `src/contexts/DataContext.tsx` | Shared data (stores, staff) |

| Hook | File | Purpose |
|------|------|---------|
| `useApi` | `src/hooks/useApi.ts` | API call wrapper with loading/error |
| `useDateNavigation` | `src/hooks/useDateNavigation.ts` | Date picker navigation |
| `useLocationTracking` | `src/hooks/useLocationTracking.ts` | Geolocation API, tracking sessions |
| `useRoleBasedFiltering` | `src/hooks/useRoleBasedFiltering.ts` | Filter data by user role |

| Utility | File | Purpose |
|---------|------|---------|
| `SessionPersistence` | `src/utils/sessionPersistence.ts` | Active session save/restore (localStorage + server) |
| `AuthPersistence` | `src/utils/authPersistence.ts` | Auth session persistence with expiry |
| `deviceFingerprint` | `src/utils/deviceFingerprint.ts` | Browser fingerprint generation |
| `passcodePersistence` | `src/utils/passcodePersistence.ts` | Passcode remembered user state |

---

*Document generated from codebase analysis of server/index.ts (14,779 lines), App.tsx (3,364 lines), types.ts (554 lines), 51 database migrations, 11 backend services, 45+ frontend components, and 15 Zod validation schemas.*
