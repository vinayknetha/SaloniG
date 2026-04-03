import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Check, X, Users, BarChart3, Calendar, Grid2X2, Columns3, Building2, Search } from 'lucide-react';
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
  storeName?: string;
  storeId?: string;
}

const LEAVE_TYPES = [
  { value: 'sick', label: 'Sick', color: 'bg-orange-500', singleDay: true },
  { value: 'personal', label: 'Personal', color: 'bg-violet-500', singleDay: false },
  { value: 'annual', label: 'Annual', color: 'bg-blue-500', singleDay: false },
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
type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';
type ViewMode = 'grid' | 'hierarchy';

export const LeaveApplication: React.FC<LeaveApplicationProps> = ({ currentUser, stores, onBack }) => {
  const isOwner = currentUser.userType === 'owner' || currentUser.role === 'Owner' || (currentUser.roles || []).includes('Owner');
  const isManager = (currentUser.roles || []).some(r => ['manager', 'shop_incharge', 'Manager'].includes(r));
  // Currently only owners can approve leaves (templatize later for manager approval)
  const canApprove = isOwner;
  const canViewAll = isOwner || isManager; // managers can view all leaves + team view + analytics

  const [tab, setTab] = useState<Tab>('apply');
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [form, setForm] = useState({ leaveType: 'sick', reason: '', halfDayStart: false, halfDayEnd: false });
  const [submitting, setSubmitting] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [staffList, setStaffList] = useState<{ staffId: string; name: string }[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [leaveStoreId, setLeaveStoreId] = useState<string>('');

  // Approval view state (matching cash advance pattern)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'thisWeek'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [millerStoreId, setMillerStoreId] = useState<string | null>(null);
  const [millerStaffId, setMillerStaffId] = useState<string | null>(null);
  const [millerMobileCol, setMillerMobileCol] = useState<'stores' | 'staff' | 'detail'>('stores');

  const staffId = currentUser.staffId || currentUser.id;
  const storeId = currentUser.storeId || (stores?.find(s => s.isActive)?.storeId || stores?.find(s => s.isActive)?.id);

  // Initialize leaveStoreId when storeId becomes available
  useEffect(() => { if (storeId && !leaveStoreId) setLeaveStoreId(storeId); }, [storeId, leaveStoreId]);

  const fetchLeaves = useCallback(async () => {
    if (!currentUser.businessId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ businessId: currentUser.businessId });
      // Employees see all leaves at their store (for Team View); owners see all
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
  }, [currentUser.businessId, staffId, storeId, calMonth, canViewAll, isOwner]);

  useEffect(() => { fetchLeaves(); }, [fetchLeaves]);

  // Fetch staff list for owner to apply leave on behalf of employees
  useEffect(() => {
    if (!isOwner || !currentUser.businessId) return;
    (async () => {
      try {
        const params = new URLSearchParams({ businessId: currentUser.businessId! });
        if (leaveStoreId) params.set('storeId', leaveStoreId);
        const res = await fetch(`/api/staff?${params}`);
        if (res.ok) {
          const data = await res.json();
          const list = (data || []).map((s: any) => ({ staffId: s.id || s.staffId, name: s.displayName || s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Staff' }));
          setStaffList(list);
          setSelectedStaffId('');
        }
      } catch {}
    })();
  }, [isOwner, currentUser.businessId, leaveStoreId]);

  const firstOfMonth = (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-01`; })();

  const handleDateClick = (dateStr: string) => {
    if (!rangeStart || (rangeStart && rangeEnd)) { setRangeStart(dateStr); setRangeEnd(null); }
    else { if (dateStr < rangeStart) { setRangeEnd(rangeStart); setRangeStart(dateStr); } else { setRangeEnd(dateStr); } }
  };

  const effectiveStart = rangeStart || null;
  const effectiveEnd = rangeEnd || rangeStart || null;
  const selectedDays = effectiveStart && effectiveEnd ? Math.ceil((new Date(effectiveEnd).getTime() - new Date(effectiveStart).getTime()) / (1000 * 60 * 60 * 24)) + 1 : effectiveStart ? 1 : 0;
  const totalDaysWithHalf = selectedDays - (form.halfDayStart ? 0.5 : 0) - (form.halfDayEnd && selectedDays > 1 ? 0.5 : 0);

  const handleSubmit = async () => {
    const submitStaffId = isOwner ? selectedStaffId : staffId;
    if (!effectiveStart || !submitStaffId || submitting) return;
    const currentType = LEAVE_TYPES.find(t => t.value === form.leaveType);
    const isSingleDay = currentType?.singleDay ?? false;
    const submitStart = effectiveStart;
    const submitEnd = isSingleDay ? effectiveStart : (effectiveEnd || effectiveStart);
    const submitDays = isSingleDay ? 1 : Math.ceil((new Date(submitEnd).getTime() - new Date(submitStart).getTime()) / (1000 * 60 * 60 * 24)) + 1;
    setSubmitting(true);
    try {
      const res = await fetch('/api/leaves', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: submitStaffId, storeId: isOwner ? leaveStoreId : storeId, businessId: currentUser.businessId, leaveType: form.leaveType, startDate: submitStart, endDate: submitEnd, halfDayStart: form.halfDayStart, halfDayEnd: !isSingleDay && form.halfDayEnd && submitDays > 1, reason: form.reason, ...(isOwner ? { submittedByOwner: true, ownerStaffId: staffId } : {}) }) });
      if (res.ok) { setRangeStart(null); setRangeEnd(null); setForm({ leaveType: 'sick', reason: '', halfDayStart: false, halfDayEnd: false }); setSelectedStaffId(''); fetchLeaves(); }
    } catch {} finally { setSubmitting(false); }
  };

  const handleProcess = async (leaveId: string, status: 'approved' | 'rejected', forceApprove = false) => {
    setProcessing(leaveId);
    try {
      const res = await fetch(`/api/leaves/${leaveId}/status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewedBy: staffId, forceApprove }),
      });
      if (res.ok) {
        fetchLeaves();
      } else {
        const err = await res.json();
        if (err.error === 'leave_conflict') {
          // Show conflict warning with force-approve option
          const names = err.conflicts?.map((c: any) => c.name).join(', ') || '';
          if (confirm(`⚠️ ${err.message}\n\nApprove anyway?`)) {
            // Retry with forceApprove
            await handleProcess(leaveId, status, true);
            return;
          }
        } else {
          alert(err.message || 'Failed to process leave');
        }
      }
    } catch {} finally { setProcessing(null); }
  };

  // Calendar data
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const firstDayOfWeek = new Date(calMonth.year, calMonth.month, 1).getDay();
  const startOffset = (firstDayOfWeek + 6) % 7;
  const today = fmt(new Date());
  const monthLabel = new Date(calMonth.year, calMonth.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const leaveDateMap: Record<string, { status: string; leaveType: string; staffName: string; staffId: string }[]> = {};
  for (const l of leaves) {
    const start = new Date(l.startDate); const end = new Date(l.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = fmt(d); if (!leaveDateMap[key]) leaveDateMap[key] = [];
      leaveDateMap[key].push({ status: l.status, leaveType: l.leaveType, staffName: l.staffName, staffId: l.staffId });
    }
  }

  // Filtered leaves for approval view
  const filteredLeaves = useMemo(() => {
    let filtered = [...leaves];
    if (statusFilter !== 'all') filtered = filtered.filter(l => l.status === statusFilter);
    if (dateFilter !== 'all') {
      const now = new Date();
      const todayStr = fmt(now);
      if (dateFilter === 'today') {
        // Leave overlaps today
        filtered = filtered.filter(l => l.startDate.slice(0, 10) <= todayStr && l.endDate.slice(0, 10) >= todayStr);
      } else if (dateFilter === 'thisWeek') {
        const day = now.getDay();
        const mon = new Date(now); mon.setDate(mon.getDate() - ((day + 6) % 7));
        const sun = new Date(mon); sun.setDate(sun.getDate() + 6);
        const weekStart = fmt(mon);
        const weekEnd = fmt(sun);
        // Leave overlaps this week
        filtered = filtered.filter(l => l.startDate.slice(0, 10) <= weekEnd && l.endDate.slice(0, 10) >= weekStart);
      }
    }
    if (searchQuery.trim()) { const q = searchQuery.toLowerCase(); filtered = filtered.filter(l => (l.staffName || '').toLowerCase().includes(q) || (l.reason || '').toLowerCase().includes(q)); }
    return filtered;
  }, [leaves, statusFilter, dateFilter, searchQuery]);

  // Group by store for grid/miller views
  const leavesByStore = useMemo(() => {
    const storeMap: Record<string, { storeId: string; storeName: string; requests: LeaveRequest[] }> = {};
    const activeStores = (stores || []).filter(s => s.isActive);
    for (const store of activeStores) {
      const sid = store.storeId || store.id;
      storeMap[sid] = { storeId: sid, storeName: store.name, requests: [] };
    }
    for (const l of filteredLeaves) {
      const sid = l.storeId || 'unknown';
      if (!storeMap[sid]) storeMap[sid] = { storeId: sid, storeName: 'Unknown Store', requests: [] };
      storeMap[sid].requests.push(l);
    }
    return Object.values(storeMap).filter(g => g.requests.length > 0);
  }, [filteredLeaves, stores]);

  // Miller: staff in selected store
  const millerStaff = useMemo(() => {
    if (!millerStoreId) return [];
    const group = leavesByStore.find(g => g.storeId === millerStoreId);
    if (!group) return [];
    const staffMap: Record<string, { staffId: string; name: string; requests: LeaveRequest[] }> = {};
    for (const r of group.requests) {
      if (!staffMap[r.staffId]) staffMap[r.staffId] = { staffId: r.staffId, name: r.staffName || 'Staff', requests: [] };
      staffMap[r.staffId].requests.push(r);
    }
    return Object.values(staffMap);
  }, [millerStoreId, leavesByStore]);

  const millerDetail = useMemo(() => {
    if (!millerStaffId) return [];
    return millerStaff.find(s => s.staffId === millerStaffId)?.requests || [];
  }, [millerStaffId, millerStaff]);

  // Stats
  const approvedLeaves = leaves.filter(l => l.status === 'approved');
  const pendingLeaves = leaves.filter(l => l.status === 'pending');
  const totalApprovedDays = approvedLeaves.reduce((s, l) => s + parseFloat(String(l.totalDays)), 0);
  const byType: Record<string, number> = {};
  for (const l of approvedLeaves) byType[l.leaveType] = (byType[l.leaveType] || 0) + parseFloat(String(l.totalDays));
  const byStaff: Record<string, { name: string; days: number; count: number }> = {};
  for (const l of approvedLeaves) { if (!byStaff[l.staffId]) byStaff[l.staffId] = { name: l.staffName, days: 0, count: 0 }; byStaff[l.staffId].days += parseFloat(String(l.totalDays)); byStaff[l.staffId].count++; }

  const teamDays: Record<string, string[]> = {};
  for (const [date, entries] of Object.entries(leaveDateMap)) {
    const names = [...new Set(entries.filter(e => e.status === 'approved').map(e => e.staffName))];
    if (names.length > 0) teamDays[date] = names;
  }

  // Render a single leave approval card
  const renderLeaveCard = (l: LeaveRequest) => {
    const sc = statusColors[l.status] || statusColors.pending;
    const dateLabel = l.startDate === l.endDate ? fmtDisplay(l.startDate) : `${fmtDisplay(l.startDate)} — ${fmtDisplay(l.endDate)}`;
    const lt = LEAVE_TYPES.find(t => t.value === l.leaveType);
    return (
      <div key={l.leaveId} className="bg-slate-800 border border-slate-700 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-white">{l.staffName || 'Staff'}</h4>
              <span className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${lt?.color || 'bg-slate-600'} text-white uppercase font-bold`}>{l.leaveType}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{dateLabel} • {l.totalDays} day{l.totalDays !== 1 ? 's' : ''}{l.halfDayStart ? ' (½ start)' : ''}{l.halfDayEnd ? ' (½ end)' : ''}</p>
          </div>
          <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${sc.bg} ${sc.text} ${sc.border}`}>{l.status}</span>
        </div>
        {l.reason && (
          <div className="bg-slate-900/50 p-3 rounded-xl">
            <p className="text-sm text-slate-400">"{l.reason}"</p>
          </div>
        )}
        {l.status === 'pending' && canApprove && l.staffId !== staffId ? (
          <div className="mt-auto pt-1 flex gap-2">
            <button onClick={() => handleProcess(l.leaveId, 'rejected')} disabled={processing === l.leaveId}
              className="flex-1 py-2 bg-slate-700 hover:bg-red-500/20 hover:text-red-400 text-slate-300 rounded-xl font-bold text-xs disabled:opacity-50">Reject</button>
            <button onClick={() => handleProcess(l.leaveId, 'approved')} disabled={processing === l.leaveId}
              className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg disabled:opacity-50">Approve</button>
          </div>
        ) : l.reviewedByName ? (
          <div className="mt-auto pt-1 text-xs text-slate-500 text-right">Reviewed by {l.reviewedByName}</div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (<button onClick={onBack} className="p-2 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors"><ArrowLeft className="w-5 h-5 text-slate-300" /></button>)}
        <div className="flex-1">
          <h1 className="text-xl font-black text-white">Leave</h1>
          <p className="text-slate-400 text-xs">{canViewAll ? 'Manage & approve leave requests' : 'Apply for leave'}</p>
        </div>
      </div>

      {/* Tabs — everyone sees Calendar + Team View; Analytics for owners/managers only */}
      <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1 border border-slate-700/50">
        {([['apply', 'Calendar', Calendar], ['team', 'Team View', Users], ...(canViewAll ? [['stats', 'Analytics', BarChart3]] : [])] as [Tab, string, any][]).map(([key, label, Icon]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${tab === key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <Icon className="w-3.5 h-3.5" />{label}
          </button>
        ))}
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month - 1); return { year: d.getFullYear(), month: d.getMonth() }; })} className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
        <span className="text-sm font-bold text-white">{monthLabel}</span>
        <button onClick={() => setCalMonth(p => { const d = new Date(p.year, p.month + 1); return { year: d.getFullYear(), month: d.getMonth() }; })} className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : tab === 'apply' ? (
        <>
          {/* Calendar */}
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (<div key={d} className="text-center text-[10px] font-bold text-slate-500 py-1">{d}</div>))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: startOffset }).map((_, i) => <div key={`e${i}`} className="h-10" />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isToday = dateStr === today; const isPast = isOwner ? dateStr < firstOfMonth : dateStr < today;
                const dayLeaves = leaveDateMap[dateStr] || [];
                const hasApproved = dayLeaves.some(l => l.status === 'approved');
                const hasPending = dayLeaves.some(l => l.status === 'pending');
                const inRange = effectiveStart && effectiveEnd && dateStr >= effectiveStart && dateStr <= effectiveEnd;
                const isRangeEdge = dateStr === effectiveStart || dateStr === effectiveEnd;
                return (
                  <button key={day} onClick={() => !isPast && handleDateClick(dateStr)} disabled={isPast}
                    className={`h-10 rounded-lg text-xs font-semibold relative transition-all ${isRangeEdge ? 'bg-indigo-600 text-white ring-2 ring-indigo-400' : inRange ? 'bg-indigo-500/30 text-indigo-300' : isToday ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40' : isPast ? 'text-slate-600' : 'text-slate-300 hover:bg-slate-700'}`}>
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
          {effectiveStart && (() => {
            const currentType = LEAVE_TYPES.find(t => t.value === form.leaveType);
            const isSingleDayType = currentType?.singleDay ?? false;
            // For single-day types (sick), force end = start
            const formStart = effectiveStart;
            const formEnd = isSingleDayType ? effectiveStart : (effectiveEnd || effectiveStart);
            const formDays = isSingleDayType ? 1 : Math.ceil((new Date(formEnd).getTime() - new Date(formStart).getTime()) / (1000 * 60 * 60 * 24)) + 1;
            const formDaysWithHalf = formDays - (form.halfDayStart ? 0.5 : 0) - (form.halfDayEnd && formDays > 1 ? 0.5 : 0);

            return (
            <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Apply Leave — {fmtDisplay(formStart)}{formEnd !== formStart ? ` to ${fmtDisplay(formEnd)}` : ''}
                <span className="text-indigo-400 ml-2 text-xs font-normal">({formDaysWithHalf} day{formDaysWithHalf !== 1 ? 's' : ''})</span>
              </h3>

              {/* Store & Staff picker for owners */}
              {isOwner && (
                <>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Store</label>
                    <select value={leaveStoreId} onChange={e => setLeaveStoreId(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none">
                      {(stores || []).filter(s => s.isActive).map(s => <option key={s.storeId || s.id} value={s.storeId || s.id}>{s.storeName || s.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Apply For</label>
                    <select value={selectedStaffId} onChange={e => setSelectedStaffId(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none">
                      <option value="">Select Employee</option>
                      {staffList.map(s => <option key={s.staffId} value={s.staffId}>{s.name}</option>)}
                    </select>
                  </div>
                </>
              )}

              {/* Leave type selector */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">Leave Type</label>
                <div className="flex flex-wrap gap-2">
                  {LEAVE_TYPES.map(lt => (
                    <button key={lt.value} onClick={() => {
                      setForm(f => ({ ...f, leaveType: lt.value, halfDayEnd: false }));
                      // Reset range for single-day types
                      if (lt.singleDay) setRangeEnd(null);
                    }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${form.leaveType === lt.value ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'}`}>
                      <span className={`w-2 h-2 rounded-full ${lt.color}`} />{lt.label}
                      {lt.singleDay && <span className="text-[9px] opacity-70">(1 day)</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* From / To date pickers for Personal & Annual */}
              {!isSingleDayType && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">From</label>
                    <input type="date" value={formStart}
                      min={isOwner ? firstOfMonth : today}
                      onChange={e => { setRangeStart(e.target.value); if (!rangeEnd || e.target.value > (rangeEnd || '')) setRangeEnd(e.target.value); }}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">To</label>
                    <input type="date" value={formEnd}
                      min={formStart}
                      onChange={e => setRangeEnd(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-white text-sm focus:border-indigo-500 outline-none" />
                  </div>
                </div>
              )}

              {/* Sick: show selected date (read-only) */}
              {isSingleDayType && (
                <div className="text-xs text-slate-400">
                  Date: <span className="text-white font-semibold">{fmtDisplay(formStart)}</span>
                  <span className="text-slate-500 ml-2">(tap another date on calendar to change)</span>
                </div>
              )}

              {/* Half-day options */}
              <div className="flex flex-wrap gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={form.halfDayStart} onChange={e => setForm(f => ({ ...f, halfDayStart: e.target.checked }))} className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600" />
                  Half-day {formDays > 1 && !isSingleDayType ? '(first day)' : ''}
                </label>
                {formDays > 1 && !isSingleDayType && (
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={form.halfDayEnd} onChange={e => setForm(f => ({ ...f, halfDayEnd: e.target.checked }))} className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600" />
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

              <button onClick={handleSubmit} disabled={submitting || (isOwner && !selectedStaffId)} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm disabled:opacity-50">
                {submitting ? 'Submitting...' : isOwner ? `Apply & Approve Leave (${formDaysWithHalf} day${formDaysWithHalf !== 1 ? 's' : ''})` : `Submit Leave Request (${formDaysWithHalf} day${formDaysWithHalf !== 1 ? 's' : ''})`}
              </button>
            </div>
            );
          })()}

          {/* ========== LEAVE REQUESTS — Approval View ========== */}
          {leaves.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Leave Requests — {monthLabel}</h2>

              {/* Controls: Filters + Search + View toggle */}
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                {/* Combined filter pills: Today, This Week, All, then status filters */}
                <div className="flex gap-1.5 flex-wrap sm:flex-nowrap">
                  {/* Date filters */}
                  <button onClick={() => { setDateFilter('today'); setStatusFilter('all'); }}
                    className={`px-3 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap ${dateFilter === 'today' ? 'bg-cyan-600/20 border border-cyan-500/50 text-cyan-400' : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600'}`}>Today</button>
                  <button onClick={() => { setDateFilter('thisWeek'); setStatusFilter('all'); }}
                    className={`px-3 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap ${dateFilter === 'thisWeek' ? 'bg-cyan-600/20 border border-cyan-500/50 text-cyan-400' : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600'}`}>This Week</button>
                  {/* Status filters (selecting any resets date to All) */}
                  {(['all', 'pending', 'approved', 'rejected'] as StatusFilter[]).map(s => (
                    <button key={s} onClick={() => { setStatusFilter(s); setDateFilter('all'); }}
                      className={`px-3 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap ${statusFilter === s && dateFilter === 'all'
                        ? s === 'pending' ? 'bg-yellow-500/20 border border-yellow-500/50 text-yellow-400'
                        : s === 'approved' ? 'bg-green-500/20 border border-green-500/50 text-green-400'
                        : s === 'rejected' ? 'bg-red-500/20 border border-red-500/50 text-red-400'
                        : 'bg-indigo-600 text-white border border-indigo-500'
                        : 'bg-slate-800 border border-slate-700 text-slate-400 hover:border-slate-600'
                      }`}>
                      {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                      {s !== 'all' && <span className="ml-1 opacity-70">({leaves.filter(l => l.status === s).length})</span>}
                    </button>
                  ))}
                </div>

                {/* Search */}
                <div className="relative flex-1 sm:max-w-[200px]">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                  <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search name..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-2xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 outline-none" />
                </div>

                {/* View toggle */}
                {canViewAll && (
                  <div className="flex bg-slate-800 border border-slate-700 rounded-2xl p-1 sm:ml-auto">
                    <button onClick={() => setViewMode('grid')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${viewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'}`}>
                      <Grid2X2 className="w-3.5 h-3.5" />Grid
                    </button>
                    <button onClick={() => setViewMode('hierarchy')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${viewMode === 'hierarchy' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'}`}>
                      <Columns3 className="w-3.5 h-3.5" />Hierarchy
                    </button>
                  </div>
                )}
              </div>

              {filteredLeaves.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-sm">No {statusFilter !== 'all' ? statusFilter : ''} leave requests</div>
              ) : viewMode === 'grid' ? (
                /* ===== GRID VIEW — grouped by store ===== */
                <div className="space-y-6">
                  {leavesByStore.map(group => (
                    <div key={group.storeId}>
                      <div className="flex items-center gap-2 mb-3">
                        <Building2 className="w-4 h-4 text-indigo-400" />
                        <h3 className="text-white font-bold text-sm">{group.storeName}</h3>
                        <span className="text-slate-500 text-xs">({group.requests.length})</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {group.requests.map(renderLeaveCard)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* ===== HIERARCHY (MILLER) VIEW ===== */
                <>
                  {/* Desktop: 3-column */}
                  <div className="hidden md:grid grid-cols-[240px_280px_1fr] gap-0 bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden" style={{ minHeight: '400px' }}>
                    {/* Col 1: Stores */}
                    <div className="border-r border-slate-700 overflow-y-auto">
                      <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0"><span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Stores</span></div>
                      {leavesByStore.map(g => (
                        <button key={g.storeId} onClick={() => { setMillerStoreId(g.storeId); setMillerStaffId(null); }}
                          className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${millerStoreId === g.storeId ? 'bg-indigo-600/20 text-white' : 'text-slate-300 hover:bg-slate-700/50'}`}>
                          <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{g.storeName}</p>
                            <p className="text-xs text-slate-500">{g.requests.length} request{g.requests.length !== 1 ? 's' : ''}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        </button>
                      ))}
                    </div>
                    {/* Col 2: Staff */}
                    <div className="border-r border-slate-700 overflow-y-auto">
                      <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0"><span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Staff</span></div>
                      {millerStoreId ? millerStaff.map(s => (
                        <button key={s.staffId} onClick={() => setMillerStaffId(s.staffId)}
                          className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${millerStaffId === s.staffId ? 'bg-indigo-600/20 text-white' : 'text-slate-300 hover:bg-slate-700/50'}`}>
                          <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-300 flex-shrink-0">
                            {s.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{s.name}</p>
                            <p className="text-xs text-slate-500">{s.requests.length} leave{s.requests.length !== 1 ? 's' : ''} • {s.requests.reduce((sum, r) => sum + parseFloat(String(r.totalDays)), 0)} days</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                        </button>
                      )) : <div className="p-4 text-xs text-slate-500">Select a store</div>}
                    </div>
                    {/* Col 3: Detail */}
                    <div className="overflow-y-auto p-3 space-y-3">
                      {millerStaffId && millerDetail.length > 0 ? millerDetail.map(renderLeaveCard) : <div className="flex items-center justify-center h-full text-xs text-slate-500">Select a staff member</div>}
                    </div>
                  </div>

                  {/* Mobile: single column navigation */}
                  <div className="md:hidden">
                    {millerMobileCol === 'stores' && (
                      <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                        <div className="px-3 py-2 border-b border-slate-700"><span className="text-xs font-bold text-slate-400 uppercase">Stores</span></div>
                        {leavesByStore.map(g => (
                          <button key={g.storeId} onClick={() => { setMillerStoreId(g.storeId); setMillerStaffId(null); setMillerMobileCol('staff'); }}
                            className="w-full flex items-center gap-3 px-3 py-3 text-left border-b border-slate-700/50 text-slate-300 hover:bg-slate-700/50">
                            <Building2 className="w-4 h-4 text-slate-400" /><div className="flex-1"><p className="text-sm font-medium">{g.storeName}</p><p className="text-xs text-slate-500">{g.requests.length} requests</p></div><ChevronRight className="w-4 h-4 text-slate-500" />
                          </button>
                        ))}
                      </div>
                    )}
                    {millerMobileCol === 'staff' && (
                      <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                        <button onClick={() => setMillerMobileCol('stores')} className="w-full flex items-center gap-2 px-3 py-2 border-b border-slate-700 text-xs text-indigo-400"><ChevronLeft className="w-3 h-3" />Back to Stores</button>
                        {millerStaff.map(s => (
                          <button key={s.staffId} onClick={() => { setMillerStaffId(s.staffId); setMillerMobileCol('detail'); }}
                            className="w-full flex items-center gap-3 px-3 py-3 text-left border-b border-slate-700/50 text-slate-300 hover:bg-slate-700/50">
                            <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold">{s.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}</div>
                            <div className="flex-1"><p className="text-sm font-medium">{s.name}</p><p className="text-xs text-slate-500">{s.requests.length} leaves</p></div><ChevronRight className="w-4 h-4 text-slate-500" />
                          </button>
                        ))}
                      </div>
                    )}
                    {millerMobileCol === 'detail' && (
                      <div className="space-y-3">
                        <button onClick={() => setMillerMobileCol('staff')} className="flex items-center gap-2 text-xs text-indigo-400"><ChevronLeft className="w-3 h-3" />Back to Staff</button>
                        {millerDetail.map(renderLeaveCard)}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      ) : tab === 'team' ? (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Team Leave Calendar — {monthLabel}</h2>
          {Object.keys(teamDays).length === 0 ? (<div className="text-center py-8 text-slate-500 text-sm">No approved leaves this month</div>) : (
            Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const staffOff = teamDays[dateStr]; if (!staffOff) return null;
              const dayName = new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
              return (<div key={dateStr} className="bg-slate-800/60 border border-red-500/20 rounded-xl px-4 py-2.5 flex items-center justify-between">
                <div><p className="text-xs font-bold text-white">{dayName}</p><p className="text-[10px] text-red-400">{staffOff.join(', ')}</p></div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 font-bold">{staffOff.length} off</span>
              </div>);
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center"><p className="text-[10px] font-bold text-slate-500 uppercase">Approved</p><p className="text-lg font-black text-emerald-400">{approvedLeaves.length}</p><p className="text-[10px] text-slate-500">{totalApprovedDays} days</p></div>
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center"><p className="text-[10px] font-bold text-slate-500 uppercase">Pending</p><p className="text-lg font-black text-amber-400">{pendingLeaves.length}</p></div>
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center"><p className="text-[10px] font-bold text-slate-500 uppercase">Total</p><p className="text-lg font-black text-white">{leaves.length}</p></div>
          </div>
          {Object.keys(byType).length > 0 && (
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <h3 className="text-xs font-bold text-white mb-3">By Leave Type</h3>
              <div className="space-y-2">
                {Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([type, days]) => {
                  const lt = LEAVE_TYPES.find(t => t.value === type); const pct = totalApprovedDays > 0 ? (days / totalApprovedDays) * 100 : 0;
                  return (<div key={type}><div className="flex justify-between text-xs mb-0.5"><span className="text-slate-300 capitalize flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${lt?.color || 'bg-slate-500'}`} />{type}</span><span className="text-white font-bold">{days} day{days !== 1 ? 's' : ''}</span></div>
                    <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className={`h-full rounded-full ${lt?.color || 'bg-slate-500'}`} style={{ width: `${pct}%` }} /></div></div>);
                })}
              </div>
            </div>
          )}
          {Object.keys(byStaff).length > 0 && (
            <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <h3 className="text-xs font-bold text-white mb-3">By Staff Member</h3>
              <div className="space-y-2">
                {Object.values(byStaff).sort((a, b) => b.days - a.days).map(s => (
                  <div key={s.name} className="flex items-center justify-between"><span className="text-xs text-slate-300">{s.name}</span><span className="text-xs text-white font-bold">{s.days} day{s.days !== 1 ? 's' : ''} <span className="text-slate-500 font-normal">({s.count})</span></span></div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
