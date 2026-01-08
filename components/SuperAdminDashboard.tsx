import React, { useState } from 'react';
import { Tenant, Employee, Store, ActiveSession } from '../types';
import { formatCurrency } from '../constants';
import { Building2, Users, IndianRupee, MapPin, Search, ShieldCheck, LogOut } from 'lucide-react';

interface SuperAdminDashboardProps {
  tenants: Tenant[];
  allStaff: Employee[];
  allStores: Store[];
  globalHistory: ActiveSession[];
  onLogout: (e?: React.MouseEvent) => void;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({ 
  tenants, allStaff, allStores, globalHistory, onLogout 
}) => {
  const [view, setView] = useState<'overview'>('overview');
  const [searchTerm, setSearchTerm] = useState('');

  const totalRevenue = globalHistory.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalActiveStaff = allStaff.filter(s => s.isOnline).length;
  
  const filteredTenants = tenants.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleLogoutClick = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onLogout(e);
  };

  return (
    <div className="min-h-screen bg-slate-950 pb-20">
      <header className="bg-slate-900 border-b border-indigo-500/30 p-4 sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
             <div className="bg-indigo-600 p-2 rounded-xl">
               <ShieldCheck className="text-white w-6 h-6" />
             </div>
             <div>
               <h1 className="text-xl font-black text-white tracking-tight">SalonMate <span className="text-indigo-400">Admin</span></h1>
               <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Multi-Tenant Control</p>
             </div>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex bg-slate-800 p-1 rounded-lg">
                <button 
                  onClick={() => setView('overview')}
                  className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${view === 'overview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                   Overview
                </button>
             </div>
             <button 
                type="button"
                onClick={handleLogoutClick} 
                className="flex items-center gap-2 bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 px-4 py-2 rounded-lg font-bold text-sm transition-colors border border-transparent hover:border-red-500/20 cursor-pointer"
             >
                <LogOut className="w-4 h-4" /> Logout
             </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-8">
        
        {view === 'overview' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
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
                   <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">Active Staff Now</p>
                   <div className="flex items-center gap-3">
                      <div className="bg-blue-500/10 p-3 rounded-xl"><Users className="w-6 h-6 text-blue-400" /></div>
                      <span className="text-3xl font-black text-white">{totalActiveStaff}</span>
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
                            const staffCount = allStaff.filter(s => s.tenantId === tenant.id).length;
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
                                     <span className={`flex items-center gap-1.5 text-xs font-bold ${tenant.status === 'ACTIVE' ? 'text-green-400' : 'text-red-400'}`}>
                                        <span className={`w-2 h-2 rounded-full ${tenant.status === 'ACTIVE' ? 'bg-green-400' : 'bg-red-400'}`} />
                                        {tenant.status}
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

      </main>
    </div>
  );
};
