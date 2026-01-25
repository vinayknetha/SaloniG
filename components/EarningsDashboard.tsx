import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign, TrendingUp, Calendar, ChevronLeft, ChevronRight,
  Download, Clock, CheckCircle, AlertCircle, Wallet, ArrowUpRight,
  ArrowDownRight, Filter, RefreshCw, Users, Building2
} from 'lucide-react';
import { formatCurrency } from '../constants';
import { Employee, Store } from '../types';
import { useToast } from '../src/contexts/ToastContext';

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

interface StoreEarnings {
  storeId: string;
  storeName: string;
  totalSessions: number;
  totalRevenue: number;
  totalTips: number;
  totalCommission: number;
  hoursWorked: number;
}

interface EarningsByStore {
  staffId: string;
  period: { start: string; end: string };
  storeBreakdown: StoreEarnings[];
  totals: {
    totalSessions: number;
    totalRevenue: number;
    totalTips: number;
    totalCommission: number;
    hoursWorked: number;
  };
}

interface CommissionEntry {
  entryId: string;
  staffId: string;
  storeId: string;
  sourceType: string;
  serviceAmount: number;
  tipAmount: number;
  commissionType: string;
  commissionRate: number;
  commissionAmount: number;
  entryDate: string;
  description: string;
  status: string;
  staffName: string;
  storeName: string;
}

interface Payout {
  payoutId: string;
  staffId: string;
  staffName: string;
  periodStart: string;
  periodEnd: string;
  totalCommission: number;
  totalTips: number;
  deductions: number;
  bonuses: number;
  netAmount: number;
  status: string;
  paidAt?: string;
}

interface Props {
  currentUser: Employee;
  stores: Store[];
  staff: Employee[];
}

type PeriodType = 'daily' | 'weekly' | 'monthly';
type ViewTab = 'overview' | 'entries' | 'payouts';

