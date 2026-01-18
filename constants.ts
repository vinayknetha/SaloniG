
import { Service, Client, ActiveSession } from './types';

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

export const MOCK_CLIENTS: Client[] = [];

export const MOCK_HISTORY: ActiveSession[] = [];

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};
