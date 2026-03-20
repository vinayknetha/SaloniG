import React, { useState, useEffect } from 'react';
import { Settings, MapPin, DollarSign, Shield, Building2, Save, RefreshCw, AlertTriangle, Check, ChevronDown, ChevronUp, Receipt } from 'lucide-react';
import { Store } from '../types';

type TabType = 'stores' | 'tracking' | 'cash' | 'billing' | 'security';

interface StoreConfig {
  storeId: string;
  storeName: string;
  openingTime: string;
  closingTime: string;
  timezone: string;
  geofenceRadiusMeters: number;
  totalChairs: number;
  acceptsWalkins: boolean;
  acceptsOnlineBooking: boolean;
  autoCloseEnabled: boolean;
  autoCloseAfterMinutes: number;
  latitude: number | null;
  longitude: number | null;
}

interface TrackingConfig {
  geofenceRadiusMeters: number;
  geofenceBufferMeters: number;
  locationUpdateIntervalSeconds: number;
  preShiftTrackingEnabled: boolean;
  preShiftTrackingMinutes: number;
  stopTrackingOnClockOut: boolean;
  stopTrackingOnStoreClose: boolean;
  gracePeriodAfterShiftMinutes: number;
  notifyOnGeofenceExit: boolean;
  violationThresholdMinutes: number;
  maxViolationsPerDay: number;
  trackOnlyDuringWorkHours: boolean;
  allowEmployeeToPause: boolean;
  isEnabled: boolean;
}

interface CashSettings {
  autoApproveThreshold: number;
  requirePhysicalCount: boolean;
  requireClosingConfirmation: boolean;
  allowVarianceWithoutApproval: boolean;
  escalationThreshold: number;
  notifyOnVariance: boolean;
  notifyOnLargeVariance: boolean;
  largeVarianceThreshold: number;
  highValueAdvanceThreshold: number;
}

interface BillingSettings {
  gstEnabled: boolean;
  gstRate: number;
  gstin: string;
  taxLabel: string;
}

const defaultBillingSettings: BillingSettings = {
  gstEnabled: false,
  gstRate: 18,
  gstin: '',
  taxLabel: 'GST',
};

interface SystemSettingsProps {
  stores: Store[];
  businessId?: string;
}

const defaultTrackingConfig: TrackingConfig = {
  geofenceRadiusMeters: 100,
  geofenceBufferMeters: 20,
  locationUpdateIntervalSeconds: 300,
  preShiftTrackingEnabled: true,
  preShiftTrackingMinutes: 60,
  stopTrackingOnClockOut: true,
  stopTrackingOnStoreClose: true,
  gracePeriodAfterShiftMinutes: 15,
  notifyOnGeofenceExit: true,
  violationThresholdMinutes: 5,
  maxViolationsPerDay: 3,
  trackOnlyDuringWorkHours: true,
  allowEmployeeToPause: false,
  isEnabled: true,
};

const defaultCashSettings: CashSettings = {
  autoApproveThreshold: 20,
  requirePhysicalCount: true,
  requireClosingConfirmation: true,
  allowVarianceWithoutApproval: false,
  escalationThreshold: 500,
  notifyOnVariance: true,
  notifyOnLargeVariance: true,
  largeVarianceThreshold: 100,
  highValueAdvanceThreshold: 5000,
};