export const EarningsDashboard: React.FC<Props> = ({ currentUser, stores, staff }) => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [period, setPeriod] = useState<PeriodType>('monthly');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedStaffId, setSelectedStaffId] = useState<string>(currentUser.id);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [entries, setEntries] = useState<CommissionEntry[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [earningsByStore, setEarningsByStore] = useState<EarningsByStore | null>(null);

  const isOwner = currentUser.role === 'Owner' || currentUser.roles?.includes('Owner');
  const isManager = currentUser.role === 'Manager' || currentUser.roles?.includes('Manager');
  const canViewAll = isOwner || isManager;

  const filteredStaff = useMemo(() => {
    if (isOwner) return staff;
    if (isManager) {
      return staff.filter(s => s.storeId === currentUser.storeId);
    }
    return staff.filter(s => s.id === currentUser.id);
  }, [staff, currentUser, isOwner, isManager]);

  const getDateRange = () => {
    const date = selectedDate;
    let startDate: string;
    let endDate: string;

    switch (period) {
      case 'daily':
        startDate = date.toISOString().split('T')[0];
        endDate = startDate;
        break;
      case 'weekly':
        const dayOfWeek = date.getDay();
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - dayOfWeek);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        startDate = weekStart.toISOString().split('T')[0];
        endDate = weekEnd.toISOString().split('T')[0];
        break;
      case 'monthly':
      default:
        startDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
        endDate = lastDay.toISOString().split('T')[0];
        break;
    }

    return { startDate, endDate };
  };

  const fetchEarnings = async () => {
    setLoading(true);
    setError(null);
    try {
      const { startDate, endDate } = getDateRange();
      let hasError = false;

      // Fetch summary
      const summaryRes = await fetch(
        `/api/commissions/staff/${selectedStaffId}/earnings?period=custom&dateFrom=${startDate}&dateTo=${endDate}`
      );
      if (summaryRes.ok) {
        const data = await summaryRes.json();
        setSummary(data.data || data);
      } else {
        hasError = true;
      }

      // Fetch entries
      const entriesRes = await fetch(
        `/api/commissions?staffId=${selectedStaffId}&dateFrom=${startDate}&dateTo=${endDate}`
      );
      if (entriesRes.ok) {
        const data = await entriesRes.json();
        setEntries(data.data || data);
      } else {
        hasError = true;
      }

      // Fetch payouts
      const payoutsRes = await fetch(
        `/api/commissions/payouts?staffId=${selectedStaffId}`
      );
      if (payoutsRes.ok) {
        const data = await payoutsRes.json();
        setPayouts(data.data || data);
      } else {
        hasError = true;
      }

      // Fetch earnings by store (for multi-store employees)
      const earningsByStoreRes = await fetch(
        `/api/commissions/staff/${selectedStaffId}/earnings-by-store?dateFrom=${startDate}&dateTo=${endDate}`
      );
      if (earningsByStoreRes.ok) {
        const data = await earningsByStoreRes.json();
        setEarningsByStore(data.data || data);
      }
      // Don't set hasError if this fails - it's optional data

      if (hasError) {
        setError('Some earnings data could not be loaded.');
        toast.warning('Partial data loaded', 'Some earnings information may be incomplete.');
      }
    } catch (error) {
      console.error('Error fetching earnings:', error);
      setError('Unable to load earnings data. Please try again.');
      toast.error('Unable to load earnings', 'Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEarnings();
  }, [selectedStaffId, period, selectedDate]);

  const handlePrevPeriod = () => {
    const newDate = new Date(selectedDate);
    switch (period) {
      case 'daily':
        newDate.setDate(newDate.getDate() - 1);
        break;
      case 'weekly':
        newDate.setDate(newDate.getDate() - 7);
        break;
      case 'monthly':
        newDate.setMonth(newDate.getMonth() - 1);
        break;
    }
    setSelectedDate(newDate);
  };

  const handleNextPeriod = () => {
    const newDate = new Date(selectedDate);
    switch (period) {
      case 'daily':
        newDate.setDate(newDate.getDate() + 1);
        break;
      case 'weekly':
        newDate.setDate(newDate.getDate() + 7);
        break;
      case 'monthly':
        newDate.setMonth(newDate.getMonth() + 1);
        break;
    }
    if (newDate <= new Date()) {
      setSelectedDate(newDate);
    }
  };

  const getPeriodLabel = () => {
    const { startDate, endDate } = getDateRange();
    if (period === 'daily') {
      return new Date(startDate).toLocaleDateString('en-IN', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
      });
    }
    if (period === 'weekly') {
      return `${new Date(startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} - ${new Date(endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    return selectedDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  };

  const canGoNext = () => {
    const newDate = new Date(selectedDate);
    switch (period) {
      case 'daily':
        newDate.setDate(newDate.getDate() + 1);
        break;
      case 'weekly':
        newDate.setDate(newDate.getDate() + 7);
        break;
      case 'monthly':
        newDate.setMonth(newDate.getMonth() + 1);
        break;
    }
    return newDate <= new Date();
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      approved: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
      paid: 'bg-green-500/10 text-green-400 border-green-500/30',
      cancelled: 'bg-red-500/10 text-red-400 border-red-500/30',
      draft: 'bg-slate-500/10 text-slate-400 border-slate-500/30'
    };
    return (
      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase border ${styles[status] || styles.pending}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-3">
            <Wallet className="w-6 h-6 text-indigo-400" />
            Earnings Dashboard
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Track commissions, tips, and payouts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Staff Selector (for managers/owners) */}
          {canViewAll && (
            <select
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white focus:border-indigo-500 outline-none"
            >
              {filteredStaff.map(s => (
                <option key={s.id} value={s.id}>
                  {s.displayName || s.name || `${s.firstName} ${s.lastName}`}
                </option>
              ))}
            </select>
          )}

          {/* Period Selector */}
          <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700">
            {(['daily', 'weekly', 'monthly'] as PeriodType[]).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-all ${
                  period === p
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Date Navigation */}
          <div className="flex items-center gap-2 bg-slate-800 p-1.5 rounded-xl border border-slate-700">
            <button
              onClick={handlePrevPeriod}
              className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 px-2 min-w-[180px] justify-center text-sm font-bold text-slate-200">
              <Calendar className="w-4 h-4 text-indigo-400" />
              {getPeriodLabel()}
            </div>
            <button
              onClick={handleNextPeriod}
              disabled={!canGoNext()}
              className={`p-2 rounded-lg transition-colors ${
                canGoNext()
                  ? 'hover:bg-slate-700 text-slate-400 hover:text-white'
                  : 'text-slate-600 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={fetchEarnings}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-all"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-800 p-1 rounded-xl w-full sm:w-fit overflow-x-auto">
        {([
          { id: 'overview', label: 'Overview', icon: TrendingUp },
          { id: 'entries', label: 'Commission Entries', icon: DollarSign },
          { id: 'payouts', label: 'Payouts', icon: Wallet }
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && summary && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Net Earnings */}
            <div className="sm:col-span-2 bg-gradient-to-br from-indigo-900 to-slate-900 border border-indigo-500/30 rounded-3xl p-5 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -mr-10 -mt-10" />
              <div className="relative z-10 flex justify-between items-end">
                <div>
                  <p className="text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">Net Earnings</p>
                  <h3 className="text-4xl font-black text-white mb-1">{formatCurrency(summary.netEarnings)}</h3>
                  <p className="text-slate-400 text-xs">
                    Commission + Tips for {period}
                  </p>
                </div>
                <div className="bg-indigo-500/20 p-3 rounded-2xl">
                  <TrendingUp className="w-8 h-8 text-indigo-400" />
                </div>
              </div>
            </div>

            {/* Total Commission */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg">
              <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Commission</p>
              <h3 className="text-2xl font-black text-white mb-1">{formatCurrency(summary.totalCommission)}</h3>
              <div className="flex items-center gap-2 text-green-400 text-xs font-bold">
                <ArrowUpRight className="w-3 h-3" />
                {summary.totalServices} services
              </div>
            </div>

            {/* Total Tips */}
            <div className="bg-slate-800 border border-slate-700 rounded-3xl p-5 shadow-lg">
              <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Tips</p>
              <h3 className="text-2xl font-black text-pink-400 mb-1">{formatCurrency(summary.totalTips)}</h3>
              <p className="text-slate-400 text-xs">100% tip share</p>
            </div>
          </div>

          {/* Status Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/50 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-amber-500/10 p-2 rounded-xl">
                  <Clock className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase">Pending</p>
                  <p className="text-lg font-black text-amber-400">{formatCurrency(summary.pendingAmount)}</p>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/50 border border-blue-500/20 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-blue-500/10 p-2 rounded-xl">
                  <CheckCircle className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase">Approved</p>
                  <p className="text-lg font-black text-blue-400">{formatCurrency(summary.approvedAmount)}</p>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/50 border border-green-500/20 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-green-500/10 p-2 rounded-xl">
                  <Wallet className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase">Paid</p>
                  <p className="text-lg font-black text-green-400">{formatCurrency(summary.paidAmount)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Store Breakdown - for multi-store employees */}
          {earningsByStore && earningsByStore.storeBreakdown.length > 1 && (
            <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
              <div className="p-4 border-b border-slate-700/50 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="bg-purple-500/10 p-2 rounded-xl">
                    <Building2 className="w-5 h-5 text-purple-400" />
                  </div>
                  <h3 className="font-bold text-white">Earnings by Store</h3>
                </div>
                <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg">
                  {earningsByStore.storeBreakdown.length} stores
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                    <tr>
                      <th className="px-4 py-3">Store</th>
                      <th className="px-4 py-3 text-right">Sessions</th>
                      <th className="px-4 py-3 text-right">Revenue</th>
                      <th className="px-4 py-3 text-right">Commission</th>
                      <th className="px-4 py-3 text-right">Tips</th>
                      <th className="px-4 py-3 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {earningsByStore.storeBreakdown.map((store) => (
                      <tr key={store.storeId} className="hover:bg-slate-800/50">
                        <td className="px-4 py-3">
                          <span className="font-medium text-slate-200">{store.storeName}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300">
                          {store.totalSessions}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300">
                          {formatCurrency(store.totalRevenue)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-green-400">
                          {formatCurrency(store.totalCommission)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-pink-400">
                          {formatCurrency(store.totalTips)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400">
                          {store.hoursWorked.toFixed(1)}h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-800 text-slate-300 font-bold">
                    <tr>
                      <td className="px-4 py-3">Total</td>
                      <td className="px-4 py-3 text-right font-mono">
                        {earningsByStore.totals.totalSessions}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatCurrency(earningsByStore.totals.totalRevenue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-green-400">
                        {formatCurrency(earningsByStore.totals.totalCommission)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-pink-400">
                        {formatCurrency(earningsByStore.totals.totalTips)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {earningsByStore.totals.hoursWorked.toFixed(1)}h
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Recent Entries */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
            <div className="p-4 border-b border-slate-700/50 flex justify-between items-center">
              <h3 className="font-bold text-white">Recent Commission Entries</h3>
              <button
                onClick={() => setActiveTab('entries')}
                className="text-xs font-bold text-indigo-400 hover:text-indigo-300"
              >
                View All
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Service Amount</th>
                    <th className="px-4 py-3">Commission</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {entries.slice(0, 5).map(entry => (
                    <tr key={entry.entryId} className="hover:bg-slate-800/50">
                      <td className="px-4 py-3 text-slate-300">
                        {new Date(entry.entryDate).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short'
                        })}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {formatCurrency(entry.serviceAmount)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-green-400">
                        +{formatCurrency(entry.commissionAmount)}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(entry.status)}</td>
                    </tr>
                  ))}
                  {entries.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500 italic">
                        No commission entries for this period
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Entries Tab */}
      {activeTab === 'entries' && (
        <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-slate-700/50 flex justify-between items-center">
            <h3 className="font-bold text-white">All Commission Entries</h3>
            <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg">
              {entries.length} entries
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Tip</th>
                  <th className="px-4 py-3">Rate</th>
                  <th className="px-4 py-3">Commission</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {entries.map(entry => (
                  <tr key={entry.entryId} className="hover:bg-slate-800/50">
                    <td className="px-4 py-3 text-slate-300">
                      {new Date(entry.entryDate).toLocaleDateString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric'
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] font-bold uppercase bg-slate-700/50 px-2 py-0.5 rounded text-slate-300">
                        {entry.sourceType.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {formatCurrency(entry.serviceAmount)}
                    </td>
                    <td className="px-4 py-3 font-mono text-pink-400">
                      {entry.tipAmount > 0 ? `+${formatCurrency(entry.tipAmount)}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {entry.commissionRate ? `${entry.commissionRate}%` : '-'}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-green-400">
                      +{formatCurrency(entry.commissionAmount)}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(entry.status)}</td>
                  </tr>
                ))}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500 italic">
                      No commission entries found for this period
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payouts Tab */}
      {activeTab === 'payouts' && (
        <div className="space-y-6">
          <div className="bg-slate-800/50 border border-slate-700 rounded-3xl overflow-hidden">
            <div className="p-4 border-b border-slate-700/50 flex justify-between items-center">
              <h3 className="font-bold text-white">Payout History</h3>
              <span className="text-xs font-bold text-slate-500 uppercase bg-slate-800 px-3 py-1 rounded-lg">
                {payouts.length} payouts
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800 text-slate-400 uppercase font-bold text-xs">
                  <tr>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Commission</th>
                    <th className="px-4 py-3">Tips</th>
                    <th className="px-4 py-3">Deductions</th>
                    <th className="px-4 py-3">Net Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Paid On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {payouts.map(payout => (
                    <tr key={payout.payoutId} className="hover:bg-slate-800/50">
                      <td className="px-4 py-3 text-slate-300">
                        {new Date(payout.periodStart).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short'
                        })} - {new Date(payout.periodEnd).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric'
                        })}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {formatCurrency(payout.totalCommission)}
                      </td>
                      <td className="px-4 py-3 font-mono text-pink-400">
                        {formatCurrency(payout.totalTips)}
                      </td>
                      <td className="px-4 py-3 font-mono text-red-400">
                        {payout.deductions > 0 ? `-${formatCurrency(payout.deductions)}` : '-'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-green-400">
                        {formatCurrency(payout.netAmount)}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(payout.status)}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {payout.paidAt
                          ? new Date(payout.paidAt).toLocaleDateString('en-IN', {
                              day: 'numeric', month: 'short', year: 'numeric'
                            })
                          : '-'
                        }
                      </td>
                    </tr>
                  ))}
                  {payouts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500 italic">
                        No payouts found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && !loading && !summary && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-8 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Unable to load earnings</h3>
          <p className="text-slate-400 mb-4">{error}</p>
          <button
            onClick={fetchEarnings}
            className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Loading overlay */}
      {loading && !summary && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <RefreshCw className="w-10 h-10 text-indigo-400 animate-spin mx-auto mb-4" />
            <p className="text-slate-400 font-medium">Loading earnings data...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default EarningsDashboard;
