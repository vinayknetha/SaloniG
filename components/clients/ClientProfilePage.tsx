import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, User, Phone, Mail, Star, AlertTriangle,
  Edit2, MessageSquare, Image, History, Settings, Gift,
  FileSpreadsheet
} from 'lucide-react';
import { ClientProfile, ClientTag, ClientNote, ServicePhoto, ClientVisitHistory } from '../../types';
import ClientServiceHistory from './ClientServiceHistory';
import ClientNotesSection from './ClientNotesSection';
import ClientPhotoGallery from './ClientPhotoGallery';
import ClientPreferencesPanel from './ClientPreferencesPanel';
import ClientRewardsTab from './ClientRewardsTab';
import { useAuth } from '../../src/contexts/AuthContext';

type TabType = 'history' | 'notes' | 'photos' | 'rewards' | 'preferences';

const ClientProfilePage: React.FC = () => {
  const { phone } = useParams<{ phone: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const businessId = currentUser?.businessId;

  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [notes, setNotes] = useState<ClientNote[]>([]);
  const [photos, setPhotos] = useState<ServicePhoto[]>([]);
  const [history, setHistory] = useState<ClientVisitHistory[]>([]);
  const [availableTags, setAvailableTags] = useState<ClientTag[]>([]);

  const [activeTab, setActiveTab] = useState<TabType>('history');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (phone) {
      fetchClientData(phone);
    }
  }, [phone]);

  const fetchClientData = async (clientPhone: string) => {
    setLoading(true);
    setError(null);

    try {
      // Fetch profile
      const profileRes = await fetch(`/api/clients/${encodeURIComponent(clientPhone)}`);
      if (!profileRes.ok) {
        if (profileRes.status === 404) {
          setError('Client not found');
        } else {
          throw new Error('Failed to fetch profile');
        }
        setLoading(false);
        return;
      }
      const profileData = await profileRes.json();
      const raw = profileData.data || profileData;
      // Map snake_case DB columns to camelCase for the ClientProfile interface
      setProfile({
        ...raw,
        profileId: raw.profileId || raw.profile_id,
        clientPhone: raw.clientPhone || raw.client_phone,
        clientName: raw.clientName || raw.client_name,
        clientEmail: raw.clientEmail || raw.client_email,
        customerCode: raw.customerCode || raw.customer_code,
        dateOfBirth: raw.dateOfBirth || raw.date_of_birth,
        profilePhotoUrl: raw.profilePhotoUrl || raw.profile_photo_url,
        businessId: raw.businessId || raw.business_id,
        primaryStoreId: raw.primaryStoreId || raw.primary_store_id,
        preferredStaffId: raw.preferredStaffId || raw.preferred_staff_id,
        preferredStaffName: raw.preferredStaffName || raw.preferred_staff_name,
        preferredCommunication: raw.preferredCommunication || raw.preferred_communication,
        marketingOptIn: raw.marketingOptIn ?? raw.marketing_opt_in,
        stylePreferences: raw.stylePreferences || raw.style_preferences,
        totalVisits: parseInt(raw.totalVisits || raw.total_visits) || 0,
        totalSpent: parseFloat(raw.totalSpent || raw.total_spent) || 0,
        avgTicket: parseFloat(raw.avgTicket || raw.avg_ticket) || 0,
        firstVisitDate: raw.firstVisitDate || raw.first_visit_date,
        lastVisitDate: raw.lastVisitDate || raw.last_visit_date,
        daysSinceLastVisit: raw.daysSinceLastVisit ?? raw.days_since_last_visit,
        loyaltyPoints: parseInt(raw.loyaltyPoints || raw.loyalty_points) || 0,
        lifetimePoints: parseInt(raw.lifetimePoints || raw.lifetime_points) || 0,
        isVip: raw.isVip ?? raw.is_vip ?? false,
        vipSince: raw.vipSince || raw.vip_since,
        status: raw.status || 'active',
        createdAt: raw.createdAt || raw.created_at,
        updatedAt: raw.updatedAt || raw.updated_at,
        tags: raw.tags || [],
        gender: raw.gender,
        category: raw.category,
        place: raw.place,
        registrationSource: raw.registrationSource || raw.registration_source,
        referralCode: raw.referralCode || raw.referral_code,
        referredBy: raw.referredBy || raw.referred_by,
        allergies: raw.allergies,
        sensitivities: raw.sensitivities,
        medicalNotes: raw.medicalNotes || raw.medical_notes,
      });

      // Fetch notes, photos, history, and tags in parallel
      const businessQuery = businessId ? `?businessId=${businessId}` : '';
      const [notesRes, photosRes, historyRes, tagsRes] = await Promise.all([
        fetch(`/api/clients/${encodeURIComponent(clientPhone)}/notes${businessQuery}`),
        fetch(`/api/clients/${encodeURIComponent(clientPhone)}/photos${businessQuery}`),
        fetch(`/api/clients/${encodeURIComponent(clientPhone)}/history${businessQuery}`),
        fetch(`/api/client-tags${businessQuery}`)
      ]);

      if (notesRes.ok) {
        const notesData = await notesRes.json();
        setNotes(notesData.notes || []);
      }

      if (photosRes.ok) {
        const photosData = await photosRes.json();
        setPhotos(photosData.photos || []);
      }

      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setHistory(historyData.visits || []);
      }

      if (tagsRes.ok) {
        const tagsData = await tagsRes.json();
        setAvailableTags(tagsData.tags || []);
      }
    } catch (err) {
      console.error('Error fetching client data:', err);
      setError('Failed to load client data');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (updates: Partial<ClientProfile>) => {
    if (!phone || !profile) return;

    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(phone)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });

      if (res.ok) {
        const updated = await res.json();
        setProfile(updated.profile);
        setIsEditing(false);
      }
    } catch (err) {
      console.error('Error updating profile:', err);
    }
  };

  const handleAddNote = async (note: Partial<ClientNote>) => {
    if (!phone) return;

    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(phone)}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...note, businessId })
      });

      if (res.ok) {
        const newNote = await res.json();
        setNotes(prev => [newNote.note, ...prev]);
      }
    } catch (err) {
      console.error('Error adding note:', err);
    }
  };

  const handleUpdateNote = async (noteId: string, updates: Partial<ClientNote>) => {
    if (!phone) return;

    try {
      const res = await fetch(`/api/clients/notes/${noteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...updates, businessId })
      });

      if (res.ok) {
        const updated = await res.json();
        setNotes(prev => prev.map(n => n.noteId === noteId ? updated.note : n));
      }
    } catch (err) {
      console.error('Error updating note:', err);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!phone) return;

    try {
      const res = await fetch(`/api/clients/notes/${noteId}?businessId=${businessId}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        setNotes(prev => prev.filter(n => n.noteId !== noteId));
      }
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  const handleAddPhoto = async (photo: Partial<ServicePhoto>) => {
    if (!phone) return;

    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(phone)}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...photo, businessId })
      });

      if (res.ok) {
        const newPhoto = await res.json();
        setPhotos(prev => [newPhoto.photo, ...prev]);
      }
    } catch (err) {
      console.error('Error adding photo:', err);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!phone) return;

    try {
      const res = await fetch(`/api/clients/photos/${photoId}?businessId=${businessId}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        setPhotos(prev => prev.filter(p => p.photoId !== photoId));
      }
    } catch (err) {
      console.error('Error deleting photo:', err);
    }
  };

  const handleExportToExcel = () => {
    if (!profile || !history) return;

    const formatDate = (d?: string) => d ? new Date(d).toLocaleDateString('en-IN') : '';
    const formatCurrency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

    // Client info sheet
    const clientRows = [
      ['Client Profile Report'],
      [],
      ['Name', profile.clientName || 'N/A'],
      ['Phone', profile.clientPhone],
      ['Email', profile.clientEmail || 'N/A'],
      ['Gender', profile.gender || 'N/A'],
      ['Date of Birth', formatDate(profile.dateOfBirth)],
      ['Category', profile.category || 'N/A'],
      ['Place', profile.place || 'N/A'],
      ['Customer Code', profile.customerCode || 'N/A'],
      ['Registration Source', profile.registrationSource || 'N/A'],
      ['Referral Code', profile.referralCode || 'N/A'],
      ['Referred By', profile.referredBy || 'N/A'],
      ['Status', profile.status],
      ['VIP', profile.isVip ? 'Yes' : 'No'],
      ['Member Since', formatDate(profile.createdAt)],
      [],
      ['Statistics'],
      ['Total Visits', String(profile.totalVisits)],
      ['Total Spent', formatCurrency(profile.totalSpent)],
      ['Avg Ticket', formatCurrency(profile.avgTicket)],
      ['First Visit', formatDate(profile.firstVisitDate)],
      ['Last Visit', formatDate(profile.lastVisitDate)],
      ['Loyalty Points', String(profile.loyaltyPoints || 0)],
      ['Lifetime Points', String(profile.lifetimePoints || 0)],
      [],
      ['Health & Safety'],
      ['Allergies', profile.allergies || 'None'],
      ['Sensitivities', profile.sensitivities || 'None'],
      ['Medical Notes', profile.medicalNotes || 'None'],
    ];

    // Visit history
    const visitHeaders = ['Visit #', 'Date', 'Staff', 'Services', 'Amount', 'Tip'];
    const visitRows = history.map(v => [
      String(v.visitNumber),
      formatDate(v.visitDate),
      v.staffName || 'N/A',
      v.servicesList.map((s: any) => s.name).join(', '),
      formatCurrency(v.totalSpent),
      formatCurrency(v.tipAmount),
    ]);

    // Build CSV
    const allRows = [
      ...clientRows,
      [],
      ['Visit History'],
      visitHeaders,
      ...visitRows,
    ];

    const csvContent = allRows.map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')).join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(profile.clientName || profile.clientPhone).replace(/\s+/g, '_')}_profile.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleTagToggle = async (tagId: string, isAdding: boolean) => {
    if (!phone) return;

    try {
      let res;
      if (isAdding) {
        res = await fetch(`/api/clients/${encodeURIComponent(phone)}/tags`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tagId, businessId })
        });
      } else {
        res = await fetch(`/api/clients/${encodeURIComponent(phone)}/tags/${tagId}?businessId=${businessId}`, {
          method: 'DELETE'
        });
      }

      if (res.ok && profile) {
        const tag = availableTags.find(t => t.tagId === tagId);
        if (isAdding && tag) {
          setProfile({
            ...profile,
            tags: [...(profile.tags || []), tag]
          });
        } else {
          setProfile({
            ...profile,
            tags: (profile.tags || []).filter(t => t.tagId !== tagId)
          });
        }
      }
    } catch (err) {
      console.error('Error toggling tag:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
        <AlertTriangle className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-xl font-semibold text-gray-800 mb-2">
          {error || 'Client not found'}
        </h2>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  const tabs = [
    { id: 'history' as TabType, label: 'Visit History', icon: History, count: history.length },
    { id: 'notes' as TabType, label: 'Notes', icon: MessageSquare, count: notes.length },
    { id: 'photos' as TabType, label: 'Photos', icon: Image, count: photos.length },
    { id: 'rewards' as TabType, label: 'Rewards', icon: Gift, count: profile.loyaltyPoints || 0 },
    { id: 'preferences' as TabType, label: 'Preferences', icon: Settings }
  ];

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency', currency: 'INR', minimumFractionDigits: 0
    }).format(amount);
  };

  const getAge = (dob?: string) => {
    if (!dob) return null;
    const today = new Date();
    const birth = new Date(dob);
    let age = today.getFullYear() - birth.getFullYear();
    if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const age = getAge(profile.dateOfBirth);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <p className="text-xs text-gray-500 font-medium">Back to directory</p>
              <h1 className="text-lg font-bold text-gray-900">{profile.clientName || 'Client Profile'}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportToExcel}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export
            </button>
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <Edit2 className="w-4 h-4" />
                Edit
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setIsEditing(false)} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">Cancel</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Profile Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 px-6 py-8">
            <div className="flex items-center gap-6">
              {/* Avatar */}
              <div className="relative flex-shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center overflow-hidden ring-4 ring-white/30">
                  {profile.profilePhotoUrl ? (
                    <img src={profile.profilePhotoUrl} alt={profile.clientName || ''} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-3xl font-bold text-white">
                      {(profile.clientName || '?')[0].toUpperCase()}
                    </span>
                  )}
                </div>
                {profile.isVip && (
                  <div className="absolute -top-2 -right-2 w-7 h-7 bg-yellow-400 rounded-full flex items-center justify-center shadow-lg border-2 border-white">
                    <Star className="w-3.5 h-3.5 text-yellow-900 fill-yellow-900" />
                  </div>
                )}
              </div>

              {/* Name & Quick Info */}
              <div className="flex-1 min-w-0 text-white">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-2xl font-bold truncate">{profile.clientName || 'Unknown'}</h2>
                  {profile.customerCode && (
                    <span className="bg-white/20 text-xs font-bold px-2.5 py-1 rounded-full tracking-wider">#{profile.customerCode}</span>
                  )}
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    profile.status === 'active' ? 'bg-green-400/20 text-green-100' :
                    profile.status === 'blocked' ? 'bg-red-400/20 text-red-100' :
                    'bg-gray-400/20 text-gray-200'
                  }`}>
                    {profile.status?.charAt(0).toUpperCase()}{profile.status?.slice(1)}
                  </span>
                </div>
                <div className="flex items-center gap-4 mt-2 text-white/80 text-sm flex-wrap">
                  <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{profile.clientPhone}</span>
                  {profile.clientEmail && <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{profile.clientEmail}</span>}
                  {profile.registrationSource && (
                    <span className="flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded-full text-xs">via {profile.registrationSource}</span>
                  )}
                </div>
                {/* Tags */}
                {(profile.tags || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {(profile.tags || []).map(tag => (
                      <span key={tag.tagId} className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/15 text-white/90">
                        {tag.tagName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-gray-100">
            {[
              { label: 'Visits', value: String(profile.totalVisits), color: 'text-indigo-600' },
              { label: 'Spent', value: formatCurrency(profile.totalSpent), color: 'text-emerald-600' },
              { label: 'Avg Ticket', value: formatCurrency(profile.avgTicket), color: 'text-blue-600' },
              { label: 'Points', value: String(profile.loyaltyPoints || 0), color: 'text-amber-600' },
              { label: 'Last Visit', value: formatDate(profile.lastVisitDate), color: 'text-gray-700' },
              {
                label: 'Days Since',
                value: profile.daysSinceLastVisit != null ? String(profile.daysSinceLastVisit) : '-',
                color: (profile.daysSinceLastVisit || 0) > 60 ? 'text-red-600' : (profile.daysSinceLastVisit || 0) > 30 ? 'text-amber-600' : 'text-green-600'
              },
            ].map((stat, i) => (
              <div key={i} className="px-4 py-4 text-center">
                <div className={`text-lg font-bold ${stat.color}`}>{stat.value}</div>
                <div className="text-xs text-gray-500 mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Personal Details & Info Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Personal Info */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">Personal Details</h3>
            <div className="space-y-3">
              {[
                { label: 'Gender', value: profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : '-' },
                { label: 'Date of Birth', value: profile.dateOfBirth ? `${formatDate(profile.dateOfBirth)}${age ? ` (${age} yrs)` : ''}` : '-' },
                { label: 'Category', value: profile.category ? profile.category.charAt(0).toUpperCase() + profile.category.slice(1) : '-' },
                { label: 'Place', value: profile.place || '-' },
                { label: 'Member Since', value: formatDate(profile.createdAt) },
              ].map((item, i) => (
                <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                  <span className="text-sm text-gray-500">{item.label}</span>
                  <span className="text-sm font-medium text-gray-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Registration & Referral */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">Registration</h3>
            <div className="space-y-3">
              {[
                { label: 'Source', value: profile.registrationSource || '-' },
                { label: 'Customer Code', value: profile.customerCode || '-' },
                { label: 'Referral Code', value: profile.referralCode || '-' },
                { label: 'Referred By', value: profile.referredBy || '-' },
                { label: 'First Visit', value: formatDate(profile.firstVisitDate) },
              ].map((item, i) => (
                <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                  <span className="text-sm text-gray-500">{item.label}</span>
                  <span className="text-sm font-medium text-gray-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Health & Preferences Quick View */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">Health & Preferences</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-start py-1.5 border-b border-gray-50">
                <span className="text-sm text-gray-500">Allergies</span>
                <span className={`text-sm font-medium text-right max-w-[60%] ${profile.allergies ? 'text-red-600' : 'text-gray-400'}`}>
                  {profile.allergies || 'None'}
                </span>
              </div>
              <div className="flex justify-between items-start py-1.5 border-b border-gray-50">
                <span className="text-sm text-gray-500">Sensitivities</span>
                <span className={`text-sm font-medium text-right max-w-[60%] ${profile.sensitivities ? 'text-orange-600' : 'text-gray-400'}`}>
                  {profile.sensitivities || 'None'}
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                <span className="text-sm text-gray-500">Preferred Staff</span>
                <span className="text-sm font-medium text-gray-900">{profile.preferredStaffName || '-'}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-gray-50">
                <span className="text-sm text-gray-500">Communication</span>
                <span className="text-sm font-medium text-gray-900 capitalize">{profile.preferredCommunication || '-'}</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-sm text-gray-500">VIP</span>
                <span className="text-sm font-medium text-gray-900">
                  {profile.isVip ? `Yes (since ${formatDate(profile.vipSince)})` : 'No'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-3.5 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className={`ml-1.5 px-2 py-0.5 rounded-full text-xs ${
                      activeTab === tab.id ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'history' && (
              <ClientServiceHistory history={history} clientPhone={profile.clientPhone} />
            )}
            {activeTab === 'notes' && (
              <ClientNotesSection notes={notes} onAdd={handleAddNote} onUpdate={handleUpdateNote} onDelete={handleDeleteNote} />
            )}
            {activeTab === 'photos' && (
              <ClientPhotoGallery photos={photos} onAdd={handleAddPhoto} onDelete={handleDeletePhoto} />
            )}
            {activeTab === 'rewards' && (
              <ClientRewardsTab clientPhone={profile.clientPhone} currentPoints={profile.loyaltyPoints || 0} lifetimePoints={profile.lifetimePoints || 0} />
            )}
            {activeTab === 'preferences' && (
              <ClientPreferencesPanel profile={profile} onUpdate={handleProfileUpdate} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientProfilePage;
