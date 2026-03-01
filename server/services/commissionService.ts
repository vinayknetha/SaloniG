import { Pool } from 'pg';

interface CommissionRule {
  ruleId: string;
  staffId: string | null;
  storeId: string | null;
  ruleName: string;
  commissionType: 'percentage' | 'flat' | 'tiered' | 'hybrid';
  basePercentage: number | null;
  flatAmount: number | null;
  minServiceAmount: number | null;
  tierStructure: TierConfig[] | null;
  tipSharePercentage: number;
  priority: number;
}

interface TierConfig {
  min: number;
  max?: number;
  rate: number;
}

interface ServiceHistoryRecord {
  id: string;
  totalAmount: number;
  tipAmount: number;
  employeeId: string;
  storeId: string;
  endTime: Date;
  splitPayments: any;
}

interface CommissionCalculation {
  serviceAmount: number;
  tipAmount: number;
  commissionAmount: number;
  tipShare: number;
  ruleApplied: string;
  commissionType: string;
  rate: number;
}

interface EarningsSummary {
  staffId: string;
  staffName: string;
  period: string;
  totalServices: number;
  totalServiceAmount: number;
  totalTips: number;
  totalCommission: number;
  totalTipShare: number;
  pendingAmount: number;
  approvedAmount: number;
  paidAmount: number;
  netEarnings: number;
}

