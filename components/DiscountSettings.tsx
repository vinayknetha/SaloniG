import React, { useState, useEffect } from 'react';
import { Percent, Store, Users, Check, IndianRupee } from 'lucide-react';
import { useAuth } from '../src/contexts/AuthContext';
import type { Store as StoreType, Employee } from '../types';

interface DiscountSettingsData {
  settingId?: string;
  isEnabled: boolean;
  allowedPercentages: number[];
  permissionScope: 'all_stores' | 'specific_stores' | 'per_employee';
  requireReason: boolean;
  allowCustomAmount: boolean;
  maxDiscountPercentage: number;
  storePermissions: { storeId: string; storeName: string }[];
  employeePermissions: { staffId: string; staffName: string }[];
}

interface DiscountSettingsProps {
  onClose?: () => void;
  stores?: StoreType[];
  staff?: Employee[];
}

const ALL_PERCENTAGES = [5, 10, 15, 20, 25, 30, 40, 50];

const defaultSettings: DiscountSettingsData = {
  isEnabled: false,
  allowedPercentages: [5, 10, 15, 20, 25, 30, 40, 50],
  permissionScope: 'all_stores',
  requireReason: true,
  allowCustomAmount: false,
  maxDiscountPercentage: 30,
  storePermissions: [],
  employeePermissions: [],
};

