import React, { useState, useEffect } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Wallet, Check } from 'lucide-react';
import { formatCurrency } from '../constants';
import type { Store } from '../types';

interface SalaryHistoryProps {
  currentUser: { id?: string; staffId?: string; businessId?: string; storeId?: string; name?: string; userType?: string };
  stores?: Store[];
  onBack?: () => void;
}

export const SalaryHistory: React.FC<SalaryHistoryProps> = ({ currentUser, stores, onBack }) => {
  const isOwner = currentUser.userType === 'owner';
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [salaryData, setSalaryData] = useState<any | null>(null);
  const [disbursements, setDisbursements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [y, m] = month.split('-').map(Number);
  const periodStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const periodEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const monthLabel = new Date(y, m - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  useEffect(() => {
    if (!currentUser.businessId) return;
    setLoading(true);

    const staffId = currentUser.staffId || currentUser.id;
    const activeStores = stores?.filter(s => s.isActive) || [];

    const fetchAll = async () => {
      try {
        // For owners: fetch salary from ALL stores; for employees: their assigned store
        let allStaffData: any[] = [];

        if (isOwner) {
          // Fetch all stores in parallel
          const salaryPromises = activeStores.map(store => {
            const sid = store.storeId || store.id;
            return fetch(`/api/stores/${sid}/staff-salary-summary?businessId=${currentUser.businessId}&month=${month}`)
              .then(r => r.ok ? r.json() : { data: [] })
              .then(j => (j.data || []).map((d: any) => ({ ...d, storeName: store.name, storeId: sid })))
              .catch(() => []);
          });
          const results = await Promise.all(salaryPromises);
          allStaffData = results.flat();
        } else {
          // Employee: try their store or first active store
          const storeId = currentUser.storeId || (activeStores[0]?.storeId || activeStores[0]?.id);
          if (storeId) {
            const salaryRes = await fetch(`/api/stores/${storeId}/staff-salary-summary?businessId=${currentUser.businessId}&month=${month}`);
            if (salaryRes.ok) {
              const salaryJson = await salaryRes.json();
              allStaffData = salaryJson.data || [];
            }
          }
        }

        // Filter for employee view
        if (!isOwner) {
          const mine = allStaffData.find((s: any) => s.staffId === staffId || s.staffId === currentUser.id || s.staffId === currentUser.staffId);
          setSalaryData(mine ? [mine] : []);
        } else {
          setSalaryData(allStaffData);
        }

        // Fetch disbursements (always works — no storeId dependency)
        const disbRes = await fetch(`/api/salary-disbursements?businessId=${currentUser.businessId}&periodStart=${periodStart}&periodEnd=${periodEnd}`);
        if (disbRes.ok) {
          const disbJson = await disbRes.json();
          const all = disbJson.data?.disbursements || [];
          setDisbursements(isOwner ? all : all.filter((d: any) => d.staffId === staffId || d.staffId === currentUser.id || d.staffId === currentUser.staffId));
        } else {
          setDisbursements([]);
        }
      } catch {
        setSalaryData([]);
        setDisbursements([]);
      }
      setLoading(false);
    };
    fetchAll();
  }, [currentUser.businessId, currentUser.id, currentUser.staffId, currentUser.storeId, stores, month, periodStart, periodEnd, isOwner]);

  const handlePrev = () => {
    const d = new Date(y, m - 2);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const handleNext = () => {
    const d = new Date(y, m);
    const now = new Date();
    if (d <= now) setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const disbursedStaffIds = new Set(disbursements.map(d => d.staffId));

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
          <h1 className="text-xl font-black text-white">{isOwner ? 'Salaries' : 'My Salary'}</h1>
          <p className="text-slate-400 text-xs">Salary tally & disbursement records</p>
        </div>
      </div>

      {/* Month picker */}
      <div className="flex items-center justify-center gap-4">
        <button onClick={handlePrev} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronLeft className="w-4 h-4 text-slate-300" /></button>
        <span className="text-sm font-bold text-white min-w-[140px] text-center">{monthLabel}</span>
        <button onClick={handleNext} className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700"><ChevronRight className="w-4 h-4 text-slate-300" /></button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...</div>
      ) : (
        <>
          {/* Salary Tally */}
          {salaryData && salaryData.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Salary Tally</h2>
              {salaryData.map((staff: any) => {
                const isDisbursed = disbursedStaffIds.has(staff.staffId);
                return (
                  <div key={staff.staffId} className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-bold text-white">{staff.name}</p>
                      {isDisbursed ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Paid</span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-medium">Pending</span>
                      )}
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-400">
                        <span>Base Salary{staff.joinedMidMonth ? ' (pro-rata)' : ''}</span>
                        <span className="text-white">{formatCurrency(staff.effectiveBaseSalary || staff.baseSalary)}</span>
                      </div>
                      {staff.commissionTotal > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span>+ Commission</span>
                          <span>{formatCurrency(staff.commissionTotal)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-400 border-t border-slate-700/50 pt-1">
                        <span className="font-semibold">Gross</span>
                        <span className="text-white font-semibold">{formatCurrency(staff.gross)}</span>
                      </div>
                      {staff.monthlyAdvanceTotal > 0 && (
                        <div className="flex justify-between text-red-400">
                          <span>- Advances ({staff.monthlyAdvances?.length || 0})</span>
                          <span>-{formatCurrency(staff.monthlyAdvanceTotal)}</span>
                        </div>
                      )}
                      {staff.leaveDeduction > 0 && (
                        <div className="flex justify-between text-red-400">
                          <span>- Leave deduction ({staff.deductibleLeaves} day{staff.deductibleLeaves !== 1 ? 's' : ''})</span>
                          <span>-{formatCurrency(staff.leaveDeduction)}</span>
                        </div>
                      )}
                      {/* Attendance */}
                      {staff.eligibleDays > 0 && (
                        <div className="flex justify-between text-slate-500 text-[10px]">
                          <span>Attendance: {staff.daysPresent}/{staff.eligibleDays} days</span>
                          <span>{staff.absentDays > 0 ? `${staff.absentDays} absent` : 'Perfect'}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-slate-700/50 pt-1.5 mt-1">
                        <span className="font-bold text-emerald-400">Net Payout</span>
                        <span className="font-black text-emerald-400">{formatCurrency(staff.netPayout)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Disbursement Records */}
          {disbursements.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Disbursement Records</h2>
              {disbursements.map((r: any) => (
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
          {(!salaryData || salaryData.length === 0) && disbursements.length === 0 && (
            <div className="text-center py-12">
              <Wallet className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No salary data for {monthLabel}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};
