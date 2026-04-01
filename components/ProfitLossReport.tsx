import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Loader2, CalendarDays, TrendingUp, TrendingDown,
  IndianRupee, Banknote, Store as StoreIcon, ChevronDown, ChevronUp,
  ShoppingCart, Scissors, Receipt, Wallet, Users, ArrowDownCircle,
  ArrowUpCircle, PieChart, BarChart3, HandCoins, Percent, Building2,
  HelpCircle, BookOpen, Settings,
} from 'lucide-react';
import type { Store } from '../types';
import Tooltip from './Tooltip';
import { PNL_TOOLTIPS, GLOSSARY_ITEMS } from '../constants/pnlTooltips';
import { useFiscalPeriod } from '../src/hooks/useFiscalPeriod';

interface ProfitLossReportProps {
  businessId?: string;
  stores?: Store[];
  onBack?: () => void;
}

interface StoreBreakdownItem {
  storeId: string;
  storeName: string;
  serviceRevenue: number;
  productRevenue: number;
  tips: number;
  discounts: number;
  revenue: number;
  expenses: number;
  cogs: number;
  advances: number;
  commissions: number;
  netProfit: number;
  margin: number;
}

interface PLData {
  serviceRevenue: number;
  productRevenue: number;
  totalTips: number;
  totalDiscounts: number;
  totalTaxCollected: number;
  grossRevenue: number;
  netRevenue: number;
  totalSessions: number;
  payCash: number;
  payUpi: number;
  payCard: number;
  payOnline: number;
  payCredit: number;
  totalExpenses: number;
  expenseCount: number;
  expenseCategories: { category: string; amount: number; count: number }[];
  productCogs: number;
  totalCashIn: number;
  cashInCount: number;
  totalCashOut: number;
  cashOutCount: number;
  avgOpeningCash: number;
  avgClosingCash: number;
  advancesDisbursed: number;
  advancesDisbursedCount: number;
  advancesRecovered: number;
  outstandingAdvances: number;
  totalCommissions: number;
  commissionCount: number;
  grossProfit: number;
  operatingExpenses: number;
  accruedSalaries: number;
  disbursedSalaries: number;
  netProfit: number;
  profitMargin: number;
  prevGrossRevenue: number;
  prevNetRevenue: number;
  prevTotalExpenses: number;
  prevNetProfit: number;
  storeBreakdown: StoreBreakdownItem[];
  revenueByStore: { storeId: string; storeName: string; serviceRevenue: number; productRevenue: number; tips: number; total: number }[];
  expenseByStore: { storeId: string; storeName: string; amount: number; count: number }[];
  advanceByStore: { storeId: string; storeName: string; disbursed: number; count: number }[];
  topExpenses: { category: string; amount: number; count: number }[];
}

const emptyData: PLData = {
  serviceRevenue: 0, productRevenue: 0, totalTips: 0, totalDiscounts: 0, totalTaxCollected: 0,
  grossRevenue: 0, netRevenue: 0, totalSessions: 0,
  payCash: 0, payUpi: 0, payCard: 0, payOnline: 0, payCredit: 0,
  totalExpenses: 0, expenseCount: 0, expenseCategories: [], productCogs: 0,
  totalCashIn: 0, cashInCount: 0, totalCashOut: 0, cashOutCount: 0,
  avgOpeningCash: 0, avgClosingCash: 0,
  advancesDisbursed: 0, advancesDisbursedCount: 0, advancesRecovered: 0, outstandingAdvances: 0,
  totalCommissions: 0, commissionCount: 0,
  grossProfit: 0, operatingExpenses: 0, accruedSalaries: 0, disbursedSalaries: 0, netProfit: 0, profitMargin: 0,
  prevGrossRevenue: 0, prevNetRevenue: 0, prevTotalExpenses: 0, prevNetProfit: 0,
  storeBreakdown: [], revenueByStore: [], expenseByStore: [], advanceByStore: [], topExpenses: [],
};

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const displayDate = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Label with optional info tooltip */
const ML = ({ label, field, className }: { label: string; field?: string; className?: string }) => (
  <span className={`inline-flex items-center gap-1 ${className || ''}`}>
    {label}
    {field && PNL_TOOLTIPS[field] && (
      <Tooltip text={PNL_TOOLTIPS[field]}>
        <HelpCircle className="w-3 h-3 text-slate-500 cursor-help flex-shrink-0" />
      </Tooltip>
    )}
  </span>
);

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'thisQuarter' | 'custom';

interface FiscalPeriodInfo {
  current?: { start: string; end: string };
  previous?: { start: string; end: string };
}

function getPresetDates(preset: Preset, fiscal?: FiscalPeriodInfo | null): { start: Date; end: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case 'yesterday': {
      const y = new Date(today); y.setDate(y.getDate() - 1);
      return { start: y, end: y };
    }
    case 'thisWeek': {
      const day = today.getDay();
      const mon = new Date(today); mon.setDate(mon.getDate() - ((day + 6) % 7));
      return { start: mon, end: today };
    }
    case 'thisMonth':
      if (fiscal?.current) return { start: new Date(fiscal.current.start), end: today < new Date(fiscal.current.end) ? today : new Date(fiscal.current.end) };
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: today };
    case 'lastMonth':
      if (fiscal?.previous) return { start: new Date(fiscal.previous.start), end: new Date(fiscal.previous.end) };
      { const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const e = new Date(today.getFullYear(), today.getMonth(), 0);
        return { start: s, end: e }; }
    case 'thisQuarter': {
      const qm = Math.floor(today.getMonth() / 3) * 3;
      return { start: new Date(today.getFullYear(), qm, 1), end: today };
    }
    default:
      return { start: today, end: today };
  }
}

