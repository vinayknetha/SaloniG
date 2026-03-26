
export interface GeoLocation {
  lat: number;
  lng: number;
}

export interface Tenant {
  id: string;
  name: string;
  contactEmail: string;
  subscriptionPlan: 'BASIC' | 'PRO' | 'ENTERPRISE';
  status: 'ACTIVE' | 'SUSPENDED';
  joinedAt: number;
  logo?: string;
}

export enum BarberStatus {
  IDLE = 'IDLE',
  CLOCKED_IN = 'CLOCKED_IN',
  ON_BREAK = 'ON_BREAK'
}

export enum ServiceStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  NO_SHOW = 'NO_SHOW'
}

export enum PaymentMethod {
  CASH = 'CASH',
  ONLINE = 'ONLINE',
  UPI = 'UPI',
  CARD = 'CARD',
  CREDIT = 'CREDIT',
  NO_SHOW = 'NO_SHOW'
}

export enum SessionType {
  WALK_IN = 'WALK_IN',
  ONLINE_BOOKING = 'ONLINE_BOOKING',
  PHONE_BOOKING = 'PHONE_BOOKING'
}

export enum ClientGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER'
}

export enum ClientCategory {
  ADULT = 'ADULT',
  CHILD = 'CHILD'
}

export interface Service {
  id: string;
  name: string;
  price: number;
  estimatedDuration: number; // in minutes
  category?: string;
  code?: string;
  description?: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  gender?: ClientGender;
  category?: ClientCategory;
  notes?: string;
  isGuest?: boolean;  // Flag for guest check-ins
  customerCode?: string;  // Unique 6-char alphanumeric registration code
  loyaltyPoints?: number;
}

export interface SessionService extends Service {
  status: ServiceStatus;
  startedAt?: number;
  completedAt?: number;
  notes?: string;
  quantity?: number; // defaults to 1
}

export interface SessionProduct {
  productId: string;
  name: string;
  sellingPrice: number;
  quantity: number;
  unit?: string;
  category?: string;
  gstRate?: number;
}

export interface ActiveSession {
  id: string;
  clientId: string;
  client?: Client; // Store client details for history
  services: SessionService[];
  startTime: number;
  endTime?: number;
  totalAmount: number;
  tipAmount?: number;
  paymentMethod?: PaymentMethod;
  splitPayments?: Partial<Record<PaymentMethod, number>>;
  type: SessionType;
  storeId?: string;      // Store where session occurred
  storeName?: string;    // Store name for multi-store display
  employeeId?: string;   // Barber who performed service
  employeeName?: string; // Snapshot of barber name
  appointmentId?: string; // Link back to appointment if started from appointment
  gstSkipped?: boolean; // Per-session GST skip flag
  discountPercentage?: number;
  discountAmount?: number;
  discountReason?: string;
  discountAppliedBy?: string;
  products?: SessionProduct[];
  status?: 'active' | 'parked';
}

export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'freelance' | 'intern' | 'trainee';
export type PayType = 'monthly' | 'daily' | 'hourly' | 'commission_only';
export type CommissionType = 'flat_per_service' | 'percentage_of_service' | 'tiered' | 'hybrid';
export type SkillLevel = 'learning' | 'basic' | 'intermediate' | 'advanced' | 'expert' | 'master';
export type StaffStatus = 'active' | 'inactive' | 'on_leave' | 'suspended' | 'terminated' | 'probation';
export type AvailabilityStatus = 'available' | 'busy' | 'on_break' | 'off_duty' | 'on_leave';
export type Department = 'hair' | 'beauty' | 'spa' | 'reception' | 'management' | 'housekeeping' | 'other';

export interface StoreAssignment {
  storeId: string;
  storeName: string;
  assignmentType: 'primary' | 'secondary' | 'floating' | 'temporary';
}

export interface Employee {
  id: string;
  staffId?: string;
  userId?: string;
  name: string;
  role: string;
  roles: string[];
  avatar?: string;
  storeId?: string;
  storeName?: string;
  cashAdvanceLimit?: number;
  