export const SystemSettings: React.FC<SystemSettingsProps> = ({ stores, businessId }) => {
  const [activeTab, setActiveTab] = useState<TabType>('stores');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Store configs
  const [storeConfigs, setStoreConfigs] = useState<StoreConfig[]>([]);
  const [expandedStore, setExpandedStore] = useState<string | null>(null);

  // Tracking config
  const [trackingConfig, setTrackingConfig] = useState<TrackingConfig>(defaultTrackingConfig);

  // Cash settings
  const [cashSettings, setCashSettings] = useState<CashSettings>(defaultCashSettings);

  // Billing / tax settings
  const [billingSettings, setBillingSettings] = useState<BillingSettings>(defaultBillingSettings);

  useEffect(() => {
    fetchAllSettings();
  }, [businessId]);

  const fetchAllSettings = async () => {
    try {
      setLoading(true);
      setError(null);

      const [storesRes, trackingRes, cashRes, billingRes] = await Promise.all([
        fetch(`/api/settings/system/stores?businessId=${businessId || ''}`),
        fetch(`/api/settings/system/tracking?businessId=${businessId || ''}`),
        fetch(`/api/settings/system/cash?businessId=${businessId || ''}`),
        fetch(`/api/settings/system/billing?businessId=${businessId || ''}`),
      ]);

      const [storesData, trackingData, cashData, billingData] = await Promise.all([
        storesRes.json(),
        trackingRes.json(),
        cashRes.json(),
        billingRes.json(),
      ]);

      if (storesData.success) {
        setStoreConfigs(storesData.data || []);
        if (storesData.data?.length > 0) {
          setExpandedStore(storesData.data[0].storeId);
        }
      }
      if (trackingData.success) {
        setTrackingConfig({ ...defaultTrackingConfig, ...trackingData.data });
      }
      if (cashData.success) {
        setCashSettings({ ...defaultCashSettings, ...cashData.data });
      }
      if (billingData.success) {
        setBillingSettings({ ...defaultBillingSettings, ...billingData.data });
      }
    } catch (err) {
      setError('Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  const saveStoreConfig = async (config: StoreConfig) => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const response = await fetch(`/api/settings/system/stores/${config.storeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...config, businessId }),
      });

      const data = await response.json();
      if (data.success) {
        setSuccessMessage('Store settings saved');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.message || 'Failed to save store settings');
      }
    } catch (err) {
      setError('Failed to save store settings');
    } finally {
      setSaving(false);
    }
  };

  const saveTrackingConfig = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const response = await fetch('/api/settings/system/tracking', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...trackingConfig, businessId }),
      });

      const data = await response.json();
      if (data.success) {
        setSuccessMessage('Tracking settings saved');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.message || 'Failed to save tracking settings');
      }
    } catch (err) {
      setError('Failed to save tracking settings');
    } finally {
      setSaving(false);
    }
  };

  const saveCashSettings = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const response = await fetch('/api/settings/system/cash', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cashSettings, businessId }),
      });

      const data = await response.json();
      if (data.success) {
        setSuccessMessage('Cash management settings saved');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.message || 'Failed to save cash settings');
      }
    } catch (err) {
      setError('Failed to save cash settings');
    } finally {
      setSaving(false);
    }
  };

  const saveBillingSettings = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const response = await fetch('/api/settings/system/billing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...billingSettings, businessId }),
      });

      const data = await response.json();
      if (data.success) {
        setSuccessMessage('Billing settings saved');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.message || 'Failed to save billing settings');
      }
    } catch (err) {
      setError('Failed to save billing settings');
    } finally {
      setSaving(false);
    }
  };

  const updateStoreConfig = (storeId: string, key: keyof StoreConfig, value: any) => {
    setStoreConfigs(prev =>
      prev.map(s => s.storeId === storeId ? { ...s, [key]: value } : s)
    );
  };

  const ToggleSwitch: React.FC<{
    checked: boolean;
    onChange: () => void;
    disabled?: boolean;
    label: string;
    description?: string;
  }> = ({ checked, onChange, disabled, label, description }) => (
    <div className={`flex items-center justify-between py-3 ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex-1">
        <span className="text-sm font-medium text-white">{label}</span>
        {description && (
          <p className="text-xs text-slate-400 mt-0.5">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 focus:ring-offset-slate-900 ${
          checked ? 'bg-indigo-600' : 'bg-slate-600'
        } ${disabled ? 'cursor-not-allowed' : ''}`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  const NumberInput: React.FC<{
    label: string;
    description?: string;
    value: number;
    onChange: (val: number) => void;
    min?: number;
    max?: number;
    suffix?: string;
  }> = ({ label, description, value, onChange, min, max, suffix }) => (
    <div className="py-3">
      <label className="block text-sm font-medium text-white mb-1">{label}</label>
      {description && <p className="text-xs text-slate-400 mb-2">{description}</p>}
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="w-28 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
        {suffix && <span className="text-sm text-slate-400">{suffix}</span>}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin" />
        <span className="ml-3 text-slate-400">Loading system settings...</span>
      </div>
    );
  }

  const tabs: { key: TabType; label: string; icon: React.ReactNode; color: string }[] = [
    { key: 'stores', label: 'Stores', icon: <Building2 className="w-4 h-4" />, color: 'indigo' },
    { key: 'tracking', label: 'Tracking', icon: <MapPin className="w-4 h-4" />, color: 'emerald' },
    { key: 'cash', label: 'Cash', icon: <DollarSign className="w-4 h-4" />, color: 'amber' },
    { key: 'billing', label: 'Billing', icon: <Receipt className="w-4 h-4" />, color: 'teal' },
    { key: 'security', label: 'Security', icon: <Shield className="w-4 h-4" />, color: 'rose' },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-400" />
            System Settings
          </h2>
          <p className="text-sm text-slate-400 mt-1">Configure store operations, tracking, and cash management</p>
        </div>
      </div>

      {/* Error/Success */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span className="text-sm text-red-300">{error}</span>
        </div>
      )}
      {successMessage && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-3 flex items-center gap-2">
          <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
          <span className="text-sm text-green-300">{successMessage}</span>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="grid grid-cols-5 gap-1 bg-slate-800/50 rounded-xl p-1">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-slate-700 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ===== STORES TAB ===== */}
      {activeTab === 'stores' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-1">
            <Building2 className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-base font-semibold text-white">Store Configuration</h3>
              <p className="text-xs text-slate-400">Manage hours, location, and capacity for each store</p>
            </div>
          </div>

          {storeConfigs.length === 0 ? (
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-8 text-center">
              <Building2 className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">No stores configured yet</p>
            </div>
          ) : (
            storeConfigs.map(store => (
              <div key={store.storeId} className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                {/* Store Header */}
                <button
                  onClick={() => setExpandedStore(expandedStore === store.storeId ? null : store.storeId)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-750 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center">
                      <Building2 className="w-4 h-4 text-indigo-400" />
                    </div>
                    <div className="text-left">
                      <span className="text-sm font-medium text-white">{store.storeName}</span>
                      <p className="text-xs text-slate-400">
                        {store.openingTime?.slice(0, 5) || '09:00'} - {store.closingTime?.slice(0, 5) || '21:00'}
                        {store.closingTime && store.openingTime && store.closingTime.slice(0,5) < store.openingTime.slice(0,5) && (
                          <span className="text-indigo-400 ml-1">(+1d)</span>
                        )}
                        {' '}• {store.totalChairs} chair{store.totalChairs !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  {expandedStore === store.storeId ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {/* Expanded Store Config */}
                {expandedStore === store.storeId && (
                  <div className="border-t border-slate-700 px-4 py-4 space-y-4">

                    {/* Timezone */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Timezone</label>
                      <select
                        value={store.timezone || 'Asia/Kolkata'}
                        onChange={(e) => updateStoreConfig(store.storeId, 'timezone', e.target.value)}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                        <option value="America/New_York">America/New_York (EST)</option>
                        <option value="America/Chicago">America/Chicago (CST)</option>
                        <option value="America/Denver">America/Denver (MST)</option>
                        <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                        <option value="Europe/London">Europe/London (GMT)</option>
                        <option value="Europe/Berlin">Europe/Berlin (CET)</option>
                        <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                        <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                        <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
                      </select>
                    </div>

                    {/* Capacity */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Total Chairs / Stations</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={store.totalChairs || 1}
                        onChange={(e) => updateStoreConfig(store.storeId, 'totalChairs', parseInt(e.target.value) || 1)}
                        className="w-24 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* Geofence */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Geofence Radius (meters)</label>
                      <input
                        type="number"
                        min={50}
                        max={500}
                        value={store.geofenceRadiusMeters || 100}
                        onChange={(e) => updateStoreConfig(store.storeId, 'geofenceRadiusMeters', parseInt(e.target.value) || 100)}
                        className="w-28 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <p className="text-xs text-slate-500 mt-1">Area around the store where employees can clock in</p>
                    </div>

                    {/* Location Coordinates */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Latitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="e.g. 12.9716"
                          value={store.latitude ?? ''}
                          onChange={(e) => updateStoreConfig(store.storeId, 'latitude', e.target.value ? parseFloat(e.target.value) : null)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Longitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="e.g. 77.5946"
                          value={store.longitude ?? ''}
                          onChange={(e) => updateStoreConfig(store.storeId, 'longitude', e.target.value ? parseFloat(e.target.value) : null)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 -mt-2">Used for distance display on the public page. Leave blank to auto-detect from address.</p>

                    {/* Toggles */}
                    <div className="border-t border-slate-700 pt-3">
                      <ToggleSwitch
                        label="Accept Walk-ins"
                        description="Allow walk-in customers without prior appointment"
                        checked={store.acceptsWalkins}
                        onChange={() => updateStoreConfig(store.storeId, 'acceptsWalkins', !store.acceptsWalkins)}
                      />
                      <ToggleSwitch
                        label="Accept Online Bookings"
                        description="Allow customers to book online"
                        checked={store.acceptsOnlineBooking}
                        onChange={() => updateStoreConfig(store.storeId, 'acceptsOnlineBooking', !store.acceptsOnlineBooking)}
                      />
                      <ToggleSwitch
                        label="Auto-Close Store"
                        description="Automatically close if not manually closed after hours"
                        checked={store.autoCloseEnabled}
                        onChange={() => updateStoreConfig(store.storeId, 'autoCloseEnabled', !store.autoCloseEnabled)}
                      />
                      {store.autoCloseEnabled && (
                        <div className="pl-4 pb-2">
                          <label className="block text-xs text-slate-400 mb-1">Auto-close after (minutes past closing time)</label>
                          <input
                            type="number"
                            min={30}
                            max={240}
                            value={store.autoCloseAfterMinutes || 120}
                            onChange={(e) => updateStoreConfig(store.storeId, 'autoCloseAfterMinutes', parseInt(e.target.value) || 120)}
                            className="w-24 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      )}
                    </div>

                    {/* Save Button */}
                    <button
                      onClick={() => saveStoreConfig(store)}
                      disabled={saving}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-lg text-sm font-medium transition-colors"
                    >
                      {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Store Settings
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ===== TRACKING TAB ===== */}
      {activeTab === 'tracking' && (
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700">
            <div className="px-4 py-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">Location Tracking</h3>
                  <p className="text-xs text-slate-400">Configure employee location tracking and geofencing</p>
                </div>
              </div>
            </div>

            <div className="px-4 py-2">
              {/* Master Toggle */}
              <div className="bg-gradient-to-r from-emerald-500/10 to-transparent rounded-lg px-3 py-1 -mx-1 mb-2">
                <ToggleSwitch
                  label="Enable Location Tracking"
                  description="Master switch for all location tracking features"
                  checked={trackingConfig.isEnabled}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, isEnabled: !prev.isEnabled }))}
                />
              </div>

              <div className={trackingConfig.isEnabled ? '' : 'opacity-40 pointer-events-none'}>
                {/* Geofence Settings */}
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-3 mb-1">Geofence</h4>
                <NumberInput
                  label="Default Geofence Radius"
                  description="Default radius for stores without individual settings"
                  value={trackingConfig.geofenceRadiusMeters}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, geofenceRadiusMeters: val }))}
                  min={50}
                  max={500}
                  suffix="meters"
                />
                <NumberInput
                  label="Geofence Buffer"
                  description="Extra buffer to prevent false violations at boundary"
                  value={trackingConfig.geofenceBufferMeters}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, geofenceBufferMeters: val }))}
                  min={5}
                  max={50}
                  suffix="meters"
                />

                {/* Tracking Intervals */}
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Intervals</h4>
                <NumberInput
                  label="Location Update Interval"
                  description="How often employee location is recorded"
                  value={Math.round(trackingConfig.locationUpdateIntervalSeconds / 60)}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, locationUpdateIntervalSeconds: val * 60 }))}
                  min={1}
                  max={30}
                  suffix="minutes"
                />

                {/* Pre/Post Shift */}
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Shift Behavior</h4>
                <ToggleSwitch
                  label="Pre-Shift Tracking"
                  description="Track employees before their shift for store opening duties"
                  checked={trackingConfig.preShiftTrackingEnabled}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, preShiftTrackingEnabled: !prev.preShiftTrackingEnabled }))}
                />
                {trackingConfig.preShiftTrackingEnabled && (
                  <NumberInput
                    label="Pre-shift tracking window"
                    value={trackingConfig.preShiftTrackingMinutes}
                    onChange={(val) => setTrackingConfig(prev => ({ ...prev, preShiftTrackingMinutes: val }))}
                    min={15}
                    max={120}
                    suffix="minutes before shift"
                  />
                )}
                <ToggleSwitch
                  label="Stop on Clock Out"
                  description="Automatically stop tracking when employee clocks out"
                  checked={trackingConfig.stopTrackingOnClockOut}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, stopTrackingOnClockOut: !prev.stopTrackingOnClockOut }))}
                />
                <ToggleSwitch
                  label="Stop on Store Close"
                  description="Automatically stop tracking when the store closes"
                  checked={trackingConfig.stopTrackingOnStoreClose}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, stopTrackingOnStoreClose: !prev.stopTrackingOnStoreClose }))}
                />
                <NumberInput
                  label="Grace Period After Shift"
                  description="Continue tracking briefly after shift ends"
                  value={trackingConfig.gracePeriodAfterShiftMinutes}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, gracePeriodAfterShiftMinutes: val }))}
                  min={0}
                  max={60}
                  suffix="minutes"
                />

                {/* Violations */}
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Violations</h4>
                <ToggleSwitch
                  label="Notify on Geofence Exit"
                  description="Send alert when employee leaves the store geofence"
                  checked={trackingConfig.notifyOnGeofenceExit}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, notifyOnGeofenceExit: !prev.notifyOnGeofenceExit }))}
                />
                <NumberInput
                  label="Violation Threshold"
                  description="Minimum time outside geofence before flagging a violation"
                  value={trackingConfig.violationThresholdMinutes}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, violationThresholdMinutes: val }))}
                  min={1}
                  max={30}
                  suffix="minutes"
                />
                <NumberInput
                  label="Max Violations Per Day"
                  description="Maximum geofence violations allowed per employee per day"
                  value={trackingConfig.maxViolationsPerDay}
                  onChange={(val) => setTrackingConfig(prev => ({ ...prev, maxViolationsPerDay: val }))}
                  min={1}
                  max={10}
                />

                {/* Privacy */}
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Privacy</h4>
                <ToggleSwitch
                  label="Track Only During Work Hours"
                  description="Disable tracking outside of scheduled work hours"
                  checked={trackingConfig.trackOnlyDuringWorkHours}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, trackOnlyDuringWorkHours: !prev.trackOnlyDuringWorkHours }))}
                />
                <ToggleSwitch
                  label="Allow Employees to Pause"
                  description="Let employees temporarily pause location tracking"
                  checked={trackingConfig.allowEmployeeToPause}
                  onChange={() => setTrackingConfig(prev => ({ ...prev, allowEmployeeToPause: !prev.allowEmployeeToPause }))}
                />
              </div>
            </div>

            {/* Save */}
            <div className="px-4 py-3 border-t border-slate-700">
              <button
                onClick={saveTrackingConfig}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-600/50 text-white rounded-lg text-sm font-medium transition-colors"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Tracking Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== CASH TAB ===== */}
      {activeTab === 'cash' && (
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700">
            <div className="px-4 py-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">Cash Management</h3>
                  <p className="text-xs text-slate-400">Configure store closing cash reconciliation workflow</p>
                </div>
              </div>
            </div>

            <div className="px-4 py-2">
              {/* Closing Workflow */}
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-2 mb-1">Closing Workflow</h4>
              <ToggleSwitch
                label="Require Physical Cash Count"
                description="Staff must enter actual cash count when closing"
                checked={cashSettings.requirePhysicalCount}
                onChange={() => setCashSettings(prev => ({ ...prev, requirePhysicalCount: !prev.requirePhysicalCount }))}
              />
              <ToggleSwitch
                label="Require Closing Confirmation"
                description="Closing needs explicit confirmation before finalizing"
                checked={cashSettings.requireClosingConfirmation}
                onChange={() => setCashSettings(prev => ({ ...prev, requireClosingConfirmation: !prev.requireClosingConfirmation }))}
              />

              {/* Variance Thresholds */}
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Variance Thresholds</h4>
              <NumberInput
                label="Auto-Approve Threshold"
                description="Cash variance up to this amount is automatically approved"
                value={cashSettings.autoApproveThreshold}
                onChange={(val) => setCashSettings(prev => ({ ...prev, autoApproveThreshold: val }))}
                min={0}
                max={500}
                suffix="₹"
              />
              <ToggleSwitch
                label="Allow Variance Without Approval"
                description="Allow closing even when variance exceeds auto-approve threshold"
                checked={cashSettings.allowVarianceWithoutApproval}
                onChange={() => setCashSettings(prev => ({ ...prev, allowVarianceWithoutApproval: !prev.allowVarianceWithoutApproval }))}
              />
              <NumberInput
                label="Escalation Threshold"
                description="Escalate to owner notification if variance exceeds this"
                value={cashSettings.escalationThreshold}
                onChange={(val) => setCashSettings(prev => ({ ...prev, escalationThreshold: val }))}
                min={100}
                max={10000}
                suffix="₹"
              />

              {/* Variance Notifications */}
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Notifications</h4>
              <ToggleSwitch
                label="Notify on Any Variance"
                description="Send notification when there is any cash variance at close"
                checked={cashSettings.notifyOnVariance}
                onChange={() => setCashSettings(prev => ({ ...prev, notifyOnVariance: !prev.notifyOnVariance }))}
              />
              <ToggleSwitch
                label="Notify on Large Variance"
                description="Send additional alert for large variances"
                checked={cashSettings.notifyOnLargeVariance}
                onChange={() => setCashSettings(prev => ({ ...prev, notifyOnLargeVariance: !prev.notifyOnLargeVariance }))}
              />
              {cashSettings.notifyOnLargeVariance && (
                <NumberInput
                  label="Large Variance Threshold"
                  description="Amount that qualifies as a 'large' variance"
                  value={cashSettings.largeVarianceThreshold}
                  onChange={(val) => setCashSettings(prev => ({ ...prev, largeVarianceThreshold: val }))}
                  min={50}
                  max={5000}
                  suffix="₹"
                />
              )}

              {/* Cash Advances */}
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-4 mb-1">Cash Advances</h4>
              <NumberInput
                label="High-Value Advance Threshold"
                description="Advance requests above this amount require Owner approval (Managers cannot approve)"
                value={cashSettings.highValueAdvanceThreshold}
                onChange={(val) => setCashSettings(prev => ({ ...prev, highValueAdvanceThreshold: val }))}
                min={500}
                max={100000}
                suffix="₹"
              />
            </div>

            {/* Info */}
            <div className="px-4 py-3 bg-slate-900/30 border-t border-slate-700">
              <p className="text-xs text-slate-500">
                These settings apply to all stores. Variances within the auto-approve threshold are logged but don't require review.
                Cash advance requests above the high-value threshold can only be approved by Owners.
              </p>
            </div>

            {/* Save */}
            <div className="px-4 py-3 border-t border-slate-700">
              <button
                onClick={saveCashSettings}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-600/50 text-white rounded-lg text-sm font-medium transition-colors"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Cash Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== BILLING TAB ===== */}
      {activeTab === 'billing' && (
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700">
            <div className="px-4 py-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">Tax / GST Settings</h3>
                  <p className="text-xs text-slate-400">Configure service tax for billing and receipts</p>
                </div>
              </div>
            </div>

            <div className="px-4 py-4 space-y-4">
              {/* Enable/Disable GST */}
              <ToggleSwitch
                checked={billingSettings.gstEnabled}
                onChange={() => setBillingSettings(prev => ({ ...prev, gstEnabled: !prev.gstEnabled }))}
                label="Enable Service Tax (GST)"
                description="When enabled, tax is added on top of service prices during billing"
              />

              {billingSettings.gstEnabled && (
                <>
                  {/* Tax Rate */}
                  <NumberInput
                    label="Tax Rate (%)"
                    value={billingSettings.gstRate}
                    onChange={(v) => setBillingSettings(prev => ({ ...prev, gstRate: v }))}
                    min={0}
                    max={100}
                    suffix="%"
                  />

                  {/* Tax split preview */}
                  <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                    <p className="text-xs text-slate-400 mb-2">Tax split on a ₹1000 service:</p>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bg-slate-800 rounded-lg p-2 text-center">
                        <p className="text-slate-500">CGST @ {(billingSettings.gstRate / 2).toFixed(1)}%</p>
                        <p className="text-white font-bold">₹{(1000 * billingSettings.gstRate / 2 / 100).toFixed(0)}</p>
                      </div>
                      <div className="bg-slate-800 rounded-lg p-2 text-center">
                        <p className="text-slate-500">SGST @ {(billingSettings.gstRate / 2).toFixed(1)}%</p>
                        <p className="text-white font-bold">₹{(1000 * billingSettings.gstRate / 2 / 100).toFixed(0)}</p>
                      </div>
                      <div className="bg-teal-900/50 rounded-lg p-2 text-center border border-teal-700">
                        <p className="text-teal-400">Total Tax</p>
                        <p className="text-teal-300 font-bold">₹{(1000 * billingSettings.gstRate / 100).toFixed(0)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Tax Label */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">Tax Label</p>
                      <p className="text-xs text-slate-400">Name shown on receipts (e.g. GST, VAT)</p>
                    </div>
                    <input
                      type="text"
                      value={billingSettings.taxLabel}
                      onChange={(e) => setBillingSettings(prev => ({ ...prev, taxLabel: e.target.value }))}
                      className="w-28 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm"
                      placeholder="GST"
                    />
                  </div>

                  {/* GSTIN */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">GSTIN</p>
                      <p className="text-xs text-slate-400">GST identification number (shown on receipts)</p>
                    </div>
                    <input
                      type="text"
                      value={billingSettings.gstin || ''}
                      onChange={(e) => setBillingSettings(prev => ({ ...prev, gstin: e.target.value.toUpperCase() }))}
                      className="w-44 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-sm font-mono"
                      placeholder="22AAAAA0000A1Z5"
                      maxLength={15}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Save */}
            <div className="px-4 py-3 border-t border-slate-700">
              <button
                onClick={saveBillingSettings}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:bg-teal-600/50 text-white rounded-lg text-sm font-medium transition-colors"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Billing Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== SECURITY TAB ===== */}
      {activeTab === 'security' && (
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700">
            <div className="px-4 py-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-rose-400" />
                <div>
                  <h3 className="text-base font-semibold text-white">Security & Access</h3>
                  <p className="text-xs text-slate-400">Configure security policies and access controls</p>
                </div>
              </div>
            </div>

            <div className="px-4 py-4 space-y-3">
              <div className="bg-slate-900/50 rounded-lg p-4 text-center">
                <Shield className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-400">Advanced security settings</p>
                <p className="text-xs text-slate-500 mt-1">
                  Role-based permissions, session timeouts, and audit logging settings coming soon.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4">
        <div className="flex">
          <svg className="w-5 h-5 text-indigo-400 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          <div>
            <h3 className="text-sm font-medium text-indigo-300">System Settings</h3>
            <p className="text-sm text-slate-400 mt-1">
              These settings affect all stores and staff in your business. Changes take effect immediately after saving.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemSettings;
