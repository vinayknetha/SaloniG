import { Pool } from 'pg';

export interface FiscalPeriod {
  start: string;   // "2026-03-08"
  end: string;     // "2026-04-07"
  label: string;   // "Mar 8 - Apr 7, 2026"
}

export interface FiscalConfig {
  type: 'monthly_calendar' | 'monthly_custom' | 'weekly' | 'biweekly';
  startDay: number;         // day of month for monthly_custom (e.g., 8)
  referenceDate: string | null; // for weekly/biweekly
  payDay: number;           // salary pay day
}

const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const labelDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export class FiscalPeriodService {
  private pool: Pool;
  private configCache: Map<string, { config: FiscalConfig; cachedAt: number }> = new Map();

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async getConfig(businessId: string): Promise<FiscalConfig> {
    // Cache for 60 seconds
    const cached = this.configCache.get(businessId);
    if (cached && Date.now() - cached.cachedAt < 60000) return cached.config;

    const result = await this.pool.query(
      `SELECT fiscal_period_type, fiscal_period_start_day, fiscal_reference_date, salary_pay_day
       FROM salary_settings WHERE business_id = $1`,
      [businessId]
    );

    const row = result.rows[0];
    const config: FiscalConfig = {
      type: (row?.fiscal_period_type as FiscalConfig['type']) || 'monthly_calendar',
      startDay: row?.fiscal_period_start_day ?? 1,
      referenceDate: row?.fiscal_reference_date ? fmt(new Date(row.fiscal_reference_date)) : null,
      payDay: row?.salary_pay_day ?? 8,
    };

    this.configCache.set(businessId, { config, cachedAt: Date.now() });
    return config;
  }

  /** Get the fiscal period containing a given date */
  getPeriodForDate(config: FiscalConfig, date: Date): FiscalPeriod {
    switch (config.type) {
      case 'monthly_calendar':
        return this.calendarMonthPeriod(date);
      case 'monthly_custom':
        return this.customMonthPeriod(config.startDay, date);
      case 'weekly':
        return this.weeklyPeriod(config.referenceDate!, date, 7);
      case 'biweekly':
        return this.weeklyPeriod(config.referenceDate!, date, 14);
      default:
        return this.calendarMonthPeriod(date);
    }
  }

  /** Get current fiscal period for a business */
  async getCurrentPeriod(businessId: string): Promise<FiscalPeriod> {
    const config = await this.getConfig(businessId);
    return this.getPeriodForDate(config, new Date());
  }

  /** Get previous fiscal period */
  async getPreviousPeriod(businessId: string, relativeTo?: Date): Promise<FiscalPeriod> {
    const config = await this.getConfig(businessId);
    const current = this.getPeriodForDate(config, relativeTo || new Date());
    const prevDate = new Date(current.start);
    prevDate.setDate(prevDate.getDate() - 1);
    return this.getPeriodForDate(config, prevDate);
  }

  /** Get the fiscal period whose salary hasn't been paid yet */
  async getPendingSalaryPeriod(businessId: string): Promise<FiscalPeriod> {
    const config = await this.getConfig(businessId);
    const now = new Date();
    const current = this.getPeriodForDate(config, now);

    // For monthly types: if today < payDay within the current period, salary for PREVIOUS period is pending
    // For weekly/biweekly: current period is always "pending" until it ends
    if (config.type === 'monthly_calendar' || config.type === 'monthly_custom') {
      // Check if we're before the pay day in the current period
      if (now.getDate() < config.payDay) {
        // Previous period's salary not yet paid
        const prevDate = new Date(current.start);
        prevDate.setDate(prevDate.getDate() - 1);
        return this.getPeriodForDate(config, prevDate);
      }
    }
    return current;
  }

  /** Get next period after a given period start date */
  getNextPeriod(config: FiscalConfig, currentStart: string): FiscalPeriod {
    const startDate = new Date(currentStart);
    switch (config.type) {
      case 'monthly_calendar': {
        const next = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 1);
        return this.calendarMonthPeriod(next);
      }
      case 'monthly_custom': {
        const next = new Date(startDate.getFullYear(), startDate.getMonth() + 1, config.startDay);
        return this.customMonthPeriod(config.startDay, next);
      }
      case 'weekly':
      case 'biweekly': {
        const days = config.type === 'weekly' ? 7 : 14;
        const next = new Date(startDate);
        next.setDate(next.getDate() + days);
        return this.weeklyPeriod(config.referenceDate!, next, days);
      }
      default:
        return this.calendarMonthPeriod(startDate);
    }
  }

  /** Get the advance window for a salary period (may extend beyond period end) */
  getAdvanceWindow(config: FiscalConfig, period: FiscalPeriod): { start: string; end: string } {
    if (config.type === 'monthly_calendar' || config.type === 'monthly_custom') {
      // Advances for this period include those taken up to payDay - 1 of the next period
      const periodEnd = new Date(period.end);
      const nextPeriod = this.getNextPeriod(config, period.start);
      const nextStart = new Date(nextPeriod.start);
      // Advance window end = payDay - 1 days into the next period
      const advEnd = new Date(nextStart);
      advEnd.setDate(advEnd.getDate() + config.payDay - 2); // payDay - 1 days after next period start
      // But don't go past next period end
      const cappedEnd = advEnd < new Date(nextPeriod.end) ? fmt(advEnd) : nextPeriod.end;
      return { start: period.start, end: cappedEnd };
    }
    // For weekly/biweekly: advance window = the period itself (no grace)
    return { start: period.start, end: period.end };
  }

  // --- Period calculators ---

  private calendarMonthPeriod(date: Date): FiscalPeriod {
    const y = date.getFullYear();
    const m = date.getMonth();
    const start = new Date(y, m, 1);
    const end = new Date(y, m + 1, 0);
    return {
      start: fmt(start),
      end: fmt(end),
      label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    };
  }

  private customMonthPeriod(startDay: number, date: Date): FiscalPeriod {
    const y = date.getFullYear();
    const m = date.getMonth();
    const d = date.getDate();

    let periodStart: Date;
    let periodEnd: Date;

    if (d >= startDay) {
      // We're in the period that started this month
      const clampedStart = Math.min(startDay, lastDayOfMonth(y, m + 1));
      periodStart = new Date(y, m, clampedStart);
      const nextMonth = m + 1;
      const nextYear = nextMonth > 11 ? y + 1 : y;
      const nextM = nextMonth > 11 ? 0 : nextMonth;
      const clampedEnd = Math.min(startDay - 1, lastDayOfMonth(nextYear, nextM + 1));
      periodEnd = new Date(nextYear, nextM, clampedEnd);
    } else {
      // We're in the period that started last month
      const prevMonth = m - 1;
      const prevYear = prevMonth < 0 ? y - 1 : y;
      const prevM = prevMonth < 0 ? 11 : prevMonth;
      const clampedStart = Math.min(startDay, lastDayOfMonth(prevYear, prevM + 1));
      periodStart = new Date(prevYear, prevM, clampedStart);
      const clampedEnd = Math.min(startDay - 1, lastDayOfMonth(y, m + 1));
      periodEnd = new Date(y, m, clampedEnd);
    }

    const startLabel = labelDate(periodStart);
    const endLabel = labelDate(periodEnd);
    const yearLabel = periodStart.getFullYear() === periodEnd.getFullYear()
      ? String(periodEnd.getFullYear())
      : `${periodStart.getFullYear()}-${periodEnd.getFullYear()}`;

    return {
      start: fmt(periodStart),
      end: fmt(periodEnd),
      label: `${startLabel} - ${endLabel}, ${yearLabel}`,
    };
  }

  private weeklyPeriod(referenceDate: string, date: Date, days: number): FiscalPeriod {
    const ref = new Date(referenceDate);
    const diff = Math.floor((date.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    const periodIndex = Math.floor(diff / days);
    const periodStart = new Date(ref);
    periodStart.setDate(periodStart.getDate() + periodIndex * days);
    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodEnd.getDate() + days - 1);

    return {
      start: fmt(periodStart),
      end: fmt(periodEnd),
      label: `${labelDate(periodStart)} - ${labelDate(periodEnd)}, ${periodEnd.getFullYear()}`,
    };
  }
}