  employeeCode?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  designation?: string;
  department?: Department;
  employmentType?: EmploymentType;
  hireDate?: string;
  confirmationDate?: string;
  probationEndDate?: string;
  terminationDate?: string;
  terminationReason?: string;
  reportsTo?: string;
  
  defaultShiftStart?: string;
  defaultShiftEnd?: string;
  weeklyOffDays?: string[];
  
  specializations?: string[];
  skillLevel?: SkillLevel;
  certifications?: string[];
  
  payType?: PayType;
  baseSalary?: number;
  hourlyRate?: number;
  dailyRate?: number;
  commissionEnabled?: boolean;
  commissionPercentage?: number;
  commissionType?: CommissionType;
  commissionTarget?: number;
  commissionRateAboveTarget?: number;
  commissionRateBelowTarget?: number;
  revenueSharePercentage?: number;

  tipEligible?: boolean;
  tipPoolParticipant?: boolean;
  
  bankName?: string;
  bankAccountNumber?: string;
  bankIfscCode?: string;
  bankAccountHolderName?: string;
  
  resumeUrl?: string;
  idProofUrl?: string;
  addressProofUrl?: string;
  photoUrl?: string;
  profileImage?: string;
  
  rating?: number;
  totalReviews?: number;
  totalServicesCompleted?: number;
  availabilityStatus?: AvailabilityStatus;
  status?: StaffStatus;
  
  stores?: StoreAssignment[];
  
  advanceBalance?: number;
  commissionPending?: number;
  tipsPending?: number;
  netBalance?: number;
  
  tenantId?: string;
  businessId?: string;
  isOnline?: boolean;
  currentLocation?: GeoLocation;
  lastLocationUpdate?: number;

  // Store operations permissions
  canOpenStore?: boolean;
  canCloseStore?: boolean;

  // POS & Cash Management permissions
  canViewOpeningCash?: boolean;
  canApproveAdvances?: boolean;
  canViewAllStores?: boolean;
  canConfirmClosing?: boolean;

  // Multi-store work tracking
  currentWorkingStoreId?: string;
  currentWorkingStoreName?: string;
  activeClockRecordId?: string;

  // Onboarding
  onboardingCompleted?: boolean;
  businessScale?: string;
}

export interface StoreManager {
  userId: string;
  name: string;
}

export interface Store {
  id: string;
  storeId?: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  managerId?: string;
  managerName?: string;
  managers?: StoreManager[];
  openingTime?: string; // e.g., "09:00"
  closingTime?: string; // e.g., "21:00"
  latitude?: number;
  longitude?: number;
  city?: string;
  state?: string;
  pincode?: string;
  businessId?: string;
  timezone?: string; // IANA timezone (e.g., 'Asia/Kolkata', 'America/New_York')
  startingCash?: number;
}

export interface CashRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterRole: string;
  storeId: string;
  amount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestDate: number;
  processedBy?: string; // Name of approver/rejecter
  processedAt?: number;
}

export interface CashOp {
  id: string;
  type: 'IN' | 'OUT'; // IN = Add to drawer, OUT = Expense/Remove
  amount: number;
  category: string; // e.g. Utility, Bill, Deposit
  description: string;
  storeId: string;
  recordedBy?: string; // staff_id of who recorded
  performedBy: string;
  date: number;
  createdAt?: number; // actual creation timestamp
  categoryId?: string;
  subCategoryId?: string;
  categoryName?: string;
  subCategoryName?: string;
  productId?: string;
  vendorId?: string;
  quantity?: number;
  productName?: string;
  vendorName?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  businessId?: string | null;
  subCategories?: ExpenseSubCategory[];
}

export interface ExpenseSubCategory {
  id: string;
  categoryId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  businessId?: string | null;
}

