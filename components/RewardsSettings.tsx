import React, { useState, useEffect } from 'react';
import { Star, Gift, Clock, Bell, BellOff } from 'lucide-react';
import { useAuth } from '../src/contexts/AuthContext';

interface RewardsSettingsData {
  settingId?: string;
  isEnabled: boolean;
  pointsPerVisit: number;
  earnMode: 'per_visit' | 'per_rupee';
  pointsPerRupee: number;
  redemptionValue: number;
  minRedemptionPoints: number;
  maxRedemptionPercentage: number;
  pointsExpiryDays: number;
  reminderEnabled: boolean;
  reminderIntervalDays: number;
  reminderMessageTemplate: string;
}

interface RewardsSettingsProps {
  onClose?: () => void;
}

const defaultSettings: RewardsSettingsData = {
  isEnabled: false,
  pointsPerVisit: 10,
  earnMode: 'per_visit',
  pointsPerRupee: 0.1,
  redemptionValue: 1.0,
  minRedemptionPoints: 10,
  maxRedemptionPercentage: 50,
  pointsExpiryDays: 365,
  reminderEnabled: false,
  reminderIntervalDays: 25,
  reminderMessageTemplate: ''
};

export const RewardsSettings: React.FC<RewardsSettingsProps> = ({ onClose }) => {
  const { currentUser } = useAuth();
  const businessId = currentUser?.businessId;

  const [settings, setSettings] = useState<RewardsSettingsData>(defaultSettings);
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
        ? `/api/settings/loyalty?businessId=${businessId}`
        : '/api/settings/loyalty';
      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setSettings({
          ...defaultSettings,
          ...data.data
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

      const response = await fetch('/api/settings/loyalty', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, businessId })
      });

      const data = await response.json();

      if (data.success) {
        setSuccessMessage('Rewards settings saved successfully');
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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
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
                <h1 className="text-xl font-bold text-white">Rewards Settings</h1>
                <p className="text-sm text-slate-400">Configure loyalty points and rewards</p>
              </div>
            </div>
            <button
              onClick={saveSettings}
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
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
          <div className="p-4 bg-gradient-to-r from-amber-600 to-orange-600">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {settings.isEnabled ? (
                  <Star className="w-6 h-6 text-white" />
                ) : (
                  <Star className="w-6 h-6 text-white/60" />
                )}
                <div>
                  <h2 className="text-lg font-semibold text-white">Enable Rewards</h2>
                  <p className="text-amber-100 text-sm">Turn on loyalty points for your business</p>
                </div>
              </div>
              <button
                onClick={() => setSettings(prev => ({ ...prev, isEnabled: !prev.isEnabled }))}
                className={`relative inline-flex h-7 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  settings.isEnabled ? 'bg-white' : 'bg-amber-400'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full shadow ring-0 transition duration-200 ${
                    settings.isEnabled
                      ? 'translate-x-7 bg-amber-600'
                      : 'translate-x-0 bg-white'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Points Earning */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              <Star className="w-5 h-5 text-amber-400 mr-2" />
              <h2 className="text-base font-semibold text-white">Points Earning</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Configure how customers earn reward points</p>
          </div>
          <div className="px-4 divide-y divide-slate-700">
            <div className="py-4">
              <label className="block text-sm font-medium text-slate-300 mb-2">Earn Mode</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setSettings(prev => ({ ...prev, earnMode: 'per_visit' }))}
                  className={`p-3 rounded-lg border-2 text-left transition-all ${
                    settings.earnMode === 'per_visit'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-slate-600 bg-slate-900/50'
                  }`}
                >
                  <div className={`text-sm font-bold ${settings.earnMode === 'per_visit' ? 'text-amber-400' : 'text-slate-300'}`}>Per Visit</div>
                  <div className="text-xs text-slate-400 mt-1">Flat points per paid visit</div>
                </button>
                <button
                  onClick={() => setSettings(prev => ({ ...prev, earnMode: 'per_rupee' }))}
                  className={`p-3 rounded-lg border-2 text-left transition-all ${
                    settings.earnMode === 'per_rupee'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-slate-600 bg-slate-900/50'
                  }`}
                >
                  <div className={`text-sm font-bold ${settings.earnMode === 'per_rupee' ? 'text-amber-400' : 'text-slate-300'}`}>Per Rupee</div>
                  <div className="text-xs text-slate-400 mt-1">Points based on bill amount</div>
                </button>
              </div>
            </div>

            {settings.earnMode === 'per_visit' ? (
              <div className="py-4">
                <label className="block text-sm font-medium text-slate-300 mb-1">Points Per Visit</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={settings.pointsPerVisit}
                  onChange={(e) => setSettings(prev => ({ ...prev, pointsPerVisit: parseInt(e.target.value) || 10 }))}
                  className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <p className="text-xs text-slate-400 mt-1">Points awarded for each paid visit</p>
              </div>
            ) : (
              <div className="py-4">
                <label className="block text-sm font-medium text-slate-300 mb-1">Points Per Rupee Spent</label>
                <input
                  type="number"
                  min={0.01}
                  max={10}
                  step={0.01}
                  value={settings.pointsPerRupee}
                  onChange={(e) => setSettings(prev => ({ ...prev, pointsPerRupee: parseFloat(e.target.value) || 0.1 }))}
                  className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <p className="text-xs text-slate-400 mt-1">e.g. 0.1 means 1 point per Rs 10 spent</p>
              </div>
            )}
          </div>
        </div>

        {/* Points Redemption */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              <Gift className="w-5 h-5 text-green-400 mr-2" />
              <h2 className="text-base font-semibold text-white">Redemption Settings</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Configure how customers can redeem their points</p>
          </div>
          <div className="px-4 divide-y divide-slate-700">
            <div className="py-4">
              <label className="block text-sm font-medium text-slate-300 mb-1">Point Value (1 point = Rs ___)</label>
              <input
                type="number"
                min={0.1}
                max={100}
                step={0.1}
                value={settings.redemptionValue}
                onChange={(e) => setSettings(prev => ({ ...prev, redemptionValue: parseFloat(e.target.value) || 1 }))}
                className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <p className="text-xs text-slate-400 mt-1">How much each point is worth in rupees</p>
            </div>

            <div className="py-4">
              <label className="block text-sm font-medium text-slate-300 mb-1">Min Points to Redeem</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={settings.minRedemptionPoints}
                onChange={(e) => setSettings(prev => ({ ...prev, minRedemptionPoints: parseInt(e.target.value) || 10 }))}
                className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <p className="text-xs text-slate-400 mt-1">Minimum points needed before redemption</p>
            </div>

            <div className="py-4">
              <label className="block text-sm font-medium text-slate-300 mb-1">Max Bill % Redeemable</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={settings.maxRedemptionPercentage}
                  onChange={(e) => setSettings(prev => ({ ...prev, maxRedemptionPercentage: parseInt(e.target.value) || 50 }))}
                  className="w-24 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <span className="text-slate-400 text-sm">%</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">Maximum percentage of bill payable with points</p>
            </div>

            <div className="py-4">
              <label className="block text-sm font-medium text-slate-300 mb-1">Points Expiry (days)</label>
              <input
                type="number"
                min={0}
                max={3650}
                value={settings.pointsExpiryDays}
                onChange={(e) => setSettings(prev => ({ ...prev, pointsExpiryDays: parseInt(e.target.value) || 0 }))}
                className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <p className="text-xs text-slate-400 mt-1">0 = points never expire</p>
            </div>
          </div>
        </div>

        {/* Reminders */}
        <div className={`bg-slate-800 rounded-xl shadow-sm border border-slate-700 overflow-hidden ${!settings.isEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-slate-700 bg-slate-800/50">
            <div className="flex items-center">
              {settings.reminderEnabled ? (
                <Bell className="w-5 h-5 text-blue-400 mr-2" />
              ) : (
                <BellOff className="w-5 h-5 text-slate-400 mr-2" />
              )}
              <h2 className="text-base font-semibold text-white">Reward Reminders</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">Send customers SMS reminders about their rewards balance</p>
          </div>
          <div className="px-4 divide-y divide-slate-700">
            <ToggleSwitch
              label="Enable Reminders"
              description="Send recurring SMS reminders about reward points"
              checked={settings.reminderEnabled}
              onChange={() => setSettings(prev => ({ ...prev, reminderEnabled: !prev.reminderEnabled }))}
            />

            {settings.reminderEnabled && (
              <div className="py-4">
                <label className="block text-sm font-medium text-slate-300 mb-1">Reminder Interval (days)</label>
                <input
                  type="number"
                  min={7}
                  max={90}
                  value={settings.reminderIntervalDays}
                  onChange={(e) => setSettings(prev => ({ ...prev, reminderIntervalDays: parseInt(e.target.value) || 25 }))}
                  className="w-32 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                <p className="text-xs text-slate-400 mt-1">Days between reward reminders for inactive customers</p>
              </div>
            )}
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
          <div className="flex">
            <svg className="w-5 h-5 text-amber-400 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-amber-300">How Rewards Work</h3>
              <p className="text-sm text-slate-400 mt-1">
                Customers earn points on each paid visit. Points can be redeemed for bill discounts
                using their 6-digit customer code. Points are automatically awarded when a bill is completed.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RewardsSettings;
