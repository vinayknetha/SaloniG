/**
 * Formatting utility functions
 * Extracted from multiple components to eliminate duplication
 */

/**
 * Format time string (HH:MM or HH:MM:SS) to 12-hour format
 * @param timeStr - Time in HH:MM or HH:MM:SS format
 * @returns Formatted time like "2:30 PM"
 */
export const formatTime = (timeStr: string): string => {
  if (!timeStr) return '';
  const [hours, minutes] = timeStr.split(':');
  const h = parseInt(hours, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${minutes} ${ampm}`;
};

/**
 * Format ISO date string to readable date/time format
 * @param dateStr - ISO date string
 * @returns Formatted string like "15 Jan, 2:30 PM"
 */
export const formatDateTime = (dateStr?: string): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Format ISO date string with "Today"/"Yesterday" labels
 * @param dateStr - ISO date string
 * @returns Formatted string like "Today, 2:30 PM" or "15 Jan, 2:30 PM"
 */
export const formatDateTimeWithLabel = (dateStr?: string): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const isToday = date.toDateString() === now.toDateString();
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const timeStr = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  if (isToday) return `Today, ${timeStr}`;
  if (isYesterday) return `Yesterday, ${timeStr}`;

  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

/**
 * Mask phone number for privacy (shows first 3 and last 2 digits)
 * @param phone - Phone number string
 * @returns Masked phone like "987****21"
 */
export const maskPhone = (phone: string): string => {
  if (!phone || phone.length < 6) return phone;
  return phone.slice(0, 3) + '****' + phone.slice(-2);
};

/**
 * Format phone number with country code
 * @param phone - 10-digit phone number
 * @param countryCode - Country code (default: +91 for India)
 * @returns Formatted phone like "+91 98765 43210"
 */
export const formatPhone = (phone: string, countryCode: string = '+91'): string => {
  if (!phone || phone.length !== 10) return phone;
  return `${countryCode} ${phone.slice(0, 5)} ${phone.slice(5)}`;
};

/**
 * Truncate text with ellipsis
 * @param text - Text to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated text with "..." if needed
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (!text || text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
};

/**
 * Format file size in human-readable format
 * @param bytes - Size in bytes
 * @returns Formatted size like "1.5 MB"
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Format percentage with specified decimal places
 * @param value - Decimal value (0.15 = 15%)
 * @param decimals - Number of decimal places
 * @returns Formatted percentage like "15.5%"
 */
export const formatPercentage = (value: number, decimals: number = 1): string => {
  return (value * 100).toFixed(decimals) + '%';
};

/**
 * Capitalize first letter of each word
 * @param text - Text to capitalize
 * @returns Capitalized text
 */
export const capitalizeWords = (text: string): string => {
  if (!text) return '';
  return text
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/**
 * Convert snake_case or kebab-case to Title Case
 * @param text - Text in snake_case or kebab-case
 * @returns Title Case text
 */
export const toTitleCase = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/[-_]/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

/**
 * Format number with Indian number system (lakhs, crores)
 * @param num - Number to format
 * @returns Formatted number like "1,23,456"
 */
export const formatIndianNumber = (num: number): string => {
  const numStr = Math.abs(num).toString();
  let result = '';
  let count = 0;

  for (let i = numStr.length - 1; i >= 0; i--) {
    if (count === 3 || (count > 3 && (count - 3) % 2 === 0)) {
      result = ',' + result;
    }
    result = numStr[i] + result;
    count++;
  }

  return num < 0 ? '-' + result : result;
};

/**
 * Format number as currency (INR)
 * @param amount - Amount to format
 * @param showSymbol - Whether to show currency symbol
 * @returns Formatted currency like "₹1,23,456"
 */
export const formatCurrency = (amount: number, showSymbol: boolean = true): string => {
  const formatted = formatIndianNumber(Math.round(amount));
  return showSymbol ? `₹${formatted}` : formatted;
};
