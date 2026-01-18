import React, { useState } from 'react';
import { Tenant, Employee, Store, ActiveSession } from '../types';
import { formatCurrency } from '../constants';
import { Building2, Users, IndianRupee, MapPin, Search, LayoutDashboard, Settings, UserCog } from 'lucide-react';
import { TenantManagement } from './superadmin/TenantManagement';
import { UserBrowser } from './superadmin/UserBrowser';

interface SuperAdminDashboardProps {
  tenants: Tenant[];
  allStaff: Employee[];
  allStores: Store[];
  globalHistory: ActiveSession[];
  onImpersonate?: (userId: string, mode: 'view_only' | 'full_access') => void;
}

type TabType = 'overview' | 'tenants' | 'users';

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  tenants, allStaff, allStores, globalHistory, onImpersonate
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [searchTerm, setSearchTerm] = useState('');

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
      </div>

      {activeTab === 'tenants' ? (
        <TenantManagement />
      ) : activeTab === 'users' ? (
        <UserBrowser
          tenants={tenants.map(t => ({ id: t.id, name: t.name }))}
          onImpersonate={onImpersonate || (() => {})}
        />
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