export interface BarberState {
  isLoggedIn: boolean;
  currentUser?: Employee;
  status: BarberStatus;
  shiftStartTime?: number;
  lastClockIn?: number;
  totalBreakTime: number; // ms
  breakStartTime?: number;
  breakReason?: string;
  sessionVersion?: number;
  lastShiftCompletionTime?: number;
  activeSession?: ActiveSession;
  parkedSessions: ActiveSession[];
  incomingSessions: ActiveSession[]; // Queue for online check-ins
  history: ActiveSession[];
  stores: Store[];
  staff: Employee[];
  cashRequests: CashRequest[];
  cashOps: CashOp[];
  activeClockId?: string; // Database clock record ID for shift persistence
}

// ==========================================
// LOCATION TRACKING TYPES
// ==========================================

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface LocationUpdate {
  storeId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
  deviceId?: string;
  deviceType?: 'android' | 'ios' | 'web';
  batteryLevel?: number;
  isMockLocation?: boolean;
}

export interface TrackingSession {
  sessionId: string;
  staffId: string;
  storeId: string;
  startedAt: Date;
  trackingReason: 'clock_in' | 'store_opening_duty' | 'manual' | 'store_switch';
  isPreShift: boolean;
  status: 'active' | 'paused' | 'ended';
}

export interface TrackingEligibility {
  shouldTrack: boolean;
  reason: string;
  trackingType?: 'clock_in' | 'store_opening_duty' | 'manual' | 'store_switch' | 'none';
  storeId?: string;
  scheduledShiftStart?: Date;
}

// ==========================================
// MULTI-STORE WORK TYPES
// ==========================================

export interface StoreSwitchRecord {
  switchId: string;
  clockRecordId: string;
  staffId: string;
  fromStoreId: string;
  fromStoreName?: string;
  toStoreId: string;
  toStoreName?: string;
  switchedAt: number; // timestamp
  gpsLat?: number;
  gpsLng?: number;
  gpsAccuracy?: number;
  isWithinGeofence?: boolean;
  distanceFromStoreMeters?: number;
  switchReason?: string;
}

export interface ShiftStoreHours {
  storeId: string;
  storeName: string;
  startTime: number;
  endTime?: number;
  hoursWorked: number;
}

export interface ClockRecord {
  clockId: string;
  staffId: string;
  storeId: string; // Original clock-in store
  currentWorkingStoreId: string; // Current working store (may differ after switches)
  currentWorkingStoreName?: string;
  businessId: string;
  clockDate: string;
  clockInTime?: number;
  clockOutTime?: number;
  breakStartTime?: number;
  breakHours: number;
  actualHours?: number;
  status: 'clocked_in' | 'on_break' | 'clocked_out';
  storeSwitches?: StoreSwitchRecord[];
  storeHours?: ShiftStoreHours[];
}

export interface GeofenceStatus {
  isWithinGeofence: boolean;
  distanceFromStoreMeters: number;
  storeLocation: GeoCoordinates;
  geofenceRadiusMeters: number;
}

export interface TrackingConfig {
  geofenceRadiusMeters: number;
  geofenceBufferMeters: number;
  locationUpdateIntervalSeconds: number;
  preShiftTrackingEnabled: boolean;
  preShiftTrackingMinutes: number;
  stopTrackingOnClockOut: boolean;
  stopTrackingOnStoreClose: boolean;
  gracePeriodAfterShiftMinutes: number;
  notifyOnGeofenceExit: boolean;
  violationThresholdMinutes: number;
}

export interface GeofenceViolation {
  violationId: string;
  staffId: string;
  storeId: string;
  startedAt: Date;
  endedAt?: Date;
  durationMinutes?: number;
  exitDistanceMeters: number;
  status: 'active' | 'resolved' | 'excused';
  acknowledged: boolean;
  explanation?: string;
}

export interface StoreOpeningDuty {
  dutyId: string;
  staffId: string;
  storeId: string;
  dayOfWeek: number; // 0=Sunday, 6=Saturday
  preShiftTrackingMinutes: number;
  effectiveFrom: Date;
  effectiveUntil?: Date;
  isActive: boolean;
}

