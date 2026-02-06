import React, { useState } from 'react';
import {
  User, Phone, Mail, Calendar, Star, Crown, Edit2, Save, X,
  Camera, Tag, DollarSign, Clock, TrendingUp, Heart, Shield, AlertTriangle, Hash, Gift
} from 'lucide-react';
import { ClientProfile, ClientTag } from '../../types';

interface ClientHeaderProps {
  profile: ClientProfile;
  availableTags: ClientTag[];
  isEditing: boolean;
  onEdit: () => void;
  onSave: (updates: Partial<ClientProfile>) => void;
  onCancel: () => void;
  onTagToggle: (tagId: string, isAdding: boolean) => void;
}

const ClientHeader: React.FC<ClientHeaderProps> = ({
  profile,
  availableTags,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onTagToggle
}) => {
  const [editForm, setEditForm] = useState({
    clientName: profile.clientName || '',
    clientEmail: profile.clientEmail || '',
    gender: profile.gender || '',
    dateOfBirth: profile.dateOfBirth || '',
    preferredCommunication: profile.preferredCommunication || 'sms',
    marketingOptIn: profile.marketingOptIn ?? true
  });

  const [showTagPicker, setShowTagPicker] = useState(false);

  const handleSave = () => {
    onSave(editForm);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-700';
      case 'inactive': return 'bg-gray-100 text-gray-700';
      case 'blocked': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const clientTags = profile.tags || [];
  const unassignedTags = availableTags.filter(
    t => !clientTags.some(ct => ct.tagId === t.tagId)
  );

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Top Section with Photo and Basic Info */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6">
        <div className="flex items-start gap-6">
          {/* Profile Photo */}
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center overflow-hidden ring-4 ring-white/30">
              {profile.profilePhotoUrl ? (
                <img
                  src={profile.profilePhotoUrl}
                  alt={profile.clientName || 'Client'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-12 h-12 text-white" />
              )}
            </div>
            {profile.isVip && (
              <div className="absolute -top-1 -right-1 w-8 h-8 bg-yellow-400 rounded-full flex items-center justify-center shadow-lg">
                <Crown className="w-4 h-4 text-yellow-900" />
              </div>
            )}
          </div>

          {/* Name and Contact */}
          <div className="flex-1 text-white">
            {isEditing ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={editForm.clientName}
                  onChange={e => setEditForm({ ...editForm, clientName: e.target.value })}
                  placeholder="Client Name"
                  className="w-full px-3 py-2 bg-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50"
                />
                <input
                  type="email"
                  value={editForm.clientEmail}
                  onChange={e => setEditForm({ ...editForm, clientEmail: e.target.value })}
                  placeholder="Email"
                  className="w-full px-3 py-2 bg-white/20 rounded-lg text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50"
                />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold">
                    {profile.clientName || 'Unknown Client'}
                  </h2>
                  {profile.customerCode && (
                    <span className="bg-white/20 text-white text-xs font-bold px-2.5 py-1 rounded-full tracking-wider flex items-center gap-1">
                      <Hash className="w-3 h-3" />
                      {profile.customerCode}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-2 text-white/80">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4" />
                    <span>{profile.clientPhone}</span>
                  </div>
                  {profile.clientEmail && (
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-4 h-4" />
                      <span>{profile.clientEmail}</span>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Tags */}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {clientTags.map(tag => (
                <span
                  key={tag.tagId}
                  className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1"
                  style={{ backgroundColor: tag.tagColor + '33', color: tag.tagColor }}
                >
                  <Tag className="w-3 h-3" />
                  {tag.tagName}
                  {isEditing && (
                    <button
                      onClick={() => onTagToggle(tag.tagId, false)}
                      className="ml-1 hover:opacity-70"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
              {isEditing && (
                <div className="relative">
                  <button
                    onClick={() => setShowTagPicker(!showTagPicker)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/20 text-white hover:bg-white/30 flex items-center gap-1"
                  >
                    <Tag className="w-3 h-3" />
                    Add Tag
                  </button>
                  {showTagPicker && unassignedTags.length > 0 && (
                    <div className="absolute top-full left-0 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-10 min-w-[150px]">
                      {unassignedTags.map(tag => (
                        <button
                          key={tag.tagId}
                          onClick={() => {
                            onTagToggle(tag.tagId, true);
                            setShowTagPicker(false);
                          }}
                          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: tag.tagColor }}
                          />
                          {tag.tagName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Edit Button */}
          <div>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  className="p-2 bg-white rounded-lg text-green-600 hover:bg-green-50"
                >
                  <Save className="w-5 h-5" />
                </button>
                <button
                  onClick={onCancel}
                  className="p-2 bg-white rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onEdit}
                className="p-2 bg-white/20 rounded-lg text-white hover:bg-white/30"
              >
                <Edit2 className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 p-6">
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{profile.totalVisits}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Total Visits
          </div>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{formatCurrency(profile.totalSpent)}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <DollarSign className="w-3.5 h-3.5" />
            Total Spent
          </div>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{formatCurrency(profile.avgTicket)}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            Avg Ticket
          </div>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{formatDate(profile.firstVisitDate)}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <Star className="w-3.5 h-3.5" />
            First Visit
          </div>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{formatDate(profile.lastVisitDate)}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Last Visit
          </div>
        </div>

        <div className="text-center">
          <div className="text-2xl font-bold text-amber-600">{profile.loyaltyPoints ?? 0}</div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <Gift className="w-3.5 h-3.5" />
            Reward Pts
          </div>
        </div>

        <div className="text-center">
          <div className={`text-2xl font-bold ${
            (profile.daysSinceLastVisit || 0) > 60 ? 'text-red-600' :
            (profile.daysSinceLastVisit || 0) > 30 ? 'text-yellow-600' :
            'text-green-600'
          }`}>
            {profile.daysSinceLastVisit ?? 'N/A'}
          </div>
          <div className="text-sm text-gray-500 flex items-center justify-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            Days Since
          </div>
        </div>
      </div>

      {/* Status and Preferences Bar */}
      <div className="border-t border-gray-100 px-6 py-3 bg-gray-50 flex flex-wrap items-center gap-4 text-sm">
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(profile.status || 'active')}`}>
          {(profile.status || 'active').charAt(0).toUpperCase() + (profile.status || 'active').slice(1)}
        </span>

        {profile.preferredStaffName && (
          <div className="flex items-center gap-1.5 text-gray-600">
            <Heart className="w-4 h-4 text-pink-500" />
            <span>Preferred: {profile.preferredStaffName}</span>
          </div>
        )}

        {profile.allergies && (
          <div className="flex items-center gap-1.5 text-red-600">
            <Shield className="w-4 h-4" />
            <span>Has allergies</span>
          </div>
        )}

        {profile.isVip && profile.vipSince && (
          <div className="flex items-center gap-1.5 text-yellow-600">
            <Crown className="w-4 h-4" />
            <span>VIP since {formatDate(profile.vipSince)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientHeader;