export const DiscountSettings: React.FC<DiscountSettingsProps> = ({ onClose, stores = [], staff = [] }) => {
  const { currentUser } = useAuth();
  const businessId = currentUser?.businessId;

  const [settings, setSettings] = useState<DiscountSettingsData>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const url = businessId
        ? `/api/settings/discounts?businessId=${businessId}`
        : '/api/settings/discounts';
      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setSettings({
          ...defaultSettings,
          ...data.data,
          allowedPercentages: data.data.allowedPercentages || defaultSettings.allowedPercentages,
          maxDiscountPercentage: parseFloat(data.data.maxDiscountPercentage) || 30,
          storePermissions: data.data.storePermissions || [],
          employeePermissions: data.data.employeePermissions || [],
        });
      } else {
        setError(data.message || 'Failed to load settings');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const response = await fetch('/api/settings/discounts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, businessId })
      });

      const data = await response.json();

      if (data.success) {
        setSuccessMessage('Discount settings saved successfully');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.message || 'Failed to save settings');
      }
    } catch (err) {
      setError('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const togglePercentage = (pct: number) => {
    setSettings(prev => {
      const has = prev.allowedPercentages.includes(pct);
      return {
        ...prev,
        allowedPercentages: has
          ? prev.allowedPercentages.filter(p => p !== pct)
          : [...prev.allowedPercentages, pct].sort((a, b) => a - b)
      };
    });
  };

  const toggleStorePermission = (storeId: string, storeName: string) => {
    setSettings(prev => {
      const has = prev.storePermissions.some(sp => sp.storeId === storeId);
      return {
        ...prev,
        storePermissions: has
          ? prev.storePermissions.filter(sp => sp.storeId !== storeId)
          : [...prev.storePermissions, { storeId, storeName }]
      };
    });
  };

  const toggleEmployeePermission = (staffId: string, staffName: string) => {
    setSettings(prev => {
      const has = prev.employeePermissions.some(ep => ep.staffId === staffId);
      return {
        ...prev,
        employeePermissions: has
          ? prev.employeePermissions.filter(ep => ep.staffId !== staffId)
          : [...prev.employeePermissions, { staffId, staffName }]
      };
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              {onClose && (
                <button
                  onClick={onClose}
                  className="mr-4 p-2 -ml-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <div>
                <h1 className="text-xl font-bold text-white">Discount Settings</h1>
                <p className="text-sm text-slate-400">Configure checkout discounts and permissions</p>
              </div>
            </div>
            <button
              onClick={saveSettings}
              disabled={saving}
              className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </header>

      {/* Messages */}
      {error && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start">
            <svg className="w-5 h-5 text-red-400 mr-3 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-red-400">{error}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 flex items-start">
            <svg className="w-5 h-5 text-green-400 mr-3 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-green-400">{successMessage}</p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Master Toggle */}
        <div className="bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden">
          <div className="p-4 bg-gradient-to-r from-emerald-600 to-green-600">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Percent className={`w-6 h-6 ${settings.isEnabled ? 'text-white' : 'text-white/60'}`} />
                <div>
                  <h2 className="text-lg font-semibold text-white">Enable Discounts</h2>
                  <p className="text-emerald-100 text-sm">Allow discounts at checkout before GST</p>
                </div>
              </div>
              <button
                onClick={() => setSettings(prev => ({ ...prev, isEnabled: !prev.isEnabled }))}
                className={`relative inline-flex h-7 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  settings.isEnabled ? 'bg-white' : 'bg-emerald-400'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full shadow ring-0 transition duration-200 ${
                    settings.isEnabled
                      ? 'translate-x-7 bg-emerald-600'
                      : 'translate-x-0 bg-white'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Percentage Tiers */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              <Percent className="w-5 h-5 text-emerald-400 mr-2" />
              <h2 className="text-base font-semibold text-white">Discount Tiers</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Select which discount percentages staff can apply</p>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-4 gap-2">
              {ALL_PERCENTAGES.map(pct => {
                const isActive = settings.allowedPercentages.includes(pct);
                return (
                  <button
                    key={pct}
                    onClick={() => togglePercentage(pct)}
                    className={`py-3 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-700/50 border-slate-700 text-slate-400'
                    }`}
                  >
                    <span className="font-black text-lg">{pct}%</span>
                    {isActive && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Amount & Max Discount */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              <IndianRupee className="w-5 h-5 text-emerald-400 mr-2" />
              <h2 className="text-base font-semibold text-white">Custom Amount Discount</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Allow staff to enter a flat rupee amount as discount</p>
          </div>
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Allow Custom Amount</p>
                <p className="text-xs text-slate-400">Staff can type a rupee value instead of picking a percentage</p>
              </div>
              <button
                onClick={() => setSettings(prev => ({ ...prev, allowCustomAmount: !prev.allowCustomAmount }))}
                className={`relative inline-flex h-7 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  settings.allowCustomAmount ? 'bg-emerald-600' : 'bg-slate-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                    settings.allowCustomAmount ? 'translate-x-7' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            {settings.allowCustomAmount && (
              <div>
                <label className="block text-sm font-medium text-white mb-2">Maximum Discount Percentage</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settings.maxDiscountPercentage}
                    onChange={(e) => {
                      const val = Math.min(100, Math.max(1, Number(e.target.value) || 1));
                      setSettings(prev => ({ ...prev, maxDiscountPercentage: val }));
                    }}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white text-center focus:border-emerald-500 outline-none"
                  />
                  <span className="text-sm text-slate-400">% of service total (caps both custom amounts and preset buttons)</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Permission Scope */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              <Users className="w-5 h-5 text-emerald-400 mr-2" />
              <h2 className="text-base font-semibold text-white">Permission Scope</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Control who can give discounts at checkout</p>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { value: 'all_stores' as const, label: 'All Stores', desc: 'Everyone can give discounts', icon: Store },
                { value: 'specific_stores' as const, label: 'Specific Stores', desc: 'Only selected stores', icon: Store },
                { value: 'per_employee' as const, label: 'Per Employee', desc: 'Only selected staff', icon: Users },
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setSettings(prev => ({ ...prev, permissionScope: opt.value }))}
                  className={`p-3 rounded-lg border-2 text-left transition-all ${
                    settings.permissionScope === opt.value
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-600 bg-slate-900/50'
                  }`}
                >
                  <div className={`text-sm font-bold ${settings.permissionScope === opt.value ? 'text-emerald-400' : 'text-slate-300'}`}>{opt.label}</div>
                  <div className="text-xs text-slate-400 mt-1">{opt.desc}</div>
                </button>
              ))}
            </div>

            {/* Specific Stores Selector */}
            {settings.permissionScope === 'specific_stores' && (
              <div className="mt-4 max-h-48 overflow-y-auto border border-slate-700 rounded-lg">
                {stores.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3">No stores found</p>
                ) : (
                  stores.map(store => {
                    const sid = store.storeId || store.id;
                    const isSelected = settings.storePermissions.some(sp => sp.storeId === sid);
                    return (
                      <div
                        key={sid}
                        onClick={() => toggleStorePermission(sid, store.name)}
                        className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors border-b border-slate-700/50 last:border-b-0 ${
                          isSelected ? 'bg-emerald-500/10' : 'hover:bg-slate-700/30'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'border-emerald-500 bg-emerald-500' : 'border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3 h-3 text-white" />}
                        </div>
                        <div>
                          <span className="text-sm text-white font-medium">{store.name}</span>
                          {store.address && <p className="text-[10px] text-slate-500">{store.address}</p>}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Per Employee Selector */}
            {settings.permissionScope === 'per_employee' && (
              <div className="mt-4 max-h-48 overflow-y-auto border border-slate-700 rounded-lg">
                {staff.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3">No staff found</p>
                ) : (
                  staff.map(emp => {
                    const sid = emp.staffId || emp.id;
                    const isSelected = settings.employeePermissions.some(ep => ep.staffId === sid);
                    return (
                      <div
                        key={sid}
                        onClick={() => toggleEmployeePermission(sid, emp.name)}
                        className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors border-b border-slate-700/50 last:border-b-0 ${
                          isSelected ? 'bg-emerald-500/10' : 'hover:bg-slate-700/30'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'border-emerald-500 bg-emerald-500' : 'border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3 h-3 text-white" />}
                        </div>
                        <div>
                          <span className="text-sm text-white font-medium">{emp.name}</span>
                          <span className="text-[10px] text-slate-500 ml-2">{emp.role}{emp.storeName ? ` - ${emp.storeName}` : ''}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
          <div className="flex">
            <svg className="w-5 h-5 text-emerald-400 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-emerald-300">How Discounts Work</h3>
              <p className="text-sm text-slate-400 mt-1">
                Eligible staff can apply a percentage discount at checkout before GST is calculated.
                A reason is required for every discount. The discount is shown on the receipt and stored in billing records.
                Discounts and rewards redemption cannot be combined on the same bill.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DiscountSettings;
