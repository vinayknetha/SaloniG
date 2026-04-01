import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, CalendarX2, Check, X, Clock } from 'lucide-react';
import type { Store } from '../types';

interface LeaveApplicationProps {
  currentUser: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string; roles?: string[] };
  stores?: Store[];
  onBack?: () => void;
}

interface LeaveRequest {
  leaveId: string;
  staffId: string;
  staffName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: string;
  reviewedByName?: string;
  createdAt: string;
}

const LEAVE_TYPES = [
  { value: 'annual', label: 'Annual Leave' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'personal', label: 'Personal' },
  { value: 'unpaid', label: 'Unpaid' },
];

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  pending: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/30' },
  approved: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  rejected: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
  cancelled: { bg: 'bg-slate-500/20', text: 'text-slate-400', border: 'border-slate-500/30' },
};

const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const LeaveApplication: React.FC<LeaveApplicationProps> = ({ currentUser, stores, onBack }) => {
  const isOwner = currentUser.userType === 'owner';
  const isManager = currentUser.roles?.some(r => ['manager', 'shop_incharge', 'Manager'].includes(r)) || false;
  const canApprove = isOwner || isManager;

  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [form, setForm] = useState({ leaveType: 'annual', reason: '' });
  const [submitting, setSubmitting] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);

  const staffId = currentUser.staffId || currentUser.id;
  const storeId = currentUser.storeId || (stores?.find(s => s.isActive)?.storeId || stores?.find(s => s.isActive)?.id);

  const fetchLeaves = useCallback(async () => {
    if (!currentUser.businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId: currentUser.businessId });
      if (!canApprove && staffId) params.set('staffId', staffId);
      if (storeId && !isOwner) params.set('storeId', storeId);
      // Fetch leaves for the visible month range
      const monthStart = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-01`;
      const monthEnd = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(new Date(calMonth.year, calMonth.month + 1, 0).getDate()).padStart(2, '0')}`;
      params.set('startDate', monthStart);
      params.set('endDate', monthEnd);

      const res = await fetch(`/api/leaves?${params}`);
      if (res.ok) {
        const json = await res.json();
        setLeaves(json.data?.leaves || json.data || []);
      }
    } catch {} finally { setLoading(false); }
  }, [currentUser.businessId, staffId, storeId, calMonth, canApprove, isOwner]);

  useEffect(() => { fetchLeaves(); }, [fetchLeaves]);

  const handleSubmit = async () => {
    if (!selectedDate || !staffId || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId,
          storeId,
          businessId: currentUser.businessId,
          leaveType: form.leaveType,
          startDate: selectedDate,
          endDate: selectedDate,
          reason: form.reason,
        }),
      });
      if (res.ok) {
        setSelectedDate(null);
        setForm({ leaveType: 'annual', reason: '' });
        fetchLeaves();
      }
    } catch {} finally { setSubmitting(false); }
  };

  const handleProcess = async (leaveId: string, status: 'approved' | 'rejected') => {
    setProcessing(leaveId);
    try {
      await fetch(`/api/leaves/${leaveId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewedBy: staffId }),
      });
      fetchLeaves();
    } catch {} finally { setProcessing(null); }
  };

  // Build calendar data
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const firstDayOfWeek = new Date(calMonth.year, calMonth.month, 1).getDay(); // 0=Sun
  const startOffset = (firstDayOfWeek + 6) % 7; // shift to Mon=0
  const today = fmt(new Date());
  const monthLabel = new Date(calMonth.year, calMonth.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Build leave date map
  const leaveDateMap: Record<string, { status: string; leaveType: string; staffName: string }[]> = {};
  for (const l of leaves) {
    const start = new Date(l.startDate);
    const end = new Date(l.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = fmt(d);
      if (!leaveDateMap[key]) leaveDateMap[key] = [];
      leaveDateMap[key].push({ status: l.status, leaveType: l.leaveType, staffName: l.staffName });
    }
  }

  return (
    <div className="animate-in fade-in duration-500 space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-300" />
          </button>
        )}
        <div className="flex-1">
          <h1 className="text-xl font-black text-white">Leave</h1>
          <p className="text-slate-400 text-xs">{canApprove ? 'Manage & approve leave requests' : 'Apply for leave'}</p>
        </div>
      </div>

      {/* Calendar */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month - 1); return { year: d.getFullYear(), month: d.getMonth() }; })}
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
          <span className="text-sm font-bold text-white">{monthLabel}</span>
          <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month + 1); return { year: d.getFullYear(), month: d.getMonth() }; })}
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
            <div key={d} className="text-center text-[10px] font-bold text-slate-500 py-1">{d}</div>
          ))}
        </div>

        {/* Day cells */}
        {loading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 text-slate-400 animate-spin" /></div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {/* Empty cells for offset */}
            {Array.from({ length: startOffset }).map((_, i) => <div key={`e${i}`} className="h-10" />)}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isToday = dateStr === today;
              const isPast = dateStr < today;
              const isSelected = dateStr === selectedDate;
              const dayLeaves = leaveDateMap[dateStr] || [];
              const hasApproved = dayLeaves.some(l => l.status === 'approved');
              const hasPending = dayLeaves.some(l => l.status === 'pending');

              return (
                <button
                  key={day}
                  onClick={() => !isPast && setSelectedDate(isSelected ? null : dateStr)}
                  disabled={isPast}
                  className={`h-10 rounded-lg text-xs font-semibold relative transition-all ${
                    isSelected ? 'bg-indigo-600 text-white ring-2 ring-indigo-400' :
                    isToday ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40' :
                    isPast ? 'text-slate-600' :
                    'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {day}
                  {/* Leave indicators */}
                  {(hasApproved || hasPending) && (
                    <span className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${hasApproved ? 'bg-red-400' : 'bg-amber-400'}`} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" /> Approved Leave</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Pending</span>
        </div>
      </div>

      {/* Apply leave form (when date selected) */}
      {selectedDate && (
        <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Apply Leave — {new Date(selectedDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Leave Type</label>
            <div className="flex flex-wrap gap-2">
              {LEAVE_TYPES.map(lt => (
                <button key={lt.value} onClick={() => setForm(f => ({ ...f, leaveType: lt.value }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${form.leaveType === lt.value ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>
                  {lt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Reason</label>
            <textarea value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none" placeholder="Optional reason..." rows={2} />
          </div>
          <button onClick={handleSubmit} disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit Leave Request'}
          </button>
        </div>
      )}

      {/* Leave requests list */}
      {leaves.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Leave Requests — {monthLabel}</h2>
          {leaves.map(l => {
            const sc = statusColors[l.status] || statusColors.pending;
            const startD = new Date(l.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            const endD = new Date(l.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            const dateLabel = l.startDate === l.endDate ? startD : `${startD} — ${endD}`;
            return (
              <div key={l.leaveId} className={`bg-slate-800/60 border ${sc.border} rounded-xl p-3`}>
                <div className="flex items-center justify-between">
                  <div>
                    {canApprove && <p className="text-xs font-bold text-white">{l.staffName}</p>}
                    <p className="text-xs text-slate-400">{dateLabel} • {l.totalDays} day{l.totalDays !== 1 ? 's' : ''} • <span className="capitalize">{l.leaveType}</span></p>
                    {l.reason && <p className="text-[10px] text-slate-500 mt-0.5">{l.reason}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${sc.bg} ${sc.text} ${sc.border} border font-bold capitalize`}>{l.status}</span>
                    {canApprove && l.status === 'pending' && (
                      <div className="flex gap-1">
                        <button onClick={() => handleProcess(l.leaveId, 'approved')} disabled={processing === l.leaveId}
                          className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 disabled:opacity-50">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleProcess(l.leaveId, 'rejected')} disabled={processing === l.leaveId}
                          className="p-1 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