export class CommissionService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  /**
   * Get applicable commission rule for a staff member
   */
  async getApplicableRule(staffId: string, storeId: string): Promise<CommissionRule | null> {
    const result = await this.pool.query(`
      SELECT
        rule_id as "ruleId",
        staff_id as "staffId",
        store_id as "storeId",
        rule_name as "ruleName",
        commission_type as "commissionType",
        base_percentage as "basePercentage",
        flat_amount as "flatAmount",
        min_service_amount as "minServiceAmount",
        tier_structure as "tierStructure",
        tip_share_percentage as "tipSharePercentage",
        priority
      FROM commission_rules
      WHERE is_active = true
        AND is_deleted = false
        AND (staff_id = $1 OR staff_id IS NULL)
        AND (store_id = $2 OR store_id IS NULL)
        AND effective_from <= CURRENT_DATE
        AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
      ORDER BY
        CASE WHEN staff_id = $1 THEN 1 ELSE 2 END,
        CASE WHEN store_id = $2 THEN 1 ELSE 2 END,
        priority DESC
      LIMIT 1
    `, [staffId, storeId]);

    return result.rows[0] || null;
  }

  /**
   * Calculate commission for a single service
   */
  calculateCommission(
    serviceAmount: number,
    tipAmount: number,
    rule: CommissionRule
  ): CommissionCalculation {
    let commissionAmount = 0;
    let rate = 0;

    // Check minimum service amount
    if (rule.minServiceAmount && serviceAmount < rule.minServiceAmount) {
      return {
        serviceAmount,
        tipAmount,
        commissionAmount: 0,
        tipShare: tipAmount * (rule.tipSharePercentage / 100),
        ruleApplied: rule.ruleName,
        commissionType: rule.commissionType,
        rate: 0
      };
    }

    switch (rule.commissionType) {
      case 'percentage':
        rate = rule.basePercentage || 0;
        commissionAmount = serviceAmount * (rate / 100);
        break;

      case 'flat':
        rate = rule.flatAmount || 0;
        commissionAmount = rate;
        break;

      case 'tiered':
        if (rule.tierStructure && rule.tierStructure.length > 0) {
          const applicableTier = rule.tierStructure.find(
            tier => serviceAmount >= tier.min && (!tier.max || serviceAmount <= tier.max)
          );
          if (applicableTier) {
            rate = applicableTier.rate;
            commissionAmount = serviceAmount * (rate / 100);
          }
        }
        break;

      case 'hybrid':
        // Hybrid: flat amount + percentage
        const flatPart = rule.flatAmount || 0;
        const percentPart = serviceAmount * ((rule.basePercentage || 0) / 100);
        commissionAmount = flatPart + percentPart;
        rate = rule.basePercentage || 0;
        break;
    }

    const tipShare = tipAmount * (rule.tipSharePercentage / 100);

    return {
      serviceAmount,
      tipAmount,
      commissionAmount: Math.round(commissionAmount * 100) / 100,
      tipShare: Math.round(tipShare * 100) / 100,
      ruleApplied: rule.ruleName,
      commissionType: rule.commissionType,
      rate
    };
  }

  /**
   * Process service history and create commission entries for a period
   */
  async processServiceHistoryCommissions(
    storeId: string,
    dateFrom: string,
    dateTo: string,
    staffId?: string
  ): Promise<{ processed: number; totalCommission: number; entries: string[] }> {
    // Get business timezone for accurate date filtering
    let btz = 'Asia/Kolkata';
    try {
      const tzResult = await this.pool.query(
        `SELECT s.timezone FROM stores s WHERE s.store_id = $1`,
        [storeId]
      );
      if (tzResult.rows[0]?.timezone) {
        btz = tzResult.rows[0].timezone;
      } else {
        const btzResult = await this.pool.query(
          `SELECT b.timezone FROM businesses b JOIN stores s ON s.business_id = b.business_id WHERE s.store_id = $1`,
          [storeId]
        );
        if (btzResult.rows[0]?.timezone) btz = btzResult.rows[0].timezone;
      }
    } catch { /* fallback to Asia/Kolkata */ }

    // Get unprocessed service history records
    let query = `
      SELECT
        sh.id,
        sh.total_amount as "totalAmount",
        sh.tip_amount as "tipAmount",
        sh.employee_id as "employeeId",
        sh.store_id as "storeId",
        sh.end_time as "endTime",
        sh.split_payments as "splitPayments"
      FROM service_history sh
      LEFT JOIN commission_entries ce ON ce.source_id = sh.id AND ce.source_type = 'service_history'
      WHERE sh.store_id = $1
        AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $4) >= $2::date
        AND DATE(sh.end_time AT TIME ZONE 'UTC' AT TIME ZONE $4) <= $3::date
        AND sh.employee_id IS NOT NULL
        AND ce.entry_id IS NULL
    `;
    const params: any[] = [storeId, dateFrom, dateTo, btz];

    if (staffId) {
      params.push(staffId);
      query += ` AND sh.employee_id = $${params.length}`;
    }

    const serviceHistory = await this.pool.query(query, params);
    const entries: string[] = [];
    let totalCommission = 0;

    for (const record of serviceHistory.rows as ServiceHistoryRecord[]) {
      const rule = await this.getApplicableRule(record.employeeId, record.storeId);

      if (!rule) {
        // Use default commission from staff table
        const staffResult = await this.pool.query(`
          SELECT commission_percentage as "commissionPercentage",
                 commission_type as "commissionType",
                 commission_enabled as "commissionEnabled"
          FROM staff WHERE staff_id = $1
        `, [record.employeeId]);

        if (!staffResult.rows[0]?.commissionEnabled) continue;

        const staffRate = parseFloat(staffResult.rows[0]?.commissionPercentage) || 10;
        const serviceAmount = parseFloat(String(record.totalAmount)) || 0;
        const commissionAmount = serviceAmount * (staffRate / 100);

        const entryResult = await this.pool.query(`
          INSERT INTO commission_entries (
            staff_id, store_id, source_type, source_id,
            service_amount, tip_amount, commission_type, commission_rate,
            commission_amount, entry_date, description, status
          ) VALUES ($1, $2, 'service_history', $3, $4, $5, 'percentage', $6, $7, $8, $9, 'pending')
          RETURNING entry_id
        `, [
          record.employeeId,
          record.storeId,
          record.id,
          record.totalAmount,
          record.tipAmount || 0,
          staffRate,
          commissionAmount,
          record.endTime,
          `Commission from service ${record.id}`
        ]);

        entries.push(entryResult.rows[0].entry_id);
        totalCommission += commissionAmount;
      } else {
        const calc = this.calculateCommission(parseFloat(String(record.totalAmount)) || 0, parseFloat(String(record.tipAmount)) || 0, rule);

        if (calc.commissionAmount > 0) {
          const entryResult = await this.pool.query(`
            INSERT INTO commission_entries (
              staff_id, store_id, source_type, source_id,
              service_amount, tip_amount, commission_type, commission_rate,
              commission_amount, entry_date, description, status
            ) VALUES ($1, $2, 'service_history', $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
            RETURNING entry_id
          `, [
            record.employeeId,
            record.storeId,
            record.id,
            calc.serviceAmount,
            calc.tipAmount,
            calc.commissionType,
            calc.rate,
            calc.commissionAmount,
            record.endTime,
            `Commission via ${calc.ruleApplied}`
          ]);

          entries.push(entryResult.rows[0].entry_id);
          totalCommission += calc.commissionAmount;
        }
      }
    }

    return {
      processed: entries.length,
      totalCommission: Math.round(totalCommission * 100) / 100,
      entries
    };
  }

  /**
   * Get earnings summary for a staff member
   */
  async getEarningsSummary(
    staffId: string,
    period: 'daily' | 'weekly' | 'monthly' | 'custom',
    date?: string,
    dateFrom?: string,
    dateTo?: string
  ): Promise<EarningsSummary> {
    let startDate: string;
    let endDate: string;
    const refDate = date ? new Date(date) : new Date();

    switch (period) {
      case 'daily':
        startDate = refDate.toISOString().split('T')[0];
        endDate = startDate;
        break;
      case 'weekly':
        const dayOfWeek = refDate.getDay();
        const weekStart = new Date(refDate);
        weekStart.setDate(refDate.getDate() - dayOfWeek);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        startDate = weekStart.toISOString().split('T')[0];
        endDate = weekEnd.toISOString().split('T')[0];
        break;
      case 'monthly':
        startDate = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);
        endDate = lastDay.toISOString().split('T')[0];
        break;
      case 'custom':
        startDate = dateFrom || new Date().toISOString().split('T')[0];
        endDate = dateTo || startDate;
        break;
      default:
        startDate = new Date().toISOString().split('T')[0];
        endDate = startDate;
    }

    // Get staff name
    const staffResult = await this.pool.query(`
      SELECT u.display_name as "staffName"
      FROM staff s JOIN users u ON s.user_id = u.user_id
      WHERE s.staff_id = $1
    `, [staffId]);

    // Get commission entries summary
    const summaryResult = await this.pool.query(`
      SELECT
        COUNT(*) as "totalServices",
        COALESCE(SUM(service_amount), 0) as "totalServiceAmount",
        COALESCE(SUM(tip_amount), 0) as "totalTips",
        COALESCE(SUM(commission_amount), 0) as "totalCommission",
        COALESCE(SUM(CASE WHEN status = 'pending' THEN commission_amount ELSE 0 END), 0) as "pendingAmount",
        COALESCE(SUM(CASE WHEN status = 'approved' THEN commission_amount ELSE 0 END), 0) as "approvedAmount",
        COALESCE(SUM(CASE WHEN status = 'paid' THEN commission_amount ELSE 0 END), 0) as "paidAmount"
      FROM commission_entries
      WHERE staff_id = $1
        AND entry_date >= $2
        AND entry_date <= $3
        AND is_deleted = false
    `, [staffId, startDate, endDate]);

    const summary = summaryResult.rows[0];

    return {
      staffId,
      staffName: staffResult.rows[0]?.staffName || 'Unknown',
      period: `${startDate} to ${endDate}`,
      totalServices: parseInt(summary.totalServices),
      totalServiceAmount: parseFloat(summary.totalServiceAmount),
      totalTips: parseFloat(summary.totalTips),
      totalCommission: parseFloat(summary.totalCommission),
      totalTipShare: parseFloat(summary.totalTips), // Assuming 100% tip share by default
      pendingAmount: parseFloat(summary.pendingAmount),
      approvedAmount: parseFloat(summary.approvedAmount),
      paidAmount: parseFloat(summary.paidAmount),
      netEarnings: parseFloat(summary.totalCommission) + parseFloat(summary.totalTips)
    };
  }

  /**
   * Create a payout batch for a staff member
   */
  async createPayout(
    staffId: string,
    periodStart: string,
    periodEnd: string,
    options: {
      storeId?: string;
      deductions?: number;
      bonuses?: number;
      paymentMethod?: string;
      notes?: string;
    } = {}
  ): Promise<{ payoutId: string; netAmount: number; entriesIncluded: number }> {
    // Get unpaid commission entries for the period
    let query = `
      SELECT entry_id, commission_amount, tip_amount, service_amount
      FROM commission_entries
      WHERE staff_id = $1
        AND entry_date >= $2
        AND entry_date <= $3
        AND status IN ('pending', 'approved')
        AND payout_id IS NULL
        AND is_deleted = false
    `;
    const params: any[] = [staffId, periodStart, periodEnd];

    if (options.storeId) {
      params.push(options.storeId);
      query += ` AND store_id = $${params.length}`;
    }

    const entriesResult = await this.pool.query(query, params);

    if (entriesResult.rows.length === 0) {
      throw new Error('No commission entries found for the specified period');
    }

    const totalCommission = entriesResult.rows.reduce((sum, e) => sum + parseFloat(e.commission_amount), 0);
    const totalTips = entriesResult.rows.reduce((sum, e) => sum + parseFloat(e.tip_amount), 0);
    const totalServices = entriesResult.rows.reduce((sum, e) => sum + parseFloat(e.service_amount), 0);
    const deductions = options.deductions || 0;
    const bonuses = options.bonuses || 0;
    const netAmount = totalCommission + totalTips - deductions + bonuses;

    // Create payout record
    const payoutResult = await this.pool.query(`
      INSERT INTO commission_payouts (
        staff_id, store_id, period_start, period_end,
        total_services, total_commission, total_tips,
        deductions, bonuses, net_amount,
        payment_method, notes, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'draft')
      RETURNING payout_id
    `, [
      staffId,
      options.storeId || null,
      periodStart,
      periodEnd,
      totalServices,
      totalCommission,
      totalTips,
      deductions,
      bonuses,
      netAmount,
      options.paymentMethod || null,
      options.notes || null
    ]);

    const payoutId = payoutResult.rows[0].payout_id;

    // Link entries to payout
    const entryIds = entriesResult.rows.map(e => e.entry_id);
    await this.pool.query(`
      UPDATE commission_entries
      SET payout_id = $1, status = 'approved', updated_at = CURRENT_TIMESTAMP
      WHERE entry_id = ANY($2)
    `, [payoutId, entryIds]);

    return {
      payoutId,
      netAmount: Math.round(netAmount * 100) / 100,
      entriesIncluded: entryIds.length
    };
  }

  /**
   * Process a payout (approve/pay)
   */
  async processPayout(
    payoutId: string,
    status: 'approved' | 'paid' | 'cancelled',
    processedBy: string,
    options: {
      paymentMethod?: string;
      paymentReference?: string;
      notes?: string;
    } = {}
  ): Promise<void> {
    const updates: string[] = [
      'status = $1',
      'updated_at = CURRENT_TIMESTAMP'
    ];
    const params: any[] = [status];

    if (status === 'approved') {
      params.push(processedBy);
      updates.push(`approved_by = $${params.length}`);
      updates.push('approved_at = CURRENT_TIMESTAMP');
    }

    if (status === 'paid') {
      params.push(processedBy);
      updates.push(`paid_by = $${params.length}`);
      updates.push('paid_at = CURRENT_TIMESTAMP');

      if (options.paymentMethod) {
        params.push(options.paymentMethod);
        updates.push(`payment_method = $${params.length}`);
      }
      if (options.paymentReference) {
        params.push(options.paymentReference);
        updates.push(`payment_reference = $${params.length}`);
      }
    }

    if (status === 'cancelled') {
      // Unlink entries from payout
      await this.pool.query(`
        UPDATE commission_entries
        SET payout_id = NULL, status = 'pending', updated_at = CURRENT_TIMESTAMP
        WHERE payout_id = $1
      `, [payoutId]);
    } else if (status === 'paid') {
      // Mark entries as paid
      await this.pool.query(`
        UPDATE commission_entries
        SET status = 'paid', updated_at = CURRENT_TIMESTAMP
        WHERE payout_id = $1
      `, [payoutId]);
    }

    if (options.notes) {
      params.push(options.notes);
      updates.push(`notes = $${params.length}`);
    }

    params.push(payoutId);
    await this.pool.query(`
      UPDATE commission_payouts
      SET ${updates.join(', ')}
      WHERE payout_id = $${params.length}
    `, params);
  }
}

export default CommissionService;
