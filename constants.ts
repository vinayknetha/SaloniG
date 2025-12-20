
import { Service, Client } from './types';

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
];

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};
