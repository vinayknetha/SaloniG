import React, { useState, useEffect } from 'react';
import { Building2, Plus, Search, Users, MapPin, Loader2, X, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react';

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

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      active: 'bg-green-500/10 text-green-400 border-green-500/20',
      inactive: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
      suspended: 'bg-red-500/10 text-red-400 border-red-500/20',
      trial: 'bg-amber-500/10 text-amber-400 border-amber-500/20'
    };
    return colors[status] || colors.inactive;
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
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
          <option value="trial">Trial</option>
        </select>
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
                  <th className="px-6 py-4 text-center">Stores</th>
                  <th className="px-6 py-4 text-center">Staff</th>
                  <th className="px-6 py-4 text-left">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {tenants.map(tenant => (
                  <tr key={tenant.id} className="hover:bg-slate-800/50 transition-colors">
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
                        {tenant.status}
                      </span>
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
    </div>
  );
};
