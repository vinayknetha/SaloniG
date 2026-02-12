import React, { useState, useEffect, useMemo } from 'react';
import { Store } from '../types';
import { DEFAULT_TIMEZONE } from '../utils/date';
import { useTimezone } from '../src/hooks';
import {
  DoorOpen,
  DoorClosed,
  Clock,
  IndianRupee,
  Calendar,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  X,
  FileText,
  BarChart3
} from 'lucide-react';

interface StoreOperation {
  id: string;
  storeId: string;
  storeName: string;
  operationDate: string;
  openedAt: string | null;
  closedAt: string | null;
  openingCash: number;
  closingCash: number | null;
  expectedClosingBalance: number | null;
  cashVariance: number | null;
  openingNotes: string | null;
  closingNotes: string | null;
  status: 'opened' | 'closed';
  openingResponsibilityAccepted: boolean;
  closingResponsibilityAccepted: boolean;
  createdAt: string;
}

interface OperationsStats {
  totalOperations: number;
  completedOperations: number;
  pendingOperations: number;
  totalOpeningCash: number;
  totalClosingCash: number;
  totalVariance: number;
  negativeVarianceCount: number;
  positiveVarianceCount: number;
  avgStoreHours: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface StoreOperationsHistoryProps {
  stores: Store[];
  selectedStoreId?: string;
}

export const StoreOperationsHistory: React.FC<StoreOperationsHistoryProps> = ({
  stores,
  selectedStoreId: initialStoreId
}) => {
  const { tz } = useTimezone(initialStoreId);
  const [operations, setOperations] = useState<StoreOperation[]>([]);
  const [stats, setStats] = useState<OperationsStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });

  // Filters
  const [storeId, setStoreId] = useState(initialStoreId || '');
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedOperation, setSelectedOperation] = useState<StoreOperation | null>(null);

  // Fetch operations
  const fetchOperations = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString()
      });

      if (storeId) params.append('storeId', storeId);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (statusFilter) params.append('status', statusFilter);

      const response = await fetch(`/api/store-operations/history?${params}`);
      if (response.ok) {
        const data = await response.json();
        setOperations(data.data);
        setPagination(prev => ({
          ...prev,
          total: data.pagination.total,
          totalPages: data.pagination.totalPages
        }));
      }
    } catch (error) {
      console.error('Failed to fetch operations history:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch stats
  const fetchStats = async () => {
    try {
      const params = new URLSearchParams();
      if (storeId) params.append('storeId', storeId);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await fetch(`/api/store-operations/stats?${params}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch operations stats:', error);
    }
  };

  useEffect(() => {
    fetchOperations();
    fetchStats();
  }, [pagination.page, storeId, startDate, endDate, statusFilter]);

  // Quick date presets
  const setDatePreset = (preset: 'today' | 'week' | 'month' | '3months') => {
    const end = new Date();
    const start = new Date();

    switch (preset) {
      case 'today':
        break;
      case 'week':
        start.setDate(start.getDate() - 7);
        break;
      case 'month':
        start.setMonth(start.getMonth() - 1);
        break;
      case '3months':
        start.setMonth(start.getMonth() - 3);
        break;
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  // Export to CSV
  const exportToCSV = () => {
    const headers = [
      'Date',
      'Store',
      'Status',
      'Opened At',
      'Closed At',
      'Opening Cash',
      'Closing Cash',
      'Variance',
      'Opening Notes',
      'Closing Notes'
    ];

    const rows = operations.map(op => [
      op.operationDate,
      op.storeName || 'Unknown Store',
      op.status,
      op.openedAt ? new Date(op.openedAt).toLocaleTimeString() : '-',
      op.closedAt ? new Date(op.closedAt).toLocaleTimeString() : '-',
      op.openingCash?.toString() || '0',
      op.closingCash?.toString() || '-',
      op.cashVariance?.toString() || '-',
      op.openingNotes || '-',
      op.closingNotes || '-'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `store-operations-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Format time
  const formatTime = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  // Format date
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', {
      timeZone: tz,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  // Calculate store hours
  const calculateHours = (openedAt: string | null, closedAt: string | null) => {
    if (!openedAt || !closedAt) return null;
    const diff = new Date(closedAt).getTime() - new Date(openedAt).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  // Reset filters
  const resetFilters = () => {
    setStoreId('');
    setStatusFilter('');
    const date = new Date();
    date.setDate(date.getDate() - 30);
    setStartDate(date.toISOString().split('T')[0]);
    setEndDate(new Date().toISOString().split('T')[0]);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const hasActiveFilters = storeId || statusFilter;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <div className="bg-purple-600 p-2 rounded-xl">
              <BarChart3 className="w-6 h-6 text-white" />
            </div>
            Store Operations History
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Review past store openings and closings
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-colors ${
              showFilters || hasActiveFilters
                ? 'bg-purple-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-orange-400" />}
          </button>
          <button
            onClick={exportToCSV}
            disabled={operations.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-slate-400 hover:text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-4">
            {/* Store Filter */}
            {stores.length > 1 && (
              <div className="flex items-center gap-2">
                <label className="text-slate-400 text-xs font-bold">Store:</label>
                <select
                  value={storeId}
                  onChange={(e) => {
                    setStoreId(e.target.value);
                    setPagination(prev => ({ ...prev, page: 1 }));
                  }}
                  className="bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border-none outline-none"
                >
                  <option value="">All Stores</option>
                  {stores.map(store => (
                    <option key={store.storeId || store.id} value={store.storeId || store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Date Range */}
            <div className="flex items-center gap-2">
              <label className="text-slate-400 text-xs font-bold">From:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPagination(prev => ({ ...prev, page: 1 }));
                }}
                className="bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border-none outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-slate-400 text-xs font-bold">To:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPagination(prev => ({ ...prev, page: 1 }));
                }}
                className="bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border-none outline-none"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex gap-1">
              <button
                onClick={() => setDatePreset('today')}
                className="px-3 py-1.5 bg-slate-800 text-slate-400 hover:text-white rounded-lg text-xs font-bold transition-colors"
              >
                Today
              </button>
              <button
                onClick={() => setDatePreset('week')}
                className="px-3 py-1.5 bg-slate-800 text-slate-400 hover:text-white rounded-lg text-xs font-bold transition-colors"
              >
                7 Days
              </button>
              <button
                onClick={() => setDatePreset('month')}
                className="px-3 py-1.5 bg-slate-800 text-slate-400 hover:text-white rounded-lg text-xs font-bold transition-colors"
              >
                30 Days
              </button>
              <button
                onClick={() => setDatePreset('3months')}
                className="px-3 py-1.5 bg-slate-800 text-slate-400 hover:text-white rounded-lg text-xs font-bold transition-colors"
              >
                3 Months
              </button>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <label className="text-slate-400 text-xs font-bold">Status:</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPagination(prev => ({ ...prev, page: 1 }));
                }}
                className="bg-slate-800 text-white text-sm rounded-lg px-3 py-2 border-none outline-none"
              >
                <option value="">All Status</option>
                <option value="opened">Still Open</option>
                <option value="closed">Completed</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="ml-auto text-xs text-orange-400 hover:text-orange-300 font-bold flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stats Summary */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase mb-2">
              <Calendar className="w-4 h-4" />
              Total Days
            </div>
            <p className="text-2xl font-black text-white">{stats.totalOperations || 0}</p>
            <p className="text-xs text-slate-500 mt-1">
              {stats.completedOperations || 0} completed, {stats.pendingOperations || 0} pending
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase mb-2">
              <IndianRupee className="w-4 h-4" />
              Cash Flow
            </div>
            <p className="text-2xl font-black text-white">
              {Number(stats.totalClosingCash || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-500 mt-1">Total closing cash</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase mb-2">
              {Number(stats.totalVariance || 0) >= 0 ? (
                <TrendingUp className="w-4 h-4 text-green-400" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-400" />
              )}
              Variance
            </div>
            <p className={`text-2xl font-black ${
              Number(stats.totalVariance || 0) >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {Number(stats.totalVariance || 0) >= 0 ? '+' : ''}
              {Number(stats.totalVariance || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {stats.negativeVarianceCount || 0} shortages, {stats.positiveVarianceCount || 0} overages
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase mb-2">
              <Clock className="w-4 h-4" />
              Avg Hours
            </div>
            <p className="text-2xl font-black text-white">
              {Number(stats.avgStoreHours || 0).toFixed(1)}h
            </p>
            <p className="text-xs text-slate-500 mt-1">Average store operation time</p>
          </div>
        </div>
      )}

      {/* Operations List */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-white font-bold">Operations Log</h3>
          <span className="text-slate-500 text-sm">
            {pagination.total} record{pagination.total !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          </div>
        ) : operations.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-lg font-medium">No operations found</p>
            <p className="text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {operations.map(op => (
              <div
                key={op.id}
                onClick={() => setSelectedOperation(op)}
                className="p-4 hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-xl ${
                      op.status === 'closed' ? 'bg-emerald-500/10' : 'bg-orange-500/10'
                    }`}>
                      {op.status === 'closed' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <DoorOpen className="w-5 h-5 text-orange-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-white font-bold">{formatDate(op.operationDate)}</p>
                      <p className="text-slate-400 text-sm">{op.storeName || 'Unknown Store'}</p>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center gap-6 text-sm">
                    <div className="text-center">
                      <p className="text-slate-500 text-xs">Opened</p>
                      <p className="text-white font-bold">{formatTime(op.openedAt)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-slate-500 text-xs">Closed</p>
                      <p className="text-white font-bold">{formatTime(op.closedAt)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-slate-500 text-xs">Duration</p>
                      <p className="text-white font-bold">
                        {calculateHours(op.openedAt, op.closedAt) || '-'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="flex items-center gap-2 justify-end">
                      {op.cashVariance !== null && (
                        <span className={`text-sm font-bold ${
                          op.cashVariance >= 0 ? 'text-green-400' : 'text-red-400'
                        }`}>
                          {op.cashVariance >= 0 ? '+' : ''}
                          {op.cashVariance.toLocaleString('en-IN')}
                        </span>
                      )}
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        op.status === 'closed'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-orange-500/20 text-orange-400'
                      }`}>
                        {op.status === 'closed' ? 'Completed' : 'Open'}
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs mt-1">
                      {op.closingCash !== null ? `Close: ${op.closingCash.toLocaleString('en-IN')}` : ''}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-800 flex items-center justify-between">
            <span className="text-slate-500 text-sm">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page <= 1}
                className="p-2 bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-50 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page >= pagination.totalPages}
                className="p-2 bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-50 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Operation Detail Modal */}
      {selectedOperation && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-lg border border-slate-700 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${
                  selectedOperation.status === 'closed' ? 'bg-emerald-500/10' : 'bg-orange-500/10'
                }`}>
                  {selectedOperation.status === 'closed' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  ) : (
                    <DoorOpen className="w-6 h-6 text-orange-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">
                    {formatDate(selectedOperation.operationDate)}
                  </h3>
                  <p className="text-slate-400 text-sm">{selectedOperation.storeName}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedOperation(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Timing */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-xs font-bold mb-2">
                    <DoorOpen className="w-4 h-4 text-green-400" />
                    Store Opened
                  </div>
                  <p className="text-white font-bold text-lg">
                    {formatTime(selectedOperation.openedAt)}
                  </p>
                </div>
                <div className="bg-slate-900 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-xs font-bold mb-2">
                    <DoorClosed className="w-4 h-4 text-red-400" />
                    Store Closed
                  </div>
                  <p className="text-white font-bold text-lg">
                    {formatTime(selectedOperation.closedAt)}
                  </p>
                </div>
              </div>

              {/* Duration */}
              {selectedOperation.openedAt && selectedOperation.closedAt && (
                <div className="bg-slate-900 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-slate-400 text-xs font-bold mb-2">
                    <Clock className="w-4 h-4" />
                    Total Duration
                  </div>
                  <p className="text-white font-bold text-lg">
                    {calculateHours(selectedOperation.openedAt, selectedOperation.closedAt)}
                  </p>
                </div>
              )}

              {/* Cash Details */}
              <div className="bg-slate-900 rounded-xl p-4">
                <h4 className="text-slate-400 text-xs font-bold uppercase mb-3">Cash Details</h4>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Opening Cash</span>
                    <span className="text-white font-bold">
                      {(selectedOperation.openingCash || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  {selectedOperation.closingCash !== null && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Closing Cash</span>
                        <span className="text-white font-bold">
                          {selectedOperation.closingCash.toLocaleString('en-IN')}
                        </span>
                      </div>
                      {selectedOperation.expectedClosingBalance !== null && (
                        <div className="flex justify-between">
                          <span className="text-slate-400">Expected Balance</span>
                          <span className="text-white font-bold">
                            {selectedOperation.expectedClosingBalance.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      {selectedOperation.cashVariance !== null && (
                        <div className="flex justify-between border-t border-slate-700 pt-3">
                          <span className="text-slate-400">Variance</span>
                          <span className={`font-bold ${
                            selectedOperation.cashVariance >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {selectedOperation.cashVariance >= 0 ? '+' : ''}
                            {selectedOperation.cashVariance.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Notes */}
              {(selectedOperation.openingNotes || selectedOperation.closingNotes) && (
                <div className="bg-slate-900 rounded-xl p-4">
                  <h4 className="text-slate-400 text-xs font-bold uppercase mb-3">Notes</h4>
                  {selectedOperation.openingNotes && (
                    <div className="mb-3">
                      <p className="text-slate-500 text-xs mb-1">Opening</p>
                      <p className="text-white">{selectedOperation.openingNotes}</p>
                    </div>
                  )}
                  {selectedOperation.closingNotes && (
                    <div>
                      <p className="text-slate-500 text-xs mb-1">Closing</p>
                      <p className="text-white">{selectedOperation.closingNotes}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Responsibility */}
              <div className="bg-slate-900 rounded-xl p-4">
                <h4 className="text-slate-400 text-xs font-bold uppercase mb-3">Responsibility</h4>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2">
                    {selectedOperation.openingResponsibilityAccepted ? (
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-orange-400" />
                    )}
                    <span className="text-slate-400 text-sm">Opening</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedOperation.closingResponsibilityAccepted ? (
                      <CheckCircle2 className="w-4 h-4 text-green-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-orange-400" />
                    )}
                    <span className="text-slate-400 text-sm">Closing</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedOperation(null)}
              className="w-full mt-6 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
