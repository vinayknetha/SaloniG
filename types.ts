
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
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  gender?: ClientGender;
  category?: ClientCategory;
  notes?: string;
}

export interface SessionService extends Service {
  status: ServiceStatus;
  startedAt?: number;
  completedAt?: number;
  notes?: string;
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
  employeeId?: string;   // Barber who performed service
  employeeName?: string; // Snapshot of barber name
}

export interface Employee {
  id: string;
  name: string;
  role: string; // The currently active role
  roles: string[]; // All assigned roles
  avatar?: string;
  storeId?: string; // ID of the store they are assigned to
  cashAdvanceLimit?: number; // Maximum amount allowed for cash advances
}

export interface Store {
  id: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  managerName?: string;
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
  performedBy: string;
  date: number;
}

export interface BarberState {
  isLoggedIn: boolean;
  currentUser?: Employee;
  status: BarberStatus;
  shiftStartTime?: number;
  lastClockIn?: number;
  totalBreakTime: number; // ms
  breakStartTime?: number;
  lastShiftCompletionTime?: number;
  activeSession?: ActiveSession;
  incomingSessions: ActiveSession[]; // Queue for online check-ins
  history: ActiveSession[];
  stores: Store[];
  staff: Employee[];
  cashRequests: CashRequest[];
  cashOps: CashOp[];
}
