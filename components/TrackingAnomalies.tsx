import React, { useState, useEffect, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, User, Filter, RefreshCw, Eye, Navigation, Download, Calendar, Users, TrendingUp, BarChart3, ChevronDown, X } from 'lucide-react';

interface TrackingAnomaly {
  anomalyId: string;
  staffId: string;
  storeId: string;
  anomalyType: string;
  detectedAt: string;
  resolvedAt?: string;
  durationMinutes?: number;
  latitude: number;
  longitude: number;
  distanceFromStoreMeters: number;
  breakOffered: boolean;
  breakDeclined: boolean;
  employeeResponse: string;
  reviewed: boolean;
  reviewedAt?: string;
  reviewNotes?: string;
  actionTaken?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'active' | 'resolved' | 'reviewed' | 'escalated';
  employeeName: string;
  employeeCode: string;
  photoUrl?: string;
}

interface AnomalyStats {
  total: number;
  unreviewed: number;
  bySeverity: { low: number; medium: number; high: number; critical: number };
  byType: Record<string, number>;
  avgDistance: number;
  topOffenders: { staffId: string; employeeName: string; count: number }[];
}

interface TrackingAnomaliesProps {
  storeId: string;
  currentUserId: string;
}

export const TrackingAnomalies: React.FC<TrackingAnomaliesProps> = ({ storeId, currentUserId }) => {
  const [anomalies, setAnomalies] = useState<TrackingAnomaly[]>([]);
  const [allAnomalies, setAllAnomalies] = useState<TrackingAnomaly[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnomaly, setSelectedAnomaly] = useState<TrackingAnomaly | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Filter states
  const [statusFilter, setStatusFilter] = useState<'all' | 'unreviewed' | 'active' | 'reviewed'>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({
    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });

  // Get unique employees from anomalies
  const uniqueEmployees = useMemo(() => {
    const employees = new Map<string, { staffId: string; name: string }>();
    allAnomalies.forEach(a => {
      if (!employees.has(a.staffId)) {
        employees.set(a.staffId, { staffId: a.staffId, name: a.employeeName });
      }
    });
    return Array.from(employees.values());
  }, [allAnomalies]);

  // Calculate statistics
  const stats: AnomalyStats = useMemo(() => {
    const bySeverity = { low: 0, medium: 0, high: 0, critical: 0 };
    const byType: Record<string, number> = {};
    const byEmployee: Record<string, { name: string; count: number }> = {};
    let totalDistance = 0;
    let distanceCount = 0;

    allAnomalies.forEach(a => {
      bySeverity[a.severity]++;
      byType[a.anomalyType] = (byType[a.anomalyType] || 0) + 1;
      const distance = Number(a.distanceFromStoreMeters);
      if (!isNaN(distance) && isFinite(distance)) {
        totalDistance += distance;
        distanceCount++;
      }

      if (!byEmployee[a.staffId]) {
        byEmployee[a.staffId] = { name: a.employeeName, count: 0 };
      }
      byEmployee[a.staffId].count++;
    });

    const topOffenders = Object.entries(byEmployee)
      .map(([staffId, data]) => ({ staffId, employeeName: data.name, count: data.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      total: allAnomalies.length,
      unreviewed: allAnomalies.filter(a => !a.reviewed).length,
      bySeverity,
      byType,
      avgDistance: distanceCount > 0 ? Math.round(totalDistance / distanceCount) : 0,
      topOffenders
    };
  }, [allAnomalies]);

  const fetchAnomalies = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: '200',
        startDate: new Date(dateRange.start).toISOString(),
        endDate: new Date(dateRange.end + 'T23:59:59').toISOString()
      });

      const res = await fetch(`/api/tracking/anomalies/${storeId}?${params}`);
      if (res.ok) {
        const data = await res.json();
        const fetched = data.data.anomalies || [];
        setAllAnomalies(fetched);
      }
    } catch (error) {
      console.error('Failed to fetch anomalies:', error);
    } finally {
      setLoading(false);
    }
  };

  // Apply client-side filters
  useEffect(() => {
    let filtered = [...allAnomalies];

    if (statusFilter === 'unreviewed') {
      filtered = filtered.filter(a => !a.reviewed);
    } else if (statusFilter === 'active') {
      filtered = filtered.filter(a => a.status === 'active');
    } else if (statusFilter === 'reviewed') {
      filtered = filtered.filter(a => a.reviewed);
    }

    if (severityFilter !== 'all') {
      filtered = filtered.filter(a => a.severity === severityFilter);
    }

    if (typeFilter !== 'all') {
      filtered = filtered.filter(a => a.anomalyType === typeFilter);
    }

    if (employeeFilter !== 'all') {
      filtered = filtered.filter(a => a.staffId === employeeFilter);
    }

    setAnomalies(filtered);
  }, [allAnomalies, statusFilter, severityFilter, typeFilter, employeeFilter]);

  useEffect(() => {
    if (storeId) {
      fetchAnomalies();
    }
  }, [storeId, dateRange]);

  const handleReview = async () => {
    if (!selectedAnomaly) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/tracking/anomaly/${selectedAnomaly.anomalyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewedBy: currentUserId,
          reviewNotes,
          actionTaken: actionTaken || 'documented',
          status: 'reviewed'
        })
      });

      if (res.ok) {
        setSelectedAnomaly(null);
        setReviewNotes('');
        setActionTaken('');
        fetchAnomalies();
      }
    } catch (error) {
      console.error('Failed to review anomaly:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Employee', 'Code', 'Type', 'Severity', 'Distance (m)', 'Status', 'Reviewed', 'Action Taken'];
    const rows = anomalies.map(a => [
      new Date(a.detectedAt).toLocaleString(),
      a.employeeName,
      a.employeeCode,
      getAnomalyTypeLabel(a.anomalyType),
      a.severity,
      Math.round(a.distanceFromStoreMeters),
      a.status,
      a.reviewed ? 'Yes' : 'No',
      a.actionTaken || '-'
    ]);

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `anomalies_${dateRange.start}_to_${dateRange.end}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-400 bg-red-500/20';
      case 'high': return 'text-orange-400 bg-orange-500/20';
      case 'medium': return 'text-amber-400 bg-amber-500/20';
      default: return 'text-slate-400 bg-slate-500/20';
    }
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getAnomalyTypeLabel = (type: string) => {
    switch (type) {
      case 'geofence_exit_no_break': return 'Left Store (No Break)';
      case 'extended_absence': return 'Extended Absence';
      case 'suspicious_location': return 'Suspicious Location';
      case 'mock_location_detected': return 'Mock Location';
      default: return type;
    }
  };

  const clearFilters = () => {
    setStatusFilter('all');
    setSeverityFilter('all');
    setTypeFilter('all');
    setEmployeeFilter('all');
  };

  const activeFiltersCount = [statusFilter, severityFilter, typeFilter, employeeFilter].filter(f => f !== 'all').length;

  return (
    <div className="space-y-6">
      {/* Statistics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-orange-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.total}</p>
              <p className="text-slate-400 text-xs">Total Anomalies</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
              <Eye className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.unreviewed}</p>
              <p className="text-slate-400 text-xs">Needs Review</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.bySeverity.high + stats.bySeverity.critical}</p>
              <p className="text-slate-400 text-xs">High Severity</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center">
              <Navigation className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{stats.avgDistance}m</p>
              <p className="text-slate-400 text-xs">Avg Distance</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top Offenders Widget */}
      {stats.topOffenders.length > 0 && (
        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700">
          <h3 className="text-sm font-bold text-slate-400 mb-3 flex items-center gap-2">
            <Users className="w-4 h-4" />
            Most Frequent Anomalies by Employee
          </h3>
          <div className="flex flex-wrap gap-2">
            {stats.topOffenders.map((emp, idx) => (
              <button
                key={emp.staffId}
                onClick={() => setEmployeeFilter(emp.staffId)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  employeeFilter === emp.staffId
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <span className="font-bold">{idx + 1}.</span>
                <span>{emp.employeeName}</span>
                <span className="bg-slate-600 px-1.5 py-0.5 rounded text-xs">{emp.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Anomalies Panel */}
      <div className="bg-slate-800 rounded-3xl p-6 border border-slate-700">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-orange-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Tracking Anomalies</h2>
              <p className="text-slate-400 text-sm">
                {anomalies.length} of {allAnomalies.length} anomalies
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                showFilters || activeFiltersCount > 0
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              <Filter className="w-4 h-4" />
              Filters
              {activeFiltersCount > 0 && (
                <span className="bg-white/20 px-1.5 py-0.5 rounded text-xs">{activeFiltersCount}</span>
              )}
            </button>
            <button
              onClick={exportToCSV}
              disabled={anomalies.length === 0}
              className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            <button
              onClick={fetchAnomalies}
              className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-colors"
            >
              <RefreshCw className={`w-5 h-5 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="bg-slate-900/50 rounded-xl p-4 mb-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-300">Filter Anomalies</h4>
              {activeFiltersCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Clear all
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {/* Date Range */}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Start Date</label>
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">End Date</label>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">All Status</option>
                  <option value="unreviewed">Needs Review</option>
                  <option value="active">Active</option>
                  <option value="reviewed">Reviewed</option>
                </select>
              </div>

              {/* Severity Filter */}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Severity</label>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">All Severity</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>

              {/* Employee Filter */}
              <div>
                <label className="block text-xs text-slate-500 mb-1">Employee</label>
                <select
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="all">All Employees</option>
                  {uniqueEmployees.map(emp => (
                    <option key={emp.staffId} value={emp.staffId}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Anomaly Type Pills */}
            <div>
              <label className="block text-xs text-slate-500 mb-2">Anomaly Type</label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setTypeFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    typeFilter === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }`}
                >
                  All Types
                </button>
                {Object.entries(stats.byType).map(([type, count]) => (
                  <button
                    key={type}
                    onClick={() => setTypeFilter(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
                      typeFilter === type ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                    }`}
                  >
                    {getAnomalyTypeLabel(type)}
                    <span className="bg-slate-600 px-1 rounded">{count}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Quick Status Filters */}
        <div className="flex gap-2 mb-6">
          {(['all', 'unreviewed', 'active', 'reviewed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-4 py-2 rounded-xl font-medium text-sm transition-colors ${
                statusFilter === f
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              {f === 'all' ? 'All' : f === 'unreviewed' ? 'Needs Review' : f === 'active' ? 'Active' : 'Reviewed'}
            </button>
          ))}
        </div>

        {/* Anomalies List */}
        {loading ? (
          <div className="text-center py-12">
            <RefreshCw className="w-8 h-8 text-slate-500 animate-spin mx-auto mb-3" />
            <p className="text-slate-400">Loading anomalies...</p>
          </div>
        ) : anomalies.length === 0 ? (
          <div className="text-center py-12 bg-slate-900/50 rounded-2xl">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <p className="text-white font-bold">No Anomalies Found</p>
            <p className="text-slate-400 text-sm mt-1">
              {activeFiltersCount > 0 ? 'Try adjusting your filters' : 'No tracking anomalies recorded in this period'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {anomalies.map((anomaly) => (
              <div
                key={anomaly.anomalyId}
                className={`bg-slate-900/50 rounded-xl p-4 border transition-colors cursor-pointer hover:bg-slate-900/70 ${
                  anomaly.reviewed ? 'border-slate-700' : 'border-orange-500/30'
                }`}
                onClick={() => setSelectedAnomaly(anomaly)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden">
                      {anomaly.photoUrl ? (
                        <img src={anomaly.photoUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-white font-bold">{anomaly.employeeName}</p>
                      <p className="text-slate-500 text-xs">{anomaly.employeeCode}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded-lg text-xs font-bold ${getSeverityColor(anomaly.severity)}`}>
                      {anomaly.severity.toUpperCase()}
                    </span>
                    {anomaly.reviewed && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Clock className="w-4 h-4" />
                    {formatDateTime(anomaly.detectedAt)}
                  </div>
                  <div className="flex items-center gap-1 text-orange-400">
                    <Navigation className="w-4 h-4" />
                    {Math.round(anomaly.distanceFromStoreMeters)}m away
                  </div>
                </div>

                <div className="mt-2">
                  <span className="text-xs text-slate-500 bg-slate-800 px-2 py-1 rounded">
                    {getAnomalyTypeLabel(anomaly.anomalyType)}
                  </span>
                  {anomaly.breakDeclined && (
                    <span className="text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded ml-2">
                      Break Declined
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Review Modal */}
        {selectedAnomaly && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-800 rounded-3xl p-6 w-full max-w-lg border border-slate-700 max-h-[90vh] overflow-y-auto">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Eye className="w-6 h-6 text-indigo-400" />
                Review Anomaly
              </h3>

              {/* Anomaly Details */}
              <div className="bg-slate-900/50 rounded-xl p-4 mb-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden">
                      {selectedAnomaly.photoUrl ? (
                        <img src={selectedAnomaly.photoUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <p className="text-white font-bold">{selectedAnomaly.employeeName}</p>
                      <p className="text-slate-500 text-sm">{selectedAnomaly.employeeCode}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-sm font-bold ${getSeverityColor(selectedAnomaly.severity)}`}>
                    {selectedAnomaly.severity.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-700">
                  <div>
                    <p className="text-slate-500 text-xs">Detected At</p>
                    <p className="text-white font-medium">{formatDateTime(selectedAnomaly.detectedAt)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Distance from Store</p>
                    <p className="text-orange-400 font-medium">{Math.round(selectedAnomaly.distanceFromStoreMeters)}m</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Type</p>
                    <p className="text-white font-medium">{getAnomalyTypeLabel(selectedAnomaly.anomalyType)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Employee Response</p>
                    <p className={`font-medium ${selectedAnomaly.breakDeclined ? 'text-red-400' : 'text-slate-400'}`}>
                      {selectedAnomaly.breakDeclined ? 'Declined Break' : selectedAnomaly.employeeResponse || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Review Form */}
              {!selectedAnomaly.reviewed && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-slate-300 mb-2">Action Taken</label>
                    <select
                      value={actionTaken}
                      onChange={(e) => setActionTaken(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Select action...</option>
                      <option value="documented">Documented Only</option>
                      <option value="warning_issued">Warning Issued</option>
                      <option value="excused">Excused (Valid Reason)</option>
                      <option value="disciplinary_action">Disciplinary Action</option>
                      <option value="none">No Action Needed</option>
                    </select>
                  </div>

                  <div className="mb-6">
                    <label className="block text-sm font-medium text-slate-300 mb-2">Review Notes</label>
                    <textarea
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add notes about this anomaly..."
                      rows={3}
                      className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
                    />
                  </div>
                </>
              )}

              {selectedAnomaly.reviewed && (
                <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-xl p-4 mb-4">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                    Already Reviewed
                  </div>
                  {selectedAnomaly.actionTaken && (
                    <p className="text-slate-300 text-sm">
                      <span className="text-slate-500">Action:</span> {selectedAnomaly.actionTaken}
                    </p>
                  )}
                  {selectedAnomaly.reviewNotes && (
                    <p className="text-slate-300 text-sm mt-1">
                      <span className="text-slate-500">Notes:</span> {selectedAnomaly.reviewNotes}
                    </p>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setSelectedAnomaly(null);
                    setReviewNotes('');
                    setActionTaken('');
                  }}
                  className="flex-1 py-3 px-4 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors"
                >
                  {selectedAnomaly.reviewed ? 'Close' : 'Cancel'}
                </button>
                {!selectedAnomaly.reviewed && (
                  <button
                    onClick={handleReview}
                    disabled={isSubmitting || !actionTaken}
                    className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        Mark Reviewed
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
