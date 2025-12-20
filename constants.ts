
import { Service, Client, ActiveSession, ServiceStatus, SessionType, PaymentMethod } from './types';

export const AVAILABLE_SERVICES: Service[] = [
  { id: '1', name: 'Hair Cut (Men)', price: 150, estimatedDuration: 30 },
  { id: '2', name: 'Beard Trim & Shape', price: 80, estimatedDuration: 20 },
  { id: '3', name: 'Hair Wash & Conditioning', price: 100, estimatedDuration: 15 },
  { id: '4', name: 'Clean Shave', price: 60, estimatedDuration: 25 },
  { id: '5', name: 'Hair Color', price: 500, estimatedDuration: 60 },
  { id: '6', name: 'Facial', price: 300, estimatedDuration: 30 },
  { id: '7', name: 'Head Massage', price: 100, estimatedDuration: 15 },
  { id: '8', name: 'Hair Cut (Kids)', price: 100, estimatedDuration: 20 },
  { id: '9', name: 'Threading', price: 30, estimatedDuration: 10 },
  { id: '10', name: 'Hair Straightening', price: 1500, estimatedDuration: 90 },
];

export const MOCK_CLIENTS: Client[] = [
  { id: 'c1', name: 'Arun Kumar', phone: '9847123456', email: 'arun.kumar@gmail.com' },
  { id: 'c2', name: 'Priya Menon', phone: '9562345678', email: 'priya.menon@gmail.com' },
  { id: 'c3', name: 'Rajesh Nair', phone: '8943567890', email: 'rajesh.nair@yahoo.com' },
  { id: 'c4', name: 'Sreeja Pillai', phone: '9447890123', email: 'sreeja.pillai@gmail.com' },
  { id: 'c5', name: 'Mohammed Ashraf', phone: '9895432167', email: 'ashraf.m@gmail.com' },
  { id: 'c6', name: 'Kiran Prasad', phone: '9746123890', email: 'kiran.prasad@gmail.com' },
  { id: 'c7', name: 'Lakshmi Warrier', phone: '9567890456', email: 'lakshmi.w@gmail.com' },
  { id: 'c8', name: 'Sunil Varghese', phone: '8547321098', email: 'sunil.v@yahoo.com' },
];

const now = Date.now();
const oneDay = 24 * 60 * 60 * 1000;
const oneHour = 60 * 60 * 1000;

