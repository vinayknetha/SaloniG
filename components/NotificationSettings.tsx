import React, { useState, useEffect } from 'react';

interface NotificationSettingsData {
  settingId?: string;
  notificationsEnabled: boolean;
  customerSmsEnabled: boolean;
  customerEmailEnabled: boolean;
  customerAppointmentConfirmation: boolean;
  customerReminder1day: boolean;
  customerReminder1hour: boolean;
  customerNoshowFollowup: boolean;
  customerPromotional: boolean;
  staffSmsEnabled: boolean;
  staffEmailEnabled: boolean;
  staffScheduleUpdates: boolean;
  staffAppointmentAlerts: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

interface NotificationSettingsProps {
  onClose?: () => void;
}

const defaultSettings: NotificationSettingsData = {
  notificationsEnabled: true,
  customerSmsEnabled: true,
  customerEmailEnabled: true,
  customerAppointmentConfirmation: true,
  customerReminder1day: true,
  customerReminder1hour: true,
  customerNoshowFollowup: true,
  customerPromotional: false,
  staffSmsEnabled: true,
  staffEmailEnabled: true,
  staffScheduleUpdates: true,
  staffAppointmentAlerts: true,
  quietHoursEnabled: true,
  quietHoursStart: '21:00',
  quietHoursEnd: '08:00'
};

export const NotificationSettings: React.FC<NotificationSettingsProps> = ({ onClose }) => {
  const [settings, setSettings] = useState<NotificationSettingsData>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Fetch settings on mount
  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/settings/notifications');
      const data = await response.json();

      if (data.success) {
        setSettings({
          ...defaultSettings,
          ...data.data,
          quietHoursStart: data.data.quietHoursStart?.slice(0, 5) || '21:00',
          quietHoursEnd: data.data.quietHoursEnd?.slice(0, 5) || '08:00'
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

      const response = await fetch('/api/settings/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });

      const data = await response.json();

      if (data.success) {
        setSuccessMessage('Settings saved successfully');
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

  const toggleSetting = (key: keyof NotificationSettingsData) => {
    if (typeof settings[key] === 'boolean') {
      setSettings(prev => ({
        ...prev,
        [key]: !prev[key]
      }));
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
        <span className="text-sm font-medium text-gray-900">{label}</span>
        {description && (
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 ${
          checked ? 'bg-indigo-600' : 'bg-gray-200'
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              {onClose && (
                <button
                  onClick={onClose}
                  className="mr-4 p-2 -ml-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900">Notification Settings</h1>
                <p className="text-sm text-gray-500">Manage SMS and email notifications</p>
              </div>
            </div>
            <button
              onClick={saveSettings}
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </header>

      {/* Messages */}
      {error && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start">
            <svg className="w-5 h-5 text-red-400 mr-3 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start">
            <svg className="w-5 h-5 text-green-400 mr-3 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-green-700">{successMessage}</p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Master Toggle */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 bg-gradient-to-r from-indigo-500 to-indigo-600">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">All Notifications</h2>
                <p className="text-indigo-100 text-sm">Master toggle for all notification types</p>
              </div>
              <button
                onClick={() => toggleSetting('notificationsEnabled')}
                className={`relative inline-flex h-7 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  settings.notificationsEnabled ? 'bg-white' : 'bg-indigo-400'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full shadow ring-0 transition duration-200 ${
                    settings.notificationsEnabled
                      ? 'translate-x-7 bg-indigo-600'
                      : 'translate-x-0 bg-white'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Customer Notifications */}
        <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${!settings.notificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-indigo-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <h2 className="text-base font-semibold text-gray-900">Customer Notifications</h2>
            </div>
          </div>
          <div className="px-4 divide-y divide-gray-100">
            <ToggleSwitch
              label="SMS Notifications"
              description="Send SMS messages to customers"
              checked={settings.customerSmsEnabled}
              onChange={() => toggleSetting('customerSmsEnabled')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Email Notifications"
              description="Send email messages to customers"
              checked={settings.customerEmailEnabled}
              onChange={() => toggleSetting('customerEmailEnabled')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Appointment Confirmations"
              description="Send confirmation when appointment is booked"
              checked={settings.customerAppointmentConfirmation}
              onChange={() => toggleSetting('customerAppointmentConfirmation')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="1-Day Reminders"
              description="Send reminder 1 day before appointment"
              checked={settings.customerReminder1day}
              onChange={() => toggleSetting('customerReminder1day')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="1-Hour Reminders"
              description="Send reminder 1 hour before appointment"
              checked={settings.customerReminder1hour}
              onChange={() => toggleSetting('customerReminder1hour')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="No-Show Follow-ups"
              description="Send follow-up message after missed appointments"
              checked={settings.customerNoshowFollowup}
              onChange={() => toggleSetting('customerNoshowFollowup')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Promotional Messages"
              description="Send promotional offers and updates"
              checked={settings.customerPromotional}
              onChange={() => toggleSetting('customerPromotional')}
              disabled={!settings.notificationsEnabled}
            />
          </div>
        </div>

        {/* Staff/Employee Notifications */}
        <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${!settings.notificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <h2 className="text-base font-semibold text-gray-900">Staff Notifications</h2>
            </div>
          </div>
          <div className="px-4 divide-y divide-gray-100">
            <ToggleSwitch
              label="SMS Notifications"
              description="Send SMS messages to staff members"
              checked={settings.staffSmsEnabled}
              onChange={() => toggleSetting('staffSmsEnabled')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Email Notifications"
              description="Send email messages to staff members"
              checked={settings.staffEmailEnabled}
              onChange={() => toggleSetting('staffEmailEnabled')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Schedule Updates"
              description="Notify staff about schedule changes"
              checked={settings.staffScheduleUpdates}
              onChange={() => toggleSetting('staffScheduleUpdates')}
              disabled={!settings.notificationsEnabled}
            />
            <ToggleSwitch
              label="Appointment Alerts"
              description="Notify staff about new appointments"
              checked={settings.staffAppointmentAlerts}
              onChange={() => toggleSetting('staffAppointmentAlerts')}
              disabled={!settings.notificationsEnabled}
            />
          </div>
        </div>

        {/* Quiet Hours */}
        <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${!settings.notificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-amber-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <h2 className="text-base font-semibold text-gray-900">Quiet Hours</h2>
            </div>
          </div>
          <div className="px-4 divide-y divide-gray-100">
            <ToggleSwitch
              label="Enable Quiet Hours"
              description="Don't send notifications during specified hours"
              checked={settings.quietHoursEnabled}
              onChange={() => toggleSetting('quietHoursEnabled')}
              disabled={!settings.notificationsEnabled}
            />

            {settings.quietHoursEnabled && (
              <div className="py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={settings.quietHoursStart}
                      onChange={(e) => setSettings(prev => ({ ...prev, quietHoursStart: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      End Time
                    </label>
                    <input
                      type="time"
                      value={settings.quietHoursEnd}
                      onChange={(e) => setSettings(prev => ({ ...prev, quietHoursEnd: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Notifications scheduled during quiet hours will be delayed until {settings.quietHoursEnd}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex">
            <svg className="w-5 h-5 text-blue-400 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-blue-800">About Notifications</h3>
              <p className="text-sm text-blue-700 mt-1">
                These settings apply to all automated notifications from your business.
                Individual customers can still opt out through their own preferences.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotificationSettings;