// ==========================================
// CLIENT PROFILE TYPES
// ==========================================

export interface ClientProfile {
  profileId: string;
  clientPhone: string;
  clientName?: string;
  clientEmail?: string;
  gender?: string;
  category?: 'adult' | 'child';
  dateOfBirth?: string;
  profilePhotoUrl?: string;

  businessId?: string;
  primaryStoreId?: string;

  preferredStaffId?: string;
  preferredStaffName?: string;
  preferredCommunication?: 'sms' | 'whatsapp' | 'email' | 'call';
  marketingOptIn?: boolean;

  stylePreferences?: {
    hairLength?: string;
    preferredStyles?: string[];
    colorPreference?: string;
    [key: string]: any;
  };

  customerCode?: string;
  place?: string;
  registrationSource?: 'kiosk' | 'staff' | 'online' | 'import';
  referralCode?: string;
  referredBy?: string;

  allergies?: string;
  sensitivities?: string;
  medicalNotes?: string;

  totalVisits: number;
  totalSpent: number;
  avgTicket: number;
  firstVisitDate?: string;
  lastVisitDate?: string;
  daysSinceLastVisit?: number;

  loyaltyPoints?: number;
  lifetimePoints?: number;

  isVip: boolean;
  vipSince?: string;
  status: 'active' | 'inactive' | 'blocked';

  createdAt: string;
  updatedAt: string;

  tags?: ClientTag[];
}

export interface ServicePhoto {
  photoId: string;
  clientPhone: string;
  sessionId?: string;
  storeId?: string;
  photoType: 'before' | 'after' | 'inspiration' | 'result';
  photoUrl: string;
  thumbnailUrl?: string;
  caption?: string;

  serviceName?: string;
  staffId?: string;
  staffName?: string;

  takenAt: string;
  isFavorite: boolean;
  isPublic: boolean;
  consentGiven: boolean;

  createdAt: string;
}

export interface ClientNote {
  noteId: string;
  clientPhone: string;
  sessionId?: string;
  storeId?: string;
  noteType: 'general' | 'style' | 'preference' | 'issue' | 'followup' | 'allergy';
  content: string;

  isPinned: boolean;
  isImportant: boolean;

  createdBy?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientTag {
  tagId: string;
  businessId?: string;
  tagName: string;
  tagColor: string;
  description?: string;
  createdAt: string;
}

export interface ClientVisitHistory {
  visitId: string;
  clientPhone: string;
  clientName?: string;
  storeId?: string;
  storeName?: string;
  staffId?: string;
  staffName?: string;
  visitDate: string;
  sessionId?: string;

  totalSpent: number;
  tipAmount: number;
  servicesCount: number;
  servicesList: {
    name: string;
    price: number;
  }[];

  isFirstVisit: boolean;
  daysSinceLastVisit?: number;
  visitNumber: number;

  createdAt: string;
}
export interface Vendor {
  vendorId: string;
  businessId: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstNumber?: string;
  paymentTerms?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
  productCount?: number;
  totalOrdered?: number;
}

export interface ProductOrder {
  orderId: string;
  vendorId: string;
  vendorName?: string;
  productId: string;
  productName?: string;
  storeId?: string;
  storeName?: string;
  orderDate: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  notes?: string;
  createdByName?: string;
  createdAt: string;
}

export interface Receipt {
  receiptId: string;
  appointmentId: string;
  storeId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  staffId?: string;
  staffName?: string;
  receiptNumber: string;
  receiptDate: string;
  serviceDescription?: string;
  amount: number;
  paymentMethod?: string;
  rewardsPoints?: number;
  notes?: string;
  isPrinted: boolean;
  printedAt?: string;
  printedBy?: string;
  isDownloaded: boolean;
  downloadedAt?: string;
  discountPercentage?: number;
  discountAmount?: number;
  discountReason?: string;
  createdAt: string;
  updatedAt: string;
}