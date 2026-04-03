import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useTodayStats } from '../src/hooks/useTodayStats';
import {
  Scissors,
  Activity,
  Wallet,
  Calendar,
  TrendingUp,
  Clock,
  IndianRupee,
  ChevronRight,
  DoorOpen,
  Play,
  UserCheck,
  ClipboardList,
  Briefcase,
  Store as StoreIcon,
  Package,
  BarChart3,
  Banknote,
  CalendarX2,
  Truck,
} from 'lucide-react';
import { ActiveSession, Employee, Store, BarberStatus } from '../types';
import { isSameDay } from '../utils/date';

interface ManagerPanelProps {
  stores: Store[];
  staff: Employee[];
  history: ActiveSession[];
  onNavigate: (view: string) => void;
  currentUser?: Employee;
  barberStatus: BarberStatus;
  onClockIn: () => void;
}

export const ManagerPanel: React.FC<ManagerPanelProps> = ({
  stores,
  staff,
  history,
  onNavigate,
  currentUser,
  barberStatus,
  onClockIn,
}) => {
  const { t } = useTranslation(['dashboard', 'common']);

  const isIdle = barberStatus === BarberStatus.IDLE;
  const storeName = currentUser?.storeName || 'Your Store';

  // Today's stats - fetched from API for accuracy (manager sees their own sessions)
  const todayStats = useTodayStats({
    businessId: currentUser?.businessId,
    employeeId: currentUser?.staffId || currentUser?.id
  });
  // Staff at this store
  const storeStaff = useMemo(() => {
    const storeId = currentUser?.storeId;
    if (!storeId) return staff;
    return staff.filter(s => s.storeId === storeId);
  }, [staff, currentUser?.storeId]);

  const activeStaffCount = useMemo(() => {
    return storeStaff.filter(s => s.status === 'active').length;
  }, [storeStaff]);

  const quickActions = [
    {
      id: 'myDay',
      label: 'My Day',
      description: 'Daily summary',
      stat: todayStats.sessions > 0 ? `₹${todayStats.revenue.toLocaleString('en-IN')}` : undefined,
      icon: BarChart3,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'staffDailySummary',
    },
    {
      id: 'work',
      label: t('navigation.work'),
      description: 'Shift & clients',
      icon: Briefcase,
      color: 'from-indigo-600 to-indigo-700',
      iconBg: 'bg-indigo-500/20',
      iconColor: 'text-indigo-400',
      borderColor: 'border-indigo-500/30',
      hoverBorder: 'hover:border-indigo-400/60',
      view: 'work',
    },
    {
      id: 'activity',
      label: t('navigation.activity'),
      description: 'Session history',
      stat: todayStats.sessions > 0 ? `${todayStats.sessions} today` : undefined,
      icon: Activity,
      color: 'from-amber-600 to-amber-700',
      iconBg: 'bg-amber-500/20',
      iconColor: 'text-amber-400',
      borderColor: 'border-amber-500/30',
      hoverBorder: 'hover:border-amber-400/60',
      view: 'activity',
    },
    {
      id: 'cash',
      label: t('navigation.cash'),
      description: 'Cash & expenses',
      icon: Wallet,
      color: 'from-teal-600 to-teal-700',
      iconBg: 'bg-teal-500/20',
      iconColor: 'text-teal-400',
      borderColor: 'border-teal-500/30',
      hoverBorder: 'hover:border-teal-400/60',
      view: 'cash',
    },
    {
      id: 'leaveApplication',
      label: 'Leave',
      description: 'Apply for leave',
      icon: CalendarX2,
      color: 'from-rose-600 to-rose-700',
      iconBg: 'bg-rose-500/20',
      iconColor: 'text-rose-400',
      borderColor: 'border-rose-500/30',
      hoverBorder: 'hover:border-rose-400/60',
      view: 'leaveApplication',
    },
    {
      id: 'mySalary',
      label: 'My Salary',
      description: 'Payslip history',
      icon: Banknote,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'mySalary',
    },
    {
      id: 'storeOpen',
      label: t('navigation.storeOpen'),
      description: 'Open or close store',
      icon: DoorOpen,
      color: 'from-orange-600 to-orange-700',
      iconBg: 'bg-orange-500/20',
      iconColor: 'text-orange-400',
      borderColor: 'border-orange-500/30',
      hoverBorder: 'hover:border-orange-400/60',
      view: 'storeOpen',
    },
    {
      id: 'appointments',
      label: t('navigation.appointments'),
      description: 'Bookings & schedule',
      icon: Calendar,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'appointments',
    },
    {
      id: 'services',
      label: t('navigation.services'),
      description: 'View catalog',
      icon: Scissors,
      color: 'from-pink-600 to-pink-700',
      iconBg: 'bg-pink-500/20',
      iconColor: 'text-pink-400',
      borderColor: 'border-pink-500/30',
      hoverBorder: 'hover:border-pink-400/60',
      view: 'services',
    },
    {
      id: 'products',
      label: 'Products',
      description: 'Store products',
      icon: Package,
      color: 'from-violet-600 to-violet-700',
      iconBg: 'bg-violet-500/20',
      iconColor: 'text-violet-400',
      borderColor: 'border-violet-500/30',
      hoverBorder: 'hover:border-violet-400/60',
      view: 'products',
    },
    {
      id: 'vendorDirectory',
      label: 'Inventory',
      description: 'Vendors & stock',
      icon: Truck,
      color: 'from-orange-600 to-orange-700',
      iconBg: 'bg-orange-500/20',
      iconColor: 'text-orange-400',
      borderColor: 'border-orange-500/30',
      hoverBorder: 'hover:border-orange-400/60',
      view: 'vendorDirectory',
    },
  ];

  return (
    <div className="animate-in fade-in duration-500 space-y-6 sm:space-y-8 overflow-hidden">
      {/* Welcome Header */}
      <div className="px-1">
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          Welcome{currentUser?.name ? `, ${currentUser.name.split(' ')[0]}` : ''}
        </h1>
        <p className="text-slate-400 mt-1 text-sm sm:text-base flex items-center gap-2">
          <StoreIcon className="w-4 h-4 text-indigo-400" />
          {storeName}
          <span className="text-slate-600">•</span>
          <span className="text-indigo-400 font-semibold text-xs uppercase tracking-wide">{currentUser?.role || 'Manager'}</span>
        </p>
      </div>

      {/* Shift Status Banner */}
      {isIdle && (
        <button
          onClick={onClockIn}
          className="w-full group bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-4 sm:p-5 border border-indigo-500/50 hover:border-indigo-400 transition-all hover:shadow-lg hover:shadow-indigo-500/20 active:scale-[0.99]"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="p-2.5 sm:p-3 rounded-xl bg-white/10">
                <Play className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="text-left">
                <p className="font-black text-white text-base sm:text-lg">Start Your Shift</p>
                <p className="text-indigo-200/70 text-xs sm:text-sm mt-0.5">Clock in to begin serving customers</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-white/60 group-hover:text-white group-hover:translate-x-1 transition-all" />
          </div>
        </button>
      )}

      {/* Top Stats Row */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-500/20 flex-shrink-0">
              <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70 truncate">Revenue</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">₹{todayStats.revenue.toLocaleString('en-IN')}</p>
            </div>
          </div>
          {todayStats.revenue > 0 && (
            <p className="text-[9px] sm:text-[10px] text-indigo-300/60 mt-1.5">
              {todayStats.paymentBreakdown.cash > 0 && `Cash ₹${todayStats.paymentBreakdown.cash.toLocaleString('en-IN')}`}
              {todayStats.paymentBreakdown.cash > 0 && todayStats.paymentBreakdown.upi > 0 && ' · '}
              {todayStats.paymentBreakdown.upi > 0 && `UPI ₹${todayStats.paymentBreakdown.upi.toLocaleString('en-IN')}`}
              {(todayStats.paymentBreakdown.cash > 0 || todayStats.paymentBreakdown.upi > 0) && todayStats.paymentBreakdown.online > 0 && ' · '}
              {todayStats.paymentBreakdown.online > 0 && `Online ₹${todayStats.paymentBreakdown.online.toLocaleString('en-IN')}`}
            </p>
          )}
        </div>

        <div className="min-w-0 bg-gradient-to-br from-emerald-600/20 to-emerald-900/30 rounded-2xl p-3 sm:p-4 border border-emerald-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/20 flex-shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300/70 truncate">Sessions</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{todayStats.sessions}</p>
            </div>
          </div>
        </div>

        <div className="min-w-0 bg-gradient-to-br from-violet-600/20 to-violet-900/30 rounded-2xl p-3 sm:p-4 border border-violet-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-violet-500/20 flex-shrink-0">
              <UserCheck className="w-4 h-4 sm:w-5 sm:h-5 text-violet-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-violet-300/70 truncate">Staff</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{activeStaffCount}<span className="text-sm font-bold text-slate-500">/{storeStaff.length}</span></p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 sm:mb-4 px-1">Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => onNavigate(action.view)}
                className={`group relative bg-slate-900/80 rounded-2xl p-3 sm:p-4 border ${action.borderColor} ${action.hoverBorder} transition-all duration-300 text-left hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20 active:scale-[0.98] min-w-0`}
              >
                {/* Subtle gradient glow on hover */}
                <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${action.color} opacity-0 group-hover:opacity-[0.08] transition-opacity duration-300`} />
                
                <div className="relative z-10">
                  <div className={`inline-flex p-2.5 sm:p-3 rounded-xl ${action.iconBg} mb-2 sm:mb-3`}>
                    <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${action.iconColor}`} />
                  </div>
                  
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm sm:text-base truncate">{action.label}</h3>
                      <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">{action.description}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors mt-0.5 flex-shrink-0" />
                  </div>

                  {action.stat && (
                    <div className="mt-2.5">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${action.iconBg} ${action.iconColor}`}>
                        {action.stat}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
