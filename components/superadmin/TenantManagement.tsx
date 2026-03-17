import React, { useState, useEffect } from 'react';
import { Building2, Plus, Search, Users, MapPin, Loader2, X, Eye, EyeOff, CheckCircle, AlertCircle, Clock, XCircle, Check, Calendar, CreditCard, Gift, Mail, Phone, User, Store, Briefcase, Pencil, Save } from 'lucide-react';

interface Tenant {
  id: string;
  name: string;
  tradingName?: string;
  industryType: string;
  contactEmail: string;
  contactPhone?: string;
  status: string;
  joinedAt: string;
  ownerName?: string;
  ownerEmail?: string;
  storeCount: number;
  staffCount: number;
  subscriptionType?: string;
  trialEndsAt?: string;
  plannedStores?: number;
  plannedEmployees?: number;
}

interface TenantDetail extends Tenant {
  businessType?: string;
  registrationNumber?: string;
  gstin?: string;
  panNumber?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  ownerPhone?: string;
  ownerId?: string;
  trialStartedAt?: string;
  approvedAt?: string;
  approvedByName?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  suspensionReason?: string;
  suspendedAt?: string;
  plannedSeatCapacity?: number;
  subscriptionPlan?: string;
  customMonthlyPrice?: number;
  customPriceReason?: string;
  customPriceExpiresAt?: string;
  planChangedAt?: string;
  pricing?: {
    pricePerStore: number;
    includedEmployeesPerStore: number;
    pricePerExtraEmployee: number;
    plannedStores: number;
    plannedEmployees: number;
    plannedSeatCapacity: number;
    storesCost: number;
    includedEmployees: number;
    extraEmployees: number;
    extraEmployeesCost: number;
    estimatedMonthly: number;
    calculatedAt?: string;
    isCalculated?: boolean;
  };
}

interface CreateTenantForm {
  businessName: string;
  tradingName: string;
  industryType: string;
  primaryEmail: string;
  primaryPhone: string;
  ownerFirstName: string;
  ownerLastName: string;
  ownerEmail: string;
  ownerPhone: string;
  createStore: boolean;
  storeName: string;
  storeAddress: string;
  storeCity: string;
  storeState: string;
  storePincode: string;
  storePhone: string;
}

const INDUSTRY_OPTIONS = [
  { value: 'salon', label: 'Salon' },
  { value: 'barbershop', label: 'Barbershop' },
  { value: 'spa', label: 'Spa' },
  { value: 'beauty_parlor', label: 'Beauty Parlor' }
];

