import React, { useState, useEffect } from 'react';
import {
  Settings, Save, X, AlertTriangle, Heart, Phone, Mail,
  Shield, Sparkles, Crown, Calendar, User
} from 'lucide-react';
import { ClientProfile, Employee } from '../../types';

interface ClientPreferencesPanelProps {
  profile: ClientProfile;
  onUpdate: (updates: Partial<ClientProfile>) => void;
}

const COMMUNICATION_OPTIONS: { value: 'sms' | 'whatsapp' | 'email' | 'call'; label: string; icon: typeof Phone }[] = [
  { value: 'sms', label: 'SMS', icon: Phone },
  { value: 'whatsapp', label: 'WhatsApp', icon: Phone },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'call', label: 'Phone Call', icon: Phone }
];

const HAIR_LENGTHS = ['Very Short', 'Short', 'Medium', 'Long', 'Very Long'];
const STYLE_PREFERENCES = ['Classic', 'Modern', 'Trendy', 'Fade', 'Textured', 'Natural', 'Layered', 'Undercut'];
const COLOR_PREFERENCES = ['Natural', 'Highlights', 'Lowlights', 'Full Color', 'Balayage', 'Ombre', 'Gray Coverage'];

const ClientPreferencesPanel: React.FC<ClientPreferencesPanelProps> = ({
  profile,
  onUpdate
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [formData, setFormData] = useState<{
    preferredStaffId: string;
    preferredCommunication: 'sms' | 'whatsapp' | 'email' | 'call';
    marketingOptIn: boolean;
    allergies: string;
    sensitivities: string;
    medicalNotes: string;
    isVip: boolean;
    status: 'active' | 'inactive' | 'blocked';
    stylePreferences: {
      hairLength: string;
      preferredStyles: string[];
      colorPreference: string;
    };
  }>({
    preferredStaffId: profile.preferredStaffId || '',
    preferredCommunication: profile.preferredCommunication || 'sms',
    marketingOptIn: profile.marketingOptIn ?? true,
    allergies: profile.allergies || '',
    sensitivities: profile.sensitivities || '',
    medicalNotes: profile.medicalNotes || '',
    isVip: profile.isVip || false,
    status: profile.status || 'active',
    stylePreferences: {
      hairLength: profile.stylePreferences?.hairLength || '',
      preferredStyles: profile.stylePreferences?.preferredStyles || [],
      colorPreference: profile.stylePreferences?.colorPreference || ''
    }
  });

  useEffect(() => {
    fetchStaff();
  }, []);

  const fetchStaff = async () => {
    try {
      const res = await fetch('/api/staff');
      if (res.ok) {
        const data = await res.json();
        setStaff(data);
      }
    } catch (err) {
      console.error('Error fetching staff:', err);
    }
  };

  const handleSave = () => {
    onUpdate({
      preferredStaffId: formData.preferredStaffId || undefined,
      preferredCommunication: formData.preferredCommunication as ClientProfile['preferredCommunication'],
      marketingOptIn: formData.marketingOptIn,
      allergies: formData.allergies || undefined,
      sensitivities: formData.sensitivities || undefined,
      medicalNotes: formData.medicalNotes || undefined,
      isVip: formData.isVip,
      status: formData.status as ClientProfile['status'],
      stylePreferences: formData.stylePreferences
    });
    setIsEditing(false);
  };

  const toggleStylePreference = (style: string) => {
    const current = formData.stylePreferences.preferredStyles;
    const updated = current.includes(style)
      ? current.filter(s => s !== style)
      : [...current, style];
    setFormData({
      ...formData,
      stylePreferences: { ...formData.stylePreferences, preferredStyles: updated }
    });
  };

  const selectedStaff = staff.find(s => s.id === formData.preferredStaffId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Client Preferences</h3>
        {isEditing ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Save className="w-4 h-4" />
              Save Changes
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsEditing(true)}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Settings className="w-4 h-4" />
            Edit Preferences
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Communication Preferences */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h4 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Phone className="w-4 h-4 text-indigo-600" />
            Communication
          </h4>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Contact Method</label>
              {isEditing ? (
                <div className="grid grid-cols-2 gap-2">
                  {COMMUNICATION_OPTIONS.map(option => (
                    <button
                      key={option.value}
                      onClick={() => setFormData({ ...formData, preferredCommunication: option.value })}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        formData.preferredCommunication === option.value
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-gray-200 text-gray-700 hover:border-indigo-300'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-gray-800 capitalize">{formData.preferredCommunication}</p>
              )}
            </div>

            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.marketingOptIn}
                  onChange={e => isEditing && setFormData({ ...formData, marketingOptIn: e.target.checked })}
                  disabled={!isEditing}
                  className="rounded text-indigo-600"
                />
                <span className="text-sm text-gray-700">
                  Receive marketing messages & promotions
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Preferred Staff */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h4 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Heart className="w-4 h-4 text-pink-500" />
            Preferred Staff
          </h4>

          {isEditing ? (
            <select
              value={formData.preferredStaffId}
              onChange={e => setFormData({ ...formData, preferredStaffId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">No preference</option>
              {staff.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} - {s.designation || s.role}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-3">
              {selectedStaff ? (
                <>
                  <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                    <User className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{selectedStaff.name}</p>
                    <p className="text-sm text-gray-500">{selectedStaff.designation || selectedStaff.role}</p>
                  </div>
                </>
              ) : (
                <p className="text-gray-500">No preferred staff selected</p>
              )}
            </div>
          )}
        </div>

        {/* Style Preferences */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h4 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-500" />
            Style Preferences
          </h4>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Hair Length</label>
              {isEditing ? (
                <select
                  value={formData.stylePreferences.hairLength}
                  onChange={e => setFormData({
                    ...formData,
                    stylePreferences: { ...formData.stylePreferences, hairLength: e.target.value }
                  })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                >
                  <option value="">Not specified</option>
                  {HAIR_LENGTHS.map(length => (
                    <option key={length} value={length}>{length}</option>
                  ))}
                </select>
              ) : (
                <p className="text-gray-800">{formData.stylePreferences.hairLength || 'Not specified'}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Styles</label>
              {isEditing ? (
                <div className="flex flex-wrap gap-2">
                  {STYLE_PREFERENCES.map(style => (
                    <button
                      key={style}
                      onClick={() => toggleStylePreference(style)}
                      className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                        formData.stylePreferences.preferredStyles.includes(style)
                          ? 'bg-purple-600 text-white'
                          : 'bg-white border border-gray-200 text-gray-700 hover:border-purple-300'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {formData.stylePreferences.preferredStyles.length > 0 ? (
                    formData.stylePreferences.preferredStyles.map(style => (
                      <span key={style} className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                        {style}
                      </span>
                    ))
                  ) : (
                    <p className="text-gray-500">No preferences set</p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Color Preference</label>
              {isEditing ? (
                <select
                  value={formData.stylePreferences.colorPreference}
                  onChange={e => setFormData({
                    ...formData,
                    stylePreferences: { ...formData.stylePreferences, colorPreference: e.target.value }
                  })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                >
                  <option value="">Not specified</option>
                  {COLOR_PREFERENCES.map(color => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                </select>
              ) : (
                <p className="text-gray-800">{formData.stylePreferences.colorPreference || 'Not specified'}</p>
              )}
            </div>
          </div>
        </div>

        {/* Health & Safety */}
        <div className="bg-red-50 rounded-xl p-5">
          <h4 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4 text-red-500" />
            Health & Safety Notes
          </h4>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Allergies</label>
              {isEditing ? (
                <textarea
                  value={formData.allergies}
                  onChange={e => setFormData({ ...formData, allergies: e.target.value })}
                  placeholder="List any known allergies..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 min-h-[60px]"
                />
              ) : (
                <p className={formData.allergies ? 'text-red-700 font-medium' : 'text-gray-500'}>
                  {formData.allergies || 'None reported'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sensitivities</label>
              {isEditing ? (
                <textarea
                  value={formData.sensitivities}
                  onChange={e => setFormData({ ...formData, sensitivities: e.target.value })}
                  placeholder="Any sensitivities to products or treatments..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 min-h-[60px]"
                />
              ) : (
                <p className={formData.sensitivities ? 'text-orange-700' : 'text-gray-500'}>
                  {formData.sensitivities || 'None reported'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Medical Notes</label>
              {isEditing ? (
                <textarea
                  value={formData.medicalNotes}
                  onChange={e => setFormData({ ...formData, medicalNotes: e.target.value })}
                  placeholder="Any medical conditions to be aware of..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 min-h-[60px]"
                />
              ) : (
                <p className={formData.medicalNotes ? 'text-gray-800' : 'text-gray-500'}>
                  {formData.medicalNotes || 'None reported'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Status & VIP */}
        <div className="bg-yellow-50 rounded-xl p-5 lg:col-span-2">
          <h4 className="font-medium text-gray-900 mb-4 flex items-center gap-2">
            <Crown className="w-4 h-4 text-yellow-600" />
            Client Status
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Account Status</label>
              {isEditing ? (
                <select
                  value={formData.status}
                  onChange={e => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' | 'blocked' })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="blocked">Blocked</option>
                </select>
              ) : (
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-medium ${
                  formData.status === 'active' ? 'bg-green-100 text-green-700' :
                  formData.status === 'inactive' ? 'bg-gray-100 text-gray-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {formData.status.charAt(0).toUpperCase() + formData.status.slice(1)}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">VIP Status</label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isVip}
                  onChange={e => isEditing && setFormData({ ...formData, isVip: e.target.checked })}
                  disabled={!isEditing}
                  className="w-5 h-5 rounded text-yellow-500 focus:ring-yellow-500"
                />
                <span className="text-gray-700">
                  {formData.isVip ? (
                    <span className="flex items-center gap-2 text-yellow-700 font-medium">
                      <Crown className="w-4 h-4" />
                      VIP Customer
                    </span>
                  ) : (
                    'Mark as VIP customer'
                  )}
                </span>
              </label>
              {profile.vipSince && (
                <p className="text-sm text-gray-500 mt-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  VIP since {new Date(profile.vipSince).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientPreferencesPanel;
