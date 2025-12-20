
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
  { id: 'c9', name: 'Gopalan Kutty', phone: '9447654321', email: 'gopalan.k@gmail.com' },
  { id: 'c10', name: 'Anand Mohan', phone: '9562789012', email: 'anand.mohan@gmail.com' },
  { id: 'c11', name: 'Sreekanth Pillai', phone: '8943123456', email: 'sreekanth.p@yahoo.com' },
  { id: 'c12', name: 'Biju Thomas', phone: '9895678901', email: 'biju.thomas@gmail.com' },
  { id: 'c13', name: 'Vineesh Kumar', phone: '9746234567', email: 'vineesh.k@gmail.com' },
  { id: 'c14', name: 'Manoj Krishnan', phone: '9567123890', email: 'manoj.k@gmail.com' },
  { id: 'c15', name: 'Pramod Nair', phone: '8547890123', email: 'pramod.n@yahoo.com' },
  { id: 'c16', name: 'Shaiju Mathew', phone: '9847567890', email: 'shaiju.m@gmail.com' },
  { id: 'c17', name: 'Renjith Kumar', phone: '9562456789', email: 'renjith.k@gmail.com' },
  { id: 'c18', name: 'Sajith Nambiar', phone: '8943890123', email: 'sajith.n@yahoo.com' },
  { id: 'c19', name: 'Ajith Prasad', phone: '9895123456', email: 'ajith.p@gmail.com' },
  { id: 'c20', name: 'Suresh Babu', phone: '9746567890', email: 'suresh.b@gmail.com' },
  { id: 'c21', name: 'Rahul Menon', phone: '9567456123', email: 'rahul.m@gmail.com' },
  { id: 'c22', name: 'Vishal Nair', phone: '8547234567', email: 'vishal.n@yahoo.com' },
  { id: 'c23', name: 'Deepak Warrier', phone: '9847890456', email: 'deepak.w@gmail.com' },
  { id: 'c24', name: 'Sandeep Kumar', phone: '9562890123', email: 'sandeep.k@gmail.com' },
  { id: 'c25', name: 'Unnikrishnan', phone: '8943456789', email: 'unni.k@yahoo.com' },
];

const now = Date.now();
const oneDay = 24 * 60 * 60 * 1000;
const oneHour = 60 * 60 * 1000;

const vijayanClients = MOCK_CLIENTS;
const services = AVAILABLE_SERVICES;
const paymentMethods = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.ONLINE];
const sessionTypes = [SessionType.WALK_IN, SessionType.ONLINE_BOOKING];

const generateVijayanHistory = (): ActiveSession[] => {
  const history: ActiveSession[] = [];
  
  for (let day = 1; day <= 25; day++) {
    // Morning session
    const morningClient = vijayanClients[(day * 2 - 2) % vijayanClients.length];
    const morningServices = day % 3 === 0 
      ? [services[0], services[1]] // Hair Cut + Beard Trim
      : day % 3 === 1 
        ? [services[0], services[6]] // Hair Cut + Head Massage
        : [services[0]]; // Just Hair Cut
    
    const morningTotal = morningServices.reduce((sum, s) => sum + s.price, 0);
    const morningTip = [20, 30, 50, 40, 60][day % 5];
    const morningStart = now - day * oneDay - 10 * oneHour;
    
    history.push({
      id: `vij_${String(day).padStart(2, '0')}_am`,
      clientId: morningClient.id,
      client: morningClient,
      services: morningServices.map((s, idx) => ({
        ...s,
        status: ServiceStatus.COMPLETED,
        startedAt: morningStart + idx * 0.5 * oneHour,
        completedAt: morningStart + (idx + 1) * 0.5 * oneHour
      })),
      startTime: morningStart,
      endTime: morningStart + morningServices.length * 0.5 * oneHour,
      totalAmount: morningTotal,
      tipAmount: morningTip,
      paymentMethod: paymentMethods[day % 3],
      type: sessionTypes[day % 2],
      storeId: 'st1',
      employeeId: 'EMP-001',
      employeeName: 'Vijayan Nambiar'
    });

    // Afternoon session
    const afternoonClient = vijayanClients[(day * 2 - 1) % vijayanClients.length];
    const afternoonServices = day % 4 === 0 
      ? [services[0], services[3], services[6]] // Hair Cut + Clean Shave + Head Massage
      : day % 4 === 1 
        ? [services[0], services[1], services[2]] // Hair Cut + Beard + Hair Wash
        : day % 4 === 2
          ? [services[5], services[8]] // Facial + Threading
          : [services[0], services[5]]; // Hair Cut + Facial
    
    const afternoonTotal = afternoonServices.reduce((sum, s) => sum + s.price, 0);
    const afternoonTip = [25, 40, 50, 30, 70][day % 5];
    const afternoonStart = now - day * oneDay - 4 * oneHour;
    
    history.push({
      id: `vij_${String(day).padStart(2, '0')}_pm`,
      clientId: afternoonClient.id,
      client: afternoonClient,
      services: afternoonServices.map((s, idx) => ({
        ...s,
        status: ServiceStatus.COMPLETED,
        startedAt: afternoonStart + idx * 0.5 * oneHour,
        completedAt: afternoonStart + (idx + 1) * 0.5 * oneHour
      })),
      startTime: afternoonStart,
      endTime: afternoonStart + afternoonServices.length * 0.5 * oneHour,
      totalAmount: afternoonTotal,
      tipAmount: afternoonTip,
      paymentMethod: paymentMethods[(day + 1) % 3],
      type: sessionTypes[(day + 1) % 2],
      storeId: 'st1',
      employeeId: 'EMP-001',
      employeeName: 'Vijayan Nambiar'
    });
  }
  
  return history;
};

const vijayanHistory = generateVijayanHistory();

export const MOCK_HISTORY: ActiveSession[] = [
  ...vijayanHistory,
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
