/**
 * Status-related constants
 * Centralized from AppointmentsDashboard.tsx for reuse across components
 */

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type BookingSource =
  | 'online_website'
  | 'online_app'
  | 'phone'
  | 'walk_in'
  | 'social_media'
  | 'marketplace';

export type SessionStatus =
  | 'active'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'completed'
  | 'failed'
  | 'refunded';

export interface StatusColorConfig {
  bg: string;
  text: string;
  border: string;
}

/**
 * Color configurations for appointment/session statuses
 */
export const STATUS_COLORS: Record<string, StatusColorConfig> = {
  // Appointment statuses
  pending: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
  confirmed: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
  checked_in: { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/30' },
  in_progress: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
  completed: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
  cancelled: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
  no_show: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/30' },

  // Additional statuses
  active: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
  failed: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
  refunded: { bg: 'bg-orange-500/10', text: 'text-orange-400', border: 'border-orange-500/30' },

  // Cash request statuses
  requested: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
  approved: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
  rejected: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
  disbursed: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },

  // Commission statuses
  paid: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
  draft: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/30' }
};

/**
 * Display labels for appointment statuses
 */
export const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  checked_in: 'Checked In',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
  active: 'Active',
  failed: 'Failed',
  refunded: 'Refunded',
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  disbursed: 'Disbursed',
  paid: 'Paid',
  draft: 'Draft'
};

/**
 * Display labels for booking sources
 */
export const BOOKING_SOURCE_LABELS: Record<string, string> = {
  online_website: 'Website',
  online_app: 'App',
  phone: 'Phone',
  walk_in: 'Walk-in',
  social_media: 'Social',
  marketplace: 'Marketplace'
};

/**
 * Display labels for payment methods
 */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  online: 'Online',
  split: 'Split Payment'
};

/**
 * Display labels for session types
 */
export const SESSION_TYPE_LABELS: Record<string, string> = {
  'walk-in': 'Walk-in',
  'appointment': 'Appointment',
  'online': 'Online Booking'
};

/**
 * Get status color config with fallback
 */
export const getStatusColor = (status: string): StatusColorConfig => {
  return STATUS_COLORS[status] || STATUS_COLORS.pending;
};

/**
 * Get status label with fallback
 */
export const getStatusLabel = (status: string): string => {
  return STATUS_LABELS[status] || status;
};

/**
 * Get booking source label with fallback
 */
export const getBookingSourceLabel = (source: string): string => {
  return BOOKING_SOURCE_LABELS[source] || source;
};
