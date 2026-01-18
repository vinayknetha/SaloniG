import React, { useState, useEffect } from 'react';
import { Users, Search, Loader2, Eye, UserCog, Building2, MapPin, Mail, Phone, AlertCircle } from 'lucide-react';

interface User {
  userId: string;
  displayName: string;
  email: string;
  phone?: string;
  userType: string;
  status: string;
  businessId?: string;
  businessName?: string;
  staffId?: string;
  designation?: string;
  storeId?: string;
  storeName?: string;
  lastLoginAt?: string;
  createdAt: string;
}

interface Tenant {
  id: string;
  name: string;
}

interface UserBrowserProps {
  tenants: Tenant[];
  onImpersonate: (userId: string, mode: 'view_only' | 'full_access') => void;
  disabled?: boolean;
}

export const UserBrowser: React.FC<UserBrowserProps> = ({ tenants, onImpersonate, disabled }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [businessFilter, setBusinessFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [confirmModal, setConfirmModal] = useState<{ userId: string; userName: string; mode: 'view_only' | 'full_access' } | null>(null);

  useEffect(() => {
    fetchUsers();
  }, [searchTerm, businessFilter, statusFilter]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (businessFilter) params.append('businessId', businessFilter);
      if (statusFilter) params.append('status', statusFilter);

      const response = await fetch(`/api/superadmin/users?${params}`);
      if (response.ok) {
        const result = await response.json();
        setUsers(result.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImpersonateClick = (user: User, mode: 'view_only' | 'full_access') => {
    setConfirmModal({
      userId: user.userId,
      userName: user.displayName || user.email,
      mode
    });
  };

  const confirmImpersonation = () => {
    if (confirmModal) {
      onImpersonate(confirmModal.userId, confirmModal.mode);
      setConfirmModal(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      active: 'bg-green-500/10 text-green-400 border-green-500/20',
      inactive: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
      suspended: 'bg-red-500/10 text-red-400 border-red-500/20',
      pending: 'bg-amber-500/10 text-amber-400 border-amber-500/20'
    };
    return colors[status] || colors.inactive;
  };

  const getRoleBadge = (userType: string, designation?: string) => {
    const type = designation?.toLowerCase() || userType.toLowerCase();
    const colors: Record<string, string> = {
      owner: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      manager: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      barber: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      stylist: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      receptionist: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
      employee: 'bg-slate-500/10 text-slate-400 border-slate-500/20'
    };

    for (const [key, value] of Object.entries(colors)) {
      if (type.includes(key)) return value;
    }
    return colors.employee;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">User Browser</h2>
        <p className="text-slate-400 text-sm">View and impersonate users across all tenants</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2.5 pl-10 pr-4 text-white placeholder:text-slate-500 focus:border-indigo-500 outline-none"
          />
        </div>
        <select
          value={businessFilter}
          onChange={(e) => setBusinessFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none min-w-[180px]"
        >
          <option value="">All Businesses</option>
          {tenants.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded-xl py-2.5 px-4 text-white focus:border-indigo-500 outline-none"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-2" />
            <p className="text-slate-400">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center">
            <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-950 text-slate-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-6 py-4 text-left">User</th>
                  <th className="px-6 py-4 text-left">Business</th>
                  <th className="px-6 py-4 text-left">Role</th>
                  <th className="px-6 py-4 text-left">Store</th>
                  <th className="px-6 py-4 text-left">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map(user => (
                  <tr key={user.userId} className="hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-bold text-indigo-400 border border-slate-700">
                          {(user.displayName || user.email).substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-white">{user.displayName || 'No Name'}</p>
                          <div className="flex items-center gap-3 mt-0.5">
                            <span className="text-xs text-slate-500 flex items-center gap-1">
                              <Mail className="w-3 h-3" />
                              {user.email}
                            </span>
                            {user.phone && (
                              <span className="text-xs text-slate-500 flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {user.phone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {user.businessName ? (
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-slate-500" />
                          <span className="text-white text-sm">{user.businessName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${getRoleBadge(user.userType, user.designation)}`}>
                        {user.designation || user.userType}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {user.storeName ? (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-slate-500" />
                          <span className="text-slate-300 text-sm">{user.storeName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${getStatusBadge(user.status)}`}>
                        {user.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleImpersonateClick(user, 'view_only')}
                          disabled={disabled || user.status !== 'active'}
                          className="p-2 bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-blue-400 rounded-lg transition-colors group relative"
                          title="View as User (Read-Only)"
                        >
                          <Eye className="w-4 h-4" />
                          <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity pointer-events-none">
                            View Only
                          </span>
                        </button>
                        <button
                          onClick={() => handleImpersonateClick(user, 'full_access')}
                          disabled={disabled || user.status !== 'active'}
                          className="p-2 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-amber-400 rounded-lg transition-colors group relative"
                          title="Act as User (Full Access)"
                        >
                          <UserCog className="w-4 h-4" />
                          <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 whitespace-nowrap transition-opacity pointer-events-none">
                            Full Access
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-700 overflow-hidden">
            <div className={`p-6 border-b border-slate-800 ${confirmModal.mode === 'view_only' ? 'bg-blue-500/10' : 'bg-amber-500/10'}`}>
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-xl ${confirmModal.mode === 'view_only' ? 'bg-blue-500/20' : 'bg-amber-500/20'}`}>
                  {confirmModal.mode === 'view_only' ? (
                    <Eye className={`w-6 h-6 text-blue-400`} />
                  ) : (
                    <UserCog className={`w-6 h-6 text-amber-400`} />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {confirmModal.mode === 'view_only' ? 'View as User' : 'Act as User'}
                  </h3>
                  <p className={`text-sm ${confirmModal.mode === 'view_only' ? 'text-blue-400' : 'text-amber-400'}`}>
                    {confirmModal.mode === 'view_only' ? 'Read-Only Mode' : 'Full Access Mode'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <p className="text-slate-300 mb-4">
                You are about to {confirmModal.mode === 'view_only' ? 'view' : 'act'} as:
              </p>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-4">
                <p className="text-white font-bold">{confirmModal.userName}</p>
              </div>

              {confirmModal.mode === 'view_only' ? (
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 mb-4">
                  <p className="text-blue-400 text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>View-only mode: You will see exactly what this user sees, but all actions will be disabled.</span>
                  </p>
                </div>
              ) : (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 mb-4">
                  <p className="text-amber-400 text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Full access mode: You can perform any action as this user. All actions will be logged.</span>
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-800 flex justify-end gap-3">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmImpersonation}
                className={`px-6 py-2.5 font-bold rounded-xl transition-colors ${
                  confirmModal.mode === 'view_only'
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-amber-600 hover:bg-amber-500 text-white'
                }`}
              >
                {confirmModal.mode === 'view_only' ? 'Start Viewing' : 'Start Acting'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
