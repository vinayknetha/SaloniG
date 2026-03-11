import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  Loader2,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Star,
  Phone,
  Mail,
  MapPin,
  Calendar,
  IndianRupee,
  Users,
  UserPlus,
  Crown,
  Activity,
  Gift,
  Clock,
  CreditCard,
  Smartphone,
  Globe,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import type { Store, Employee } from '../types';

interface ClientDirectoryProps {
  businessId?: string;
  stores?: Store[];
  staff?: Employee[];
  onBack?: () => void;
}

interface ClientRow {
  profile_id: string;
  client_phone: string;
  client_name: string | null;
  client_email: string | null;
  gender: string | null;
  place: string | null;
  total_visits: number;
  total_spent: number;
  avg_ticket: number;
  first_visit_date: string | null;
  last_visit_date: string | null;
  days_since_last_visit: number | null;
  is_vip: boolean;
  status: string;
  loyalty_points: number;
  lifetime_points: number;
  registration_source: string | null;
  primary_store_id: string | null;
  created_at: string;
  preferredStaffName: string | null;
  customer_code: string | null;
  date_of_birth: string | null;
}

interface SummaryStats {
  total_clients: number;
  active_clients: number;
  new_this_month: number;
  vip_count: number;
}

interface Tag {
  tagId: string;
  tagName: string;
  tagColor: string;
}

interface HistoryItem {
  sessionId: string;
  clientName: string;
  services: any; // JSON string or array of service objects
  startTime: string;
  endTime: string;
  totalAmount: number;
  tipAmount: number;
  paymentMethod: string;
  staffName: string;
  storeId: string;
}

interface LoyaltyBalance {
  currentPoints: number;
  lifetimePoints: number;
  pointValue: number;
  redeemableValue: number;
}

const PAGE_SIZE = 20;