function changePct(current: number, previous: number): { pct: number; label: string; positive: boolean } {
  if (previous === 0 && current === 0) return { pct: 0, label: '0%', positive: true };
  if (previous === 0) return { pct: 100, label: '+100%', positive: current > 0 };
  const p = Math.round(((current - previous) / Math.abs(previous)) * 100);
  return { pct: Math.abs(p), label: `${p >= 0 ? '+' : ''}${p}%`, positive: p >= 0 };
}

export const ProfitLossReport: React.FC<ProfitLossReportProps> = ({ businessId, stores, onBack }) => {
  const { currentPeriod, previousPeriod, loading: fiscalLoading } = useFiscalPeriod(businessId);
  const fiscal: FiscalPeriodInfo | null = currentPeriod && previousPeriod ? { current: currentPeriod, previous: previousPeriod } : null;

  // Default to last period if it hasn't been finalized yet
  const [preset, setPreset] = useState<Preset>('lastMonth');
  const [startDate, setStartDate] = useState(() => formatDate(getPresetDates('lastMonth').start));
  const [endDate, setEndDate] = useState(() => formatDate(getPresetDates('lastMonth').end));
  const [storeId, setStoreId] = useState('');
  const [data, setData] = useState<PLData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [lastMonthFinalized, setLastMonthFinalized] = useState(false);

  // Update dates when fiscal period loads
  useEffect(() => {
    if (!fiscal) return;
    // Re-apply the current preset with fiscal data
    const { start, end } = getPresetDates(preset, fiscal);
    setStartDate(formatDate(start));
    setEndDate(formatDate(end));
  }, [fiscal?.current?.start, fiscal?.previous?.start]);

  // Once fiscal data loads: check if last period is finalized — if yes, switch to current period
  useEffect(() => {
    if (!businessId || !fiscal) return;
    const lastPeriod = getPresetDates('lastMonth', fiscal);
    const sd = formatDate(lastPeriod.start);
    const ed = formatDate(lastPeriod.end);
    fetch(`/api/reports/profit-loss/snapshot?businessId=${businessId}&startDate=${sd}&endDate=${ed}`)
      .then(r => r.json())
      .then(j => {
        if (j.success && j.data?.finalized) {
          setLastMonthFinalized(true);
          const thisPeriod = getPresetDates('thisMonth', fiscal);
          setPreset('thisMonth');
          setStartDate(formatDate(thisPeriod.start));
          setEndDate(formatDate(thisPeriod.end));
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, fiscal?.previous?.start]);
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    executive: true, revenue: true, expenses: true, cashflow: false, advances: false, commissions: false, formula: true, storeCompare: true, glossary: false,
  });

  const [showSettings, setShowSettings] = useState(false);
  const [pnlSettings, setPnlSettings] = useState<Record<string, boolean>>({});
  const [snapshot, setSnapshot] = useState<{ finalized: boolean; finalizedAt?: string; snapshotData?: any }>({ finalized: false });
  const [finalizing, setFinalizing] = useState(false);

  const toggleSection = (key: string) => setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));

  // Fetch P&L settings
  useEffect(() => {
    if (!businessId) return;
    fetch(`/api/settings/pnl?businessId=${businessId}`)
      .then(r => r.json())
      .then(j => { if (j.success && j.data) setPnlSettings(j.data); })
      .catch(() => {});
  }, [businessId]);

  // Check if period is finalized
  useEffect(() => {
    if (!businessId) return;
    fetch(`/api/reports/profit-loss/snapshot?businessId=${businessId}&startDate=${startDate}&endDate=${endDate}`)
      .then(r => r.json())
      .then(j => { if (j.success && j.data) setSnapshot(j.data); else setSnapshot({ finalized: false }); })
      .catch(() => setSnapshot({ finalized: false }));
  }, [businessId, startDate, endDate]);

  const handleSettingToggle = async (key: string, value: boolean) => {
    setPnlSettings(prev => ({ ...prev, [key]: value }));
    // Save to DB in background — UI updates instantly via computed values
    try {
      await fetch('/api/settings/pnl', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, [key]: value }),
      });
    } catch {}
  };

  // Compute adjusted P&L numbers based on settings toggles (client-side, instant)
  const s = pnlSettings;
  const adj = {
    tips: s.includeTipsInRevenue !== false ? data.totalTips : 0,
    svcDisc: s.includeServiceDiscounts !== false ? (data.totalDiscounts - (data.productRevenue > 0 ? 0 : 0)) : 0, // service portion
    discounts: (s.includeServiceDiscounts !== false && s.includeProductDiscounts !== false)
      ? data.totalDiscounts
      : s.includeServiceDiscounts !== false
        ? data.totalDiscounts // approx — can't split without backend
        : s.includeProductDiscounts !== false
          ? data.totalDiscounts
          : 0,
    cogs: s.includeCogsInPnl !== false ? data.productCogs : 0,
    commissions: s.includeCommissionsInPnl !== false ? data.totalCommissions : 0,
    advances: s.includeAdvancesInPnl !== false ? data.advancesDisbursed : 0,
    salary: s.includeSalaryAccrual !== false ? data.accruedSalaries : 0,
  };
  const adjGrossRevenue = data.serviceRevenue + data.productRevenue + adj.tips;
  const adjNetRevenue = adjGrossRevenue - adj.discounts;
  const adjGrossProfit = adjNetRevenue - adj.cogs;
  const adjNetProfit = adjGrossProfit - data.totalExpenses - adj.commissions - adj.advances - adj.salary;
  const adjMargin = adjGrossRevenue > 0 ? Math.round((adjNetProfit / adjGrossRevenue) * 1000) / 10 : 0;

  const handleFinalize = async () => {
    if (!businessId || finalizing) return;
    if (!confirm('Are you sure you want to finalize this P&L period? This creates a locked snapshot.')) return;
    setFinalizing(true);
    try {
      await fetch('/api/reports/profit-loss/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, startDate, endDate, snapshotData: data }),
      });
      setSnapshot({ finalized: true, finalizedAt: new Date().toISOString(), snapshotData: data });
      // If we just finalized last month, unlock current month presets
      const lm = getPresetDates('lastMonth');
      if (startDate === formatDate(lm.start) && endDate === formatDate(lm.end)) {
        setLastMonthFinalized(true);
      }
    } catch {} finally { setFinalizing(false); }
  };

  const handleUnlock = async () => {
    if (!businessId) return;
    if (!confirm('Are you sure you want to unlock this period? The snapshot will be deleted.')) return;
    try {
      await fetch('/api/reports/profit-loss/snapshot', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId, startDate, endDate }),
      });
      setSnapshot({ finalized: false });
      const lm = getPresetDates('lastMonth');
      if (startDate === formatDate(lm.start) && endDate === formatDate(lm.end)) {
        setLastMonthFinalized(false);
      }
    } catch {}
  };

  const fetchReport = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId, startDate, endDate });
      if (storeId) params.set('storeId', storeId);
      const res = await fetch(`/api/reports/profit-loss?${params}`);
      const json = await res.json();
      if (json.success && json.data) setData({ ...emptyData, ...json.data });
      else setData(emptyData);
    } catch {
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  }, [businessId, startDate, endDate, storeId]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handlePreset = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') {
      const { start, end } = getPresetDates(p, fiscal);
      setStartDate(formatDate(start));
      setEndDate(formatDate(end));
    }
  };

  const selectedStoreName = storeId
    ? stores?.find(s => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  const storeCount = data.storeBreakdown?.length || 0;
  const revChange = changePct(data.grossRevenue, data.prevGrossRevenue);
  const profitChange = changePct(adjNetProfit, data.prevNetProfit);
  const expChange = changePct(data.totalExpenses, data.prevTotalExpenses);

  const bestStore = data.storeBreakdown?.length > 0
    ? data.storeBreakdown.reduce((a, b) => a.netProfit > b.netProfit ? a : b)
    : null;
  const worstStore = data.storeBreakdown?.length > 1
    ? data.storeBreakdown.reduce((a, b) => a.margin < b.margin ? a : b)
    : null;

  // Section header component
  const SectionHeader = ({ title, icon: Icon, sectionKey, badge }: { title: string; icon: any; sectionKey: string; badge?: string }) => (
    <button
      onClick={() => toggleSection(sectionKey)}
      className="w-full flex items-center justify-between py-2"
    >
      <span className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
        <Icon className="w-4 h-4 text-indigo-400" />
        {title}
        {badge && <span className="text-[10px] font-normal text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">{badge}</span>}
      </span>
      {expandedSections[sectionKey] ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
    </button>
  );

  return (
    <div className="animate-in fade-in duration-500 space-y-4 sm:space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
        )}
        <div className="flex-1">
          <h1 className="text-xl sm:text-2xl font-black text-white">Profit & Loss Report</h1>
          <p className="text-slate-400 text-xs sm:text-sm">Comprehensive financial summary across all revenue and expenses</p>
        </div>
        <div className="flex items-center gap-2">
          {snapshot.finalized && (
            <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold">Finalized</span>
          )}
          <button onClick={() => setShowSettings(v => !v)} className={`p-2 rounded-xl border transition-colors ${showSettings ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}>
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* P&L Settings Panel */}
      {showSettings && (
        <div className="bg-slate-800/80 rounded-2xl border border-indigo-500/30 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">P&L Calculation Settings</h3>
            <span className="text-[10px] text-slate-500">Changes apply immediately</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {([
              ['includeTipsInRevenue', 'Include Tips in Revenue'],
              ['includeServiceDiscounts', 'Include Service Discounts'],
              ['includeProductDiscounts', 'Include Product Discounts'],
              ['includeCogsInPnl', 'Include COGS in P&L'],
              ['includeCommissionsInPnl', 'Include Commissions'],
              ['includeAdvancesInPnl', 'Include Advances'],
              ['includeSalaryAccrual', 'Include Salary Accrual'],
            ] as [string, string][]).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between bg-slate-900/50 rounded-lg px-3 py-2">
                <span className="text-xs text-slate-300">{label}</span>
                <button
                  onClick={() => handleSettingToggle(key, !pnlSettings[key])}
                  className={`w-9 h-5 rounded-full transition-colors relative ${pnlSettings[key] !== false ? 'bg-indigo-600' : 'bg-slate-700'}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${pnlSettings[key] !== false ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-700">
            {snapshot.finalized ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-emerald-400">Period finalized on {new Date(snapshot.finalizedAt || '').toLocaleDateString('en-IN')}</span>
                <button onClick={handleUnlock} className="text-[10px] px-2 py-1 rounded bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30">Unlock</button>
              </div>
            ) : (
              <button
                onClick={handleFinalize}
                disabled={finalizing || loading}
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-500 disabled:opacity-50 transition-colors"
              >
                {finalizing ? 'Finalizing...' : 'Finalize Period'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Snapshot drift warning */}
      {snapshot.finalized && snapshot.snapshotData && Math.abs((snapshot.snapshotData.netProfit || 0) - data.netProfit) > 1 && !loading && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 flex items-start gap-2">
          <span className="text-amber-400 text-xs">Data has changed since finalization. Locked Net Profit: {formatINR(snapshot.snapshotData.netProfit)} vs Current: {formatINR(data.netProfit)}</span>
        </div>
      )}

      {/* Date Presets */}
      <div className="flex flex-wrap gap-2">
        {([
          ['today', 'Today'], ['yesterday', 'Yesterday'], ['thisWeek', 'This Week'],
          ['thisMonth', fiscal?.current ? 'This Period' : 'This Month'],
          ['lastMonth', fiscal?.previous ? 'Last Period' : 'Last Month'],
          ['thisQuarter', 'Quarter'], ['custom', 'Custom'],
        ] as [Preset, string][])
        .filter(([key]) => lastMonthFinalized || !['today', 'yesterday', 'thisWeek', 'thisMonth'].includes(key))
        .map(([key, label]) => (
          <button
            key={key}
            onClick={() => handlePreset(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              preset === key ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom Date + Store Filter */}
      <div className="flex flex-wrap gap-3">
        {preset === 'custom' && (
          <>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">From</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white" />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">To</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white" />
            </div>
          </>
        )}
        {stores && stores.length > 1 && (
          <div className="relative">
            <button
              onClick={() => setStoreDropdownOpen(!storeDropdownOpen)}
              className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <StoreIcon className="w-3.5 h-3.5 text-slate-400" />
              {selectedStoreName}
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {storeDropdownOpen && (
              <div className="absolute z-50 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl min-w-[180px]">
                <button onClick={() => { setStoreId(''); setStoreDropdownOpen(false); }} className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${!storeId ? 'text-indigo-400 font-semibold' : 'text-slate-200'}`}>All Stores</button>
                {stores.map(s => (
                  <button key={s.storeId || s.id} onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }} className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${storeId === (s.storeId || s.id) ? 'text-indigo-400 font-semibold' : 'text-slate-200'}`}>{s.name}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Date label */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <CalendarDays className="w-3.5 h-3.5" />
        {startDate === endDate ? displayDate(new Date(startDate + 'T00:00:00')) : `${displayDate(new Date(startDate + 'T00:00:00'))} — ${displayDate(new Date(endDate + 'T00:00:00'))}`}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      ) : data.grossRevenue === 0 && data.totalExpenses === 0 && data.advancesDisbursed === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
            <PieChart className="w-8 h-8 text-slate-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-300 mb-1">No financial data</h3>
          <p className="text-sm text-slate-500">No P&L data found for the selected period</p>
        </div>
      ) : (
        <>
          {/* ========== 8 SUMMARY CARDS ========== */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {/* Gross Revenue */}
            <div className="bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-500/20"><IndianRupee className="w-4 h-4 text-indigo-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70"><ML label="Gross Revenue" field="grossRevenue" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(adjGrossRevenue)}</p>
                  <p className={`text-[10px] font-semibold ${revChange.positive ? 'text-emerald-400' : 'text-red-400'}`}>{revChange.label} vs prev</p>
                </div>
              </div>
            </div>

            {/* Net Revenue */}
            <div className="bg-gradient-to-br from-blue-600/20 to-blue-900/30 rounded-2xl p-3 sm:p-4 border border-blue-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-500/20"><TrendingUp className="w-4 h-4 text-blue-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-300/70"><ML label="Net Revenue" field="netRevenue" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(adjNetRevenue)}</p>
                  <p className="text-[10px] text-blue-400/60">{data.totalSessions} sessions</p>
                </div>
              </div>
            </div>

            {/* Total Expenses */}
            <div className="bg-gradient-to-br from-orange-600/20 to-orange-900/30 rounded-2xl p-3 sm:p-4 border border-orange-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-orange-500/20"><Receipt className="w-4 h-4 text-orange-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-orange-300/70"><ML label="Total Expenses" field="totalExpenses" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalExpenses)}</p>
                  <p className={`text-[10px] font-semibold ${expChange.positive ? 'text-red-400' : 'text-emerald-400'}`}>{expChange.label} vs prev</p>
                </div>
              </div>
            </div>

            {/* COGS */}
            <div className="bg-gradient-to-br from-purple-600/20 to-purple-900/30 rounded-2xl p-3 sm:p-4 border border-purple-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-500/20"><ShoppingCart className="w-4 h-4 text-purple-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-purple-300/70"><ML label="Product COGS" field="productCogs" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.productCogs)}</p>
                  <p className="text-[10px] text-purple-400/60">Cost of goods sold</p>
                </div>
              </div>
            </div>

            {/* Cash In */}
            <div className="bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20"><ArrowDownCircle className="w-4 h-4 text-emerald-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70"><ML label="Cash In" field="totalCashIn" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalCashIn)}</p>
                  <p className="text-[10px] text-emerald-400/60">{data.cashInCount} entries</p>
                </div>
              </div>
            </div>

            {/* Cash Out */}
            <div className="bg-gradient-to-br from-red-600/20 to-red-900/30 rounded-2xl p-3 sm:p-4 border border-red-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-red-500/20"><ArrowUpCircle className="w-4 h-4 text-red-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-red-300/70"><ML label="Cash Out" field="totalCashOut" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalCashOut)}</p>
                  <p className="text-[10px] text-red-400/60">{data.cashOutCount} entries</p>
                </div>
              </div>
            </div>

            {/* Net Profit/Loss */}
            <div className={`bg-gradient-to-br ${adjNetProfit >= 0 ? 'from-emerald-600/30 to-emerald-900/40 border-emerald-500/40' : 'from-red-600/30 to-red-900/40 border-red-500/40'} rounded-2xl p-3 sm:p-4 border`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl ${adjNetProfit >= 0 ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                  {adjNetProfit >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-400" /> : <TrendingDown className="w-4 h-4 text-red-400" />}
                </div>
                <div className="min-w-0">
                  <p className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${adjNetProfit >= 0 ? 'text-emerald-300/70' : 'text-red-300/70'}`}><ML label={`Net ${adjNetProfit >= 0 ? 'Profit' : 'Loss'}`} field="netProfit" /></p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(Math.abs(adjNetProfit))}</p>
                  <p className={`text-[10px] font-semibold ${profitChange.positive ? 'text-emerald-400' : 'text-red-400'}`}>{profitChange.label} vs prev</p>
                </div>
              </div>
            </div>

            {/* Stores */}
            <div className="bg-gradient-to-br from-slate-600/20 to-slate-900/30 rounded-2xl p-3 sm:p-4 border border-slate-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-slate-500/20"><Building2 className="w-4 h-4 text-slate-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-300/70">Stores</p>
                  <p className="text-lg sm:text-xl font-black text-white">{storeCount}</p>
                  <p className="text-[10px] text-slate-400/60">Margin: {adjMargin}%</p>
                </div>
              </div>
            </div>
          </div>

          {/* ========== SECTION 1: EXECUTIVE SUMMARY ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Executive Summary" icon={BarChart3} sectionKey="executive" />
            {expandedSections.executive && (
              <div className="space-y-3 mt-2">
                {/* Big P&L number */}
                <div className={`text-center py-4 rounded-xl ${adjNetProfit >= 0 ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-red-500/10 border border-red-500/20'} relative`}>
                  {/* Finalization status badge */}
                  <div className="absolute top-2 right-3">
                    {snapshot.finalized ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold">Finalized</span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-500 border border-slate-600/40 font-medium">Not Finalized</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mb-1">Net {adjNetProfit >= 0 ? 'Profit' : 'Loss'} for Period</p>
                  <p className={`text-3xl font-black ${adjNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {adjNetProfit >= 0 ? '+' : '-'}{formatINR(Math.abs(adjNetProfit))}
                  </p>
                  <p className={`text-sm mt-1 ${profitChange.positive ? 'text-emerald-400' : 'text-red-400'}`}>
                    {profitChange.label} compared to previous period
                  </p>
                </div>

                {/* Salary disbursement status */}
                {data.accruedSalaries > 0 && (
                  <div className={`rounded-xl px-4 py-3 border ${data.disbursedSalaries >= data.accruedSalaries ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-cyan-500/10 border-cyan-500/20'}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className={`text-xs font-semibold ${data.disbursedSalaries >= data.accruedSalaries ? 'text-emerald-400' : 'text-cyan-400'}`}>
                          {data.disbursedSalaries >= data.accruedSalaries ? 'Salaries Disbursed' : 'Salaries Yet to be Disbursed'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Accrued: {formatINR(data.accruedSalaries)}
                          {data.disbursedSalaries > 0 && data.disbursedSalaries < data.accruedSalaries && ` • Paid: ${formatINR(data.disbursedSalaries)} • Pending: ${formatINR(data.accruedSalaries - data.disbursedSalaries)}`}
                        </p>
                      </div>
                      <span className={`text-lg font-black ${data.disbursedSalaries >= data.accruedSalaries ? 'text-emerald-400' : 'text-cyan-400'}`}>
                        {formatINR(data.disbursedSalaries >= data.accruedSalaries ? data.disbursedSalaries : data.accruedSalaries - data.disbursedSalaries)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Quick metrics */}
                <div className="grid grid-cols-2 gap-2">
                  {bestStore && (
                    <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-700/30">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">Best Performing</p>
                      <p className="text-sm font-bold text-emerald-400">{bestStore.storeName}</p>
                      <p className="text-xs text-slate-400">{formatINR(bestStore.netProfit)} ({bestStore.margin}%)</p>
                    </div>
                  )}
                  {worstStore && worstStore.storeId !== bestStore?.storeId && (
                    <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-700/30">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">Lowest Margin</p>
                      <p className="text-sm font-bold text-amber-400">{worstStore.storeName}</p>
                      <p className="text-xs text-slate-400">{formatINR(worstStore.netProfit)} ({worstStore.margin}%)</p>
                    </div>
                  )}
                </div>

                {data.outstandingAdvances > 0 && (
                  <div className="flex items-center justify-between bg-amber-500/10 rounded-xl px-4 py-2 border border-amber-500/20">
                    <span className="text-xs text-amber-400">Outstanding Advances</span>
                    <span className="text-sm font-bold text-amber-400">{formatINR(data.outstandingAdvances)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ========== SECTION 2: REVENUE BREAKDOWN ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Revenue Breakdown" icon={IndianRupee} sectionKey="revenue" badge={formatINR(adjGrossRevenue)} />
            {expandedSections.revenue && (
              <div className="space-y-3 mt-2">
                {/* Service vs Product split */}
                <div className="flex gap-2">
                  <div className="flex-1 bg-slate-900/50 rounded-xl p-3 border border-slate-700/30 text-center">
                    <Scissors className="w-4 h-4 text-violet-400 mx-auto mb-1" />
                    <p className="text-[10px] text-slate-400">Services</p>
                    <p className="text-sm font-bold text-white">{formatINR(data.serviceRevenue)}</p>
                    <p className="text-[10px] text-violet-400">{data.grossRevenue > 0 ? Math.round((data.serviceRevenue / data.grossRevenue) * 100) : 0}%</p>
                  </div>
                  <div className="flex-1 bg-slate-900/50 rounded-xl p-3 border border-slate-700/30 text-center">
                    <ShoppingCart className="w-4 h-4 text-orange-400 mx-auto mb-1" />
                    <p className="text-[10px] text-slate-400">Products</p>
                    <p className="text-sm font-bold text-white">{formatINR(data.productRevenue)}</p>
                    <p className="text-[10px] text-orange-400">{data.grossRevenue > 0 ? Math.round((data.productRevenue / data.grossRevenue) * 100) : 0}%</p>
                  </div>
                  <div className="flex-1 bg-slate-900/50 rounded-xl p-3 border border-slate-700/30 text-center">
                    <HandCoins className="w-4 h-4 text-pink-400 mx-auto mb-1" />
                    <p className="text-[10px] text-slate-400">Tips</p>
                    <p className="text-sm font-bold text-white">{formatINR(data.totalTips)}</p>
                    <p className="text-[10px] text-pink-400">{data.grossRevenue > 0 ? Math.round((data.totalTips / data.grossRevenue) * 100) : 0}%</p>
                  </div>
                </div>

                {/* Stacked bar: services + products */}
                {data.grossRevenue > 0 && (
                  <div className="h-3 bg-slate-700 rounded-full overflow-hidden flex">
                    <div className="h-full bg-violet-500" style={{ width: `${(data.serviceRevenue / data.grossRevenue) * 100}%` }} />
                    <div className="h-full bg-orange-500" style={{ width: `${(data.productRevenue / data.grossRevenue) * 100}%` }} />
                    <div className="h-full bg-pink-500" style={{ width: `${(data.totalTips / data.grossRevenue) * 100}%` }} />
                  </div>
                )}

                {/* Discounts + Tax */}
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center justify-between bg-slate-900/50 rounded-xl px-3 py-2 border border-slate-700/30">
                    <span className="text-xs text-slate-400">Discounts</span>
                    <span className="text-xs font-bold text-red-400">-{formatINR(data.totalDiscounts)}</span>
                  </div>
                  <div className="flex-1 flex items-center justify-between bg-slate-900/50 rounded-xl px-3 py-2 border border-slate-700/30">
                    <span className="text-xs text-slate-400">Tax Collected</span>
                    <span className="text-xs font-bold text-slate-300">{formatINR(data.totalTaxCollected)}</span>
                  </div>
                </div>

                {/* Payment method breakdown */}
                <div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">By Payment Method</p>
                  <div className="space-y-1.5">
                    {[
                      { label: 'Cash', amount: data.payCash, color: 'bg-emerald-500' },
                      { label: 'UPI', amount: data.payUpi, color: 'bg-blue-500' },
                      { label: 'Card', amount: data.payCard, color: 'bg-orange-500' },
                      { label: 'Online', amount: data.payOnline, color: 'bg-purple-500' },
                      { label: 'Credit', amount: data.payCredit, color: 'bg-amber-500' },
                    ].filter(p => p.amount > 0).map(pm => {
                      const pct = data.grossRevenue > 0 ? (pm.amount / data.grossRevenue) * 100 : 0;
                      return (
                        <div key={pm.label}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs text-slate-300">{pm.label}</span>
                            <span className="text-xs text-slate-400">{formatINR(pm.amount)} ({Math.round(pct)}%)</span>
                          </div>
                          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                            <div className={`h-full ${pm.color} rounded-full`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Revenue by store table */}
                {data.revenueByStore?.length > 1 && (
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">By Store</p>
                    <div className="bg-slate-900/50 rounded-xl border border-slate-700/30 overflow-hidden">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b border-slate-700">
                          <th className="text-left px-3 py-2 text-xs text-slate-400">Store</th>
                          <th className="text-right px-3 py-2 text-xs text-slate-400">Services</th>
                          <th className="text-right px-3 py-2 text-xs text-slate-400">Products</th>
                          <th className="text-right px-3 py-2 text-xs text-slate-400">Total</th>
                        </tr></thead>
                        <tbody>
                          {data.revenueByStore.map(s => (
                            <tr key={s.storeId} className="border-b border-slate-700/30 last:border-0">
                              <td className="px-3 py-2 text-slate-200">{s.storeName}</td>
                              <td className="px-3 py-2 text-right text-violet-400">{formatINR(s.serviceRevenue)}</td>
                              <td className="px-3 py-2 text-right text-orange-400">{formatINR(s.productRevenue)}</td>
                              <td className="px-3 py-2 text-right text-white font-semibold">{formatINR(s.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ========== SECTION 3: EXPENSE BREAKDOWN ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Expense Breakdown" icon={Receipt} sectionKey="expenses" badge={`${data.expenseCount} entries`} />
            {expandedSections.expenses && (
              <div className="space-y-3 mt-2">
                {/* Top categories as bars */}
                {data.expenseCategories?.length > 0 && (
                  <div className="space-y-2">
                    {data.expenseCategories.slice(0, 8).map((cat, i) => {
                      const maxCat = data.expenseCategories[0]?.amount || 1;
                      return (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs text-slate-200">{cat.category}</span>
                            <span className="text-xs text-slate-400">{formatINR(cat.amount)} ({cat.count})</span>
                          </div>
                          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-orange-500 rounded-full" style={{ width: `${(cat.amount / maxCat) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Expense by store */}
                {data.expenseByStore?.length > 1 && (
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">By Store</p>
                    <div className="bg-slate-900/50 rounded-xl border border-slate-700/30 overflow-hidden">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b border-slate-700">
                          <th className="text-left px-3 py-2 text-xs text-slate-400">Store</th>
                          <th className="text-right px-3 py-2 text-xs text-slate-400">Expenses</th>
                          <th className="text-right px-3 py-2 text-xs text-slate-400">Count</th>
                        </tr></thead>
                        <tbody>
                          {data.expenseByStore.filter(s => s.amount > 0).map(s => (
                            <tr key={s.storeId} className="border-b border-slate-700/30 last:border-0">
                              <td className="px-3 py-2 text-slate-200">{s.storeName}</td>
                              <td className="px-3 py-2 text-right text-orange-400 font-semibold">{formatINR(s.amount)}</td>
                              <td className="px-3 py-2 text-right text-slate-400">{s.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ========== SECTION 4: CASH FLOW ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Cash Flow Summary" icon={Wallet} sectionKey="cashflow" />
            {expandedSections.cashflow && (
              <div className="space-y-2 mt-2">
                {[
                  { label: 'Avg Opening Cash', value: data.avgOpeningCash, color: 'text-slate-300' },
                  { label: 'Cash In', value: data.totalCashIn, color: 'text-emerald-400', prefix: '+' },
                  { label: 'Cash Out (Expenses)', value: data.totalCashOut, color: 'text-red-400', prefix: '-' },
                  { label: 'Net Cash Flow', value: data.totalCashIn - data.totalCashOut, color: data.totalCashIn - data.totalCashOut >= 0 ? 'text-emerald-400' : 'text-red-400' },
                  { label: 'Avg Closing Cash', value: data.avgClosingCash, color: 'text-slate-300' },
                ].map((item, i) => (
                  <div key={i} className={`flex items-center justify-between px-3 py-2 rounded-lg ${i === 3 ? 'bg-slate-900/80 border border-slate-700/50' : 'bg-slate-900/30'}`}>
                    <span className={`text-xs ${i === 3 ? 'font-bold text-white' : 'text-slate-400'}`}>{item.label}</span>
                    <span className={`text-sm font-bold ${item.color}`}>{item.prefix || ''}{formatINR(Math.abs(item.value))}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ========== SECTION 5: CASH ADVANCES ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Cash Advances" icon={HandCoins} sectionKey="advances" badge={`${data.advancesDisbursedCount} approved`} />
            {expandedSections.advances && (
              <div className="space-y-2 mt-2">
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-900/50 rounded-xl p-3 text-center border border-slate-700/30">
                    <p className="text-[10px] text-slate-400">Disbursed</p>
                    <p className="text-sm font-bold text-red-400">{formatINR(data.advancesDisbursed)}</p>
                  </div>
                  <div className="bg-slate-900/50 rounded-xl p-3 text-center border border-slate-700/30">
                    <p className="text-[10px] text-slate-400">Recovered</p>
                    <p className="text-sm font-bold text-emerald-400">{formatINR(data.advancesRecovered)}</p>
                  </div>
                  <div className="bg-slate-900/50 rounded-xl p-3 text-center border border-slate-700/30">
                    <p className="text-[10px] text-slate-400">Outstanding</p>
                    <p className="text-sm font-bold text-amber-400">{formatINR(data.outstandingAdvances)}</p>
                  </div>
                </div>

                {data.advanceByStore?.length > 1 && (
                  <div className="bg-slate-900/50 rounded-xl border border-slate-700/30 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-slate-700">
                        <th className="text-left px-3 py-2 text-xs text-slate-400">Store</th>
                        <th className="text-right px-3 py-2 text-xs text-slate-400">Disbursed</th>
                        <th className="text-right px-3 py-2 text-xs text-slate-400">Count</th>
                      </tr></thead>
                      <tbody>
                        {data.advanceByStore.filter(s => s.disbursed > 0).map(s => (
                          <tr key={s.storeId} className="border-b border-slate-700/30 last:border-0">
                            <td className="px-3 py-2 text-slate-200">{s.storeName}</td>
                            <td className="px-3 py-2 text-right text-red-400 font-semibold">{formatINR(s.disbursed)}</td>
                            <td className="px-3 py-2 text-right text-slate-400">{s.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ========== SECTION 6: COMMISSIONS ========== */}
          {data.totalCommissions > 0 && (
            <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
              <SectionHeader title="Commissions" icon={Users} sectionKey="commissions" badge={`${data.commissionCount} entries`} />
              {expandedSections.commissions && (
                <div className="mt-2">
                  <div className="flex items-center justify-between bg-slate-900/50 rounded-xl px-4 py-3 border border-slate-700/30">
                    <span className="text-sm text-slate-300">Total Commission Earned</span>
                    <span className="text-lg font-bold text-amber-400">{formatINR(data.totalCommissions)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========== SECTION 7: NET P&L FORMULA ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
            <SectionHeader title="Net P&L Calculation" icon={Percent} sectionKey="formula" />
            {expandedSections.formula && (
              <div className="mt-2 font-mono text-sm space-y-3">
                {/* REVENUE BUILD-UP */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 px-3 mb-1">Revenue Build-up</p>
                  <div className="space-y-0.5">
                    <div className="flex justify-between px-3 py-1.5"><span className="text-slate-400"><ML label="Service Revenue" field="serviceRevenue" /></span><span className="text-white">{formatINR(data.serviceRevenue)}</span></div>
                    <div className="flex justify-between px-3 py-1.5"><span className="text-slate-400">+ <ML label="Product Revenue" field="productRevenue" /></span><span className="text-white">{formatINR(data.productRevenue)}</span></div>
                    <div className={`flex justify-between px-3 py-1.5 ${s.includeTipsInRevenue === false ? 'opacity-50 line-through' : ''}`}>
                      <span className="text-slate-400">+ <ML label="Tips" field="totalTips" />{s.includeTipsInRevenue === false && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                      <span className="text-white">{formatINR(data.totalTips)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-1.5 bg-indigo-500/10 rounded-lg border border-indigo-500/20">
                      <span className="text-indigo-200 font-bold">= <ML label="Gross Revenue" field="grossRevenue" /></span>
                      <span className="text-white font-bold">{formatINR(adjGrossRevenue)}</span>
                    </div>
                  </div>
                </div>

                {/* DEDUCTIONS */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400 px-3 mb-1">Deductions</p>
                  <div className="space-y-0.5">
                    <div className={`flex justify-between px-3 py-1.5 ${s.includeServiceDiscounts === false || s.includeProductDiscounts === false ? 'opacity-50 line-through' : ''}`}>
                      <span className="text-slate-400">− <ML label="Discounts" field="totalDiscounts" />{(s.includeServiceDiscounts === false || s.includeProductDiscounts === false) && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                      <span className="text-red-400">{formatINR(data.totalDiscounts)}</span>
                    </div>
                    <div className="flex justify-between px-3 py-1.5 bg-blue-500/10 rounded-lg border border-blue-500/20">
                      <span className="text-blue-200 font-bold">= <ML label="Net Revenue" field="netRevenue" /></span>
                      <span className="text-white font-bold">{formatINR(adjNetRevenue)}</span>
                    </div>
                  </div>
                </div>

                {/* COST OF GOODS */}
                {data.productCogs > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-purple-400 px-3 mb-1">Cost of Goods</p>
                    <div className="space-y-0.5">
                      <div className={`flex justify-between px-3 py-1.5 ${s.includeCogsInPnl === false ? 'opacity-50 line-through' : ''}`}>
                        <span className="text-slate-400">− <ML label="Product COGS" field="productCogs" />{s.includeCogsInPnl === false && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                        <span className="text-red-400">{formatINR(data.productCogs)}</span>
                      </div>
                      <div className="flex justify-between px-3 py-1.5 bg-purple-500/10 rounded-lg border border-purple-500/20">
                        <span className="text-purple-200 font-bold">= <ML label="Gross Profit" field="grossProfit" /></span>
                        <span className="text-white font-bold">{formatINR(adjGrossProfit)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* OPERATING COSTS */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-orange-400 px-3 mb-1">Operating Costs</p>
                  <div className="space-y-0.5">
                    <div className="flex justify-between px-3 py-1.5"><span className="text-slate-400">− <ML label="Store Expenses" field="totalExpenses" /></span><span className="text-red-400">{formatINR(data.totalExpenses)}</span></div>
                    {data.totalCommissions > 0 && (
                      <div className={`flex justify-between px-3 py-1.5 ${s.includeCommissionsInPnl === false ? 'opacity-50 line-through' : ''}`}>
                        <span className="text-slate-400">− <ML label="Commissions" field="totalCommissions" />{s.includeCommissionsInPnl === false && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                        <span className="text-red-400">{formatINR(data.totalCommissions)}</span>
                      </div>
                    )}
                    <div className={`flex justify-between px-3 py-1.5 ${s.includeAdvancesInPnl === false ? 'opacity-50 line-through' : ''}`}>
                      <span className="text-slate-400">− <ML label="Advances Disbursed" field="advancesDisbursed" />{s.includeAdvancesInPnl === false && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                      <span className="text-red-400">{formatINR(data.advancesDisbursed)}</span>
                    </div>
                  </div>
                </div>

                {/* SALARY COSTS */}
                {data.accruedSalaries > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 px-3 mb-1">Salary Costs (Accrued)</p>
                    <div className="space-y-0.5">
                      <div className={`flex justify-between px-3 py-1.5 ${s.includeSalaryAccrual === false ? 'opacity-50 line-through' : ''}`}>
                        <span className="text-slate-400">− <ML label="Accrued Salaries" field="accruedSalaries" />{s.includeSalaryAccrual === false && <span className="text-amber-400/70 text-[10px] ml-1 no-underline">(not included)</span>}</span>
                        <span className="text-red-400">{formatINR(data.accruedSalaries)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* BOTTOM LINE */}
                <div className={`flex justify-between px-3 py-3 rounded-lg border-2 ${adjNetProfit >= 0 ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                  <span className="font-bold text-white">= Net {adjNetProfit >= 0 ? 'Profit' : 'Loss'}</span>
                  <span className={`font-black text-lg ${adjNetProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatINR(Math.abs(adjNetProfit))}</span>
                </div>
                {adjGrossRevenue > 0 && (
                  <div className="flex justify-between px-3 py-1.5">
                    <span className="text-slate-500"><ML label="Profit Margin" field="profitMargin" /></span>
                    <span className={`font-bold ${adjMargin >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{adjMargin}%</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ========== SECTION 8: STORE COMPARISON ========== */}
          {data.storeBreakdown?.length > 1 && (
            <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 p-4">
              <SectionHeader title="Store Comparison" icon={Building2} sectionKey="storeCompare" badge={`${data.storeBreakdown.length} stores`} />
              {expandedSections.storeCompare && (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-sm min-w-[600px]">
                    <thead><tr className="border-b border-slate-700">
                      <th className="text-left px-3 py-2 text-xs text-slate-400">Store</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Revenue</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Expenses</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Advances</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Commission</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Net P&L</th>
                      <th className="text-right px-3 py-2 text-xs text-slate-400">Margin</th>
                    </tr></thead>
                    <tbody>
                      {data.storeBreakdown.map(s => (
                        <tr key={s.storeId} className="border-b border-slate-700/30 last:border-0">
                          <td className="px-3 py-2 text-slate-200 font-medium">{s.storeName}</td>
                          <td className="px-3 py-2 text-right text-white">{formatINR(s.revenue)}</td>
                          <td className="px-3 py-2 text-right text-orange-400">{formatINR(s.expenses)}</td>
                          <td className="px-3 py-2 text-right text-red-400">{formatINR(s.advances)}</td>
                          <td className="px-3 py-2 text-right text-amber-400">{formatINR(s.commissions)}</td>
                          <td className={`px-3 py-2 text-right font-bold ${s.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatINR(s.netProfit)}</td>
                          <td className={`px-3 py-2 text-right font-semibold ${s.margin >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{s.margin}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ========== GLOSSARY & TERMS ========== */}
          <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 overflow-hidden">
            <button onClick={() => toggleSection('glossary')} className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-700/30 transition-colors">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-bold text-white">Glossary & Terms</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-700 text-slate-400">{GLOSSARY_ITEMS.length} terms</span>
              </div>
              {expandedSections.glossary ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>
            {expandedSections.glossary && (
              <div className="px-4 pb-4 grid gap-0.5">
                {GLOSSARY_ITEMS.map(item => (
                  <div key={item.term} className="px-3 py-2 rounded-lg hover:bg-slate-700/30">
                    <span className="text-xs font-semibold text-white">{item.term}</span>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{item.definition}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
