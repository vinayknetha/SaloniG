import React, { useState, useEffect, useMemo, lazy, Suspense, useRef } from 'react';
import { Store } from '../types';
import { MapPin, Phone, Clock, Navigation, Search, ChevronRight, Scissors, Star, LogIn, Loader2, X, List, Map as MapIcon, Lightbulb, LightbulbOff, ClipboardList, Zap, Building2, ChevronDown, Menu, Users, Calendar, CheckCircle, Quote, TrendingUp, Shield, Award, Sparkles, Heart, Mail, ExternalLink } from 'lucide-react';

// Lazy load the map component to reduce initial bundle size
const StoreMap = lazy(() => import('./StoreMap'));

interface PublicLandingPageProps {
  onLogin: () => void;
  onRegister: () => void;
  onSelectStore: (store: Store) => void;
  onViewServices?: (store: Store) => void;
  onViewStore?: (store: Store) => void;
  onFeatures?: () => void;
  onPricing?: () => void;
}

interface DayOperatingHours {
  open?: string;
  close?: string;
  openTime?: string;
  closeTime?: string;
  isOpen?: boolean;
}

interface DisplayStore extends Store {
  _dist?: number;
  isOpen?: boolean;
  operatingHours?: Record<string, DayOperatingHours>;
}

// Calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Check if store is currently open based on operating hours
const isStoreOpen = (store: Store): boolean => {
  if (!store.openingTime || !store.closingTime) return true; // Assume open if no hours set

  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  const [openHour, openMin] = store.openingTime.split(':').map(Number);
  const [closeHour, closeMin] = store.closingTime.split(':').map(Number);

  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;

  return currentTime >= openTime && currentTime < closeTime;
};

