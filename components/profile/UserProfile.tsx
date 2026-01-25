import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, User, Loader2, Save, Camera, Lock, AlertTriangle } from 'lucide-react';
import { useToast } from '../../src/contexts';
import { Employee } from '../../types';

interface UserProfileProps {
  currentUser: Employee;
  onBack: () => void;
  onUpdateUser: (updates: Partial<Employee>) => void;
}

interface ProfileData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  employeeCode: string;
  role: string;
  storeName: string;
  photoUrl: string;
}

export const UserProfile: React.FC<UserProfileProps> = ({ currentUser, onBack, onUpdateUser }) => {
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Profile data
  const [profile, setProfile] = useState<ProfileData>({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    employeeCode: '',
    role: '',
    storeName: '',
    photoUrl: ''
  });
  const [originalProfile, setOriginalProfile] = useState<ProfileData | null>(null);

  // Photo upload
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const hasLoadedRef = useRef(false);

  // Load profile data (only once on mount)
  useEffect(() => {
    // Prevent re-loading if already loaded (avoids overwriting unsaved changes)
    if (hasLoadedRef.current) return;

    const loadProfile = async () => {
      setIsLoading(true);
      try {
        // Use userId if available (from login response), otherwise fall back to id
        const userIdForApi = (currentUser as any).userId || currentUser.id;
        console.log('[UserProfile] Loading profile for userId:', userIdForApi, 'currentUser:', {
          id: currentUser.id,
          staffId: (currentUser as any).staffId,
          userId: (currentUser as any).userId,
          name: currentUser.name,
          email: (currentUser as any).email
        });
        
        const profileRes = await fetch(`/api/profile?userId=${userIdForApi}`);

        console.log('[UserProfile] Profile API response status:', profileRes.status);
        
        if (profileRes.ok) {
          const data = await profileRes.json();
          console.log('[UserProfile] Profile API data:', data);
          const profileData: ProfileData = {
            firstName: data.data?.firstName || data.data?.displayName?.split(' ')[0] || currentUser.firstName || currentUser.name?.split(' ')[0] || '',
            lastName: data.data?.lastName || data.data?.displayName?.split(' ').slice(1).join(' ') || currentUser.lastName || currentUser.name?.split(' ').slice(1).join(' ') || '',
            phone: data.data?.phone || currentUser.phone || '',
            email: data.data?.email || currentUser.email || '',
            employeeCode: data.data?.employeeCode || currentUser.employeeCode || '',
            role: data.data?.role || currentUser.role || '',
            storeName: data.data?.storeName || currentUser.storeName || '',
            photoUrl: data.data?.photoUrl || currentUser.photoUrl || currentUser.avatar || ''
          };
          console.log('[UserProfile] Final profile data:', profileData);
          setProfile(profileData);
          setOriginalProfile(profileData);
        } else {
          const errorText = await profileRes.text();
          console.error('[UserProfile] Profile API error:', errorText);
          setLoadError('Unable to load profile data from server. Showing cached data.');
          // Fallback to currentUser data
          const profileData: ProfileData = {
            firstName: currentUser.firstName || currentUser.name?.split(' ')[0] || '',
            lastName: currentUser.lastName || currentUser.name?.split(' ').slice(1).join(' ') || '',
            phone: currentUser.phone || '',
            email: currentUser.email || '',
            employeeCode: currentUser.employeeCode || '',
            role: currentUser.role || '',
            storeName: currentUser.storeName || '',
            photoUrl: currentUser.photoUrl || currentUser.avatar || ''
          };
          console.log('[UserProfile] Fallback to currentUser data:', profileData);
          setProfile(profileData);
          setOriginalProfile(profileData);
        }
      } catch (error) {
        console.error('Failed to load profile:', error);
        setLoadError('Failed to connect to server. Please check your internet connection.');
        toast.error('Error', 'Failed to load profile data');
        // Fallback to currentUser data
        const profileData: ProfileData = {
          firstName: currentUser.firstName || currentUser.name?.split(' ')[0] || '',
          lastName: currentUser.lastName || currentUser.name?.split(' ').slice(1).join(' ') || '',
          phone: currentUser.phone || '',
          email: currentUser.email || '',
          employeeCode: currentUser.employeeCode || '',
          role: currentUser.role || '',
          storeName: currentUser.storeName || '',
          photoUrl: currentUser.photoUrl || currentUser.avatar || ''
        };
        setProfile(profileData);
        setOriginalProfile(profileData);
      } finally {
        setIsLoading(false);
        hasLoadedRef.current = true;
      }
    };

    loadProfile();
  }, [currentUser, toast]);

  // Check for changes
  useEffect(() => {
    if (originalProfile) {
      const changed =
        profile.firstName !== originalProfile.firstName ||
        profile.lastName !== originalProfile.lastName ||
        profile.phone !== originalProfile.phone ||
        profile.photoUrl !== originalProfile.photoUrl;
      console.log('Change detection:', {
        profilePhotoUrl: profile.photoUrl,
        originalPhotoUrl: originalProfile.photoUrl,
        changed
      });
      setHasChanges(changed);
    }
  }, [profile, originalProfile]);

  const handleProfileChange = (field: keyof ProfileData, value: string) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid File', 'Please upload an image file (JPEG, PNG, WebP, or GIF)');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File Too Large', 'Photo must be less than 5MB');
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);

      const response = await fetch('/api/upload/photo', {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        const uploadedUrl = data.data?.url || data.url;
        console.log('Photo uploaded, URL:', uploadedUrl);
        setProfile(prev => ({ ...prev, photoUrl: uploadedUrl }));
        setHasChanges(true); // Force enable save button after photo upload
        toast.success('Photo Uploaded', 'Your photo has been uploaded. Click Save to apply changes.');
      } else {
        const data = await response.json();
        toast.error('Upload Failed', data.message || 'Failed to upload photo');
      }
    } catch (error) {
      console.error('Photo upload failed:', error);
      toast.error('Upload Failed', 'Failed to upload photo');
    } finally {
      setIsUploadingPhoto(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveProfile = async () => {
    if (!hasChanges) return;

    setIsSaving(true);
    try {
      const userIdForApi = (currentUser as any).userId || currentUser.id;
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userIdForApi,
          firstName: profile.firstName,
          lastName: profile.lastName,
          phone: profile.phone,
          photoUrl: profile.photoUrl
        })
      });

      if (response.ok) {
        toast.success('Profile Updated', 'Your profile has been saved successfully');
        setOriginalProfile({ ...profile });
        setHasChanges(false);
        // Update the currentUser in parent
        onUpdateUser({
          firstName: profile.firstName,
          lastName: profile.lastName,
          phone: profile.phone,
          name: `${profile.firstName} ${profile.lastName}`.trim(),
          photoUrl: profile.photoUrl,
          avatar: profile.photoUrl
        });
      } else {
        const data = await response.json();
        toast.error('Error', data.message || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Failed to save profile:', error);
      toast.error('Error', 'Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  const getInitials = () => {
    const first = profile.firstName?.[0] || '';
    const last = profile.lastName?.[0] || '';
    return (first + last).toUpperCase() || currentUser.name?.[0]?.toUpperCase() || 'U';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Back</span>
        </button>
        <h1 className="text-xl font-black text-white">My Profile</h1>
        <div className="w-20" /> {/* Spacer for centering */}
      </div>

      {/* Error Banner */}
      {loadError && (
        <div className="mb-4 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-400">Unable to Load Data</p>
            <p className="text-xs text-slate-400 mt-1">{loadError}</p>
          </div>
        </div>
      )}

      {/* Profile Card */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-3xl overflow-hidden">
        {/* Profile Header */}
        <div className="p-6 border-b border-slate-700/50">
          <div className="flex items-center gap-4">
            {/* Profile Photo with Upload */}
            <div className="relative group">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto}
                className="relative w-16 h-16 rounded-2xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-800"
              >
                {profile.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={`${profile.firstName} ${profile.lastName}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-indigo-500/20 flex items-center justify-center">
                    <span className="text-2xl font-black text-indigo-400">{getInitials()}</span>
                  </div>
                )}
                {/* Camera overlay on hover */}
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  {isUploadingPhoto ? (
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  ) : (
                    <Camera className="w-6 h-6 text-white" />
                  )}
                </div>
              </button>
            </div>
            <div>
              <h2 className="text-xl font-black text-white">
                {profile.firstName} {profile.lastName}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm font-medium text-slate-400">{profile.role}</span>
                {profile.storeName && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="text-sm font-medium text-emerald-400">{profile.storeName}</span>
                  </>
                )}
              </div>
              {profile.email && (
                <p className="text-sm text-slate-500 mt-1">{profile.email}</p>
              )}
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className="p-6 border-b border-slate-700/50">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-4">
            Personal Information
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">First Name</label>
                <input
                  type="text"
                  value={profile.firstName}
                  onChange={(e) => handleProfileChange('firstName', e.target.value)}
                  className="w-full bg-slate-700/50 border border-slate-600/50 rounded-xl py-2.5 px-4 text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Last Name</label>
                <input
                  type="text"
                  value={profile.lastName}
                  onChange={(e) => handleProfileChange('lastName', e.target.value)}
                  className="w-full bg-slate-700/50 border border-slate-600/50 rounded-xl py-2.5 px-4 text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Phone</label>
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => handleProfileChange('phone', e.target.value)}
                placeholder="+91 9876543210"
                className="w-full bg-slate-700/50 border border-slate-600/50 rounded-xl py-2.5 px-4 text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Read-only fields */}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">
                Email <Lock className="w-3 h-3 inline-block text-slate-500 ml-1" />
              </label>
              <input
                type="text"
                value={profile.email}
                disabled
                className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-2.5 px-4 text-slate-400 cursor-not-allowed"
              />
            </div>

            {profile.employeeCode && (
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">
                  Employee Code <Lock className="w-3 h-3 inline-block text-slate-500 ml-1" />
                </label>
                <input
                  type="text"
                  value={profile.employeeCode}
                  disabled
                  className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-2.5 px-4 text-slate-400 cursor-not-allowed"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">
                  Role <Lock className="w-3 h-3 inline-block text-slate-500 ml-1" />
                </label>
                <input
                  type="text"
                  value={profile.role}
                  disabled
                  className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-2.5 px-4 text-slate-400 cursor-not-allowed"
                />
              </div>
              {profile.storeName && (
                <div>
                  <label className="block text-sm font-medium text-slate-400 mb-2">
                    Store <Lock className="w-3 h-3 inline-block text-slate-500 ml-1" />
                  </label>
                  <input
                    type="text"
                    value={profile.storeName}
                    disabled
                    className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl py-2.5 px-4 text-slate-400 cursor-not-allowed"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="p-6">
          <button
            onClick={handleSaveProfile}
            disabled={!hasChanges || isSaving}
            className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm transition-colors ${
              hasChanges
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                : 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
