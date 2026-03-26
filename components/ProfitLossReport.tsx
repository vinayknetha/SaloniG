import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Loader2, CalendarDays, TrendingUp, TrendingDown,
  IndianRupee, Banknote, Store as StoreIcon, ChevronDown, ChevronUp,
  ShoppingCart, Scissors, Receipt, Wallet, Users, ArrowDownCircle,
  ArrowUpCircle, PieChart, BarChart3, HandCoins, Percent, Building2,
} from 'lucide-react';
import type { Store } from '../types';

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
  grossProfit: 0, operatingExpenses: 0, netProfit: 0, profitMargin: 0,
  prevGrossRevenue: 0, prevNetRevenue: 0, prevTotalExpenses: 0, prevNetProfit: 0,
  storeBreakdown: [], revenueByStore: [], expenseByStore: [], advanceByStore: [], topExpenses: [],
};

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const displayDate = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

type Preset = 'today' | 'yesterday' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'thisQuarter' | 'custom';

function getPresetDates(preset: Preset): { start: Date; end: Date } {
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
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: today };
    case 'lastMonth': {
      const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const e = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: s, end: e };
    }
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
  const [preset, setPreset] = useState<Preset>('thisMonth');
  const [startDate, setStartDate] = useState(() => formatDate(getPresetDates('thisMonth').start));
  const [endDate, setEndDate] = useState(() => formatDate(new Date()));
  const [storeId, setStoreId] = useState('');
  const [data, setData] = useState<PLData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    executive: true, revenue: true, expenses: true, cashflow: false, advances: false, commissions: false, formula: true, storeCompare: true,
  });

  const toggleSection = (key: string) => setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));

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
      const { start, end } = getPresetDates(p);
      setStartDate(formatDate(start));
      setEndDate(formatDate(end));
    }
  };

  const selectedStoreName = storeId
    ? stores?.find(s => (s.storeId || s.id) === storeId)?.name || 'Store'
    : 'All Stores';

  const storeCount = data.storeBreakdown?.length || 0;
  const revChange = changePct(data.grossRevenue, data.prevGrossRevenue);
  const profitChange = changePct(data.netProfit, data.prevNetProfit);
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
      </div>

      {/* Date Presets */}
      <div className="flex flex-wrap gap-2">
        {([
          ['today', 'Today'], ['yesterday', 'Yesterday'], ['thisWeek', 'This Week'],
          ['thisMonth', 'This Month'], ['lastMonth', 'Last Month'], ['thisQuarter', 'Quarter'],
          ['custom', 'Custom'],
        ] as [Preset, string][]).map(([key, label]) => (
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
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70">Gross Revenue</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.grossRevenue)}</p>
                  <p className={`text-[10px] font-semibold ${revChange.positive ? 'text-emerald-400' : 'text-red-400'}`}>{revChange.label} vs prev</p>
                </div>
              </div>
            </div>

            {/* Net Revenue */}
            <div className="bg-gradient-to-br from-blue-600/20 to-blue-900/30 rounded-2xl p-3 sm:p-4 border border-blue-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-500/20"><TrendingUp className="w-4 h-4 text-blue-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-300/70">Net Revenue</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.netRevenue)}</p>
                  <p className="text-[10px] text-blue-400/60">{data.totalSessions} sessions</p>
                </div>
              </div>
            </div>

            {/* Total Expenses */}
            <div className="bg-gradient-to-br from-orange-600/20 to-orange-900/30 rounded-2xl p-3 sm:p-4 border border-orange-500/30">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-orange-500/20"><Receipt className="w-4 h-4 text-orange-400" /></div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-orange-300/70">Total Expenses</p>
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
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-purple-300/70">Product COGS</p>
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
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70">Cash In</p>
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
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-red-300/70">Cash Out</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(data.totalCashOut)}</p>
                  <p className="text-[10px] text-red-400/60">{data.cashOutCount} entries</p>
                </div>
              </div>
            </div>

            {/* Net Profit/Loss */}
            <div className={`bg-gradient-to-br ${data.netProfit >= 0 ? 'from-emerald-600/30 to-emerald-900/40 border-emerald-500/40' : 'from-red-600/30 to-red-900/40 border-red-500/40'} rounded-2xl p-3 sm:p-4 border`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl ${data.netProfit >= 0 ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                  {data.netProfit >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-400" /> : <TrendingDown className="w-4 h-4 text-red-400" />}
                </div>
                <div className="min-w-0">
                  <p className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${data.netProfit >= 0 ? 'text-emerald-300/70' : 'text-red-300/70'}`}>Net {data.netProfit >= 0 ? 'Profit' : 'Loss'}</p>
                  <p className="text-lg sm:text-xl font-black text-white">{formatINR(Math.abs(data.netProfit))}</p>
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
                  <p className="text-[10px] text-slate-400/60">Margin: {data.profitMargin}%</p>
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
                <div className={`text-center py-4 rounded-xl ${data.netProfit >= 0 ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-red-500/10 border border-red-500/20'}`}>
                  <p className="text-xs text-slate-400 mb-1">Net {data.netProfit >= 0 ? 'Profit' : 'Loss'} for Period</p>
                  <p className={`text-3xl font-black ${data.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {data.netProfit >= 0 ? '+' : '-'}{formatINR(Math.abs(data.netProfit))}
                  </p>
                  <p className={`text-sm mt-1 ${profitChange.positive ? 'text-emerald-400' : 'text-red-400'}`}>
                    {profitChange.label} compared to previous period
                  </p>
                </div>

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
            <SectionHeader title="Revenue Breakdown" icon={IndianRupee} sectionKey="revenue" badge={formatINR(data.grossRevenue)} />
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
              <div className="space-y-1 mt-2 font-mono text-sm">
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">Services + Products + Tips</span>
                  <span className="text-white font-bold">{formatINR(data.grossRevenue)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">− Discounts</span>
                  <span className="text-red-400">{formatINR(data.totalDiscounts)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 bg-slate-900/50 rounded-lg border border-slate-700/30">
                  <span className="text-slate-200 font-bold">= Net Revenue</span>
                  <span className="text-white font-bold">{formatINR(data.netRevenue)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">− Product COGS</span>
                  <span className="text-red-400">{formatINR(data.productCogs)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 bg-slate-900/50 rounded-lg border border-slate-700/30">
                  <span className="text-slate-200 font-bold">= Gross Profit</span>
                  <span className="text-white font-bold">{formatINR(data.grossProfit)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">− Store Expenses</span>
                  <span className="text-red-400">{formatINR(data.totalExpenses)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">− Commissions</span>
                  <span className="text-red-400">{formatINR(data.totalCommissions)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5">
                  <span className="text-slate-400">− Advances Disbursed</span>
                  <span className="text-red-400">{formatINR(data.advancesDisbursed)}</span>
                </div>
                <div className={`flex justify-between px-3 py-2 rounded-lg border ${data.netProfit >= 0 ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                  <span className="font-bold text-white">= Net {data.netProfit >= 0 ? 'Profit' : 'Loss'}</span>
                  <span className={`font-black text-lg ${data.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatINR(Math.abs(data.netProfit))}</span>
                </div>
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
        </>
      )}
    </div>
  );
};
