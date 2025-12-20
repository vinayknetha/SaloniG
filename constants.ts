
import { Service, Client } from './types';

export const AVAILABLE_SERVICES: Service[] = [
  { id: '1', name: 'Standard Haircut', price: 25, estimatedDuration: 30 },
  { id: '2', name: 'Beard Trim & Shape', price: 15, estimatedDuration: 20 },
  { id: '3', name: 'Hair Wash & Conditioning', price: 10, estimatedDuration: 15 },
  { id: '4', name: 'Luxury Shave', price: 20, estimatedDuration: 25 },
  { id: '5', name: 'Hair Color (Roots)', price: 40, estimatedDuration: 60 },
  { id: '6', name: 'Facial Massage', price: 15, estimatedDuration: 15 },
  { id: '7', name: 'Head Massage', price: 12, estimatedDuration: 10 },
];

export const MOCK_CLIENTS: Client[] = [
  { id: 'c1', name: 'John Doe', phone: '1234567890', email: 'john@example.com' },
  { id: 'c2', name: 'Jane Smith', phone: '0987654321', email: 'jane@example.com' },
  { id: 'c3', name: 'Alex Johnson', phone: '5551234567', email: 'alex@work.com' },
];