export const MOCK_HISTORY: ActiveSession[] = [
  {
    id: 'hist_001',
    clientId: 'c1',
    client: { id: 'c1', name: 'Arun Kumar', phone: '9847123456', email: 'arun.kumar@gmail.com' },
    services: [
      { id: '1', name: 'Hair Cut (Men)', price: 150, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - oneDay - 2 * oneHour, completedAt: now - oneDay - 1.5 * oneHour },
      { id: '2', name: 'Beard Trim & Shape', price: 80, estimatedDuration: 20, status: ServiceStatus.COMPLETED, startedAt: now - oneDay - 1.5 * oneHour, completedAt: now - oneDay - 1.2 * oneHour },
    ],
    startTime: now - oneDay - 2 * oneHour,
    endTime: now - oneDay - 1.2 * oneHour,
    totalAmount: 230,
    tipAmount: 50,
    paymentMethod: PaymentMethod.CASH,
    type: SessionType.WALK_IN,
    storeId: 'st1',
    employeeId: 'EMP-001',
    employeeName: 'Vijayan Nambiar'
  },
  {
    id: 'hist_002',
    clientId: 'c2',
    client: { id: 'c2', name: 'Priya Menon', phone: '9562345678', email: 'priya.menon@gmail.com' },
    services: [
      { id: '5', name: 'Hair Color', price: 500, estimatedDuration: 60, status: ServiceStatus.COMPLETED, startedAt: now - oneDay - 4 * oneHour, completedAt: now - oneDay - 3 * oneHour },
      { id: '3', name: 'Hair Wash & Conditioning', price: 100, estimatedDuration: 15, status: ServiceStatus.COMPLETED, startedAt: now - oneDay - 3 * oneHour, completedAt: now - oneDay - 2.75 * oneHour },
    ],
    startTime: now - oneDay - 4 * oneHour,
    endTime: now - oneDay - 2.75 * oneHour,
    totalAmount: 600,
    tipAmount: 100,
    paymentMethod: PaymentMethod.UPI,
    type: SessionType.ONLINE_BOOKING,
    storeId: 'st1',
    employeeId: 'EMP-002',
    employeeName: 'Anitha Krishnan'
  },
  {
    id: 'hist_003',
    clientId: 'c3',
    client: { id: 'c3', name: 'Rajesh Nair', phone: '8943567890', email: 'rajesh.nair@yahoo.com' },
    services: [
      { id: '1', name: 'Hair Cut (Men)', price: 150, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - 2 * oneDay - 3 * oneHour, completedAt: now - 2 * oneDay - 2.5 * oneHour },
      { id: '4', name: 'Clean Shave', price: 60, estimatedDuration: 25, status: ServiceStatus.COMPLETED, startedAt: now - 2 * oneDay - 2.5 * oneHour, completedAt: now - 2 * oneDay - 2 * oneHour },
      { id: '7', name: 'Head Massage', price: 100, estimatedDuration: 15, status: ServiceStatus.COMPLETED, startedAt: now - 2 * oneDay - 2 * oneHour, completedAt: now - 2 * oneDay - 1.75 * oneHour },
    ],
    startTime: now - 2 * oneDay - 3 * oneHour,
    endTime: now - 2 * oneDay - 1.75 * oneHour,
    totalAmount: 310,
    tipAmount: 40,
    paymentMethod: PaymentMethod.ONLINE,
    type: SessionType.WALK_IN,
    storeId: 'st1',
    employeeId: 'EMP-006',
    employeeName: 'Lakshmi Devi'
  },
  {
    id: 'hist_004',
    clientId: 'c5',
    client: { id: 'c5', name: 'Mohammed Ashraf', phone: '9895432167', email: 'ashraf.m@gmail.com' },
    services: [
      { id: '1', name: 'Hair Cut (Men)', price: 150, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - 3 * oneDay - 5 * oneHour, completedAt: now - 3 * oneDay - 4.5 * oneHour },
    ],
    startTime: now - 3 * oneDay - 5 * oneHour,
    endTime: now - 3 * oneDay - 4.5 * oneHour,
    totalAmount: 150,
    tipAmount: 20,
    paymentMethod: PaymentMethod.CASH,
    type: SessionType.WALK_IN,
    storeId: 'st2',
    employeeId: 'EMP-003',
    employeeName: 'Suresh Menon'
  },
  {
    id: 'hist_005',
    clientId: 'c6',
    client: { id: 'c6', name: 'Kiran Prasad', phone: '9746123890', email: 'kiran.prasad@gmail.com' },
    services: [
      { id: '6', name: 'Facial', price: 300, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - 4 * oneDay - 2 * oneHour, completedAt: now - 4 * oneDay - 1.5 * oneHour },
      { id: '9', name: 'Threading', price: 30, estimatedDuration: 10, status: ServiceStatus.COMPLETED, startedAt: now - 4 * oneDay - 1.5 * oneHour, completedAt: now - 4 * oneDay - 1.3 * oneHour },
    ],
    startTime: now - 4 * oneDay - 2 * oneHour,
    endTime: now - 4 * oneDay - 1.3 * oneHour,
    totalAmount: 330,
    tipAmount: 30,
    paymentMethod: PaymentMethod.UPI,
    type: SessionType.ONLINE_BOOKING,
    storeId: 'st3',
    employeeId: 'EMP-004',
    employeeName: 'Fathima Beevi'
  },
  {
    id: 'hist_006',
    clientId: 'c7',
    client: { id: 'c7', name: 'Lakshmi Warrier', phone: '9567890456', email: 'lakshmi.w@gmail.com' },
    services: [
      { id: '10', name: 'Hair Straightening', price: 1500, estimatedDuration: 90, status: ServiceStatus.COMPLETED, startedAt: now - 5 * oneDay - 3 * oneHour, completedAt: now - 5 * oneDay - 1.5 * oneHour },
    ],
    startTime: now - 5 * oneDay - 3 * oneHour,
    endTime: now - 5 * oneDay - 1.5 * oneHour,
    totalAmount: 1500,
    tipAmount: 200,
    paymentMethod: PaymentMethod.ONLINE,
    type: SessionType.ONLINE_BOOKING,
    storeId: 'st1',
    employeeId: 'EMP-002',
    employeeName: 'Anitha Krishnan'
  },
  {
    id: 'hist_007',
    clientId: 'c8',
    client: { id: 'c8', name: 'Sunil Varghese', phone: '8547321098', email: 'sunil.v@yahoo.com' },
    services: [
      { id: '8', name: 'Hair Cut (Kids)', price: 100, estimatedDuration: 20, status: ServiceStatus.COMPLETED, startedAt: now - 6 * oneDay - 4 * oneHour, completedAt: now - 6 * oneDay - 3.7 * oneHour },
    ],
    startTime: now - 6 * oneDay - 4 * oneHour,
    endTime: now - 6 * oneDay - 3.7 * oneHour,
    totalAmount: 100,
    tipAmount: 10,
    paymentMethod: PaymentMethod.CASH,
    type: SessionType.WALK_IN,
    storeId: 'st2',
    employeeId: 'EMP-005',
    employeeName: 'Ramesh Pillai'
  },
  {
    id: 'hist_008',
    clientId: 'c4',
    client: { id: 'c4', name: 'Sreeja Pillai', phone: '9447890123', email: 'sreeja.pillai@gmail.com' },
    services: [
      { id: '1', name: 'Hair Cut (Men)', price: 150, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - 7 * oneDay - 2 * oneHour, completedAt: now - 7 * oneDay - 1.5 * oneHour },
      { id: '6', name: 'Facial', price: 300, estimatedDuration: 30, status: ServiceStatus.COMPLETED, startedAt: now - 7 * oneDay - 1.5 * oneHour, completedAt: now - 7 * oneDay - 1 * oneHour },
    ],
    startTime: now - 7 * oneDay - 2 * oneHour,
    endTime: now - 7 * oneDay - 1 * oneHour,
    totalAmount: 450,
    tipAmount: 50,
    paymentMethod: PaymentMethod.UPI,
    type: SessionType.WALK_IN,
    storeId: 'st5',
    employeeId: 'EMP-008',
    employeeName: 'Raghunath Nair'
  },
];

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};
