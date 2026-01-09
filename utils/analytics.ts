import type { ActiveSession, Employee, SessionService } from '../types';

// Re-export ActiveSession as ServiceHistory for backward compatibility
export type ServiceHistory = ActiveSession;

// Chart color palette
export const chartColors = {
  primary: 'rgb(99, 102, 241)',       // Indigo-500
  primaryLight: 'rgba(99, 102, 241, 0.2)',
  secondary: 'rgb(139, 92, 246)',     // Violet-500
  secondaryLight: 'rgba(139, 92, 246, 0.2)',
  success: 'rgb(34, 197, 94)',        // Green-500
  successLight: 'rgba(34, 197, 94, 0.2)',
  warning: 'rgb(245, 158, 11)',       // Amber-500
  warningLight: 'rgba(245, 158, 11, 0.2)',
  danger: 'rgb(239, 68, 68)',         // Red-500
  dangerLight: 'rgba(239, 68, 68, 0.2)',
  info: 'rgb(59, 130, 246)',          // Blue-500
  infoLight: 'rgba(59, 130, 246, 0.2)',
  gray: 'rgb(107, 114, 128)',         // Gray-500
  grayLight: 'rgba(107, 114, 128, 0.2)'
};

// Extended color palette for multiple series
export const colorPalette = [
  'rgb(99, 102, 241)',   // Indigo
  'rgb(34, 197, 94)',    // Green
  'rgb(245, 158, 11)',   // Amber
  'rgb(239, 68, 68)',    // Red
  'rgb(139, 92, 246)',   // Violet
  'rgb(59, 130, 246)',   // Blue
  'rgb(236, 72, 153)',   // Pink
  'rgb(20, 184, 166)',   // Teal
  'rgb(251, 146, 60)',   // Orange
  'rgb(168, 162, 158)'   // Stone
];

export const colorPaletteLight = colorPalette.map(c => c.replace('rgb', 'rgba').replace(')', ', 0.2)'));

// Types for analytics
export interface RevenueDataPoint {
  date: string;
  label: string;
  revenue: number;
  tips: number;
  sessions: number;
}

export interface ServicePopularity {
  serviceName: string;
  count: number;
  revenue: number;
  percentage: number;
}

export interface StaffMetrics {
  staffId: string;
  staffName: string;
  sessions: number;
  revenue: number;
  tips: number;
  avgTicket: number;
  avgRating?: number;
}

export interface PeakHourData {
  hour: number;
  dayOfWeek: number;
  dayName: string;
  count: number;
  intensity: number; // 0-1 scale
}

export interface KPIData {
  totalRevenue: number;
  totalSessions: number;
  totalTips: number;
  avgTicket: number;
  newCustomers: number;
  returningCustomers: number;
  retentionRate: number;
}

// Helper: Get start of period
function getStartOfPeriod(date: Date, period: 'day' | 'week' | 'month'): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);

  if (period === 'week') {
    const day = d.getDay();
    d.setDate(d.getDate() - day); // Start of week (Sunday)
  } else if (period === 'month') {
    d.setDate(1);
  }

  return d;
}

