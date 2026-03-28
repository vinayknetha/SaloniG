import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Star, Check, X } from 'lucide-react';
import { Employee, Store } from '../types';

interface StaffGlanceProps {
  stores: Store[];
  staff: Employee[];
  onNavigate: (view: string) => void;
}

export const StaffGlance: React.FC<StaffGlanceProps> = ({ stores, staff, onNavigate }) => {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const staffByStore = useMemo(() => {
    const groups: { storeId: string; storeName: string; staff: Employee[] }[] = [];
    const storeMap = new Map<string, Employee[]>();

    const activeStaff = staff.filter(s => s.status === 'active');
    activeStaff.forEach(emp => {
      const sId = (emp as any).stores?.[0]?.storeId || emp.storeId || 'unassigned';
      if (!storeMap.has(sId)) storeMap.set(sId, []);
      storeMap.get(sId)!.push(emp);
    });

    storeMap.forEach((staffList, sId) => {
      staffList.sort((a, b) => {
        const aM = (a as any).isManager ? 1 : 0;
        const bM = (b as any).isManager ? 1 : 0;
        return bM - aM;
      });
      groups.push({
        storeId: sId,
        storeName: sId === 'unassigned' ? 'Unassigned' : (stores.find(s => s.id === sId || s.storeId === sId)?.name || 'Unknown Store'),
        staff: staffList,
      });
    });

    groups.sort((a, b) => {
      if (a.storeId === 'unassigned') return 1;
      if (b.storeId === 'unassigned') return -1;
      return a.storeName.localeCompare(b.storeName);
    });

    return groups;
  }, [staff, stores]);

  const toggleCollapse = (storeId: string) => {
    setCollapsed(prev => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  const formatCommission = (emp: Employee) => {
    if (!emp.commissionEnabled) return '—';
    if (emp.commissionTarget) {
      const above = emp.commissionRateAboveTarget || 0;
      const below = emp.commissionRateBelowTarget || 0;
      return `Target ₹${Number(emp.commissionTarget).toLocaleString('en-IN')} (${above}%/${below}%)`;
    }
    const parts: string[] = [];
    if (emp.commissionPercentage) parts.push(`Service ${emp.commissionPercentage}%`);
    if ((emp as any).productCommissionPercentage) parts.push(`Product ${(emp as any).productCommissionPercentage}%`);
    return parts.length > 0 ? parts.join(' · ') : '—';
  };

  const formatSalary = (emp: Employee) => {
    const pt = emp.payType;
    if (pt === 'monthly' && emp.baseSalary) return `₹${emp.baseSalary.toLocaleString('en-IN')}/mo`;
    if (pt === 'hourly' && emp.hourlyRate) return `₹${emp.hourlyRate.toLocaleString('en-IN')}/hr`;
    if (pt === 'daily' && emp.dailyRate) return `₹${emp.dailyRate.toLocaleString('en-IN')}/day`;
    if (emp.baseSalary) return `₹${emp.baseSalary.toLocaleString('en-IN')}/mo`;
    return '—';
  };

  const BoolIcon = ({ value }: { value: boolean }) => (
    value
      ? <Check className="w-4 h-4 text-emerald-400" />
      : <X className="w-4 h-4 text-red-400/60" />
  );

  return (
    <div className="min-h-screen bg-slate-950 p-4 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('dashboard')}
          className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Staff Glance</h1>
          <p className="text-slate-400 text-sm">{staff.filter(s => s.status === 'active').length} active staff across {stores.length} stores</p>
        </div>
      </div>

      {/* Store Groups */}
      {staffByStore.map(group => (
        <div key={group.storeId} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          {/* Store Header */}
          <button
            onClick={() => toggleCollapse(group.storeId)}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-2">
              {collapsed[group.storeId]
                ? <ChevronRight className="w-4 h-4 text-slate-500" />
                : <ChevronDown className="w-4 h-4 text-slate-500" />
              }
              <span className="font-bold text-white text-sm">{group.storeName}</span>
              <span className="text-xs text-slate-500">({group.staff.length})</span>
            </div>
          </button>

          {/* Table */}
          {!collapsed[group.storeId] && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-t border-slate-800 text-xs text-slate-500 uppercase tracking-wider">
                    <th className="text-left px-4 py-2 sticky left-0 bg-slate-900 z-10 min-w-[140px]">Name</th>
                    <th className="text-center px-3 py-2 whitespace-nowrap">Open</th>
                    <th className="text-center px-3 py-2 whitespace-nowrap">Close</th>
                    <th className="text-right px-3 py-2 whitespace-nowrap">Salary</th>
                    <th className="text-left px-3 py-2 whitespace-nowrap">Commission</th>
                    <th className="text-right px-3 py-2 whitespace-nowrap">Adv. Limit</th>
                    <th className="text-center px-3 py-2">Manager</th>
                    <th className="text-center px-3 py-2 whitespace-nowrap">Can Approve</th>
                  </tr>
                </thead>
                <tbody>
                  {group.staff.map(emp => {
                    const isManager = (emp as any).isManager;
                    return (
                      <tr key={emp.id} className="border-t border-slate-800/60 hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-2.5 sticky left-0 bg-slate-900 z-10">
                          <div className="flex items-center gap-1.5">
                            <span className="text-white font-medium truncate">{emp.displayName || emp.name}</span>
                            {isManager && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />}
                          </div>
                        </td>
                        <td className="text-center px-3 py-2.5"><BoolIcon value={!!emp.canOpenStore} /></td>
                        <td className="text-center px-3 py-2.5"><BoolIcon value={!!emp.canCloseStore} /></td>
                        <td className="text-right px-3 py-2.5 text-slate-300 whitespace-nowrap">{formatSalary(emp)}</td>
                        <td className="text-left px-3 py-2.5 text-emerald-400 whitespace-nowrap text-xs">{formatCommission(emp)}</td>
                        <td className="text-right px-3 py-2.5 text-slate-300 whitespace-nowrap">
                          {emp.cashAdvanceLimit != null ? `₹${emp.cashAdvanceLimit.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="text-center px-3 py-2.5">
                          {isManager && <span className="inline-block px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500/20 text-amber-400">MGR</span>}
                        </td>
                        <td className="text-center px-3 py-2.5"><BoolIcon value={!!isManager} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
