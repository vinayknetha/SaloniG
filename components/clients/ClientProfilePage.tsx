import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, User, Phone, Mail, Calendar, Star, AlertTriangle,
  Edit2, Save, X, Camera, Tag, Clock, DollarSign, Heart,
  MessageSquare, Image, History, Settings, Sparkles, Gift
} from 'lucide-react';
import { ClientProfile, ClientTag, ClientNote, ServicePhoto, ClientVisitHistory } from '../../types';
import ClientHeader from './ClientHeader';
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">Client Profile</h1>
              <p className="text-sm text-gray-500">{profile.clientPhone}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Client Header Card */}
        <ClientHeader
          profile={profile}
          availableTags={availableTags}
          isEditing={isEditing}
          onEdit={() => setIsEditing(true)}
          onSave={handleProfileUpdate}
          onCancel={() => setIsEditing(false)}
          onTagToggle={handleTagToggle}
        />

        {/* Tabs */}
        <div className="mt-6 bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className={`ml-1.5 px-2 py-0.5 rounded-full text-xs ${
                      activeTab === tab.id
                        ? 'bg-indigo-100 text-indigo-600'
                        : 'bg-gray-100 text-gray-600'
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
              <ClientServiceHistory
                history={history}
                clientPhone={profile.clientPhone}
              />
            )}
            {activeTab === 'notes' && (
              <ClientNotesSection
                notes={notes}
                onAdd={handleAddNote}
                onUpdate={handleUpdateNote}
                onDelete={handleDeleteNote}
              />
            )}
            {activeTab === 'photos' && (
              <ClientPhotoGallery
                photos={photos}
                onAdd={handleAddPhoto}
                onDelete={handleDeletePhoto}
              />
            )}
            {activeTab === 'rewards' && (
              <ClientRewardsTab
                clientPhone={profile.clientPhone}
                currentPoints={profile.loyaltyPoints || 0}
                lifetimePoints={profile.lifetimePoints || 0}
              />
            )}
            {activeTab === 'preferences' && (
              <ClientPreferencesPanel
                profile={profile}
                onUpdate={handleProfileUpdate}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientProfilePage;