// Helper: Format date for labels
function formatDateLabel(date: Date, period: 'day' | 'week' | 'month'): string {
  if (period === 'day') {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } else if (period === 'week') {
    return `Week of ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
}

// Helper: Get date key for grouping
function getDateKey(date: Date, period: 'day' | 'week' | 'month'): string {
  const d = getStartOfPeriod(date, period);
  return d.toISOString().split('T')[0];
}

/**
 * Aggregate revenue by time period
 */
export function aggregateRevenueByPeriod(
  history: ServiceHistory[],
  period: 'day' | 'week' | 'month',
  dateRange?: { from: Date; to: Date }
): RevenueDataPoint[] {
  const grouped = new Map<string, { revenue: number; tips: number; sessions: number; date: Date }>();

  for (const session of history) {
    const sessionDate = new Date(session.startTime);

    // Filter by date range if provided
    if (dateRange) {
      if (sessionDate < dateRange.from || sessionDate > dateRange.to) continue;
    }

    const key = getDateKey(sessionDate, period);
    const existing = grouped.get(key) || { revenue: 0, tips: 0, sessions: 0, date: getStartOfPeriod(sessionDate, period) };

    existing.revenue += session.totalAmount || 0;
    existing.tips += session.tipAmount || 0;
    existing.sessions += 1;

    grouped.set(key, existing);
  }

  // Convert to array and sort by date
  return Array.from(grouped.entries())
    .map(([key, data]) => ({
      date: key,
      label: formatDateLabel(data.date, period),
      revenue: Math.round(data.revenue * 100) / 100,
      tips: Math.round(data.tips * 100) / 100,
      sessions: data.sessions
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Calculate service popularity (top services)
 */
export function calculateServicePopularity(
  history: ServiceHistory[],
  limit: number = 10
): ServicePopularity[] {
  const serviceMap = new Map<string, { count: number; revenue: number }>();

  for (const session of history) {
    if (session.services) {
      for (const service of session.services) {
        const name = service.name || 'Unknown Service';
        const existing = serviceMap.get(name) || { count: 0, revenue: 0 };
        existing.count += 1;
        existing.revenue += service.price || 0;
        serviceMap.set(name, existing);
      }
    }
  }

  const total = Array.from(serviceMap.values()).reduce((sum, s) => sum + s.count, 0);

  return Array.from(serviceMap.entries())
    .map(([serviceName, data]) => ({
      serviceName,
      count: data.count,
      revenue: Math.round(data.revenue * 100) / 100,
      percentage: total > 0 ? Math.round((data.count / total) * 1000) / 10 : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/**
 * Calculate staff performance metrics
 */
export function calculateStaffMetrics(
  history: ServiceHistory[],
  staffList: Employee[]
): StaffMetrics[] {
  const staffMap = new Map<string, { sessions: number; revenue: number; tips: number }>();

  // Initialize all staff
  for (const staff of staffList) {
    staffMap.set(staff.id, { sessions: 0, revenue: 0, tips: 0 });
  }

  // Aggregate from history
  for (const session of history) {
    if (session.employeeId) {
      const existing = staffMap.get(session.employeeId) || { sessions: 0, revenue: 0, tips: 0 };
      existing.sessions += 1;
      existing.revenue += session.totalAmount || 0;
      existing.tips += session.tipAmount || 0;
      staffMap.set(session.employeeId, existing);
    }
  }

  // Build results with staff names
  const results: StaffMetrics[] = [];

  for (const staff of staffList) {
    const data = staffMap.get(staff.id);
    if (data && data.sessions > 0) {
      results.push({
        staffId: staff.id,
        staffName: staff.name,
        sessions: data.sessions,
        revenue: Math.round(data.revenue * 100) / 100,
        tips: Math.round(data.tips * 100) / 100,
        avgTicket: data.sessions > 0 ? Math.round((data.revenue / data.sessions) * 100) / 100 : 0
      });
    }
  }

  return results.sort((a, b) => b.revenue - a.revenue);
}

/**
 * Calculate peak hours heatmap data
 */
export function calculatePeakHours(history: ServiceHistory[]): PeakHourData[] {
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Initialize 7 days x 24 hours grid
  const grid: number[][] = Array(7).fill(null).map(() => Array(24).fill(0));

  for (const session of history) {
    const date = new Date(session.startTime);
    const dayOfWeek = date.getDay();
    const hour = date.getHours();
    grid[dayOfWeek][hour]++;
  }

  // Find max for normalization
  const maxCount = Math.max(...grid.flat());

  // Convert to array format
  const result: PeakHourData[] = [];

  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const count = grid[day][hour];
      result.push({
        hour,
        dayOfWeek: day,
        dayName: DAY_NAMES[day],
        count,
        intensity: maxCount > 0 ? count / maxCount : 0
      });
    }
  }

  return result;
}

/**
 * Calculate key performance indicators
 */
export function calculateKPIs(
  history: ServiceHistory[],
  dateRange?: { from: Date; to: Date }
): KPIData {
  let filtered = history;

  if (dateRange) {
    filtered = history.filter(s => {
      const d = new Date(s.startTime);
      return d >= dateRange.from && d <= dateRange.to;
    });
  }

  const totalRevenue = filtered.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
  const totalTips = filtered.reduce((sum, s) => sum + (s.tipAmount || 0), 0);
  const totalSessions = filtered.length;

  // Track unique customers (use client phone or clientId as identifier)
  const customerIds = new Set<string>();
  const customerFirstSeen = new Map<string, Date>();

  for (const session of history) {
    const customerId = session.client?.phone || session.clientId;
    if (customerId) {
      customerIds.add(customerId);
      const firstDate = customerFirstSeen.get(customerId);
      const sessionDate = new Date(session.startTime);
      if (!firstDate || sessionDate < firstDate) {
        customerFirstSeen.set(customerId, sessionDate);
      }
    }
  }

  // Count new vs returning in the period
  let newCustomers = 0;
  let returningCustomers = 0;
  const seenInPeriod = new Set<string>();

  for (const session of filtered) {
    const customerId = session.client?.phone || session.clientId;
    if (customerId && !seenInPeriod.has(customerId)) {
      seenInPeriod.add(customerId);
      const firstDate = customerFirstSeen.get(customerId);
      if (firstDate && dateRange && firstDate >= dateRange.from) {
        newCustomers++;
      } else {
        returningCustomers++;
      }
    }
  }

  const totalCustomersInPeriod = newCustomers + returningCustomers;

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalSessions,
    totalTips: Math.round(totalTips * 100) / 100,
    avgTicket: totalSessions > 0 ? Math.round((totalRevenue / totalSessions) * 100) / 100 : 0,
    newCustomers,
    returningCustomers,
    retentionRate: totalCustomersInPeriod > 0
      ? Math.round((returningCustomers / totalCustomersInPeriod) * 100)
      : 0
  };
}

/**
 * Compare two periods
 */
export function comparePeriods(
  current: KPIData,
  previous: KPIData
): Record<string, { value: number; change: number; changePercent: number }> {
  const metrics = ['totalRevenue', 'totalSessions', 'totalTips', 'avgTicket'] as const;
  const result: Record<string, { value: number; change: number; changePercent: number }> = {};

  for (const metric of metrics) {
    const currentValue = current[metric];
    const previousValue = previous[metric];
    const change = currentValue - previousValue;
    const changePercent = previousValue > 0 ? Math.round((change / previousValue) * 100) : 0;

    result[metric] = { value: currentValue, change, changePercent };
  }

  return result;
}

/**
 * Get date range for common periods
 */
export function getDateRange(period: 'today' | 'week' | 'month' | 'quarter' | 'year'): { from: Date; to: Date } {
  const now = new Date();
  const to = new Date(now);
  to.setHours(23, 59, 59, 999);

  const from = new Date(now);
  from.setHours(0, 0, 0, 0);

  switch (period) {
    case 'today':
      break;
    case 'week':
      from.setDate(from.getDate() - 6);
      break;
    case 'month':
      from.setDate(1);
      break;
    case 'quarter':
      from.setMonth(Math.floor(from.getMonth() / 3) * 3, 1);
      break;
    case 'year':
      from.setMonth(0, 1);
      break;
  }

  return { from, to };
}

/**
 * Get previous period for comparison
 */
export function getPreviousPeriodRange(period: 'today' | 'week' | 'month' | 'quarter' | 'year'): { from: Date; to: Date } {
  const current = getDateRange(period);
  const duration = current.to.getTime() - current.from.getTime();

  return {
    from: new Date(current.from.getTime() - duration - 1),
    to: new Date(current.from.getTime() - 1)
  };
}
