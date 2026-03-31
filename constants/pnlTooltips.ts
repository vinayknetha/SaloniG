// P&L Report field tooltips and glossary definitions

export const PNL_TOOLTIPS: Record<string, string> = {
  // Revenue
  serviceRevenue: 'Total revenue from completed salon services (haircuts, treatments, etc.) before any discounts are applied.',
  productRevenue: 'Revenue from retail product sales (shampoos, oils, etc.) excluding voided transactions.',
  totalTips: 'Tips received from customers during service sessions. Can be included or excluded from revenue via P&L Settings.',
  grossRevenue: 'Services + Products + Tips. Total income before any deductions.',
  totalDiscounts: 'Sum of all discounts applied — both service discounts (checkout & adjustments) and product discounts.',
  totalTaxCollected: 'Tax collected on product sales (e.g., GST).',
  netRevenue: 'Gross Revenue minus all Discounts. The effective revenue earned.',
  totalSessions: 'Number of completed service sessions in the period.',

  // Payment
  payCash: 'Total amount collected via cash payments (services + products).',
  payUpi: 'Total amount collected via UPI payments.',
  payCard: 'Total amount collected via card payments.',
  payOnline: 'Total amount collected via online/bank transfer payments.',
  payCredit: 'Amount billed on credit (not yet collected). Customer owes this amount.',

  // Expenses
  totalExpenses: 'All store expenses recorded as cash-out operations — rent, supplies, utilities, etc.',
  expenseCount: 'Number of individual expense entries recorded.',
  productCogs: 'Cost of Goods Sold — the purchase/cost price of products that were sold. Measures the direct cost of products sold to customers.',

  // Cash flow
  totalCashIn: 'Cash added to the register from non-sales sources — owner deposits, change fund, etc.',
  cashInCount: 'Number of cash-in entries.',
  totalCashOut: 'Cash removed from the register — expenses, deposits to bank, etc. Same as Total Expenses.',
  cashOutCount: 'Number of cash-out entries.',
  avgOpeningCash: 'Average opening cash balance across all stores for the period.',
  avgClosingCash: 'Average closing cash balance across all stores for the period.',

  // Advances
  advancesDisbursed: 'Salary advances given to staff during the period. Deducted from their salary at month-end.',
  advancesDisbursedCount: 'Number of advance requests approved.',
  advancesRecovered: 'Advances recovered/deducted from staff salaries.',
  outstandingAdvances: 'Total advance balance still owed by staff across the business.',

  // Commissions
  totalCommissions: 'Staff commissions earned during the period — based on flat percentage or target-based rates.',
  commissionCount: 'Number of commission entries recorded.',

  // Salary
  accruedSalaries: 'Total salary cost for the period (base salary + commissions - leave deductions). Accrued to the month earned, even if paid next month.',
  salaryNetPayout: 'Net amount payable to staff: Gross Salary - Advances - Leave Deductions.',

  // Profitability
  grossProfit: 'Net Revenue minus Product COGS. Profit before operating costs.',
  operatingExpenses: 'Total operating costs: Store Expenses + Commissions + Advances.',
  netProfit: 'Final profit after all deductions: Gross Profit - Expenses - Commissions - Advances - Accrued Salaries.',
  profitMargin: 'Net Profit as a percentage of Gross Revenue. Indicates how much of each rupee earned is actual profit.',

  // Stores
  storeCount: 'Number of active stores included in this report.',

  // Previous period
  prevGrossRevenue: 'Gross Revenue from the previous period of equal length, used for comparison.',
  prevNetProfit: 'Net Profit from the previous period.',
};

export interface GlossaryItem {
  term: string;
  definition: string;
}

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  { term: 'Gross Revenue', definition: 'Total income before any deductions. Calculated as: Service Revenue + Product Revenue + Tips.' },
  { term: 'Net Revenue', definition: 'Gross Revenue minus all discounts. This is the effective revenue after customer-facing deductions.' },
  { term: 'COGS (Cost of Goods Sold)', definition: 'The purchase cost of products that were sold to customers. Only applies to retail product sales, not services.' },
  { term: 'Gross Profit', definition: 'Net Revenue minus COGS. Shows profitability before operating costs like rent, salaries, and utilities.' },
  { term: 'Operating Expenses', definition: 'Day-to-day costs of running the store — rent, electricity, supplies, maintenance, etc. Recorded as cash-out operations.' },
  { term: 'Cash Advances', definition: 'Salary advances given to staff before payday. These are deducted from their monthly salary payout.' },
  { term: 'Commissions', definition: 'Performance-based payments to staff, calculated as a percentage of their service revenue or based on targets.' },
  { term: 'Accrued Salaries', definition: 'Total salary cost for the month including base pay, commissions, and leave deductions. Shown in the month the work was done, even if salary is paid on the 8th of the next month.' },
  { term: 'Net Payout', definition: 'The actual cash paid to staff: Base Salary + Commissions - Leave Deductions - Advances Already Given.' },
  { term: 'Net Profit / Loss', definition: 'The bottom line. Gross Profit minus all operating costs (expenses, commissions, advances, accrued salaries). Positive = profit, negative = loss.' },
  { term: 'Profit Margin', definition: 'Net Profit divided by Gross Revenue, shown as a percentage. A 60% margin means 60 paise of every rupee earned is profit.' },
  { term: 'Accrual Accounting', definition: 'Recording expenses in the month they are earned/incurred, not when cash changes hands. E.g., March salaries appear in March P&L even if paid in April.' },
  { term: 'Period Lock / Finalize', definition: 'Once finalized, the P&L snapshot is frozen. If underlying data changes later, a warning is shown but the locked numbers remain unchanged.' },
  { term: 'Split Payment', definition: 'When a customer pays using multiple methods (e.g., part cash + part UPI). Each portion is counted under the respective payment method.' },
  { term: 'Credit Sales', definition: 'Services or products billed to a customer on credit. The revenue is counted but cash has not been collected yet.' },
];