export const TenantManagement: React.FC = () => {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdTenant, setCreatedTenant] = useState<{ email: string; tempPassword: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState<CreateTenantForm>({
    businessName: '',
    tradingName: '',
    industryType: 'salon',
    primaryEmail: '',
    primaryPhone: '',
    ownerFirstName: '',
    ownerLastName: '',
    ownerEmail: '',
    ownerPhone: '',
    createStore: false,
    storeName: '',
    storeAddress: '',
    storeCity: '',
    storeState: '',
    storePincode: '',
    storePhone: ''
  });

  // Approval workflow state
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTenantId, setRejectTenantId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Trial extension state
  const [showExtendTrialModal, setShowExtendTrialModal] = useState(false);
  const [extendTrialTenantId, setExtendTrialTenantId] = useState<string | null>(null);
  const [extendTrialDays, setExtendTrialDays] = useState('7');
  const [extendingTrial, setExtendingTrial] = useState(false);

  // Tenant detail state
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Tenant edit state
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    businessName: '',
    tradingName: '',
    industryType: '',
    businessType: '',
    primaryEmail: '',
    primaryPhone: '',
  });

  // Plan change state
  const [showPlanEditor, setShowPlanEditor] = useState(false);
  const [planForm, setPlanForm] = useState({ plan: 'starter', customPrice: '', reason: '', expiresAt: '', hasCustomPrice: false });
  const [savingPlan, setSavingPlan] = useState(false);
  const [planHistory, setPlanHistory] = useState<any[]>([]);

  useEffect(() => {
    fetchTenants();
  }, [statusFilter, searchTerm]);

  const fetchTenants = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (searchTerm) params.append('search', searchTerm);

      const response = await fetch(`/api/tenants?${params}`);
      if (response.ok) {
        const result = await response.json();
        setTenants(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch tenants:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: keyof CreateTenantForm, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setCreateError('');
  };

  const handleCreateTenant = async () => {
    setCreateError('');

    if (!formData.businessName || !formData.ownerFirstName || !formData.ownerLastName || !formData.ownerEmail) {
      setCreateError('Please fill in all required fields');
      return;
    }

    setIsCreating(true);

    try {
      const response = await fetch('/api/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        const result = await response.json();
        setCreatedTenant({
          email: formData.ownerEmail,
          tempPassword: result.data.tempPassword
        });
        fetchTenants();
      } else {
        const data = await response.json();
        setCreateError(data.message || 'Failed to create tenant');
      }
    } catch (error) {
      setCreateError('Unable to connect to server');
    } finally {
      setIsCreating(false);
    }
  };

  const resetForm = () => {
    setFormData({
      businessName: '',
      tradingName: '',
      industryType: 'salon',
      primaryEmail: '',
      primaryPhone: '',
      ownerFirstName: '',
      ownerLastName: '',
      ownerEmail: '',
      ownerPhone: '',
      createStore: false,
      storeName: '',
      storeAddress: '',
      storeCity: '',
      storeState: '',
      storePincode: '',
      storePhone: ''
    });
    setCreateError('');
    setCreatedTenant(null);
  };

  const closeModal = () => {
    setShowCreateModal(false);
    resetForm();
  };

  const handleApproveTenant = async (tenantId: string) => {
    setApprovingId(tenantId);
    try {
      const response = await fetch(`/api/tenants/${tenantId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      if (response.ok) {
        fetchTenants();
      }
    } catch (error) {
      console.error('Failed to approve tenant:', error);
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectTenant = async () => {
    if (!rejectTenantId) return;

    setRejectingId(rejectTenantId);
    try {
      const response = await fetch(`/api/tenants/${rejectTenantId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason })
      });

      if (response.ok) {
        setShowRejectModal(false);
        setRejectTenantId(null);
        setRejectReason('');
        fetchTenants();
      }
    } catch (error) {
      console.error('Failed to reject tenant:', error);
    } finally {
      setRejectingId(null);
    }
  };

  const openRejectModal = (tenantId: string) => {
    setRejectTenantId(tenantId);
    setRejectReason('');
    setShowRejectModal(true);
  };

  const openExtendTrialModal = (tenantId: string) => {
    setExtendTrialTenantId(tenantId);
    setExtendTrialDays('7');
    setShowExtendTrialModal(true);
  };

  const handleExtendTrial = async () => {
    if (!extendTrialTenantId) return;

    setExtendingTrial(true);
    try {
      const response = await fetch(`/api/tenants/${extendTrialTenantId}/extend-trial`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: parseInt(extendTrialDays) })
      });

      if (response.ok) {
        setShowExtendTrialModal(false);
        setExtendTrialTenantId(null);
        fetchTenants();
      }
    } catch (error) {
      console.error('Failed to extend trial:', error);
    } finally {
      setExtendingTrial(false);
    }
  };

  const fetchTenantDetail = async (tenantId: string) => {
    setLoadingDetail(true);
    setShowDetailModal(true);
    try {
      const response = await fetch(`/api/tenants/${tenantId}`);
      if (response.ok) {
        const result = await response.json();
        setSelectedTenant(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch tenant details:', error);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedTenant(null);
    setIsEditing(false);
  };

  const startEditing = () => {
    if (!selectedTenant) return;
    setEditForm({
      businessName: selectedTenant.name || '',
      tradingName: selectedTenant.tradingName || '',
      industryType: selectedTenant.industryType || '',
      businessType: selectedTenant.businessType || '',
      primaryEmail: selectedTenant.ownerEmail || selectedTenant.contactEmail || '',
      primaryPhone: selectedTenant.ownerPhone || selectedTenant.contactPhone || '',
    });
    setIsEditing(true);
  };

  const saveEdit = async () => {
    if (!selectedTenant) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/tenants/${selectedTenant.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setIsEditing(false);
        await fetchTenantDetail(selectedTenant.id);
        await fetchTenants();
      }
    } catch (error) {
      console.error('Failed to update tenant:', error);
    } finally {
      setSavingEdit(false);
    }
  };

  const openPlanEditor = () => {
    if (!selectedTenant) return;
    setPlanForm({
      plan: selectedTenant.subscriptionPlan || 'starter',
      customPrice: selectedTenant.customMonthlyPrice?.toString() || '',
      reason: selectedTenant.customPriceReason || '',
      expiresAt: selectedTenant.customPriceExpiresAt ? selectedTenant.customPriceExpiresAt.split('T')[0] : '',
      hasCustomPrice: !!selectedTenant.customMonthlyPrice,
    });
    setShowPlanEditor(true);
    fetchPlanHistory(selectedTenant.id);
  };

  const fetchPlanHistory = async (tenantId: string) => {
    try {
      const res = await fetch(`/api/superadmin/tenants/${tenantId}/plan-history`);
      if (res.ok) setPlanHistory(await res.json());
    } catch (error) {
      console.error('Failed to fetch plan history:', error);
    }
  };

  const savePlanChange = async () => {
    if (!selectedTenant) return;
    setSavingPlan(true);
    try {
      const res = await fetch(`/api/superadmin/tenants/${selectedTenant.id}/plan`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: planForm.plan,
          customPrice: planForm.hasCustomPrice && planForm.customPrice ? parseInt(planForm.customPrice) : null,
          reason: planForm.reason || null,
          expiresAt: planForm.expiresAt || null,
        }),
      });
      if (res.ok) {
        setShowPlanEditor(false);
        await fetchTenantDetail(selectedTenant.id);
        await fetchTenants();
      }
    } catch (error) {
      console.error('Failed to change plan:', error);
    } finally {
      setSavingPlan(false);
    }
  };

  const getPlanBadge = (plan?: string) => {
    const badges: Record<string, string> = {
      starter: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
      professional: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      enterprise: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    };
    return badges[plan || 'starter'] || badges.starter;
  };

  const PLAN_PRICES: Record<string, number> = { start: 749, starter: 749, grow: 1499, professional: 1499, expand: 2499, enterprise: 0 };

  const getTrialStatus = (tenant: Tenant) => {
    if (tenant.subscriptionType !== 'free_trial' || !tenant.trialEndsAt) return null;
    const daysLeft = Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return { text: 'Expired', color: 'text-red-400', urgent: true };
    if (daysLeft <= 3) return { text: `${daysLeft}d left`, color: 'text-amber-400', urgent: true };
    return { text: `${daysLeft}d left`, color: 'text-green-400', urgent: false };
  };

  const pendingCount = tenants.filter(t => t.status === 'pending_approval').length;

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      active: 'bg-green-500/10 text-green-400 border-green-500/20',
      inactive: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
      suspended: 'bg-red-500/10 text-red-400 border-red-500/20',
      trial: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      pending_approval: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      rejected: 'bg-red-500/10 text-red-400 border-red-500/20'
    };
    return colors[status] || colors.inactive;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending_approval: 'PENDING',
      active: 'ACTIVE',
      inactive: 'INACTIVE',
      suspended: 'SUSPENDED',
      rejected: 'REJECTED',
      trial: 'TRIAL'
    };
    return labels[status] || status.toUpperCase();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Tenant Management</h2>
          <p className="text-slate-400 text-sm">Manage all registered businesses</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Tenant
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search tenants..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-white placeholder:text-slate-500 focus:border-indigo-500 outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none"
        >
          <option value="">All Status</option>
          <option value="pending_approval">Pending Approval {pendingCount > 0 ? `(${pendingCount})` : ''}</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
          <option value="rejected">Rejected</option>
          <option value="trial">Trial</option>
        </select>

        {/* Pending Approval Badge */}
        {pendingCount > 0 && statusFilter !== 'pending_approval' && (
          <button
            onClick={() => setStatusFilter('pending_approval')}
            className="flex items-center gap-2 bg-amber-500/10 text-amber-400 border border-amber-500/20 px-4 py-2.5 rounded-xl font-bold text-sm hover:bg-amber-500/20 transition-colors"
          >
            <Clock className="w-4 h-4" />
            {pendingCount} Pending Approval
          </button>
        )}
      </div>

      {/* Tenants Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
            <p className="text-slate-400">Loading tenants...</p>
          </div>
        ) : tenants.length === 0 ? (
          <div className="p-8 text-center">
            <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No tenants found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-950 text-slate-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-6 py-4 text-left">Business</th>
                  <th className="px-6 py-4 text-left">Owner</th>
                  <th className="px-6 py-4 text-left">Status</th>
                  <th className="px-6 py-4 text-left">Plan</th>
                  <th className="px-6 py-4 text-center">Stores</th>
                  <th className="px-6 py-4 text-center">Staff</th>
                  <th className="px-6 py-4 text-left">Joined</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {tenants.map(tenant => (
                  <tr
                    key={tenant.id}
                    className="hover:bg-slate-800/50 transition-colors cursor-pointer"
                    onClick={() => fetchTenantDetail(tenant.id)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-bold text-indigo-400 border border-slate-700">
                          {tenant.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-white">{tenant.name}</p>
                          {tenant.tradingName && (
                            <p className="text-xs text-slate-500">{tenant.tradingName}</p>
                          )}
                          <p className="text-xs text-slate-500">{tenant.industryType}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {tenant.ownerName ? (
                        <div>
                          <p className="text-white text-sm">{tenant.ownerName}</p>
                          <p className="text-xs text-slate-500">{tenant.ownerEmail}</p>
                        </div>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${getStatusBadge(tenant.status)}`}>
                        {getStatusLabel(tenant.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {tenant.subscriptionType === 'free_trial' ? (
                        <div className="flex flex-col gap-1">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-green-400">
                            <Gift className="w-3.5 h-3.5" />
                            Free Trial
                          </span>
                          {getTrialStatus(tenant) && (
                            <span className={`text-[10px] font-bold ${getTrialStatus(tenant)?.color}`}>
                              {getTrialStatus(tenant)?.text}
                            </span>
                          )}
                        </div>
                      ) : tenant.subscriptionType === 'paid_subscription' ? (
                        <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-400">
                          <CreditCard className="w-3.5 h-3.5" />
                          Paid
                        </span>
                      ) : (
                        <span className="text-slate-500 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1 text-slate-300">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        {tenant.storeCount}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1 text-slate-300">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        {tenant.staffCount}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-sm">
                      {new Date(tenant.joinedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-2">
                        {tenant.status === 'pending_approval' ? (
                          <>
                            <button
                              onClick={() => handleApproveTenant(tenant.id)}
                              disabled={approvingId === tenant.id}
                              className="p-2 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-lg transition-colors disabled:opacity-50"
                              title="Approve"
                            >
                              {approvingId === tenant.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              onClick={() => openRejectModal(tenant.id)}
                              className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                              title="Reject"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        ) : tenant.subscriptionType === 'free_trial' && tenant.status === 'active' ? (
                          <button
                            onClick={() => openExtendTrialModal(tenant.id)}
                            className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg transition-colors"
                            title="Extend Trial"
                          >
                            <Calendar className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => fetchTenantDetail(tenant.id)}
                            className="p-2 bg-slate-700/50 hover:bg-slate-700 text-slate-400 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Tenant Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-2xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white">
                {createdTenant ? 'Tenant Created!' : 'Create New Tenant'}
              </h3>
              <button onClick={closeModal} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              {createdTenant ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="w-8 h-8 text-green-400" />
                  </div>
                  <h4 className="text-lg font-bold text-white mb-2">Tenant Created Successfully!</h4>
                  <p className="text-slate-400 mb-6">
                    Share the following credentials with the owner:
                  </p>

                  <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-left max-w-sm mx-auto">
                    <div className="mb-3">
                      <p className="text-xs text-slate-500 uppercase font-bold">Email</p>
                      <p className="text-white font-mono">{createdTenant.email}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 uppercase font-bold">Temporary Password</p>
                      <div className="flex items-center gap-2">
                        <p className="text-white font-mono">
                          {showPassword ? createdTenant.tempPassword : '********'}
                        </p>
                        <button
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-slate-500 hover:text-white"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                    <p className="text-amber-400 text-sm flex items-center justify-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      The owner should change this password after first login.
                    </p>
                  </div>

                  <button
                    onClick={closeModal}
                    className="mt-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-xl transition-colors"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Business Info */}
                  <div>
                    <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Business Information</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="text-xs font-bold text-slate-500 ml-1">Business Name *</label>
                        <input
                          type="text"
                          value={formData.businessName}
                          onChange={(e) => updateField('businessName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="text-xs font-bold text-slate-500 ml-1">Trading Name</label>
                        <input
                          type="text"
                          value={formData.tradingName}
                          onChange={(e) => updateField('tradingName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500 ml-1">Industry Type</label>
                        <select
                          value={formData.industryType}
                          onChange={(e) => updateField('industryType', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        >
                          {INDUSTRY_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Owner Info */}
                  <div>
                    <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Owner Account</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-500 ml-1">First Name *</label>
                        <input
                          type="text"
                          value={formData.ownerFirstName}
                          onChange={(e) => updateField('ownerFirstName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500 ml-1">Last Name *</label>
                        <input
                          type="text"
                          value={formData.ownerLastName}
                          onChange={(e) => updateField('ownerLastName', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500 ml-1">Owner Email *</label>
                        <input
                          type="email"
                          value={formData.ownerEmail}
                          onChange={(e) => updateField('ownerEmail', e.target.value)}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-500 ml-1">Owner Phone</label>
                        <input
                          type="tel"
                          value={formData.ownerPhone}
                          onChange={(e) => updateField('ownerPhone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* First Store */}
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <input
                        type="checkbox"
                        id="createStore"
                        checked={formData.createStore}
                        onChange={(e) => updateField('createStore', e.target.checked)}
                        className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                      />
                      <label htmlFor="createStore" className="text-sm font-bold text-slate-400 uppercase tracking-wider">
                        Create First Store
                      </label>
                    </div>

                    {formData.createStore && (
                      <div className="grid grid-cols-2 gap-4 pl-7">
                        <div className="col-span-2">
                          <label className="text-xs font-bold text-slate-500 ml-1">Store Name</label>
                          <input
                            type="text"
                            value={formData.storeName}
                            onChange={(e) => updateField('storeName', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="text-xs font-bold text-slate-500 ml-1">Address</label>
                          <input
                            type="text"
                            value={formData.storeAddress}
                            onChange={(e) => updateField('storeAddress', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 ml-1">City</label>
                          <input
                            type="text"
                            value={formData.storeCity}
                            onChange={(e) => updateField('storeCity', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 ml-1">State</label>
                          <input
                            type="text"
                            value={formData.storeState}
                            onChange={(e) => updateField('storeState', e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white mt-1 focus:border-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {createError && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                      <p className="text-red-400 text-sm text-center">{createError}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {!createdTenant && (
              <div className="p-6 border-t border-slate-800 flex justify-end gap-3">
                <button
                  onClick={closeModal}
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTenant}
                  disabled={isCreating}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center gap-2"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create Tenant'
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Confirmation Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-700">
            <div className="p-6 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-400" />
                Reject Tenant Application
              </h3>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-slate-400 text-sm">
                Are you sure you want to reject this tenant application? The business owner will not be able to access the platform.
              </p>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Rejection Reason (Optional)</label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide a reason for rejection..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white placeholder:text-slate-600 focus:border-red-500 outline-none resize-none h-24"
                />
              </div>
            </div>

            <div className="p-6 border-t border-slate-800 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectTenantId(null);
                  setRejectReason('');
                }}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectTenant}
                disabled={rejectingId !== null}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center gap-2"
              >
                {rejectingId ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    Reject Application
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Trial Modal */}
      {showExtendTrialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-700">
            <div className="p-6 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-400" />
                Extend Free Trial
              </h3>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-slate-400 text-sm">
                Add more days to this tenant's free trial period.
              </p>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Days to Add</label>
                <div className="grid grid-cols-4 gap-2">
                  {['7', '14', '30', '60'].map(days => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setExtendTrialDays(days)}
                      className={`py-3 rounded-xl font-bold text-sm transition-all ${
                        extendTrialDays === days
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {days}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Or enter custom days:
                </p>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={extendTrialDays}
                  onChange={(e) => setExtendTrialDays(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="p-6 border-t border-slate-800 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowExtendTrialModal(false);
                  setExtendTrialTenantId(null);
                }}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExtendTrial}
                disabled={extendingTrial || !extendTrialDays}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center gap-2"
              >
                {extendingTrial ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Extending...
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4" />
                    Extend by {extendTrialDays} Days
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Detail Modal */}
      {showDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-3xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className="p-6 border-b border-slate-800 flex justify-between items-center">
              <h3 className="text-xl font-bold text-white flex items-center gap-3">
                <Building2 className="w-6 h-6 text-indigo-400" />
                Tenant Registration Details
              </h3>
              <button onClick={closeDetailModal} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              {loadingDetail ? (
                <div className="py-12 text-center">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
                  <p className="text-slate-400">Loading tenant details...</p>
                </div>
              ) : selectedTenant ? (
                <div className="space-y-6">
                  {/* Header with Status */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center font-bold text-2xl text-indigo-400 border border-slate-700">
                        {selectedTenant.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xl font-bold text-white">{selectedTenant.name}</h4>
                        {selectedTenant.tradingName && (
                          <p className="text-slate-400 text-sm">Trading as: {selectedTenant.tradingName}</p>
                        )}
                        <p className="text-slate-500 text-sm capitalize">{selectedTenant.industryType?.replace('_', ' ')}</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider border ${getStatusBadge(selectedTenant.status)}`}>
                      {getStatusLabel(selectedTenant.status)}
                    </span>
                  </div>

                  {/* Business & Owner Information */}
                  <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                      <h5 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <Briefcase className="w-4 h-4" />
                        Business & Owner Information
                      </h5>
                      {!isEditing ? (
                        <button
                          onClick={startEditing}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setIsEditing(false)}
                            className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-lg transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={saveEdit}
                            disabled={savingEdit}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-500 disabled:bg-slate-700 text-white text-xs font-bold rounded-lg transition-colors"
                          >
                            {savingEdit ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                            Save
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Business Name</label>
                          <input
                            value={editForm.businessName}
                            onChange={(e) => setEditForm(prev => ({ ...prev, businessName: e.target.value }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Trading Name</label>
                          <input
                            value={editForm.tradingName}
                            onChange={(e) => setEditForm(prev => ({ ...prev, tradingName: e.target.value }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Industry Type</label>
                          <select
                            value={editForm.industryType}
                            onChange={(e) => setEditForm(prev => ({ ...prev, industryType: e.target.value }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          >
                            {INDUSTRY_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Business Type</label>
                          <input
                            value={editForm.businessType}
                            onChange={(e) => setEditForm(prev => ({ ...prev, businessType: e.target.value }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Email</label>
                          <input
                            type="email"
                            value={editForm.primaryEmail}
                            onChange={(e) => setEditForm(prev => ({ ...prev, primaryEmail: e.target.value }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Phone</label>
                          <input
                            value={editForm.primaryPhone}
                            onChange={(e) => setEditForm(prev => ({ ...prev, primaryPhone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                            className="w-full bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm transition-all"
                          />
                        </div>
                      </div>
                    ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Business Name</p>
                        <p className="text-white">{selectedTenant.name}</p>
                      </div>
                      {selectedTenant.tradingName && (
                        <div>
                          <p className="text-xs text-slate-500 uppercase font-bold">Trading Name</p>
                          <p className="text-white">{selectedTenant.tradingName}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Industry Type</p>
                        <p className="text-white capitalize">{selectedTenant.industryType?.replace('_', ' ')}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Business Type</p>
                        <p className="text-white capitalize">{selectedTenant.businessType?.replace('_', ' ') || '-'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Owner Name</p>
                        <p className="text-white flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-500" />
                          {selectedTenant.ownerName || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Email</p>
                        <p className="text-white flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          {selectedTenant.ownerEmail || selectedTenant.contactEmail || '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold">Phone</p>
                        <p className="text-white flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-slate-500" />
                          {selectedTenant.ownerPhone || '-'}
                        </p>
                      </div>
                      {(selectedTenant.addressLine1 || selectedTenant.city || selectedTenant.state) && (
                        <div className="col-span-2">
                          <p className="text-xs text-slate-500 uppercase font-bold">Address</p>
                          <p className="text-white flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 mt-0.5" />
                            <span>
                              {[selectedTenant.addressLine1, selectedTenant.addressLine2, selectedTenant.city, selectedTenant.state, selectedTenant.pincode]
                                .filter(Boolean)
                                .join(', ') || '-'}
                            </span>
                          </p>
                        </div>
                      )}
                      {selectedTenant.gstin && (
                        <div>
                          <p className="text-xs text-slate-500 uppercase font-bold">GSTIN</p>
                          <p className="text-white font-mono">{selectedTenant.gstin}</p>
                        </div>
                      )}
                      {selectedTenant.panNumber && (
                        <div>
                          <p className="text-xs text-slate-500 uppercase font-bold">PAN</p>
                          <p className="text-white font-mono">{selectedTenant.panNumber}</p>
                        </div>
                      )}
                    </div>
                    )}
                  </div>

                  {/* Registration Selections - What Customer Entered */}
                  <div className="bg-indigo-500/10 rounded-2xl p-5 border border-indigo-500/20">
                    <h5 className="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Briefcase className="w-4 h-4" />
                      Registration Selections (Customer Input)
                    </h5>
                    <div className="grid grid-cols-3 gap-4 mb-4">
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <Store className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-white">{selectedTenant.plannedStores || 1}</p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Stores</p>
                      </div>
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <Users className="w-6 h-6 text-green-400 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-white">{selectedTenant.plannedEmployees || 0}</p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Employees</p>
                      </div>
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <MapPin className="w-6 h-6 text-amber-400 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-white">{selectedTenant.plannedSeatCapacity || 0}</p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Seats</p>
                      </div>
                    </div>

                    {/* Pricing Shown to Customer */}
                    {selectedTenant.pricing && (
                      <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                        <div className="flex items-center justify-between mb-3">
                          <p className="text-xs text-slate-500 uppercase font-bold">Pricing Shown to Customer at Registration</p>
                          {selectedTenant.pricing.isCalculated && (
                            <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded font-bold">ESTIMATED</span>
                          )}
                        </div>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between text-slate-400">
                            <span>Stores ({selectedTenant.pricing.plannedStores || selectedTenant.plannedStores || 1} × ₹{(selectedTenant.pricing.pricePerStore ?? 0).toLocaleString()})</span>
                            <span>₹{(selectedTenant.pricing.storesCost ?? 0).toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between text-slate-500 text-xs pl-4">
                            <span>Included Employees: {selectedTenant.pricing.includedEmployees ?? 0} ({selectedTenant.pricing.includedEmployeesPerStore ?? 0}/store)</span>
                            <span className="text-green-400">FREE</span>
                          </div>
                          {(selectedTenant.pricing.extraEmployees || 0) > 0 && (
                            <div className="flex justify-between text-slate-400">
                              <span>Extra Employees ({selectedTenant.pricing.extraEmployees} × ₹{(selectedTenant.pricing.pricePerExtraEmployee ?? 0).toLocaleString()})</span>
                              <span>₹{(selectedTenant.pricing.extraEmployeesCost ?? 0).toLocaleString()}</span>
                            </div>
                          )}
                          {(selectedTenant.pricing.extraEmployees || 0) === 0 && (selectedTenant.pricing.plannedEmployees || selectedTenant.plannedEmployees || 0) > 0 && (
                            <div className="flex justify-between text-slate-500 text-xs pl-4">
                              <span>All {selectedTenant.pricing.plannedEmployees || selectedTenant.plannedEmployees} employees included in store pricing</span>
                              <span className="text-green-400">₹0</span>
                            </div>
                          )}
                          <div className="border-t border-slate-700 pt-2 mt-2 flex justify-between font-bold text-lg">
                            <span className="text-white">Total Monthly</span>
                            <span className="text-indigo-400">₹{(selectedTenant.pricing.estimatedMonthly ?? 0).toLocaleString()}/mo</span>
                          </div>
                        </div>
                        {selectedTenant.pricing.calculatedAt && (
                          <p className="text-[10px] text-slate-600 mt-2">
                            Calculated on: {new Date(selectedTenant.pricing.calculatedAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subscription & Plan Management */}
                  <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                      <h5 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <CreditCard className="w-4 h-4" />
                        Subscription & Plan
                      </h5>
                      <button
                        onClick={openPlanEditor}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        Change Plan
                      </button>
                    </div>

                    {/* Current Plan Display */}
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-2">Current Plan</p>
                        <span className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider border ${getPlanBadge(selectedTenant.subscriptionPlan)}`}>
                          {selectedTenant.subscriptionPlan || 'Starter'}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-2">Effective Price</p>
                        {selectedTenant.customMonthlyPrice ? (
                          <div>
                            <span className="text-green-400 font-bold text-lg">₹{selectedTenant.customMonthlyPrice.toLocaleString()}/mo</span>
                            <span className="text-slate-600 line-through text-sm ml-2">₹{(PLAN_PRICES[selectedTenant.subscriptionPlan || 'starter'] || 2999).toLocaleString()}</span>
                            <p className="text-green-400/60 text-xs mt-1">Offer: {selectedTenant.customPriceReason || 'Custom pricing'}</p>
                            {selectedTenant.customPriceExpiresAt && (
                              <p className="text-amber-400 text-xs">Expires: {new Date(selectedTenant.customPriceExpiresAt).toLocaleDateString()}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-white font-bold text-lg">₹{(PLAN_PRICES[selectedTenant.subscriptionPlan || 'starter'] || 2999).toLocaleString()}/mo</span>
                        )}
                      </div>
                    </div>

                    {/* Trial Info */}
                    {selectedTenant.subscriptionType === 'free_trial' && (
                      <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3 mb-4">
                        <div className="flex items-center gap-3">
                          <Gift className="w-6 h-6 text-green-400" />
                          <div className="flex-1">
                            <p className="text-green-400 font-bold text-sm">Free Trial</p>
                            <div className="flex gap-4 text-xs text-green-400/60">
                              <span>Started: {selectedTenant.trialStartedAt ? new Date(selectedTenant.trialStartedAt).toLocaleDateString() : '-'}</span>
                              <span className={selectedTenant.trialEndsAt && new Date(selectedTenant.trialEndsAt) < new Date() ? 'text-red-400 font-bold' : ''}>
                                Ends: {selectedTenant.trialEndsAt ? new Date(selectedTenant.trialEndsAt).toLocaleDateString() : '-'}
                                {selectedTenant.trialEndsAt && getTrialStatus(selectedTenant as Tenant) && (
                                  <span className={`ml-1 ${getTrialStatus(selectedTenant as Tenant)?.color}`}>
                                    ({getTrialStatus(selectedTenant as Tenant)?.text})
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Plan Editor Modal */}
                    {showPlanEditor && (
                      <div className="bg-slate-900 border border-indigo-500/30 rounded-xl p-4 mb-4">
                        <h6 className="text-white font-bold text-sm mb-3">Change Plan & Pricing</h6>
                        <div className="grid grid-cols-2 gap-3 mb-3">
                          <div>
                            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Plan</label>
                            <select
                              value={planForm.plan}
                              onChange={e => setPlanForm(prev => ({ ...prev, plan: e.target.value }))}
                              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm"
                            >
                              <option value="start">Start (₹749/mo)</option>
                              <option value="grow">Grow (₹1,499/mo)</option>
                              <option value="expand">Expand (₹2,499/mo)</option>
                              <option value="enterprise">Enterprise (Custom)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={planForm.hasCustomPrice}
                                  onChange={e => setPlanForm(prev => ({ ...prev, hasCustomPrice: e.target.checked, customPrice: e.target.checked ? prev.customPrice : '' }))}
                                  className="rounded"
                                />
                                Custom Offer Price (₹)
                              </label>
                            </label>
                            <input
                              type="number"
                              value={planForm.customPrice}
                              onChange={e => setPlanForm(prev => ({ ...prev, customPrice: e.target.value }))}
                              disabled={!planForm.hasCustomPrice}
                              placeholder={`Standard: ₹${(PLAN_PRICES[planForm.plan] || 2999).toLocaleString()}`}
                              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm disabled:opacity-40"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Reason / Offer Name</label>
                            <input
                              value={planForm.reason}
                              onChange={e => setPlanForm(prev => ({ ...prev, reason: e.target.value }))}
                              placeholder="e.g., Early adopter 40% off"
                              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-slate-500 uppercase font-bold block mb-1">Offer Expires (optional)</label>
                            <input
                              type="date"
                              value={planForm.expiresAt}
                              onChange={e => setPlanForm(prev => ({ ...prev, expiresAt: e.target.value }))}
                              className="w-full bg-slate-800 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 px-3 outline-none text-white text-sm"
                            />
                          </div>
                        </div>
                        {planForm.hasCustomPrice && planForm.customPrice && (
                          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-2 mb-3 text-sm">
                            <span className="text-green-400 font-bold">Offer: ₹{parseInt(planForm.customPrice).toLocaleString()}/mo</span>
                            <span className="text-slate-500 ml-2">
                              (Save {Math.round((1 - parseInt(planForm.customPrice) / (PLAN_PRICES[planForm.plan] || 2999)) * 100)}% off ₹{(PLAN_PRICES[planForm.plan] || 2999).toLocaleString()})
                            </span>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button onClick={() => setShowPlanEditor(false)} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-lg">Cancel</button>
                          <button
                            onClick={savePlanChange}
                            disabled={savingPlan}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-500 disabled:bg-slate-700 text-white text-xs font-bold rounded-lg"
                          >
                            {savingPlan ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                            Save Plan Change
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Plan Change History */}
                    {planHistory.length > 0 && showPlanEditor && (
                      <div className="mt-4">
                        <p className="text-xs text-slate-500 uppercase font-bold mb-2">Plan Change History</p>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {planHistory.map((h: any) => (
                            <div key={h.id} className="bg-slate-900/50 rounded-lg p-2 text-xs border border-slate-700/50">
                              <div className="flex justify-between">
                                <span className="text-white">
                                  <span className="text-slate-500">{h.oldPlan}</span> → <span className="font-bold">{h.newPlan}</span>
                                  {h.customPrice && <span className="text-green-400 ml-1">(₹{h.customPrice.toLocaleString()} offer)</span>}
                                </span>
                                <span className="text-slate-600">{new Date(h.changedAt).toLocaleDateString()}</span>
                              </div>
                              {h.reason && <p className="text-slate-500 mt-0.5">{h.reason}</p>}
                              {h.changedByName && <p className="text-slate-600">by {h.changedByName} ({h.changedByRole})</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Statistics */}
                  <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700">
                    <h5 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Building2 className="w-4 h-4" />
                      Current Statistics
                    </h5>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <Store className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-white">{selectedTenant.storeCount || 0}</p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Stores</p>
                      </div>
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <Users className="w-6 h-6 text-green-400 mx-auto mb-2" />
                        <p className="text-2xl font-bold text-white">{selectedTenant.staffCount || 0}</p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Staff</p>
                      </div>
                      <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                        <Calendar className="w-6 h-6 text-amber-400 mx-auto mb-2" />
                        <p className="text-lg font-bold text-white">
                          {new Date(selectedTenant.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                        <p className="text-xs text-slate-500 uppercase font-bold">Joined</p>
                      </div>
                    </div>
                  </div>

                  {/* Approval Information (if applicable) */}
                  {(selectedTenant.approvedAt || selectedTenant.rejectedAt) && (
                    <div className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700">
                      <h5 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                        {selectedTenant.approvedAt ? (
                          <CheckCircle className="w-4 h-4 text-green-400" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400" />
                        )}
                        Approval Status
                      </h5>
                      <div className="grid grid-cols-2 gap-4">
                        {selectedTenant.approvedAt && (
                          <>
                            <div>
                              <p className="text-xs text-slate-500 uppercase font-bold">Approved On</p>
                              <p className="text-green-400">
                                {new Date(selectedTenant.approvedAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                            {selectedTenant.approvedByName && (
                              <div>
                                <p className="text-xs text-slate-500 uppercase font-bold">Approved By</p>
                                <p className="text-white">{selectedTenant.approvedByName}</p>
                              </div>
                            )}
                          </>
                        )}
                        {selectedTenant.rejectedAt && (
                          <>
                            <div>
                              <p className="text-xs text-slate-500 uppercase font-bold">Rejected On</p>
                              <p className="text-red-400">
                                {new Date(selectedTenant.rejectedAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                            {selectedTenant.rejectionReason && (
                              <div className="col-span-2">
                                <p className="text-xs text-slate-500 uppercase font-bold">Rejection Reason</p>
                                <p className="text-red-400">{selectedTenant.rejectionReason}</p>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Suspension Info */}
                  {selectedTenant.status === 'suspended' && selectedTenant.suspensionReason && (
                    <div className="bg-red-500/10 rounded-2xl p-5 border border-red-500/20">
                      <h5 className="text-sm font-bold text-red-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Suspension Details
                      </h5>
                      <p className="text-red-300">{selectedTenant.suspensionReason}</p>
                      {selectedTenant.suspendedAt && (
                        <p className="text-red-400/60 text-sm mt-2">
                          Suspended on: {new Date(selectedTenant.suspendedAt).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <AlertCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                  <p className="text-slate-400">Failed to load tenant details</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-800 flex justify-end">
              <button
                onClick={closeDetailModal}
                className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