// Format time for display (e.g., "09:00" -> "9:00 AM")
const formatTime = (time?: string): string => {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

// Days of the week
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_LABELS: Record<string, string> = {
  sunday: 'Sun', monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed',
  thursday: 'Thu', friday: 'Fri', saturday: 'Sat'
};

// Get today's day name
const getTodayDayName = (): string => {
  return DAYS[new Date().getDay()];
};

// Get store hours for a specific day
interface DayHours {
  open: string;
  close: string;
  isOpen: boolean;
}

const getStoreHoursForDay = (store: any, day: string): DayHours | null => {
  const hours = store.operatingHours?.[day];
  if (!hours) return null;
  // Map openTime/closeTime to open/close for consistency
  return {
    open: hours.openTime || hours.open,
    close: hours.closeTime || hours.close,
    isOpen: hours.isOpen
  };
};

// Check if store is open now based on per-day hours
const isStoreOpenNow = (store: any): boolean => {
  const today = getTodayDayName();
  const todayHours = getStoreHoursForDay(store, today);

  if (!todayHours || !todayHours.isOpen) return false;

  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();

  const [openHour, openMin] = todayHours.open.split(':').map(Number);
  const [closeHour, closeMin] = todayHours.close.split(':').map(Number);

  const openTime = openHour * 60 + openMin;
  const closeTime = closeHour * 60 + closeMin;

  return currentTime >= openTime && currentTime < closeTime;
};

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({ onLogin, onRegister, onSelectStore, onViewServices, onViewStore, onFeatures, onPricing }) => {
  const [stores, setStores] = useState<DisplayStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationLoading, setLocationLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [activeNav, setActiveNav] = useState<string | null>(null);
  const [expandedHours, setExpandedHours] = useState<Set<string>>(new Set());
  const [busyness, setBusyness] = useState<Record<string, any>>({});
  const [sortMode, setSortMode] = useState<'distance' | 'availability' | 'offers'>('distance');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userCity, setUserCity] = useState<string | null>(null);
  const [userPincode, setUserPincode] = useState<string | null>(null);
  const [hasNearbySalons, setHasNearbySalons] = useState(true);
  const megaMenuRef = useRef<HTMLDivElement>(null);

  // Close mega menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (megaMenuRef.current && !megaMenuRef.current.contains(e.target as Node)) {
        setActiveNav(null);
      }
    };
    if (activeNav) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeNav]);

  // Theme state (synced with localStorage)
  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    const saved = localStorage.getItem('salonmate-theme');
    return saved !== 'light';
  });

  // Apply theme to document
  useEffect(() => {
    localStorage.setItem('salonmate-theme', isDarkTheme ? 'dark' : 'light');
    if (isDarkTheme) {
      document.documentElement.classList.remove('light-theme');
    } else {
      document.documentElement.classList.add('light-theme');
    }
  }, [isDarkTheme]);

  // Theme-aware class helper
  const t = {
    // Backgrounds
    pageBg: isDarkTheme ? 'bg-slate-950' : 'bg-gray-50',
    headerBg: isDarkTheme ? 'bg-slate-950/80' : 'bg-white/80',
    cardBg: isDarkTheme ? 'bg-slate-900' : 'bg-white',
    cardBgSub: isDarkTheme ? 'bg-slate-800/60' : 'bg-gray-100',
    inputBg: isDarkTheme ? 'bg-slate-900/80' : 'bg-white',
    btnSecBg: isDarkTheme ? 'bg-slate-800' : 'bg-gray-100',
    btnSecHoverBg: isDarkTheme ? 'hover:bg-slate-700' : 'hover:bg-gray-200',
    toggleBg: isDarkTheme ? 'bg-slate-800' : 'bg-gray-200',
    skeletonBg: isDarkTheme ? 'bg-slate-800' : 'bg-gray-200',
    megaBg: isDarkTheme ? 'bg-slate-900' : 'bg-white',
    footerBg: isDarkTheme ? 'bg-slate-900/80' : 'bg-gray-100',
    sectionBg: isDarkTheme ? 'bg-slate-900/50' : 'bg-gray-100/80',
    heroBg: isDarkTheme ? 'bg-slate-950' : 'bg-gray-50',
    // Borders
    border: isDarkTheme ? 'border-slate-800' : 'border-gray-200',
    borderSub: isDarkTheme ? 'border-slate-700' : 'border-gray-300',
    borderSubLight: isDarkTheme ? 'border-slate-700/50' : 'border-gray-200',
    // Text
    textPrimary: isDarkTheme ? 'text-white' : 'text-gray-900',
    textSecondary: isDarkTheme ? 'text-slate-300' : 'text-gray-600',
    textMuted: isDarkTheme ? 'text-slate-400' : 'text-gray-500',
    textDim: isDarkTheme ? 'text-slate-500' : 'text-gray-400',
    textDimmer: isDarkTheme ? 'text-slate-600' : 'text-gray-300',
    placeholder: isDarkTheme ? 'placeholder-slate-500' : 'placeholder-gray-400',
    // Misc
    focusBorder: isDarkTheme ? 'focus:border-indigo-500' : 'focus:border-indigo-500',
    shadow: isDarkTheme ? 'shadow-black/50' : 'shadow-gray-300/50',
    hoverText: isDarkTheme ? 'hover:text-white' : 'hover:text-gray-900',
  };

  // Fetch all stores from API
  useEffect(() => {
    const fetchStores = async () => {
      try {
        const response = await fetch('/api/stores?isActive=true&limit=100');
        const result = await response.json();
        const storeData = result.data || result || [];

        // Add isOpen status: prefer operational_status from DB, fallback to time-based check
        const storesWithStatus = storeData.map((store: any) => ({
          ...store,
          isOpen: store.operationalStatus === 'open' ? true : store.operationalStatus === 'closed' ? false : isStoreOpen(store)
        }));

        setStores(storesWithStatus);
      } catch (error) {
        console.error('Failed to fetch stores:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStores();
  }, []);

  // Fetch live busyness for all stores, refresh every 60s
  useEffect(() => {
    if (stores.length === 0) return;
    const fetchBusyness = () => {
      const ids = stores.map(s => s.storeId || s.id).filter(Boolean).join(',');
      if (!ids) return;
      fetch(`/api/store-busyness/batch?storeIds=${ids}`)
        .then(r => r.ok ? r.json() : {})
        .then(data => setBusyness(data))
        .catch(() => {});
    };
    fetchBusyness();
    const interval = setInterval(fetchBusyness, 60000);
    return () => clearInterval(interval);
  }, [stores]);

  // Get user's geolocation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setUserLocation({ lat, lng });
          setLocationLoading(false);

          // Reverse geocode to get city and pincode
          fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`, {
            headers: { 'Accept-Language': 'en' }
          })
            .then(r => r.json())
            .then(data => {
              const addr = data.address || {};
              const city = addr.city || addr.town || addr.village || addr.suburb || addr.county || null;
              const pincode = addr.postcode || null;
              if (city) setUserCity(city);
              if (pincode) setUserPincode(pincode);
            })
            .catch(() => {}); // Silently fail — city display is optional
        },
        (error) => {
          console.error('Location error:', error);
          setLocationError('Unable to get your location. Showing all stores.');
          setLocationLoading(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    } else {
      setLocationError('Geolocation is not supported by your browser.');
      setLocationLoading(false);
    }
  }, []);

  // Sort stores by distance when user location is available
  useEffect(() => {
    if (userLocation && stores.length > 0) {
      const storesWithDistance = stores.map((store) => {
        // Use real coordinates from database if available
        if (store.latitude && store.longitude) {
          const distance = calculateDistance(
            userLocation.lat,
            userLocation.lng,
            Number(store.latitude),
            Number(store.longitude)
          );
          return { ...store, _dist: distance };
        }
        // If no coordinates, put at end of list with undefined distance
        return { ...store, _dist: undefined };
      });

      // Sort by distance (stores without coordinates go to end)
      storesWithDistance.sort((a, b) => {
        if (a._dist === undefined && b._dist === undefined) return 0;
        if (a._dist === undefined) return 1;
        if (b._dist === undefined) return -1;
        return a._dist - b._dist;
      });
      setStores(storesWithDistance);

      // Check if any store is within 50km
      const nearby = storesWithDistance.some(s => s._dist !== undefined && s._dist < 50);
      setHasNearbySalons(nearby);
    }
  }, [userLocation, stores.length]);

  // Filter and sort stores
  const filteredStores = useMemo(() => {
    let filtered = stores.filter(store =>
      store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.address.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (sortMode === 'distance') {
      // Already sorted by distance from geolocation effect
      return filtered;
    }

    if (sortMode === 'availability') {
      const statusOrder: Record<string, number> = { no_wait: 0, available: 1, medium: 2, busy: 3, closed: 4 };
      return [...filtered].sort((a, b) => {
        const ba = busyness[a.storeId || a.id];
        const bb = busyness[b.storeId || b.id];
        const oa = ba ? (statusOrder[ba.status] ?? 5) : 5;
        const ob = bb ? (statusOrder[bb.status] ?? 5) : 5;
        if (oa !== ob) return oa - ob;
        return (ba?.waitMinutes || 0) - (bb?.waitMinutes || 0);
      });
    }

    if (sortMode === 'offers') {
      return [...filtered].sort((a, b) => {
        const oa = busyness[a.storeId || a.id]?.offerCount || 0;
        const ob = busyness[b.storeId || b.id]?.offerCount || 0;
        return ob - oa; // Most offers first
      });
    }

    return filtered;
  }, [stores, searchQuery, sortMode, busyness]);

  return (
    <div className={`min-h-screen ${t.pageBg}`}>
      {/* Header with Login */}
      <header className={`sticky top-0 z-50 ${t.headerBg} backdrop-blur-xl border-b ${t.border}`}>
        <nav className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between" aria-label="Main navigation">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Scissors className="text-white w-5 h-5" />
            </div>
            <span className={`text-xl font-black tracking-tighter ${t.textPrimary}`}>SalonMate</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              onClick={() => setIsDarkTheme(!isDarkTheme)}
              className={`p-2 rounded-xl ${t.toggleBg} border ${t.borderSub} ${t.textMuted} hover:text-yellow-400 ${t.btnSecHoverBg} transition-all`}
              title={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkTheme ? <Lightbulb className="w-4 h-4" /> : <LightbulbOff className="w-4 h-4" />}
            </button>

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`sm:hidden p-2 rounded-xl ${t.toggleBg} border ${t.borderSub} ${t.textMuted} ${t.hoverText} ${t.btnSecHoverBg} transition-all`}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Mega Menu Nav Tabs */}
            <div className="relative" ref={megaMenuRef}>
              <div className="flex items-center gap-1">
                {[
                  { id: 'product', label: 'Product' },
                  { id: 'businesses', label: 'Businesses' },
                  { id: 'resources', label: 'Resources' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveNav(activeNav === tab.id ? null : tab.id)}
                    className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-sm transition-all ${
                      activeNav === tab.id
                        ? 'bg-indigo-600 text-white'
                        : `${t.textSecondary} ${t.hoverText} hover:bg-opacity-10 hover:bg-indigo-500`
                    }`}
                  >
                    {tab.label}
                    <ChevronDown className={`w-3 h-3 transition-transform ${activeNav === tab.id ? 'rotate-180' : ''}`} />
                  </button>
                ))}
              </div>

              {/* Mega Menu Panels */}
              {activeNav && (
                <div className={`absolute top-full mt-2 left-1/2 -translate-x-1/2 w-[700px] ${t.megaBg} border ${t.borderSub} rounded-2xl shadow-2xl ${t.shadow} z-50 overflow-hidden`}>
                  {activeNav === 'product' && (
                    <div className="p-6">
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Platform</p>
                          <div className="space-y-1">
                            {[
                              { name: 'All Features', desc: 'Everything SalonMate offers', icon: '⚡' },
                              { name: 'Online Booking', desc: 'Let clients book 24/7', icon: '📅' },
                              { name: 'POS & Payments', desc: 'Seamless checkout experience', icon: '💳' },
                              { name: 'Client Management', desc: 'Profiles, notes & history', icon: '👥' },
                              { name: 'Staff Management', desc: 'Scheduling & performance', icon: '👤' },
                            ].map(item => (
                              <button
                                key={item.name}
                                onClick={() => { setActiveNav(null); onFeatures?.(); }}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 transition-colors group text-left"
                              >
                                <span className="text-lg">{item.icon}</span>
                                <div>
                                  <p className={`text-sm font-semibold ${t.textPrimary}`}>{item.name}</p>
                                  <p className="text-xs text-slate-500">{item.desc}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Growth Tools</p>
                          <div className="space-y-1">
                            {[
                              { name: 'Marketing & Campaigns', desc: 'Grow your client base', icon: '📣' },
                              { name: 'Memberships & Packages', desc: 'Recurring revenue', icon: '🎁' },
                              { name: 'Reporting & Analytics', desc: 'Data-driven decisions', icon: '📊' },
                              { name: 'Multi-Location', desc: 'Scale your business', icon: '🏢' },
                              { name: 'Inventory', desc: 'Track products & retail', icon: '📦' },
                            ].map(item => (
                              <button
                                key={item.name}
                                onClick={() => { setActiveNav(null); onFeatures?.(); }}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 transition-colors group text-left"
                              >
                                <span className="text-lg">{item.icon}</span>
                                <div>
                                  <p className={`text-sm font-semibold ${t.textPrimary}`}>{item.name}</p>
                                  <p className="text-xs text-slate-500">{item.desc}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 pt-4 border-t border-slate-800">
                        <button
                          onClick={() => { setActiveNav(null); onPricing?.(); }}
                          className="flex items-center gap-2 text-indigo-400 hover:text-indigo-300 text-sm font-bold transition-colors"
                        >
                          View Pricing <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {activeNav === 'businesses' && (
                    <div className="p-6">
                      <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">Solutions for…</p>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { name: 'Hair Salons', icon: '💇' },
                          { name: 'Med Spas', icon: '🏥' },
                          { name: 'IV Therapy', icon: '💉' },
                          { name: 'Skincare Studios', icon: '✨' },
                          { name: 'Beauty Studios', icon: '💄' },
                          { name: 'Massage Studios', icon: '💆' },
                          { name: 'Hair Removal', icon: '🪒' },
                          { name: 'Tattoo & Piercing', icon: '🎨' },
                          { name: 'Nail Salons', icon: '💅' },
                          { name: 'Barbershops', icon: '✂️' },
                          { name: 'Wellness Centers', icon: '🧘' },
                          { name: 'Spas', icon: '🧖' },
                        ].map(biz => (
                          <button
                            key={biz.name}
                            onClick={() => { setActiveNav(null); onRegister?.(); }}
                            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 transition-colors group text-left"
                          >
                            <span className="text-lg">{biz.icon}</span>
                            <span className="text-sm font-medium text-slate-300 group-hover:text-white">{biz.name}</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-4 pt-4 border-t border-slate-800">
                        <button
                          onClick={() => { setActiveNav(null); onRegister?.(); }}
                          className="flex items-center gap-2 text-indigo-400 hover:text-indigo-300 text-sm font-bold transition-colors"
                        >
                          Start Your Free Trial <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {activeNav === 'resources' && (
                    <div className="p-6">
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Learn</p>
                          <div className="space-y-1">
                            {[
                              { name: 'Blog', desc: 'Tips & industry insights', icon: '📝' },
                              { name: 'Help Center', desc: 'Guides & documentation', icon: '📖' },
                              { name: 'Webinars', desc: 'Live demos & training', icon: '🎥' },
                              { name: 'Success Stories', desc: 'How salons grow with us', icon: '🌟' },
                            ].map(item => (
                              <button
                                key={item.name}
                                onClick={() => setActiveNav(null)}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 transition-colors group text-left"
                              >
                                <span className="text-lg">{item.icon}</span>
                                <div>
                                  <p className={`text-sm font-semibold ${t.textPrimary}`}>{item.name}</p>
                                  <p className="text-xs text-slate-500">{item.desc}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">Company</p>
                          <div className="space-y-1">
                            {[
                              { name: 'About Us', desc: 'Our mission & team', icon: '💜' },
                              { name: 'Contact', desc: 'Get in touch', icon: '📧' },
                              { name: 'Careers', desc: 'Join our team', icon: '🚀' },
                              { name: 'Partners', desc: 'Integration partners', icon: '🤝' },
                            ].map(item => (
                              <button
                                key={item.name}
                                onClick={() => setActiveNav(null)}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-500/10 transition-colors group text-left"
                              >
                                <span className="text-lg">{item.icon}</span>
                                <div>
                                  <p className={`text-sm font-semibold ${t.textPrimary}`}>{item.name}</p>
                                  <p className="text-xs text-slate-500">{item.desc}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={onPricing}
              className={`hidden sm:flex items-center gap-2 ${t.textSecondary} ${t.hoverText} px-3 py-2 rounded-xl font-bold text-sm transition-all hover:bg-indigo-500/10`}
            >
              Pricing
            </button>

            <button
              onClick={onRegister}
              className="hidden sm:flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-bold text-sm border border-indigo-500 transition-all shadow-lg shadow-indigo-600/20"
            >
              <span>Register Salon</span>
            </button>
            <button
              onClick={onLogin}
              className={`flex items-center gap-2 ${t.btnSecBg} ${t.btnSecHoverBg} ${t.textPrimary} px-4 py-2 rounded-xl font-bold text-sm border ${t.borderSub} transition-all hover:border-indigo-500`}
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </button>
          </div>
        </nav>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className={`sm:hidden border-t ${t.border} ${t.headerBg} backdrop-blur-xl`}>
            <div className="max-w-6xl mx-auto px-4 py-4 space-y-2">
              <button onClick={() => { setMobileMenuOpen(false); onFeatures?.(); }} className={`w-full text-left px-4 py-3 rounded-xl ${t.textSecondary} hover:bg-indigo-500/10 ${t.hoverText} font-medium transition-colors`}>Features</button>
              <button onClick={() => { setMobileMenuOpen(false); onPricing?.(); }} className={`w-full text-left px-4 py-3 rounded-xl ${t.textSecondary} hover:bg-indigo-500/10 ${t.hoverText} font-medium transition-colors`}>Pricing</button>
              <button onClick={() => { setMobileMenuOpen(false); onRegister(); }} className={`w-full text-left px-4 py-3 rounded-xl ${t.textSecondary} hover:bg-indigo-500/10 ${t.hoverText} font-medium transition-colors`}>Register Salon</button>
              <button onClick={() => { setMobileMenuOpen(false); onLogin(); }} className={`w-full text-left px-4 py-3 rounded-xl ${t.textSecondary} hover:bg-indigo-500/10 ${t.hoverText} font-medium transition-colors flex items-center gap-2`}><LogIn className="w-4 h-4" /> Login</button>
            </div>
          </div>
        )}
      </header>

      <main>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className={`absolute inset-0 ${t.pageBg}`} />

        <div className="relative max-w-6xl mx-auto px-4 py-16 sm:py-24">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-4 py-1.5 mb-6">
              <Star className="w-4 h-4 text-indigo-400 fill-indigo-400" />
              <span className="text-sm font-bold text-indigo-300">Premium Grooming Services</span>
            </div>

            <h1 className={`text-4xl sm:text-5xl lg:text-6xl font-black ${t.textPrimary} mb-4 leading-tight`}>
              Find Your Perfect
              <span className="block text-indigo-400">
                Salon Near You
              </span>
            </h1>

            <p className={`${t.textMuted} text-lg sm:text-xl mb-8 max-w-xl mx-auto`}>
              Discover top-rated salons and barber shops. Book your appointment in seconds.
            </p>

            {/* Search Bar with Location Tag */}
            <div className={`relative max-w-xl mx-auto ${t.inputBg} backdrop-blur border ${t.borderSub} rounded-2xl focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all`}>
              <div className="flex items-center gap-2 px-4 py-3">
                <Search className={`w-5 h-5 shrink-0 ${t.textDim}`} />

                {/* Location pill */}
                {userCity && !searchQuery && (
                  <span className="inline-flex items-center gap-1.5 bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 rounded-full px-3 py-1 text-sm font-semibold shrink-0">
                    <MapPin className="w-3.5 h-3.5" />
                    {userCity}{userPincode ? `, ${userPincode}` : ''}
                    <button
                      onClick={() => { setUserCity(null); setUserPincode(null); setUserLocation(null); setHasNearbySalons(true); }}
                      className="ml-0.5 hover:text-indigo-200 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}

                {/* Loading indicator inside search */}
                {locationLoading && !userCity && (
                  <span className="inline-flex items-center gap-1.5 text-sm shrink-0">
                    <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                    <span className={t.textDim}>Detecting...</span>
                  </span>
                )}

                <input
                  type="text"
                  placeholder={userCity ? 'Search salons...' : 'Search by salon name or location...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`flex-1 min-w-0 bg-transparent ${t.textPrimary} ${t.placeholder} focus:outline-none text-lg`}
                />

                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className={`shrink-0 ${t.textDim} ${t.hoverText} transition-colors`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            {/* Location Status — subtle hint below search */}
            {!locationLoading && (
              <div className="mt-3 flex items-center justify-center gap-2 text-sm">
                {userLocation && userCity ? (
                  <span className={t.textDim}>
                    {hasNearbySalons ? `Showing salons near ${userCity}` : `No nearby salons — showing all locations`}
                  </span>
                ) : locationError ? (
                  <>
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-400 text-xs">{locationError}</span>
                  </>
                ) : !userLocation && !locationLoading ? (
                  <span className={`text-xs ${t.textDim}`}>Enable location for nearby results</span>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Trust Signals / Stats Bar */}
      <section className={`border-y ${t.border} ${t.sectionBg}`}>
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
            {[
              { value: '10,000+', label: 'Appointments Booked', icon: <Calendar className="w-5 h-5 text-indigo-400" /> },
              { value: '500+', label: 'Verified Salons', icon: <Shield className="w-5 h-5 text-emerald-400" /> },
              { value: '4.8/5', label: 'Average Rating', icon: <Star className="w-5 h-5 text-amber-400 fill-amber-400" /> },
              { value: '50,000+', label: 'Happy Clients', icon: <Heart className="w-5 h-5 text-rose-400" /> },
            ].map(stat => (
              <div key={stat.label} className="flex flex-col items-center gap-2">
                {stat.icon}
                <span className={`text-2xl sm:text-3xl font-black ${t.textPrimary}`}>{stat.value}</span>
                <span className={`text-xs sm:text-sm ${t.textMuted} font-medium`}>{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-6xl mx-auto px-4 py-12 sm:py-16">
        <div className="text-center mb-10">
          <h2 className={`text-2xl sm:text-3xl font-black ${t.textPrimary} mb-3`}>How It Works</h2>
          <p className={`${t.textMuted} max-w-lg mx-auto`}>Book your perfect salon appointment in three simple steps</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-6 sm:gap-8">
          {[
            { step: '1', title: 'Search & Discover', desc: 'Find top-rated salons near you with real-time availability and reviews.', icon: <Search className="w-6 h-6 text-indigo-400" />, color: 'indigo' },
            { step: '2', title: 'Book Instantly', desc: 'Choose your service, pick a time slot, and confirm your appointment in seconds.', icon: <Calendar className="w-6 h-6 text-emerald-400" />, color: 'emerald' },
            { step: '3', title: 'Visit & Enjoy', desc: 'Show up at your scheduled time. No waiting, no hassle, just great service.', icon: <CheckCircle className="w-6 h-6 text-amber-400" />, color: 'amber' },
          ].map(item => (
            <div key={item.step} className={`relative ${t.cardBg} border ${t.border} rounded-2xl p-6 text-center hover:border-indigo-500/30 transition-colors`}>
              <div className={`w-12 h-12 rounded-xl bg-${item.color}-500/10 border border-${item.color}-500/20 flex items-center justify-center mx-auto mb-4`}>
                {item.icon}
              </div>
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">{item.step}</div>
              <h3 className={`text-lg font-bold ${t.textPrimary} mb-2`}>{item.title}</h3>
              <p className={`text-sm ${t.textMuted}`}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Services */}
      <section className="max-w-6xl mx-auto px-4 pb-12">
        <div className="text-center mb-8">
          <h2 className={`text-2xl sm:text-3xl font-black ${t.textPrimary} mb-3`}>Popular Services</h2>
          <p className={t.textMuted}>Quick-book the most popular grooming services</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { name: 'Haircut', icon: '✂️' },
            { name: 'Beard Trim', icon: '🧔' },
            { name: 'Facial', icon: '✨' },
            { name: 'Hair Color', icon: '🎨' },
            { name: 'Massage', icon: '💆' },
            { name: 'Manicure', icon: '💅' },
          ].map(svc => (
            <button key={svc.name} className={`${t.cardBg} border ${t.border} rounded-xl p-4 text-center hover:border-indigo-500/50 transition-all group`}>
              <span className="text-2xl block mb-2">{svc.icon}</span>
              <span className={`text-sm font-bold ${t.textSecondary} group-hover:text-indigo-500 transition-colors`}>{svc.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Store List Section */}
      <section className="max-w-6xl mx-auto px-4 py-8 pb-20">
        {/* Section Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className={`text-2xl font-bold ${t.textPrimary}`}>
              {searchQuery ? 'Search Results' : hasNearbySalons && userCity ? `Salons in ${userCity}` : hasNearbySalons ? 'Nearby Salons' : 'All Salons'}
            </h2>
            <p className="text-slate-500 text-sm mt-1">
              {filteredStores.length} salon{filteredStores.length !== 1 ? 's' : ''} found
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* View Toggle */}
            <div className={`flex ${t.toggleBg} rounded-xl p-1 border ${t.borderSub}`}>
              <button
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  viewMode === 'list'
                    ? 'bg-indigo-600 text-white'
                    : `${t.textMuted} ${t.hoverText}`
                }`}
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                onClick={() => setViewMode('map')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  viewMode === 'map'
                    ? 'bg-indigo-600 text-white'
                    : `${t.textMuted} ${t.hoverText}`
                }`}
              >
                <MapIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Map</span>
              </button>
            </div>

            {/* Sort options */}
            {viewMode === 'list' && (
              <div className={`flex ${t.toggleBg} rounded-xl p-1 border ${t.borderSub}`}>
                {([
                  { key: 'distance' as const, icon: <Navigation className="w-4 h-4" />, label: 'Nearest' },
                  { key: 'availability' as const, icon: <Zap className="w-4 h-4" />, label: 'Available' },
                  { key: 'offers' as const, icon: <Star className="w-4 h-4" />, label: 'Offers' },
                ]).map(opt => (
                  <button key={opt.key} onClick={() => setSortMode(opt.key)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      sortMode === opt.key ? 'bg-indigo-600 text-white' : `${t.textMuted} ${t.hoverText}`
                    }`}>
                    {opt.icon}
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Loading State - Skeleton Cards */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className={`${t.cardBg} border ${t.border} rounded-2xl p-5 animate-pulse`}>
                <div className="flex justify-between mb-3">
                  <div className="flex-1">
                    <div className="h-5 bg-slate-800 rounded-lg w-3/4 mb-2" />
                    <div className="h-3 bg-slate-800 rounded-lg w-full" />
                  </div>
                  <div className="ml-3 w-12">
                    <div className="h-3 bg-slate-800 rounded w-full mb-1" />
                    <div className="h-5 bg-slate-800 rounded w-full" />
                  </div>
                </div>
                <div className="h-3 bg-slate-800 rounded-lg w-1/2 mb-4" />
                <div className="h-16 bg-slate-800/60 rounded-xl mb-4" />
                <div className="flex gap-3">
                  <div className="h-10 bg-slate-800 rounded-xl flex-1" />
                  <div className="h-10 bg-slate-800 rounded-xl flex-[2]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredStores.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <Scissors className="w-8 h-8 text-slate-600" />
            </div>
            <h3 className={`text-xl font-bold ${t.textPrimary} mb-2`}>No salons found</h3>
            <p className="text-slate-500">
              {searchQuery ? 'Try a different search term.' : 'No salons available at the moment.'}
            </p>
          </div>
        ) : viewMode === 'map' ? (
          /* Map View */
          <div className="h-[500px] sm:h-[600px] lg:h-[700px]">
            <Suspense fallback={
              <div className="h-full flex items-center justify-center bg-slate-900 rounded-2xl border border-slate-700">
                <div className="text-center">
                  <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mx-auto mb-4" />
                  <p className="text-slate-400">Loading map...</p>
                </div>
              </div>
            }>
              <StoreMap
                stores={filteredStores}
                userLocation={userLocation}
                onSelectStore={onSelectStore}
              />
            </Suspense>
          </div>
        ) : (
          /* List View */
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStores.map((store) => (
              <div
                key={store.id}
                className={`${t.cardBg} border ${t.border} rounded-2xl overflow-hidden hover:border-indigo-500/50 transition-all group shadow-xl hover:shadow-indigo-500/10`}
              >
                {/* Store Header */}
                <div className="px-5 pt-5">
                  {/* Top badge row: status, distance, rating */}
                  <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                    {(() => {
                      const isOpen = (store as any).operationalStatus === 'open' ? true : (store as any).operationalStatus === 'closed' ? false : (store.operatingHours ? isStoreOpenNow(store) : store.isOpen);
                      return isOpen ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/15 text-green-400 border border-green-500/25">
                          <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" /> Open
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">Closed</span>
                      );
                    })()}
                    {store._dist !== undefined && (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${t.btnSecBg} border ${t.borderSub} ${t.textMuted}`}>
                        <Navigation className="w-3 h-3" />
                        {store._dist < 1 ? `${(store._dist * 1000).toFixed(0)}m` : `${store._dist.toFixed(1)}km`}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 ml-auto">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span className="text-[10px] font-bold text-amber-400">{(store as any).rating || '4.5'}</span>
                    </span>
                  </div>

                  {/* Store name — full width */}
                  <h3 className={`text-lg font-bold ${t.textPrimary} group-hover:text-indigo-400 transition-colors mb-1.5`}>
                    {store.name}
                  </h3>

                  {/* Address — full width, no truncation */}
                  <p className={`${t.textDim} text-sm flex items-start gap-1.5 mb-3`}>
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{store.address}</span>
                  </p>

                  {/* Store Info */}
                  <div className="space-y-2 mb-2">
                    {/* Phone */}
                    {store.phone && (
                      <a
                        href={`tel:${store.phone}`}
                        className="flex items-center gap-2 text-sm text-slate-400 hover:text-indigo-400 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {store.phone}
                      </a>
                    )}

                    {/* Operating Hours & Status */}
                    <div className="space-y-3">
                      {/* Today's hours with smart status */}
                      {/* Store hours + status + busyness — unified collapsible */}
                      {(() => {
                        const today = getTodayDayName();
                        const todayHours = getStoreHoursForDay(store, today);
                        const isCurrentlyOpen = (store as any).operationalStatus === 'open' ? true : (store as any).operationalStatus === 'closed' ? false : (store.operatingHours ? isStoreOpenNow(store) : store.isOpen);
                        const hasValidHours = (todayHours?.open || store.openingTime) ? true : false;
                        const isOpenToday = hasValidHours && (todayHours?.isOpen !== false);
                        const isExpanded = expandedHours.has(store.id);
                        const b = busyness[store.storeId || store.id];

                        const now = new Date();
                        const currentMinutes = now.getHours() * 60 + now.getMinutes();
                        let openMinutes = 0, closeMinutes = 0;
                        if (todayHours?.open && todayHours?.close) {
                          const [oh, om] = todayHours.open.split(':').map(Number);
                          const [ch, cm] = todayHours.close.split(':').map(Number);
                          openMinutes = oh * 60 + om; closeMinutes = ch * 60 + cm;
                        } else if (store.openingTime && store.closingTime) {
                          const [oh, om] = store.openingTime.split(':').map(Number);
                          const [ch, cm] = store.closingTime.split(':').map(Number);
                          openMinutes = oh * 60 + om; closeMinutes = ch * 60 + cm;
                        }

                        const todayIdx = new Date().getDay();
                        const rotatedDays = store.operatingHours ? [...DAYS.slice(todayIdx), ...DAYS.slice(0, todayIdx)] : [];

                        return (
                          <div className={`${t.cardBgSub} rounded-xl border ${t.borderSubLight} overflow-hidden`}>
                            {/* Header row — clickable to expand weekly hours */}
                            <button
                              onClick={() => setExpandedHours(prev => { const next = new Set(prev); if (next.has(store.id)) next.delete(store.id); else next.add(store.id); return next; })}
                              className={`w-full px-3 py-2.5 flex items-center gap-1.5 ${isDarkTheme ? 'hover:bg-slate-800/80' : 'hover:bg-gray-200/80'} transition-colors`}
                            >
                              <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                              <span className={`text-[11px] ${t.textPrimary} font-semibold whitespace-nowrap`}>{DAY_LABELS[today]}</span>
                              {isOpenToday && (
                                <span className={`text-[11px] ${t.textMuted} whitespace-nowrap`}>
                                  {formatTime(todayHours?.open || store.openingTime)} – {formatTime(todayHours?.close || store.closingTime)}
                                </span>
                              )}
                              <div className="flex items-center gap-1.5 ml-auto shrink-0">
                                {isOpenToday ? (
                                  isCurrentlyOpen ? (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-green-500/15 text-green-400 border border-green-500/25 flex items-center gap-1 whitespace-nowrap">
                                      <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                                      Open
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/25 whitespace-nowrap">
                                      Opens {formatTime(todayHours?.open || store.openingTime)}
                                    </span>
                                  )
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 whitespace-nowrap">Closed</span>
                                )}
                                <ChevronDown className={`w-3 h-3 text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>

                            {/* Progress bar */}
                            {isOpenToday && isCurrentlyOpen && closeMinutes > openMinutes && (
                              <div className="px-3 pb-2">
                                <div className="h-1 bg-slate-700 rounded-full overflow-hidden">
                                  <div className="h-full rounded-full bg-green-500" style={{ width: `${Math.min(100, Math.max(0, ((currentMinutes - openMinutes) / (closeMinutes - openMinutes)) * 100))}%` }} />
                                </div>
                              </div>
                            )}

                            {/* Busyness badge */}
                            {b && b.status !== 'closed' && (
                              <div className={`mx-3 mb-3 px-3 py-2 rounded-lg text-center ${
                                b.status === 'no_wait' ? 'bg-emerald-500/10 text-emerald-400' :
                                b.status === 'available' ? 'bg-green-500/10 text-green-400' :
                                b.status === 'medium' ? 'bg-amber-500/10 text-amber-400' :
                                'bg-red-500/10 text-red-400'
                              }`}>
                                <div className="text-xs font-bold">{b.label}</div>
                                {b.summary && <div className="text-[10px] mt-0.5 opacity-80">{b.summary}</div>}
                              </div>
                            )}

                            {/* Expanded weekly hours */}
                            {isExpanded && rotatedDays.length > 0 && (
                              <div className="border-t border-slate-700/50 px-3 py-2 space-y-0.5">
                                {rotatedDays.map(day => {
                                  const dayHours = getStoreHoursForDay(store, day);
                                  const isDayOpen = dayHours?.isOpen ?? false;
                                  const isToday = day === today;
                                  return (
                                    <div key={day} className={`flex items-center justify-between px-2 py-1 rounded-lg ${isToday ? 'bg-indigo-600/10' : ''}`}>
                                      <span className={`text-xs font-semibold w-10 ${isToday ? 'text-indigo-400' : 'text-slate-400'}`}>{DAY_LABELS[day]}</span>
                                      {isDayOpen && dayHours?.open ? (
                                        <span className={`text-xs ${isToday ? 'text-indigo-300' : 'text-slate-400'}`}>{formatTime(dayHours.open)} – {formatTime(dayHours.close)}</span>
                                      ) : (
                                        <span className="text-xs text-red-400/70">Closed</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="px-5 pb-5 space-y-2">
                  <div className="flex gap-3">
                    <a
                      href={
                        (store as any).googleMapsUrl
                          ? (store as any).googleMapsUrl
                          : store.latitude && store.longitude
                            ? `https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`
                            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className={`flex-1 ${t.btnSecBg} ${t.btnSecHoverBg} ${t.textSecondary} font-bold py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-2 border ${t.borderSub} transition-colors`}
                    >
                      <Navigation className="w-4 h-4" />
                      Directions
                    </a>
                    <button
                      onClick={() => onSelectStore(store)}
                      className="flex-[2] bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition-all hover:shadow-indigo-500/30"
                    >
                      Book Now
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  {onViewServices && (
                    <button
                      onClick={() => onViewServices(store)}
                      className={`w-full ${t.btnSecBg} ${t.btnSecHoverBg} ${t.textSecondary} font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border ${t.borderSub} transition-colors`}
                    >
                      <ClipboardList className="w-4 h-4" />
                      View Services
                    </button>
                  )}
                  {onViewStore && (
                    <button
                      onClick={() => onViewStore(store)}
                      className={`w-full ${t.btnSecBg} ${t.btnSecHoverBg} ${t.textMuted} font-bold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border ${t.borderSubLight} transition-colors`}
                    >
                      <Building2 className="w-4 h-4" />
                      View Store
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Testimonials */}
      <section className="max-w-6xl mx-auto px-4 py-12 sm:py-16">
        <div className="text-center mb-10">
          <h2 className={`text-2xl sm:text-3xl font-black ${t.textPrimary} mb-3`}>What Our Clients Say</h2>
          <p className={t.textMuted}>Trusted by thousands of happy customers</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { name: 'Priya S.', text: 'SalonMate made finding a great salon so easy! I booked in seconds and the experience was flawless.', rating: 5 },
            { name: 'Rahul M.', text: 'Love the real-time availability feature. No more calling to check if my barber is free. Absolute game-changer!', rating: 5 },
            { name: 'Ananya K.', text: 'Found an amazing spa near me that I never knew existed. The reviews helped me pick the perfect one.', rating: 4 },
          ].map(t => (
            <div key={t.name} className={`${isDarkTheme ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} border rounded-2xl p-6 hover:border-indigo-500/30 transition-colors`}>
              <Quote className="w-8 h-8 text-indigo-500/30 mb-3" />
              <p className={`${isDarkTheme ? 'text-slate-300' : 'text-gray-600'} text-sm mb-4 leading-relaxed`}>{t.text}</p>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xs font-bold">{t.name.charAt(0)}</div>
                  <span className={`text-sm font-bold ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>{t.name}</span>
                </div>
                <div className="flex">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} className={`w-3 h-3 ${s <= t.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Salon Owner CTA */}
      <section className="max-w-6xl mx-auto px-4 pb-12 sm:pb-16">
        <div className="relative bg-indigo-600 rounded-3xl p-8 sm:p-12 overflow-hidden">
          <div className="relative flex flex-col lg:flex-row items-center gap-8">
            <div className="flex-1 text-center lg:text-left">
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-3">Own a Salon? Grow with SalonMate</h2>
              <p className="text-indigo-100/80 mb-6 max-w-lg">Join hundreds of salon owners who have boosted their bookings by up to 40%. Get online booking, client management, marketing tools, and more — all in one platform.</p>
              <div className="flex flex-wrap gap-3 justify-center lg:justify-start mb-6">
                {['Free 14-day trial', 'No credit card required', 'Cancel anytime'].map(item => (
                  <span key={item} className="inline-flex items-center gap-1.5 text-sm text-white/90 font-medium">
                    <CheckCircle className="w-4 h-4 text-emerald-300" />
                    {item}
                  </span>
                ))}
              </div>
              <button onClick={onRegister} className="bg-white text-indigo-700 font-bold px-6 py-3 rounded-xl hover:bg-indigo-50 transition-colors shadow-lg">
                Register Your Salon
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 shrink-0">
              {[
                { value: '40%', label: 'More Bookings', icon: <TrendingUp className="w-5 h-5 text-emerald-300" /> },
                { value: '2hrs', label: 'Saved Daily', icon: <Clock className="w-5 h-5 text-amber-300" /> },
                { value: '95%', label: 'Client Retention', icon: <Users className="w-5 h-5 text-indigo-200" /> },
                { value: '5 min', label: 'Setup Time', icon: <Zap className="w-5 h-5 text-yellow-300" /> },
              ].map(stat => (
                <div key={stat.label} className="bg-white/10 backdrop-blur rounded-xl p-4 text-center border border-white/10">
                  <div className="flex justify-center mb-1">{stat.icon}</div>
                  <div className="text-xl font-black text-white">{stat.value}</div>
                  <div className="text-[11px] text-indigo-200 font-medium">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      </main>

      {/* Footer */}
      <footer className={`border-t ${t.border} ${t.footerBg}`}>
        <div className="max-w-6xl mx-auto px-4 py-12">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="bg-indigo-600 p-1.5 rounded-lg">
                  <Scissors className="w-4 h-4 text-white" />
                </div>
                <span className={`font-black ${t.textPrimary}`}>SalonMate</span>
              </div>
              <p className={`${t.textDim} text-sm mb-4`}>The smarter way to discover and book salon appointments.</p>
              <div className="flex gap-3">
                {['Twitter', 'Instagram', 'Facebook'].map(social => (
                  <a key={social} href="#" className={`w-8 h-8 rounded-lg ${t.btnSecBg} border ${t.borderSub} flex items-center justify-center ${t.textMuted} ${t.hoverText} ${t.btnSecHoverBg} transition-colors text-xs font-bold`}>
                    {social.charAt(0)}
                  </a>
                ))}
              </div>
            </div>

            {/* Product */}
            <div>
              <h4 className={`text-sm font-bold ${t.textPrimary} mb-3`}>Product</h4>
              <div className="space-y-2">
                {[
                  { label: 'Features', action: onFeatures },
                  { label: 'Pricing', action: onPricing },
                  { label: 'For Salons', action: onRegister },
                ].map(link => (
                  <button key={link.label} onClick={() => link.action?.()} className="block text-sm ${t.textMuted} ${t.hoverText} transition-colors">{link.label}</button>
                ))}
              </div>
            </div>

            {/* Support */}
            <div>
              <h4 className={`text-sm font-bold ${t.textPrimary} mb-3`}>Support</h4>
              <div className="space-y-2">
                {['Help Center', 'Contact Us', 'FAQs'].map(link => (
                  <span key={link} className="block text-sm ${t.textMuted} ${t.hoverText} transition-colors cursor-pointer">{link}</span>
                ))}
              </div>
            </div>

            {/* Legal */}
            <div>
              <h4 className={`text-sm font-bold ${t.textPrimary} mb-3`}>Legal</h4>
              <div className="space-y-2">
                {['Privacy Policy', 'Terms of Service', 'Cookie Policy'].map(link => (
                  <span key={link} className="block text-sm ${t.textMuted} ${t.hoverText} transition-colors cursor-pointer">{link}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className={`border-t ${t.border} pt-6 flex flex-col sm:flex-row items-center justify-between gap-3`}>
            <p className="text-slate-500 text-sm">&copy; {new Date().getFullYear()} SalonMate. All rights reserved.</p>
            <p className="text-slate-600 text-xs flex items-center gap-1">
              Made with <Heart className="w-3 h-3 text-rose-500 fill-rose-500" /> in India
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLandingPage;