export const ClientDirectory: React.FC<ClientDirectoryProps> = ({
  businessId,
  stores = [],
  onBack,
}) => {
  // List state
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [summaryStats, setSummaryStats] = useState<SummaryStats | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [visitGroup, setVisitGroup] = useState<string>('all');
  const [lapsedFilter, setLapsedFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState('lastVisit');
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  // Detail state
  const [selectedClient, setSelectedClient] = useState<ClientRow | null>(null);
  const [detailTab, setDetailTab] = useState<'visits' | 'loyalty'>('visits');
  const [visitHistory, setVisitHistory] = useState<HistoryItem[]>([]);
  const [loyaltyBalance, setLoyaltyBalance] = useState<LoyaltyBalance | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const searchRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sortDropdownRef = useRef<HTMLDivElement>(null);

  // Debounce search
  useEffect(() => {
    searchRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(searchRef.current);
  }, [search]);

  // Close sort dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setShowSortDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fetch summary stats + tags on mount
  useEffect(() => {
    if (!businessId) return;
    Promise.all([
      fetch(`/api/clients/summary-stats?businessId=${businessId}`).then(r => r.json()),
      fetch(`/api/client-tags?businessId=${businessId}`).then(r => r.json()),
    ]).then(([statsRes, tagsRes]) => {
      setSummaryStats(statsRes.data || null);
      setTags(tagsRes.data || []);
    });
  }, [businessId]);

  // Build query params
  const buildParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('businessId', businessId || '');
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', String(page * PAGE_SIZE));
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (statusFilter === 'active') params.set('status', 'active');
    if (statusFilter === 'inactive') params.set('status', 'inactive');
    if (statusFilter === 'vip') params.set('isVip', 'true');
    if (genderFilter !== 'all') params.set('gender', genderFilter);
    if (visitGroup === 'new') { params.set('maxVisits', '1'); }
    if (visitGroup === 'regular') { params.set('minVisits', '2'); params.set('maxVisits', '10'); }
    if (visitGroup === 'loyal') { params.set('minVisits', '11'); }
    if (lapsedFilter === '30') params.set('lapsedDays', '30');
    if (lapsedFilter === '60') params.set('lapsedDays', '60');
    if (lapsedFilter === '90') params.set('lapsedDays', '90');
    if (tagFilter !== 'all') params.set('tagId', tagFilter);
    if (storeFilter !== 'all') params.set('primaryStoreId', storeFilter);
    params.set('sortBy', sortBy);
    return params.toString();
  }, [businessId, page, debouncedSearch, statusFilter, genderFilter, visitGroup, lapsedFilter, tagFilter, storeFilter, sortBy]);

  // Fetch clients
  useEffect(() => {
    if (!businessId) return;
    setLoading(true);
    fetch(`/api/clients?${buildParams()}`)
      .then(r => r.json())
      .then(res => {
        setClients(res.data || []);
        setTotalCount(res.totalCount || 0);
      })
      .finally(() => setLoading(false));
  }, [businessId, buildParams]);

  // Fetch detail data
  useEffect(() => {
    if (!selectedClient || !businessId) return;
    setDetailLoading(true);
    setDetailTab('visits');
    const phone = selectedClient.client_phone;
    Promise.all([
      fetch(`/api/clients/${encodeURIComponent(phone)}/history?businessId=${businessId}&limit=10`).then(r => r.json()),
      fetch(`/api/loyalty/${encodeURIComponent(phone)}/balance?businessId=${businessId}`).then(r => r.json()),
    ]).then(([histRes, loyRes]) => {
      setVisitHistory(histRes.data || []);
      setLoyaltyBalance(loyRes);
    }).finally(() => setDetailLoading(false));
  }, [selectedClient, businessId]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const startIdx = page * PAGE_SIZE + 1;
  const endIdx = Math.min((page + 1) * PAGE_SIZE, totalCount);

  const getInitials = (name: string | null) => {
    if (!name) return '?';
    return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  };

  const getAvatarColor = (gender: string | null) => {
    if (gender?.toLowerCase() === 'male') return 'bg-blue-600';
    if (gender?.toLowerCase() === 'female') return 'bg-pink-600';
    return 'bg-slate-600';
  };

  const maskPhone = (phone: string) => {
    if (phone.length <= 4) return phone;
    return phone.slice(0, -4).replace(/./g, '*') + phone.slice(-4);
  };

  const formatDate = (d: string | null) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (d: string | null) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const sortOptions = [
    { value: 'lastVisit', label: 'Last Visit' },
    { value: 'totalSpent', label: 'Most Spent' },
    { value: 'totalVisits', label: 'Most Visits' },
    { value: 'name', label: 'Name A-Z' },
    { value: 'loyaltyPoints', label: 'Most Points' },
    { value: 'daysSinceLastVisit', label: 'Most Lapsed' },
  ];

  const formatServices = (services: any): string => {
    if (!services) return '-';
    if (typeof services === 'string') {
      try {
        const parsed = JSON.parse(services);
        if (Array.isArray(parsed)) return parsed.map((s: any) => s.name || s.code || '').filter(Boolean).join(', ') || '-';
        return services;
      } catch {
        return services;
      }
    }
    if (Array.isArray(services)) return services.map((s: any) => s.name || s.code || '').filter(Boolean).join(', ') || '-';
    return String(services);
  };

  const paymentIcon = (method: string) => {
    if (method === 'cash') return <IndianRupee className="w-3 h-3" />;
    if (method === 'upi') return <Smartphone className="w-3 h-3" />;
    if (method === 'card') return <CreditCard className="w-3 h-3" />;
    if (method === 'online') return <Globe className="w-3 h-3" />;
    return <IndianRupee className="w-3 h-3" />;
  };

  const handleExportAll = async () => {
    if (!businessId) return;
    try {
      // Fetch all clients (no pagination)
      const params = new URLSearchParams();
      params.set('businessId', businessId);
      params.set('limit', '10000');
      params.set('offset', '0');
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter === 'active') params.set('status', 'active');
      if (statusFilter === 'inactive') params.set('status', 'inactive');
      if (statusFilter === 'vip') params.set('isVip', 'true');
      if (genderFilter !== 'all') params.set('gender', genderFilter);
      if (visitGroup === 'new') { params.set('maxVisits', '1'); }
      if (visitGroup === 'regular') { params.set('minVisits', '2'); params.set('maxVisits', '10'); }
      if (visitGroup === 'loyal') { params.set('minVisits', '11'); }
      if (lapsedFilter === '30') params.set('lapsedDays', '30');
      if (lapsedFilter === '60') params.set('lapsedDays', '60');
      if (lapsedFilter === '90') params.set('lapsedDays', '90');
      if (tagFilter !== 'all') params.set('tagId', tagFilter);
      if (storeFilter !== 'all') params.set('primaryStoreId', storeFilter);
      params.set('sortBy', sortBy);

      const res = await fetch(`/api/clients?${params.toString()}`);
      const json = await res.json();
      const allClients: ClientRow[] = json.data || [];

      if (allClients.length === 0) return;

      const headers = ['Name', 'Phone', 'Email', 'Gender', 'Date of Birth', 'Customer Code', 'Place', 'Status', 'VIP', 'Total Visits', 'Total Spent', 'Avg Ticket', 'Loyalty Points', 'Lifetime Points', 'First Visit', 'Last Visit', 'Days Since Last Visit', 'Registration Source', 'Preferred Staff', 'Member Since'];

      const rows = allClients.map(c => [
        c.client_name || '',
        c.client_phone,
        c.client_email || '',
        c.gender || '',
        c.date_of_birth ? new Date(c.date_of_birth).toLocaleDateString('en-IN') : '',
        c.customer_code || '',
        c.place || '',
        c.status,
        c.is_vip ? 'Yes' : 'No',
        String(c.total_visits),
        String(c.total_spent),
        String(c.avg_ticket),
        String(c.loyalty_points || 0),
        String(c.lifetime_points || 0),
        c.first_visit_date ? new Date(c.first_visit_date).toLocaleDateString('en-IN') : '',
        c.last_visit_date ? new Date(c.last_visit_date).toLocaleDateString('en-IN') : '',
        c.days_since_last_visit != null ? String(c.days_since_last_visit) : '',
        c.registration_source || '',
        c.preferredStaffName || '',
        new Date(c.created_at).toLocaleDateString('en-IN'),
      ]);

      const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `clients_export_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  // ─── Detail View ──────────────────────────────────────────
  if (selectedClient) {
    const c = selectedClient;
    return (
      <div className="animate-in fade-in duration-300 space-y-4">
        {/* Back to list */}
        <button
          onClick={() => setSelectedClient(null)}
          className="flex items-center gap-2 text-teal-400 hover:text-teal-300 transition-colors text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to directory
        </button>

        {/* Profile Header */}
        <div className="bg-slate-800/80 rounded-2xl border border-slate-700/50 p-5">
          <div className="flex items-start gap-4">
            <div className={`w-16 h-16 rounded-full ${getAvatarColor(c.gender)} flex items-center justify-center text-xl font-bold text-white flex-shrink-0 relative`}>
              {getInitials(c.client_name)}
              {c.is_vip && (
                <div className="absolute -top-1 -right-1 w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center">
                  <Star className="w-3.5 h-3.5 text-white fill-white" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-white truncate">{c.client_name || 'Unnamed'}</h2>
              <div className="flex flex-col gap-1 mt-1.5">
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{c.client_phone}</span>
                </div>
                {c.client_email && (
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <Mail className="w-3.5 h-3.5" />
                    <span className="truncate">{c.client_email}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-slate-500 text-xs mt-1 flex-wrap">
                  {c.place && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {c.place}
                    </span>
                  )}
                  {c.registration_source && (
                    <span className="bg-slate-700/50 px-2 py-0.5 rounded text-slate-400 capitalize">
                      via {c.registration_source}
                    </span>
                  )}
                </div>
                <div className="text-slate-500 text-xs mt-0.5">
                  Member since {formatDate(c.first_visit_date || c.created_at)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Client Details */}
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/40 px-4 py-3 flex flex-wrap gap-x-6 gap-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 text-sm">Customer Code:</span>
            <span className="text-teal-400 font-bold text-sm tracking-wider">
              {c.customer_code ? `#${c.customer_code}` : 'Not Provided'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 text-sm">Gender:</span>
            <span className={`text-sm font-medium capitalize ${c.gender ? 'text-white' : 'text-slate-500'}`}>
              {c.gender ? c.gender.charAt(0).toUpperCase() + c.gender.slice(1) : 'Not Provided'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 text-sm">Date of Birth:</span>
            <span className={`text-sm font-medium ${c.date_of_birth ? 'text-white' : 'text-slate-500'}`}>
              {c.date_of_birth
                ? new Date(c.date_of_birth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                : 'Not Provided'}
            </span>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-5 gap-2">
          {[
            { label: 'Visits', value: c.total_visits, icon: Activity },
            { label: 'Spent', value: `₹${Number(c.total_spent).toLocaleString('en-IN')}`, icon: IndianRupee },
            { label: 'Avg Ticket', value: `₹${Number(c.avg_ticket).toLocaleString('en-IN')}`, icon: CreditCard },
            { label: 'Points', value: c.loyalty_points || 0, icon: Gift },
            { label: 'Last Visit', value: c.days_since_last_visit != null ? `${c.days_since_last_visit}d ago` : '-', icon: Clock },
          ].map(s => (
            <div key={s.label} className="bg-slate-800/60 rounded-xl border border-slate-700/40 p-3 text-center">
              <s.icon className="w-4 h-4 text-teal-400 mx-auto mb-1" />
              <div className="text-white font-bold text-sm">{s.value}</div>
              <div className="text-slate-500 text-[10px] uppercase tracking-wide">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1 border border-slate-700/40">
          {(['visits', 'loyalty'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setDetailTab(tab)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                detailTab === tab
                  ? 'bg-teal-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'visits' ? 'Visits' : 'Loyalty'}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {detailLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-teal-400 animate-spin" />
          </div>
        ) : detailTab === 'visits' ? (
          <div className="space-y-2">
            {visitHistory.length === 0 ? (
              <div className="text-center py-8 text-slate-500">No visit history found</div>
            ) : (
              visitHistory.map(v => (
                <div key={v.sessionId} className="bg-slate-800/60 rounded-xl border border-slate-700/40 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white text-sm font-medium">{formatDateTime(v.startTime)}</span>
                    <div className="flex items-center gap-1 text-teal-400 font-bold text-sm">
                      {paymentIcon(v.paymentMethod)}
                      ₹{Number(v.totalAmount).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-slate-400 text-sm">{formatServices(v.services)}</div>
                  <div className="flex items-center justify-between mt-2 text-xs text-slate-500">
                    <span>Staff: {v.staffName || '-'}</span>
                    {v.tipAmount > 0 && <span className="text-emerald-400">Tip: ₹{v.tipAmount}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {loyaltyBalance ? (
              <>
                <div className="bg-gradient-to-r from-teal-600/20 to-teal-700/10 rounded-xl border border-teal-500/30 p-5">
                  <div className="text-center">
                    <Gift className="w-8 h-8 text-teal-400 mx-auto mb-2" />
                    <div className="text-3xl font-black text-white">{loyaltyBalance.currentPoints}</div>
                    <div className="text-teal-400 text-sm font-medium">Current Points</div>
                    {loyaltyBalance.redeemableValue > 0 && (
                      <div className="mt-2 text-slate-400 text-sm">
                        Redeemable value: <span className="text-emerald-400 font-bold">₹{loyaltyBalance.redeemableValue}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-800/60 rounded-xl border border-slate-700/40 p-4 text-center">
                    <div className="text-white font-bold text-lg">{loyaltyBalance.lifetimePoints}</div>
                    <div className="text-slate-500 text-xs">Lifetime Points</div>
                  </div>
                  <div className="bg-slate-800/60 rounded-xl border border-slate-700/40 p-4 text-center">
                    <div className="text-white font-bold text-lg">₹{loyaltyBalance.pointValue}</div>
                    <div className="text-slate-500 text-xs">Per Point Value</div>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-slate-500">Loyalty not enabled</div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─── List View ────────────────────────────────────────────
  return (
    <div className="animate-in fade-in duration-300 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/50 text-slate-400 hover:text-white hover:border-slate-600 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-black text-white">Clients</h1>
        </div>
        <div className="flex items-center gap-2">
          {totalCount > 0 && (
            <span className="bg-teal-600/20 text-teal-400 text-sm font-bold px-3 py-1 rounded-full border border-teal-500/30">
              {totalCount}
            </span>
          )}
          <button
            onClick={handleExportAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 hover:text-emerald-300 transition-all text-sm font-medium"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      {summaryStats && (
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Total', value: summaryStats.total_clients, icon: Users, color: 'text-slate-300' },
            { label: 'Active', value: summaryStats.active_clients, icon: Activity, color: 'text-emerald-400' },
            { label: 'New', value: summaryStats.new_this_month, icon: UserPlus, color: 'text-blue-400' },
            { label: 'VIP', value: summaryStats.vip_count, icon: Crown, color: 'text-amber-400' },
          ].map(s => (
            <div key={s.label} className="bg-slate-800/60 rounded-xl border border-slate-700/40 p-3 text-center">
              <s.icon className={`w-4 h-4 ${s.color} mx-auto mb-1`} />
              <div className="text-white font-bold text-lg">{s.value}</div>
              <div className="text-slate-500 text-[10px] uppercase tracking-wide">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, phone, or email..."
          className="w-full bg-slate-800/80 border border-slate-700/50 rounded-xl pl-10 pr-10 py-3 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/30 transition-all"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
        {/* Status */}
        {['all', 'active', 'inactive', 'vip'].map(v => (
          <button
            key={`st-${v}`}
            onClick={() => { setStatusFilter(v); setPage(0); }}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              statusFilter === v
                ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
            }`}
          >
            {v === 'all' ? 'All Status' : v === 'vip' ? 'VIP' : v.charAt(0).toUpperCase() + v.slice(1)}
          </button>
        ))}
        {/* Gender */}
        {['all', 'male', 'female'].map(v => (
          <button
            key={`g-${v}`}
            onClick={() => { setGenderFilter(v); setPage(0); }}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              genderFilter === v
                ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
            }`}
          >
            {v === 'all' ? 'All Gender' : v.charAt(0).toUpperCase() + v.slice(1)}
          </button>
        ))}
        {/* Visit group */}
        {['all', 'new', 'regular', 'loyal'].map(v => (
          <button
            key={`vg-${v}`}
            onClick={() => { setVisitGroup(v); setPage(0); }}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              visitGroup === v
                ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
            }`}
          >
            {v === 'all' ? 'All Visits' : v === 'new' ? 'New (1)' : v === 'regular' ? 'Regular (2-10)' : 'Loyal (10+)'}
          </button>
        ))}
        {/* Lapsed */}
        {['all', '30', '60', '90'].map(v => (
          <button
            key={`l-${v}`}
            onClick={() => { setLapsedFilter(v); setPage(0); }}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              lapsedFilter === v
                ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
            }`}
          >
            {v === 'all' ? 'All Lapsed' : `${v}+ days`}
          </button>
        ))}
        {/* Tags */}
        {tags.map(t => (
          <button
            key={`tag-${t.tagId}`}
            onClick={() => { setTagFilter(tagFilter === t.tagId ? 'all' : t.tagId); setPage(0); }}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              tagFilter === t.tagId
                ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
            }`}
          >
            {t.tagName}
          </button>
        ))}
        {/* Store */}
        {stores.length > 1 && (
          <>
            <button
              onClick={() => { setStoreFilter('all'); setPage(0); }}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                storeFilter === 'all'
                  ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
              }`}
            >
              All Stores
            </button>
            {stores.map(s => (
              <button
                key={`store-${(s.storeId || s.id)}`}
                onClick={() => { setStoreFilter(storeFilter === (s.storeId || s.id) ? 'all' : (s.storeId || s.id)); setPage(0); }}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  storeFilter === (s.storeId || s.id)
                    ? 'bg-teal-600/20 text-teal-400 border-teal-500/40'
                    : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:border-slate-600'
                }`}
              >
                {s.name}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Sort */}
      <div className="flex items-center justify-between">
        <div className="text-slate-500 text-xs">
          {totalCount > 0 ? `Showing ${startIdx}-${endIdx} of ${totalCount}` : ''}
        </div>
        <div className="relative" ref={sortDropdownRef}>
          <button
            onClick={() => setShowSortDropdown(!showSortDropdown)}
            className="flex items-center gap-1.5 bg-slate-800/60 border border-slate-700/40 rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:text-white transition-all"
          >
            {sortOptions.find(o => o.value === sortBy)?.label}
            <ChevronDown className="w-3 h-3" />
          </button>
          {showSortDropdown && (
            <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-30 overflow-hidden min-w-[160px]">
              {sortOptions.map(o => (
                <button
                  key={o.value}
                  onClick={() => { setSortBy(o.value); setShowSortDropdown(false); setPage(0); }}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                    sortBy === o.value ? 'text-teal-400 bg-teal-600/10' : 'text-slate-300 hover:bg-slate-700/50'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Client Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-teal-400 animate-spin" />
        </div>
      ) : clients.length === 0 ? (
        <div className="text-center py-16">
          <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">
            {debouncedSearch || statusFilter !== 'all' || genderFilter !== 'all' || visitGroup !== 'all' || lapsedFilter !== 'all' || tagFilter !== 'all' || storeFilter !== 'all'
              ? 'No clients match your search or filters'
              : 'No registered clients yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {clients.map(c => (
            <button
              key={c.profile_id}
              onClick={() => setSelectedClient(c)}
              className="w-full bg-slate-800/60 rounded-xl border border-slate-700/40 p-4 text-left hover:border-teal-500/30 hover:bg-slate-800/80 transition-all group"
            >
              <div className="flex items-center gap-3">
                {/* Avatar */}
                <div className={`w-11 h-11 rounded-full ${getAvatarColor(c.gender)} flex items-center justify-center text-sm font-bold text-white flex-shrink-0 relative`}>
                  {getInitials(c.client_name)}
                  {c.is_vip && (
                    <div className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center">
                      <Star className="w-2.5 h-2.5 text-white fill-white" />
                    </div>
                  )}
                </div>

                {/* Center info */}
                <div className="flex-1 min-w-0">
                  <div className="text-white font-semibold text-sm truncate group-hover:text-teal-300 transition-colors">
                    {c.client_name || 'Unnamed'}
                  </div>
                  <div className="flex items-center gap-2 text-slate-500 text-xs mt-0.5">
                    <span>{maskPhone(c.client_phone)}</span>
                    {c.place && (
                      <>
                        <span className="text-slate-700">·</span>
                        <span className="truncate">{c.place}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right stats */}
                <div className="flex-shrink-0 text-right">
                  <div className="text-white text-sm font-bold">{c.total_visits} <span className="text-slate-500 font-normal text-xs">visits</span></div>
                  <div className="text-teal-400 text-xs font-medium">₹{Number(c.total_spent).toLocaleString('en-IN')}</div>
                </div>
              </div>

              {/* Bottom row: tags + points */}
              {(c.loyalty_points > 0) && (
                <div className="flex items-center justify-end mt-2 pt-2 border-t border-slate-700/30">
                  <div className="flex items-center gap-1 text-xs text-amber-400">
                    <Gift className="w-3 h-3" />
                    <span className="font-medium">{c.loyalty_points} pts</span>
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
            className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800/60 border border-slate-700/40 text-sm text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>
          <span className="text-slate-500 text-xs">
            Page {page + 1} of {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800/60 border border-slate-700/40 text-sm text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
