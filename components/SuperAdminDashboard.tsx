import React, { useState, useEffect } from 'react';
import { Tenant, Employee, Store, ActiveSession } from '../types';
import { formatCurrency } from '../constants';
import { Building2, Users, IndianRupee, MapPin, Search, LayoutDashboard, Settings, UserCog, Save, Loader2, MessageSquare, BookOpen, Globe } from 'lucide-react';
import { TenantManagement } from './superadmin/TenantManagement';
import { UserBrowser } from './superadmin/UserBrowser';
import { TicketManagement } from './superadmin/TicketManagement';
import { KnowledgeBaseAdmin } from './superadmin/KnowledgeBaseAdmin';
import { WebsiteContentAdmin } from './superadmin/WebsiteContentAdmin';

interface PricingConfigItem {
  configId: string;
  key: string;
  value: number;
  description: string;
  isActive: boolean;
  updatedAt: string;
}

interface SuperAdminDashboardProps {
  tenants: Tenant[];
  allStaff: Employee[];
  allStores: Store[];
  globalHistory: ActiveSession[];
  onImpersonate?: (userId: string, mode: 'view_only' | 'full_access') => void;
  currentUserId?: string;
}

type TabType = 'overview' | 'tenants' | 'users' | 'tickets' | 'kb' | 'website' | 'settings';

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  tenants, allStaff, allStores, globalHistory, onImpersonate, currentUserId
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [pricingConfig, setPricingConfig] = useState<PricingConfigItem[]>([]);
  const [savingPricing, setSavingPricing] = useState<string | null>(null);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});

  // Fetch pricing config when settings tab is active
  useEffect(() => {
    if (activeTab === 'settings') {
      fetchPricingConfig();
    }
  }, [activeTab]);

  const fetchPricingConfig = async () => {
    try {
      const res = await fetch('/api/superadmin/pricing');
      if (res.ok) {
        const data = await res.json();
        setPricingConfig(data);
        // Initialize edited values
        const values: Record<string, string> = {};
        data.forEach((item: PricingConfigItem) => {
          values[item.key] = item.value.toString();
        });
        setEditedValues(values);
      }
    } catch (error) {
      console.error('Failed to fetch pricing config:', error);
    }
  };

  const handleSavePricing = async (key: string) => {
    const value = parseFloat(editedValues[key]);
    if (isNaN(value)) return;

    setSavingPricing(key);
    try {
      const res = await fetch(`/api/superadmin/pricing/${key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value })
      });

      if (res.ok) {
        // Update local state
        setPricingConfig(prev =>
          prev.map(item => item.key === key ? { ...item, value } : item)
        );
      }
    } catch (error) {
      console.error('Failed to update pricing:', error);
    } finally {
      setSavingPricing(null);
    }
  };

  const getPricingLabel = (key: string): string => {
    const labels: Record<string, string> = {
      'price_per_store': 'Price per Store (Monthly)',
      'included_employees_per_store': 'Included Employees per Store',
      'price_per_extra_employee': 'Price per Extra Employee (Monthly)',
      'trial_days': 'Free Trial Days'
    };
    return labels[key] || key;
  };

  const totalRevenue = globalHistory.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalActiveStaff = allStaff.filter(s => s.isOnline).length;

  const filteredTenants = tenants.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Tab Navigation */}
      <div className="flex gap-2 p-1 bg-slate-900 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'overview'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          Overview
        </button>
        <button
          onClick={() => setActiveTab('tenants')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'tenants'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Tenants
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'users'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <UserCog className="w-4 h-4" />
          Users
        </button>
        <button
          onClick={() => setActiveTab('tickets')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'tickets'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Tickets
        </button>
        <button
          onClick={() => setActiveTab('kb')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'kb'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          KB
        </button>
        <button
          onClick={() => setActiveTab('website')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'website'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Globe className="w-4 h-4" />
          Website
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${
            activeTab === 'settings'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
      </div>

      {activeTab === 'tenants' ? (
        <TenantManagement />
      ) : activeTab === 'users' ? (
        <UserBrowser
          tenants={tenants.map(t => ({ id: t.id, name: t.name }))}
          onImpersonate={onImpersonate || (() => {})}
        />
      ) : activeTab === 'tickets' ? (
        <TicketManagement userId={currentUserId} />
      ) : activeTab === 'kb' ? (
        <KnowledgeBaseAdmin />
      ) : activeTab === 'website' ? (
        <WebsiteContentAdmin />
      ) : activeTab === 'settings' ? (
        <div className="space-y-6">
          {/* Pricing Configuration */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-indigo-500/10 p-3 rounded-xl">
                <IndianRupee className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Pricing Configuration</h2>
                <p className="text-slate-400 text-sm">Configure subscription pricing for new salon registrations</p>
              </div>
            </div>

            <div className="grid gap-4">
              {pricingConfig.map(item => (
                <div
                  key={item.key}
                  className="bg-slate-800/50 border border-slate-700 rounded-xl p-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <label className="block text-white font-medium mb-1">
                        {getPricingLabel(item.key)}
                      </label>
                      <p className="text-slate-500 text-xs">{item.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        {item.key.includes('price') && (
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">₹</span>
                        )}
                        <input
                          type="number"
                          value={editedValues[item.key] || ''}
                          onChange={(e) => setEditedValues(prev => ({ ...prev, [item.key]: e.target.value }))}
                          className={`w-32 bg-slate-900 border border-slate-600 focus:border-indigo-500 rounded-xl py-2 outline-none text-white text-right transition-all ${
                            item.key.includes('price') ? 'pl-8 pr-3' : 'px-3'
                          }`}
                        />
                      </div>
                      <button
                        onClick={() => handleSavePricing(item.key)}
                        disabled={savingPricing === item.key || editedValues[item.key] === item.value.toString()}
                        className="p-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-lg transition-colors"
                      >
                        {savingPricing === item.key ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {pricingConfig.length === 0 && (
              <div className="text-center py-8 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                Loading pricing configuration...
              </div>
            )}
          </div>
        </div>
      ) : (
      <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Total Tenants</p>
          <div className="flex items-center gap-3">
            <div className="bg-indigo-500/10 p-3 rounded-xl"><Building2 className="w-6 h-6 text-indigo-400" /></div>
            <span className="text-3xl font-black text-white">{tenants.length}</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Global Revenue (YTD)</p>
          <div className="flex items-center gap-3">
            <div className="bg-green-500/10 p-3 rounded-xl"><IndianRupee className="w-6 h-6 text-green-400" /></div>
            <span className="text-3xl font-black text-white">{formatCurrency(totalRevenue)}</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Staff Online</p>
          <div className="flex items-center gap-3">
            <div className="bg-blue-500/10 p-3 rounded-xl"><Users className="w-6 h-6 text-blue-400" /></div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-white">{totalActiveStaff}</span>
              <span className="text-xl font-bold text-slate-500">/ {allStaff.length}</span>
            </div>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Total Stores</p>
          <div className="flex items-center gap-3">
            <div className="bg-orange-500/10 p-3 rounded-xl"><MapPin className="w-6 h-6 text-orange-400" /></div>
            <span className="text-3xl font-black text-white">{allStores.length}</span>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">Tenant Directory</h2>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search tenants..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-xl py-2 pl-9 pr-4 text-sm text-white focus:border-indigo-500 outline-none"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-950 text-slate-400 text-xs uppercase font-bold">
              <tr>
                <th className="px-6 py-4">Tenant Name</th>
                <th className="px-6 py-4">Plan</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Staff Count</th>
                <th className="px-6 py-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredTenants.map(tenant => {
                const staffCount = allStaff.filter(s => s.businessId === tenant.id).length;
                return (
                  <tr key={tenant.id} className="hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-bold text-indigo-400 border border-slate-700">
                          {tenant.name.substring(0,2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-white">{tenant.name}</p>
                          <p className="text-xs text-slate-500">{tenant.contactEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                        tenant.subscriptionPlan === 'ENTERPRISE' ? 'bg-purple-500/10 text-purple-400 border-purple-500/20' : 
                        tenant.subscriptionPlan === 'PRO' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                        'bg-slate-700 text-slate-400 border-slate-600'
                      }`}>
                        {tenant.subscriptionPlan}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`flex items-center gap-1.5 text-xs font-bold ${tenant.status?.toLowerCase() === 'active' ? 'text-green-400' : 'text-red-400'}`}>
                        <span className={`w-2 h-2 rounded-full ${tenant.status?.toLowerCase() === 'active' ? 'bg-green-400' : 'bg-red-400'}`} />
                        {tenant.status?.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-300 font-mono">{staffCount}</td>
                    <td className="px-6 py-4 text-slate-500 text-xs">{new Date(tenant.joinedAt).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}
    </div>
  );
};
