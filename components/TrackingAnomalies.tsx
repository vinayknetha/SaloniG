import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, User, Filter, RefreshCw, Eye, MessageSquare, ChevronDown, Navigation } from 'lucide-react';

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

interface TrackingAnomaliesProps {
  storeId: string;
  currentUserId: string;
}

export const TrackingAnomalies: React.FC<TrackingAnomaliesProps> = ({ storeId, currentUserId }) => {
  const [anomalies, setAnomalies] = useState<TrackingAnomaly[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unreviewed' | 'active'>('unreviewed');
  const [selectedAnomaly, setSelectedAnomaly] = useState<TrackingAnomaly | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchAnomalies = async () => {
    setLoading(true);
    try {
      let url = `/api/tracking/anomalies/${storeId}?limit=50`;
      if (filter === 'unreviewed') {
        url += '&reviewed=false';
      } else if (filter === 'active') {
        url += '&status=active';
      }

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAnomalies(data.data.anomalies || []);
      }
    } catch (error) {
      console.error('Failed to fetch anomalies:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (storeId) {
      fetchAnomalies();
    }
  }, [storeId, filter]);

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

  return (
    <div className="bg-slate-800 rounded-3xl p-6 border border-slate-700">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-orange-500/20 rounded-xl flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-orange-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Tracking Anomalies</h2>
            <p className="text-slate-400 text-sm">Review employee location deviations</p>
          </div>
        </div>
        <button
          onClick={fetchAnomalies}
          className="p-2 bg-slate-700 hover:bg-slate-600 rounded-xl transition-colors"
        >
          <RefreshCw className={`w-5 h-5 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        {(['all', 'unreviewed', 'active'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl font-medium text-sm transition-colors ${
              filter === f
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            {f === 'all' ? 'All' : f === 'unreviewed' ? 'Needs Review' : 'Active'}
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
            {filter === 'unreviewed' ? 'All anomalies have been reviewed' : 'No tracking anomalies recorded'}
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
  );
};
