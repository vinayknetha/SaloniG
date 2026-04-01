import React, { useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Store as StoreIcon,
  Users,
  Scissors,
  MapPin,
  Settings,
  Activity,
  Wallet,
  Calendar,
  TrendingUp,
  Clock,
  IndianRupee,
  UserCheck,
  Building2,
  ChevronRight,
  Package,
  BarChart3,
  Receipt,
  Banknote,
  Contact,
  Truck,
  Lightbulb,
  ScanEye,
  Wrench,
  Megaphone,
  FileEdit,
  Globe,
  PieChart,
  ShoppingBag,
  CreditCard,
  CalendarX2,
} from 'lucide-react';
import { Employee, Store } from '../types';

interface TodaySummary {
  sessions: number;
  revenue: number;
  cash: number;
  upi: number;
  online: number;
  servicesCount: number;
  productsCount: number;
  clockedInStaff: number;
  openStores: number;
  todayAppointments: number;
  totalDrawerBalance: number;
}

interface OwnerPanelProps {
  stores: Store[];
  staff: Employee[];
  onNavigate: (view: string) => void;
  currentUser?: Employee;
}

export const OwnerPanel: React.FC<OwnerPanelProps> = ({
  stores,
  staff,
  onNavigate,
  currentUser,
}) => {
  const { t } = useTranslation(['dashboard', 'common']);

  // Today's stats from dedicated API
  const [todayStats, setTodayStats] = useState<TodaySummary>({ sessions: 0, revenue: 0, cash: 0, upi: 0, online: 0, servicesCount: 0, productsCount: 0, clockedInStaff: 0, openStores: 0, todayAppointments: 0, totalDrawerBalance: 0 });

  useEffect(() => {
    const businessId = currentUser?.businessId;
    if (!businessId) return;

    const fetchSummary = () => {
      fetch(`/api/dashboard/today-summary?businessId=${businessId}`)
        .then(res => res.json())
        .then(json => {
          if (json.success && json.data) {
            setTodayStats(prev => ({ ...prev, ...json.data }));
          }
        })
        .catch(err => console.error('Failed to fetch today summary:', err));
    };

    fetchSummary();
    const interval = setInterval(fetchSummary, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [currentUser?.businessId]);

  // Active staff
  const activeStaffCount = useMemo(() => {
    return staff.filter(s => s.status === 'active').length;
  }, [staff]);

  // Open stores
  const openStoresCount = useMemo(() => {
    return stores.filter(s => s.isActive).length;
  }, [stores]);

  const quickActions = [
    {
      id: 'stores',
      label: t('navigation.stores'),
      description: `${stores.length} store${stores.length !== 1 ? 's' : ''}`,
      stat: `Active: ${openStoresCount}`,
      icon: StoreIcon,
      color: 'from-blue-600 to-blue-700',
      iconBg: 'bg-blue-500/20',
      iconColor: 'text-blue-400',
      borderColor: 'border-blue-500/30',
      hoverBorder: 'hover:border-blue-400/60',
      view: 'stores',
    },
    {
      id: 'staff',
      label: t('navigation.staff'),
      description: `${staff.length} member${staff.length !== 1 ? 's' : ''}`,
      stat: `Active: ${activeStaffCount}`,
      icon: Users,
      color: 'from-violet-600 to-violet-700',
      iconBg: 'bg-violet-500/20',
      iconColor: 'text-violet-400',
      borderColor: 'border-violet-500/30',
      hoverBorder: 'hover:border-violet-400/60',
      view: 'staff',
    },
    {
      id: 'services',
      label: t('navigation.services'),
      description: 'Service catalog',
      stat: `Active: ${todayStats.servicesCount}`,
      icon: Scissors,
      color: 'from-pink-600 to-pink-700',
      iconBg: 'bg-pink-500/20',
      iconColor: 'text-pink-400',
      borderColor: 'border-pink-500/30',
      hoverBorder: 'hover:border-pink-400/60',
      view: 'servicesCatalog',
    },
    {
      id: 'products',
      label: 'Products',
      description: 'Product catalog',
      stat: `Active: ${todayStats.productsCount || 0}`,
      icon: Package,
      color: 'from-violet-600 to-violet-700',
      iconBg: 'bg-violet-500/20',
      iconColor: 'text-violet-400',
      borderColor: 'border-violet-500/30',
      hoverBorder: 'hover:border-violet-400/60',
      view: 'productsCatalog',
    },
    {
      id: 'productSales',
      label: 'Product Sales',
      description: 'Sales history & analytics',
      stat: '',
      icon: ShoppingBag,
      color: 'from-orange-600 to-orange-700',
      iconBg: 'bg-orange-500/20',
      iconColor: 'text-orange-400',
      borderColor: 'border-orange-500/30',
      hoverBorder: 'hover:border-orange-400/60',
      view: 'productSales',
    },
    {
      id: 'creditReport',
      label: 'Credit Report',
      description: 'Outstanding credits',
      stat: '',
      icon: CreditCard,
      color: 'from-red-600 to-red-700',
      iconBg: 'bg-red-500/20',
      iconColor: 'text-red-400',
      borderColor: 'border-red-500/30',
      hoverBorder: 'hover:border-red-400/60',
      view: 'creditReport',
    },
    {
      id: 'leaveApplication',
      label: 'Leave',
      description: 'Manage leave requests',
      stat: '',
      icon: CalendarX2,
      color: 'from-rose-600 to-rose-700',
      iconBg: 'bg-rose-500/20',
      iconColor: 'text-rose-400',
      borderColor: 'border-rose-500/30',
      hoverBorder: 'hover:border-rose-400/60',
      view: 'leaveApplication',
    },
    {
      id: 'salaries',
      label: 'Salaries',
      description: 'Disbursement records',
      stat: '',
      icon: Wallet,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'mySalary',
    },
    {
      id: 'tracking',
      label: t('navigation.liveTracking'),
      description: 'Staff & store status',
      stat: `Staff: ${todayStats.clockedInStaff} · Stores: ${todayStats.openStores}`,
      icon: MapPin,
      color: 'from-emerald-600 to-emerald-700',
      iconBg: 'bg-emerald-500/20',
      iconColor: 'text-emerald-400',
      borderColor: 'border-emerald-500/30',
      hoverBorder: 'hover:border-emerald-400/60',
      view: 'liveTracking',
    },
    {
      id: 'activity',
      label: t('navigation.activity'),
      description: 'Session history',
      stat: `Today: ${todayStats.sessions}`,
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
      stat: `Net Cash: ₹${todayStats.totalDrawerBalance.toLocaleString('en-IN')}`,
      stat2: `Total Sales: ₹${(todayStats.revenue || 0).toLocaleString('en-IN')}`,
      icon: Wallet,
      color: 'from-teal-600 to-teal-700',
      iconBg: 'bg-teal-500/20',
      iconColor: 'text-teal-400',
      borderColor: 'border-teal-500/30',
      hoverBorder: 'hover:border-teal-400/60',
      view: 'cash',
    },
    {
      id: 'paymentReport',
      label: 'Sales Report',
      description: 'Cash & UPI breakdown',
      stat: todayStats.revenue > 0
        ? `Cash ₹${todayStats.cash.toLocaleString('en-IN')}`
        : undefined,
      icon: BarChart3,
      color: 'from-lime-600 to-lime-700',
      iconBg: 'bg-lime-500/20',
      iconColor: 'text-lime-400',
      borderColor: 'border-lime-500/30',
      hoverBorder: 'hover:border-lime-400/60',
      view: 'paymentReport',
    },
    {
      id: 'profitLoss',
      label: 'Profit & Loss',
      description: 'Business P&L report',
      icon: PieChart,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'profitLoss',
    },
    {
      id: 'ownerDailyReport',
      label: 'Daily Report',
      description: 'Staff performance & revenue',
      stat: todayStats.sessions > 0 ? `${todayStats.sessions} sessions` : undefined,
      icon: TrendingUp,
      color: 'from-sky-600 to-sky-700',
      iconBg: 'bg-sky-500/20',
      iconColor: 'text-sky-400',
      borderColor: 'border-sky-500/30',
      hoverBorder: 'hover:border-sky-400/60',
      view: 'ownerDailyReport',
    },
    {
      id: 'expensesReport',
      label: 'Expenses',
      description: 'Store expense tracking',
      icon: Receipt,
      color: 'from-rose-600 to-rose-700',
      iconBg: 'bg-rose-500/20',
      iconColor: 'text-rose-400',
      borderColor: 'border-rose-500/30',
      hoverBorder: 'hover:border-rose-400/60',
      view: 'expensesReport',
    },
    {
      id: 'staffAdvanceReport',
      label: 'Staff Advances',
      description: 'Monthly advance tracking',
      icon: Banknote,
      color: 'from-amber-600 to-amber-700',
      iconBg: 'bg-amber-500/20',
      iconColor: 'text-amber-400',
      borderColor: 'border-amber-500/30',
      hoverBorder: 'hover:border-amber-400/60',
      view: 'staffAdvanceReport',
    },
    {
      id: 'staffPerformanceReport',
      label: 'Staff Performance',
      description: 'Individual staff analytics',
      icon: UserCheck,
      color: 'from-violet-600 to-violet-700',
      iconBg: 'bg-violet-500/20',
      iconColor: 'text-violet-400',
      borderColor: 'border-violet-500/30',
      hoverBorder: 'hover:border-violet-400/60',
      view: 'staffPerformanceReport',
    },
    {
      id: 'clientDirectory',
      label: 'Clients',
      description: 'Customer directory & CRM',
      icon: Contact,
      color: 'from-teal-600 to-teal-700',
      iconBg: 'bg-teal-500/20',
      iconColor: 'text-teal-400',
      borderColor: 'border-teal-500/30',
      hoverBorder: 'hover:border-teal-400/60',
      view: 'clientDirectory',
    },
    {
      id: 'vendorDirectory',
      label: 'Vendors',
      description: 'Supplier directory',
      icon: Truck,
      color: 'from-orange-600 to-orange-700',
      iconBg: 'bg-orange-500/20',
      iconColor: 'text-orange-400',
      borderColor: 'border-orange-500/30',
      hoverBorder: 'hover:border-orange-400/60',
      view: 'vendorDirectory',
    },
    {
      id: 'storeInsights',
      label: 'Store Insights',
      description: 'Smart recommendations',
      icon: Lightbulb,
      color: 'from-yellow-600 to-yellow-700',
      iconBg: 'bg-yellow-500/20',
      iconColor: 'text-yellow-400',
      borderColor: 'border-yellow-500/30',
      hoverBorder: 'hover:border-yellow-400/60',
      view: 'storeInsights',
    },
    {
      id: 'staffGlance',
      label: 'Staff Glance',
      description: 'Quick staff overview',
      stat: `Active: ${activeStaffCount}`,
      icon: ScanEye,
      color: 'from-teal-600 to-teal-700',
      iconBg: 'bg-teal-500/20',
      iconColor: 'text-teal-400',
      borderColor: 'border-teal-500/30',
      hoverBorder: 'hover:border-teal-400/60',
      view: 'staff-glance',
    },
    {
      id: 'appointments',
      label: t('navigation.appointments'),
      description: 'Bookings & schedule',
      stat: `Today: ${todayStats.todayAppointments}`,
      icon: Calendar,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'appointments',
    },
    {
      id: 'fixBilling',
      label: 'Fix Billing',
      description: 'Edit today\'s bills',
      icon: FileEdit,
      color: 'from-amber-600 to-amber-700',
      iconBg: 'bg-amber-500/20',
      iconColor: 'text-amber-400',
      borderColor: 'border-amber-500/30',
      hoverBorder: 'hover:border-amber-400/60',
      view: 'fixBilling',
    },
    {
      id: 'campaigns',
      label: 'Campaigns',
      description: 'Marketing campaigns',
      icon: Megaphone,
      color: 'from-pink-600 to-pink-700',
      iconBg: 'bg-pink-500/20',
      iconColor: 'text-pink-400',
      borderColor: 'border-pink-500/30',
      hoverBorder: 'hover:border-pink-400/60',
      view: 'campaigns',
    },
    {
      id: 'storeFixer',
      label: 'Fix Sessions',
      description: 'Fix unclosed stores',
      icon: Wrench,
      color: 'from-red-600 to-red-700',
      iconBg: 'bg-red-500/20',
      iconColor: 'text-red-400',
      borderColor: 'border-red-500/30',
      hoverBorder: 'hover:border-red-400/60',
      view: 'storeFixer',
    },
    {
      id: 'subscription',
      label: 'Subscription',
      description: 'Plan & billing',
      icon: IndianRupee,
      color: 'from-yellow-600 to-yellow-700',
      iconBg: 'bg-yellow-500/20',
      iconColor: 'text-yellow-400',
      borderColor: 'border-yellow-500/30',
      hoverBorder: 'hover:border-yellow-400/60',
      view: 'subscription',
    },
    {
      id: 'storePage',
      label: 'Store Page',
      description: 'Manage public page',
      icon: Globe,
      color: 'from-cyan-600 to-cyan-700',
      iconBg: 'bg-cyan-500/20',
      iconColor: 'text-cyan-400',
      borderColor: 'border-cyan-500/30',
      hoverBorder: 'hover:border-cyan-400/60',
      view: 'storePage',
    },
    {
      id: 'settings',
      label: t('navigation.settings'),
      description: 'Business config',
      icon: Settings,
      color: 'from-slate-600 to-slate-700',
      iconBg: 'bg-slate-500/20',
      iconColor: 'text-slate-400',
      borderColor: 'border-slate-500/30',
      hoverBorder: 'hover:border-slate-400/60',
      view: 'settings',
    },
  ];

  return (
    <div className="animate-in fade-in duration-500 space-y-6 sm:space-y-8 overflow-hidden">
      {/* Welcome Header */}
      <div className="px-1">
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          Welcome back{currentUser?.name ? `, ${currentUser.name.split(' ')[0]}` : ''}
        </h1>
        <p className="text-slate-400 mt-1 text-sm sm:text-base">Here's your business at a glance</p>
      </div>

      {/* Top Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="min-w-0 bg-gradient-to-br from-indigo-600/20 to-indigo-900/30 rounded-2xl p-3 sm:p-4 border border-indigo-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-indigo-500/20 flex-shrink-0">
              <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-300/70 truncate">Today's Revenue</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">₹{todayStats.revenue.toLocaleString('en-IN')}</p>
            </div>
          </div>
          {todayStats.revenue > 0 && (
            <p className="text-[9px] sm:text-[10px] text-indigo-300/60 mt-1.5">
              {todayStats.cash > 0 && `Cash ₹${todayStats.cash.toLocaleString('en-IN')}`}
              {todayStats.cash > 0 && todayStats.upi > 0 && ' · '}
              {todayStats.upi > 0 && `UPI ₹${todayStats.upi.toLocaleString('en-IN')}`}
              {(todayStats.cash > 0 || todayStats.upi > 0) && todayStats.online > 0 && ' · '}
              {todayStats.online > 0 && `Online ₹${todayStats.online.toLocaleString('en-IN')}`}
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

        <div className="min-w-0 bg-gradient-to-br from-blue-600/20 to-blue-900/30 rounded-2xl p-3 sm:p-4 border border-blue-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-blue-500/20 flex-shrink-0">
              <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-300/70 truncate">Stores Open</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{todayStats.openStores}<span className="text-sm font-bold text-slate-500">/{stores.length}</span></p>
            </div>
          </div>
        </div>

        <div className="min-w-0 bg-gradient-to-br from-violet-600/20 to-violet-900/30 rounded-2xl p-3 sm:p-4 border border-violet-500/30">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-violet-500/20 flex-shrink-0">
              <UserCheck className="w-4 h-4 sm:w-5 sm:h-5 text-violet-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-violet-300/70 truncate">Clocked In</p>
              <p className="text-lg sm:text-2xl font-black text-white mt-0.5">{todayStats.clockedInStaff}<span className="text-sm font-bold text-slate-500">/{staff.length}</span></p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3 sm:mb-4 px-1">Quick Actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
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
                    <div>
                      <h3 className="font-bold text-white text-sm sm:text-base truncate">{action.label}</h3>
                      <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">{action.description}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors mt-0.5 flex-shrink-0" />
                  </div>

                  {(action.stat || action.stat2) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {action.stat && (
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${action.iconBg} ${action.iconColor}`}>
                          {action.stat}
                        </span>
                      )}
                      {action.stat2 && (
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400`}>
                          {action.stat2}
                        </span>
                      )}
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
