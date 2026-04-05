import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Wallet, Check, ChevronDown, Store as StoreIcon } from 'lucide-react';
import { formatCurrency } from '../constants';
import type { Store, Employee } from '../types';

interface SalaryHistoryProps {
  currentUser: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string };
  stores?: Store[];
  staff?: Employee[];
  onBack?: () => void;
}

const getInitials = (name: string) => name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?';

export const SalaryHistory: React.FC<SalaryHistoryProps> = ({ currentUser, stores, staff, onBack }) => {
  const isOwner = currentUser.userType === 'owner' || (currentUser as any).role === 'Owner' || (currentUser as any).roles?.includes('Owner');
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [storeId, setStoreId] = useState('');
  const [storeDropdownOpen, setStoreDropdownOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [salaryData, setSalaryData] = useState<any[]>([]);
  const [disbursements, setDisbursements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [y, m] = month.split('-').map(Number);
  const periodStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const periodEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const monthLabel = new Date(y, m - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const fetchData = useCallback(async () => {
    if (!currentUser.businessId) return;
    setLoading(true);
    const myStaffId = currentUser.staffId || currentUser.id;

    try {
      let allStaffData: any[] = [];

      if (isOwner) {
        // Owner: fetch from all stores (or filtered store)
        const targetStores = storeId
          ? (stores || []).filter(s => (s.storeId || s.id) === storeId)
          : (stores || []).filter(s => s.isActive);

        const results = await Promise.all(targetStores.map(async store => {
          const sid = store.storeId || store.id;
          try {
            const res = await fetch(`/api/stores/${sid}/staff-salary-summary?businessId=${currentUser.businessId}&month=${month}`);
            if (!res.ok) return [];
            const json = await res.json();
            return (json.data || []).map((d: any) => ({ ...d, storeName: store.name, storeId: sid }));
          } catch { return []; }
        }));
        allStaffData = results.flat();
      } else {
        // Employee: fetch their store
        const sid = currentUser.storeId || (stores?.find(s => s.isActive)?.storeId || stores?.find(s => s.isActive)?.id);
        if (sid) {
          try {
            const res = await fetch(`/api/stores/${sid}/staff-salary-summary?businessId=${currentUser.businessId}&month=${month}`);
            if (res.ok) {
              const json = await res.json();
              const mine = (json.data || []).find((s: any) => s.staffId === myStaffId || s.staffId === currentUser.id || s.staffId === currentUser.staffId);
              allStaffData = mine ? [mine] : [];
            }
          } catch {}
        }
      }

      setSalaryData(allStaffData);

      // Fetch disbursements
      const disbRes = await fetch(`/api/salary-disbursements?businessId=${currentUser.businessId}&periodStart=${periodStart}&periodEnd=${periodEnd}${storeId ? `&storeId=${storeId}` : ''}`);
      if (disbRes.ok) {
        const disbJson = await disbRes.json();
        const all = disbJson.data?.disbursements || [];
        setDisbursements(isOwner ? all : all.filter((d: any) => d.staffId === myStaffId || d.staffId === currentUser.id || d.staffId === currentUser.staffId));
      } else {
        setDisbursements([]);
      }
    } catch {
      setSalaryData([]);
      setDisbursements([]);
    }
    setLoading(false);
  }, [currentUser.businessId, currentUser.id, currentUser.staffId, currentUser.storeId, stores, month, periodStart, periodEnd, storeId, isOwner]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handlePrev = () => { const d = new Date(y, m - 2); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };
  const handleNext = () => { const d = new Date(y, m); const now = new Date(); if (d <= now) setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };

  const disbursedStaffIds = new Set(disbursements.map(d => d.staffId));
  const disbursedByStaff: Record<string, number> = {};
  for (const d of disbursements) disbursedByStaff[d.staffId] = (disbursedByStaff[d.staffId] || 0) + (d.netPayout || 0);

  // Filter salary data by selected staff
  const displayData = selectedStaffId ? salaryData.filter(s => s.staffId === selectedStaffId) : salaryData;
  const displayDisb = selectedStaffId ? disbursements.filter(d => d.staffId === selectedStaffId) : disbursements;

  const totalGross = salaryData.reduce((s, d) => s + (d.gross || 0), 0);
  const totalNet = salaryData.reduce((s, d) => s + (d.netPayout || 0), 0);
  const totalDisbursed = disbursements.reduce((s, d) => s + (d.netPayout || 0), 0);
  const paidCount = salaryData.filter(s => (disbursedByStaff[s.staffId] || 0) >= (s.netPayout || 0) && (disbursedByStaff[s.staffId] || 0) > 0).length;

  const activeStores = (stores || []).filter(s => s.isActive);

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
          <h1 className="text-xl sm:text-2xl font-black text-white">{isOwner ? 'Salaries' : 'My Salary'}</h1>
          <p className="text-slate-400 text-xs sm:text-sm">{isOwner ? 'Staff salary tally & disbursement records' : 'Your salary tally & payslip history'}</p>
        </div>
      </div>

      {/* Store filter (owner only, multiple stores) */}
      {isOwner && activeStores.length > 1 && (
        <div className="relative">
          <button onClick={() => setStoreDropdownOpen(v => !v)}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white hover:bg-slate-700 transition-colors">
            <StoreIcon className="w-4 h-4 text-slate-400" />
            <span>{storeId ? activeStores.find(s => (s.storeId || s.id) === storeId)?.name || 'Store' : 'All Stores'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
          {storeDropdownOpen && (
            <div className="absolute top-full mt-1 left-0 z-50 bg-slate-800 border border-slate-700 rounded-xl shadow-xl py-1 min-w-[200px]">
              <button onClick={() => { setStoreId(''); setStoreDropdownOpen(false); }} className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${!storeId ? 'text-indigo-400 font-bold' : 'text-slate-300'}`}>All Stores</button>
              {activeStores.map(s => (
                <button key={s.storeId || s.id} onClick={() => { setStoreId(s.storeId || s.id); setStoreDropdownOpen(false); }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-700 ${storeId === (s.storeId || s.id) ? 'text-indigo-400 font-bold' : 'text-slate-300'}`}>
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Month picker */}
      <div className="flex items-center justify-center gap-4">
        <button onClick={handlePrev} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
        <span className="text-sm font-bold text-white min-w-[140px] text-center">{monthLabel}</span>
        <button onClick={handleNext} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
      </div>

      {/* Staff selector (owner only) */}
      {isOwner && salaryData.length > 0 && (
        <div>
          <label className="text-xs text-slate-400 mb-2 block">Select Staff Member</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {/* All Staff button */}
            <button onClick={() => setSelectedStaffId(null)}
              className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-left ${!selectedStaffId ? 'bg-violet-600/20 border-violet-500/50 ring-1 ring-violet-500/30' : 'bg-slate-800/60 border-slate-700/50 hover:bg-slate-700/60'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${!selectedStaffId ? 'bg-violet-600 text-white' : 'bg-slate-700 text-slate-300'}`}>All</div>
              <div className="min-w-0">
                <div className={`text-sm font-semibold truncate ${!selectedStaffId ? 'text-violet-300' : 'text-white'}`}>All Staff</div>
                <div className="text-[10px] text-slate-500">{salaryData.length} members</div>
              </div>
            </button>
            {salaryData.map(s => {
              const isActive = selectedStaffId === s.staffId;
              const listPaid = (disbursedByStaff[s.staffId] || 0) >= (s.netPayout || 0) && (disbursedByStaff[s.staffId] || 0) > 0;
              const listPartial = (disbursedByStaff[s.staffId] || 0) > 0 && !listPaid;
              return (
                <button key={s.staffId} onClick={() => setSelectedStaffId(s.staffId)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-all text-left ${isActive ? 'bg-violet-600/20 border-violet-500/50 ring-1 ring-violet-500/30' : 'bg-slate-800/60 border-slate-700/50 hover:bg-slate-700/60'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${isActive ? 'bg-violet-600 text-white' : listPaid ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
                    {getInitials(s.name)}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold truncate ${isActive ? 'text-violet-300' : 'text-white'}`}>{s.name}</div>
                    <div className="text-[10px] text-slate-500">{formatCurrency(s.netPayout)} {listPaid ? '• Paid' : listPartial ? '• Partial' : ''}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : (
        <>
          {/* Summary cards (owner) */}
          {isOwner && salaryData.length > 0 && !selectedStaffId && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-slate-800/60 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Total Gross</p>
                <p className="text-lg font-black text-white">{formatCurrency(totalGross)}</p>
              </div>
              <div className="bg-slate-800/60 rounded-xl p-3 text-center border border-slate-700/50">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Balance Due</p>
                <p className="text-lg font-black text-emerald-400">{formatCurrency(totalNet - totalDisbursed)}</p>
              </div>
              <div className="bg-emerald-500/10 rounded-xl p-3 text-center border border-emerald-500/20">
                <p className="text-[10px] font-bold text-emerald-400/70 uppercase">Disbursed ({paidCount})</p>
                <p className="text-lg font-black text-emerald-400">{formatCurrency(totalDisbursed)}</p>
              </div>
              <div className="bg-amber-500/10 rounded-xl p-3 text-center border border-amber-500/20">
                <p className="text-[10px] font-bold text-amber-400/70 uppercase">Remaining ({salaryData.length - paidCount})</p>
                <p className="text-lg font-black text-amber-400">{formatCurrency(totalNet - totalDisbursed)}</p>
              </div>
            </div>
          )}

          {/* Salary Tally cards */}
          {displayData.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Salary Tally</h2>
              {displayData.map((s: any) => {
                const staffPaidTotal = disbursedByStaff[s.staffId] || 0;
                const isDisbursed = staffPaidTotal > 0 && staffPaidTotal >= (s.netPayout || 0);
                return (
                  <div key={s.staffId} className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-sm font-bold text-white">{s.name}</p>
                        {s.storeName && <p className="text-[10px] text-slate-500">{s.storeName}</p>}
                      </div>
                      {isDisbursed ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Paid</span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium">Pending</span>
                      )}
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-400"><span>Base Salary{s.joinedMidMonth ? ' (pro-rata)' : ''}</span><span className="text-white">{formatCurrency(s.effectiveBaseSalary || s.baseSalary)}</span></div>
                      {s.commissionTotal > 0 && <div className="flex justify-between text-emerald-400"><span>+ Commission</span><span>{formatCurrency(s.commissionTotal)}</span></div>}
                      {(s.tipTotal || 0) > 0 && <div className="flex justify-between text-amber-400"><span>+ Tips</span><span>{formatCurrency(s.tipTotal)}</span></div>}
                      <div className="flex justify-between text-slate-400 border-t border-slate-700/50 pt-1"><span className="font-semibold">Gross</span><span className="text-white font-semibold">{formatCurrency(s.gross)}</span></div>
                      {s.monthlyAdvanceTotal > 0 && <div className="flex justify-between text-red-400"><span>- Advances ({s.monthlyAdvances?.length || 0})</span><span>-{formatCurrency(s.monthlyAdvanceTotal)}</span></div>}
                      {s.leaveDeduction > 0 && <div className="flex justify-between text-red-400"><span>- Leave deduction ({s.deductibleLeaves} day{s.deductibleLeaves !== 1 ? 's' : ''})</span><span>-{formatCurrency(s.leaveDeduction)}</span></div>}
                      {s.eligibleDays > 0 && <div className="flex justify-between text-slate-500 text-[10px]"><span>Attendance: {s.daysPresent}/{s.eligibleDays} days{s.approvedLeaves > 0 ? ` (${s.approvedLeaves} leave${s.approvedLeaves > 1 ? 's' : ''})` : ''}</span><span>{s.absentDays > 0 ? `${s.absentDays} absent` : 'Perfect'}</span></div>}
                      {(() => {
                        const staffPaid = disbursedByStaff[s.staffId] || 0;
                        const staffBalance = Math.max(0, (s.netPayout || 0) - staffPaid);
                        return (
                          <div className={`flex justify-between border-t border-slate-700/50 pt-1.5 mt-1 ${staffBalance <= 0 && staffPaid > 0 ? 'text-slate-500' : ''}`}>
                            <span className={`font-bold ${staffBalance <= 0 && staffPaid > 0 ? 'text-slate-500' : 'text-emerald-400'}`}>Balance Due</span>
                            <span className={`font-black ${staffBalance <= 0 && staffPaid > 0 ? 'text-slate-500' : 'text-emerald-400'}`}>{formatCurrency(staffBalance)}</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Disbursement Records */}
          {displayDisb.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Disbursement Records</h2>
              {displayDisb.map((r: any) => (
                <div key={r.id} className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white">{r.staffName}</p>
                      <p className="text-[10px] text-slate-500">{r.paymentMethod || 'CASH'} • {new Date(r.disbursedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                    <span className="text-base font-black text-emerald-400">{formatCurrency(r.netPayout)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {displayData.length === 0 && displayDisb.length === 0 && (
            <div className="text-center py-12">
              <Wallet className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No salary data for {monthLabel}</p>
              <p className="text-slate-500 text-xs mt-1">{isOwner ? 'No staff salary records found for the selected period' : 'Salaries will appear here once processed by the owner'}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};
