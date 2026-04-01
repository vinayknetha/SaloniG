import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Check, X, Users, BarChart3, Calendar } from 'lucide-react';
import type { Store } from '../types';

interface LeaveApplicationProps {
  currentUser: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string; roles?: string[]; role?: string };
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
  halfDayStart?: boolean;
  halfDayEnd?: boolean;
  totalDays: number;
  reason: string;
  status: string;
  reviewedByName?: string;
  createdAt: string;
}

const LEAVE_TYPES = [
  { value: 'annual', label: 'Annual', color: 'bg-blue-500' },
  { value: 'sick', label: 'Sick', color: 'bg-orange-500' },
  { value: 'personal', label: 'Personal', color: 'bg-violet-500' },
  { value: 'unpaid', label: 'Unpaid', color: 'bg-slate-500' },
];

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  pending: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/30' },
  approved: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  rejected: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
  cancelled: { bg: 'bg-slate-500/20', text: 'text-slate-400', border: 'border-slate-500/30' },
};

const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDisplay = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

type Tab = 'apply' | 'team' | 'stats';

export const LeaveApplication: React.FC<LeaveApplicationProps> = ({ currentUser, stores, onBack }) => {
  const isOwner = currentUser.userType === 'owner' || currentUser.role === 'Owner' || (currentUser.roles || []).includes('Owner');
  const isManager = (currentUser.roles || []).some(r => ['manager', 'shop_incharge', 'Manager'].includes(r));
  const canApprove = isOwner || isManager;

  const [tab, setTab] = useState<Tab>('apply');
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  // Multi-day range selection
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [form, setForm] = useState({ leaveType: 'annual', reason: '', halfDayStart: false, halfDayEnd: false });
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

  // Calendar date click — multi-day range
  const handleDateClick = (dateStr: string) => {
    if (!rangeStart || (rangeStart && rangeEnd)) {
      // Start new selection
      setRangeStart(dateStr);
      setRangeEnd(null);
    } else {
      // Set end date (ensure start <= end)
      if (dateStr < rangeStart) {
        setRangeEnd(rangeStart);
        setRangeStart(dateStr);
      } else {
        setRangeEnd(dateStr);
      }
    }
  };

  const effectiveStart = rangeStart || null;
  const effectiveEnd = rangeEnd || rangeStart || null;
  const selectedDays = effectiveStart && effectiveEnd
    ? Math.ceil((new Date(effectiveEnd).getTime() - new Date(effectiveStart).getTime()) / (1000 * 60 * 60 * 24)) + 1
    : effectiveStart ? 1 : 0;
  const totalDaysWithHalf = selectedDays - (form.halfDayStart ? 0.5 : 0) - (form.halfDayEnd && selectedDays > 1 ? 0.5 : 0);

  const handleSubmit = async () => {
    if (!effectiveStart || !staffId || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId, storeId, businessId: currentUser.businessId,
          leaveType: form.leaveType,
          startDate: effectiveStart,
          endDate: effectiveEnd || effectiveStart,
          halfDayStart: form.halfDayStart,
          halfDayEnd: form.halfDayEnd && selectedDays > 1,
          reason: form.reason,
        }),
      });
      if (res.ok) {
        setRangeStart(null); setRangeEnd(null);
        setForm({ leaveType: 'annual', reason: '', halfDayStart: false, halfDayEnd: false });
        fetchLeaves();
      }
    } catch {} finally { setSubmitting(false); }
  };

  const handleProcess = async (leaveId: string, status: 'approved' | 'rejected') => {
    setProcessing(leaveId);
    try {
      await fetch(`/api/leaves/${leaveId}/status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewedBy: staffId }),
      });
      fetchLeaves();
    } catch {} finally { setProcessing(null); }
  };

  // Calendar data
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const firstDayOfWeek = new Date(calMonth.year, calMonth.month, 1).getDay();
  const startOffset = (firstDayOfWeek + 6) % 7;
  const today = fmt(new Date());
  const monthLabel = new Date(calMonth.year, calMonth.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Leave date map (for calendar indicators + team view)
  const leaveDateMap: Record<string, { status: string; leaveType: string; staffName: string; staffId: string }[]> = {};
  for (const l of leaves) {
    const start = new Date(l.startDate);
    const end = new Date(l.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = fmt(d);
      if (!leaveDateMap[key]) leaveDateMap[key] = [];
      leaveDateMap[key].push({ status: l.status, leaveType: l.leaveType, staffName: l.staffName, staffId: l.staffId });
    }
  }

  // Stats
  const approvedLeaves = leaves.filter(l => l.status === 'approved');
  const pendingLeaves = leaves.filter(l => l.status === 'pending');
  const totalApprovedDays = approvedLeaves.reduce((s, l) => s + l.totalDays, 0);
  const byType: Record<string, number> = {};
  for (const l of approvedLeaves) byType[l.leaveType] = (byType[l.leaveType] || 0) + l.totalDays;
  const byStaff: Record<string, { name: string; days: number; count: number }> = {};
  for (const l of approvedLeaves) {
    if (!byStaff[l.staffId]) byStaff[l.staffId] = { name: l.staffName, days: 0, count: 0 };
    byStaff[l.staffId].days += l.totalDays;
    byStaff[l.staffId].count++;
  }

  // Unique staff on leave per day (for team view)
  const teamDays: Record<string, string[]> = {};
  for (const [date, entries] of Object.entries(leaveDateMap)) {
    const names = [...new Set(entries.filter(e => e.status === 'approved').map(e => e.staffName))];
    if (names.length > 0) teamDays[date] = names;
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

      {/* Tabs (manager/owner gets team + stats tabs) */}
      {canApprove && (
        <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1 border border-slate-700/50">
          {([['apply', 'Calendar', Calendar], ['team', 'Team View', Users], ['stats', 'Analytics', BarChart3]] as [Tab, string, any][]).map(([key, label, Icon]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${tab === key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
              <Icon className="w-3.5 h-3.5" />{label}
            </button>
          ))}
        </div>
      )}

      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month - 1); return { year: d.getFullYear(), month: d.getMonth() }; })}
          className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
        <span className="text-sm font-bold text-white">{monthLabel}</span>
        <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month + 1); return { year: d.getFullYear(), month: d.getMonth() }; })}
          className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : tab === 'apply' ? (
        <>
          {/* Calendar */}
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
                <div key={d} className="text-center text-[10px] font-bold text-slate-500 py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: startOffset }).map((_, i) => <div key={`e${i}`} className="h-10" />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isToday = dateStr === today;
                const isPast = dateStr < today;
                const dayLeaves = leaveDateMap[dateStr] || [];
                const hasApproved = dayLeaves.some(l => l.status === 'approved');
                const hasPending = dayLeaves.some(l => l.status === 'pending');
                // Range selection highlight
                const inRange = effectiveStart && effectiveEnd && dateStr >= effectiveStart && dateStr <= effectiveEnd;
                const isRangeEdge = dateStr === effectiveStart || dateStr === effectiveEnd;

                return (
                  <button key={day} onClick={() => !isPast && handleDateClick(dateStr)} disabled={isPast}
                    className={`h-10 rounded-lg text-xs font-semibold relative transition-all ${
                      isRangeEdge ? 'bg-indigo-600 text-white ring-2 ring-indigo-400' :
                      inRange ? 'bg-indigo-500/30 text-indigo-300' :
                      isToday ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40' :
                      isPast ? 'text-slate-600' : 'text-slate-300 hover:bg-slate-700'
                    }`}>
                    {day}
                    <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {hasApproved && <span className="w-1.5 h-1.5 rounded-full bg-red-400" />}
                      {hasPending && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" /> Approved</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Pending</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500" /> Selected</span>
            </div>
          </div>

          {/* Apply form */}
          {effectiveStart && (
            <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Apply Leave — {fmtDisplay(effectiveStart)}{effectiveEnd && effectiveEnd !== effectiveStart ? ` to ${fmtDisplay(effectiveEnd)}` : ''}
                <span className="text-indigo-400 ml-2 text-xs font-normal">({totalDaysWithHalf} day{totalDaysWithHalf !== 1 ? 's' : ''})</span>
              </h3>

              {/* Leave type */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">Leave Type</label>
                <div className="flex flex-wrap gap-2">
                  {LEAVE_TYPES.map(lt => (
                    <button key={lt.value} onClick={() => setForm(f => ({ ...f, leaveType: lt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${form.leaveType === lt.value ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>
                      <span className={`w-2 h-2 rounded-full ${lt.color}`} />{lt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Half-day options */}
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={form.halfDayStart} onChange={e => setForm(f => ({ ...f, halfDayStart: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                  Half-day {selectedDays > 1 ? '(first day)' : ''}
                </label>
                {selectedDays > 1 && (
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={form.halfDayEnd} onChange={e => setForm(f => ({ ...f, halfDayEnd: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                    Half-day (last day)
                  </label>
                )}
              </div>

              {/* Reason */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">Reason</label>
                <textarea value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none" placeholder="Optional reason..." rows={2} />
              </div>

              <button onClick={handleSubmit} disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm disabled:opacity-50">
                {submitting ? 'Submitting...' : `Submit Leave Request (${totalDaysWithHalf} day${totalDaysWithHalf !== 1 ? 's' : ''})`}
              </button>
            </div>
          )}

          {/* Leave requests list */}
          {leaves.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Leave Requests — {monthLabel}</h2>
              {leaves.map(l => {
                const sc = statusColors[l.status] || statusColors.pending;
                const dateLabel = l.startDate === l.endDate ? fmtDisplay(l.startDate) : `${fmtDisplay(l.startDate)} — ${fmtDisplay(l.endDate)}`;
                return (
                  <div key={l.leaveId} className={`bg-slate-800/60 border ${sc.border} rounded-xl p-3`}>
                    <div className="flex items-center justify-between">
                      <div>
                        {canApprove && <p className="text-xs font-bold text-white">{l.staffName}</p>}
                        <p className="text-xs text-slate-400">
                          {dateLabel} • {l.totalDays} day{l.totalDays !== 1 ? 's' : ''}
                          {l.halfDayStart && ' (½ start)'}{l.halfDayEnd && ' (½ end)'}
                          {' • '}<span className="capitalize">{l.leaveType}</span>
                        </p>
                        {l.reason && <p className="text-[10px] text-slate-500 mt-0.5">{l.reason}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${sc.bg} ${sc.text} ${sc.border} border font-bold capitalize`}>{l.status}</span>
                        {canApprove && l.status === 'pending' && (
                          <div className="flex gap-1">
                            <button onClick={() => handleProcess(l.leaveId, 'approved')} disabled={processing === l.leaveId}
                              className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 disabled:opacity-50"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleProcess(l.leaveId, 'rejected')} disabled={processing === l.leaveId}
                              className="p-1 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 disabled:opacity-50"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : tab === 'team' ? (
        /* ========== TEAM VIEW — Who's off when ========== */
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Team Leave Calendar — {monthLabel}</h2>
          {Object.keys(teamDays).length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-sm">No approved leaves this month</div>
          ) : (
            Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const staffOff = teamDays[dateStr];
              if (!staffOff) return null;
              const dayName = new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
              return (
                <div key={dateStr} className="bg-slate-800/60 border border-red-500/20 rounded-xl px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-white">{dayName}</p>
                    <p className="text-[10px] text-red-400">{staffOff.join(', ')}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 font-bold">{staffOff.length} off</span>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* ========== ANALYTICS TAB ========== */
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Approved</p>
              <p className="text-lg font-black text-emerald-400">{approvedLeaves.length}</p>
              <p className="text-[10px] text-slate-500">{totalApprovedDays} days</p>
            </div>
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Pending</p>
              <p className="text-lg font-black text-amber-400">{pendingLeaves.length}</p>
            </div>
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Total Requests</p>
              <p className="text-lg font-black text-white">{leaves.length}</p>
            </div>
          </div>

          {/* By leave type */}
          {Object.keys(byType).length > 0 && (
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <h3 className="text-xs font-bold text-white mb-3">By Leave Type</h3>
              <div className="space-y-2">
                {Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([type, days]) => {
                  const lt = LEAVE_TYPES.find(t => t.value === type);
                  const pct = totalApprovedDays > 0 ? (days / totalApprovedDays) * 100 : 0;
                  return (
                    <div key={type}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="text-slate-300 capitalize flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${lt?.color || 'bg-slate-500'}`} />{type}</span>
                        <span className="text-white font-bold">{days} day{days !== 1 ? 's' : ''}</span>
                      </div>
                      <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${lt?.color || 'bg-slate-500'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* By staff */}
          {Object.keys(byStaff).length > 0 && (
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <h3 className="text-xs font-bold text-white mb-3">By Staff Member</h3>
              <div className="space-y-2">
                {Object.values(byStaff).sort((a, b) => b.days - a.days).map(s => (
                  <div key={s.name} className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">{s.name}</span>
                    <span className="text-xs text-white font-bold">{s.days} day{s.days !== 1 ? 's' : ''} <span className="text-slate-500 font-normal">({s.count} request{s.count !== 1 ? 's' : ''})</span></span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
