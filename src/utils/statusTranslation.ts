import { TFunction } from 'i18next';

// Appointment/Service status types
export type AppointmentStatus = 'pending' | 'confirmed' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

// Get translated status label
export const getStatusLabel = (status: string, t: TFunction): string => {
  const statusMap: Record<string, string> = {
    'pending': t('common:status.pending'),
    'confirmed': t('common:status.confirmed'),
    'checked_in': t('common:status.checkedIn'),
    'in_progress': t('common:status.inProgress'),
    'completed': t('common:status.completed'),
    'cancelled': t('common:status.cancelled'),
    'no_show': t('common:status.noShow'),
    'on_break': t('common:status.onBreak'),
    'clocked_in': t('common:status.clockedIn'),
    'idle': t('common:status.idle'),
    // Handle variations in casing/formatting
    'PENDING': t('common:status.pending'),
    'CONFIRMED': t('common:status.confirmed'),
    'CHECKED_IN': t('common:status.checkedIn'),
    'IN_PROGRESS': t('common:status.inProgress'),
    'COMPLETED': t('common:status.completed'),
    'CANCELLED': t('common:status.cancelled'),
    'NO_SHOW': t('common:status.noShow'),
    'ON_BREAK': t('common:status.onBreak'),
    'CLOCKED_IN': t('common:status.clockedIn'),
    'IDLE': t('common:status.idle'),
  };

  return statusMap[status] || status;
};

// Get payment method label
export const getPaymentMethodLabel = (method: string, t: TFunction): string => {
  const methodMap: Record<string, string> = {
    'cash': t('common:payment.cash'),
    'CASH': t('common:payment.cash'),
    'upi': t('common:payment.upi'),
    'UPI': t('common:payment.upi'),
    'online': t('common:payment.online'),
    'ONLINE': t('common:payment.online'),
    'card': t('common:payment.card'),
    'CARD': t('common:payment.card'),
  };

  return methodMap[method] || method;
};

// Get gender label
export const getGenderLabel = (gender: string, t: TFunction): string => {
  const genderMap: Record<string, string> = {
    'male': t('common:gender.male'),
    'MALE': t('common:gender.male'),
    'female': t('common:gender.female'),
    'FEMALE': t('common:gender.female'),
    'other': t('common:gender.other'),
    'OTHER': t('common:gender.other'),
  };

  return genderMap[gender] || gender;
};

// Get client category label
export const getClientCategoryLabel = (category: string, t: TFunction): string => {
  const categoryMap: Record<string, string> = {
    'adult': t('common:clientCategory.adult'),
    'ADULT': t('common:clientCategory.adult'),
    'child': t('common:clientCategory.child'),
    'CHILD': t('common:clientCategory.child'),
  };

  return categoryMap[category] || category;
};

// Get session type label
export const getSessionTypeLabel = (type: string, t: TFunction): string => {
  const typeMap: Record<string, string> = {
    'walk_in': t('session:sessionType.walkIn'),
    'WALK_IN': t('session:sessionType.walkIn'),
    'online_booking': t('session:sessionType.online'),
    'ONLINE_BOOKING': t('session:sessionType.online'),
    'phone_booking': t('session:sessionType.phone'),
    'PHONE_BOOKING': t('session:sessionType.phone'),
  };

  return typeMap[type] || type;
};
