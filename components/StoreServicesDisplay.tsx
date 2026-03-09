import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Store } from '../types';
import { ArrowLeft, Clock, IndianRupee, Scissors, Loader2, Maximize, Minimize, Play, Pause, MapPin, Search, X } from 'lucide-react';

interface StoreServicesDisplayProps {
  store: Store;
  onBack: () => void;
}

interface ServiceItem {
  id: string;
  name: string;
  description?: string;
  duration: number;
  price: number;
  customPrice?: number | null;
  category: string;
  categoryCode?: string;
  isEnabled: boolean;
}

interface BusinessInfo {
  name: string;
  tradingName?: string;
  logoUrl?: string;
}

export const StoreServicesDisplay: React.FC<StoreServicesDisplayProps> = ({ store, onBack }) => {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [slideshowActive, setSlideshowActive] = useState(false);
  const [slideshowIndex, setSlideshowIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const slideshowTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const storeId = store.storeId || store.id;

  // Fetch business info
  useEffect(() => {
    if (!store.businessId) return;
    const fetchBusiness = async () => {
      try {
        const res = await fetch(`/api/businesses/${store.businessId}`);
        if (!res.ok) return;
        const result = await res.json();
        const data = result.data || result;
        setBusinessInfo({ name: data.name, tradingName: data.tradingName, logoUrl: data.logoUrl });
      } catch {
        // Non-critical — just won't show business name
      }
    };
    fetchBusiness();
  }, [store.businessId]);

  // Fetch services (with 1-hour background refresh that only updates on delta)
  useEffect(() => {
    const cacheKey = `store-services-${storeId}`;

    const fetchServices = async (isBackground = false) => {
      if (!isBackground) {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          try {
            setServices(JSON.parse(cached));
            setLoading(false);
            return;
          } catch {
            sessionStorage.removeItem(cacheKey);
          }
        }
      }

      try {
        const response = await fetch(`/api/stores/${storeId}/services`);
        if (!response.ok) throw new Error('Failed to fetch services');
        const data: ServiceItem[] = await response.json();
        const enabled = data.filter(s => s.isEnabled);
        const fresh = JSON.stringify(enabled);
        const existing = sessionStorage.getItem(cacheKey);

        if (fresh !== existing) {
          sessionStorage.setItem(cacheKey, fresh);
          setServices(enabled);
        }
      } catch (err) {
        if (!isBackground) {
          console.error('Error fetching services:', err);
          setError('Unable to load services. Please try again.');
        }
      } finally {
        if (!isBackground) setLoading(false);
      }
    };

    fetchServices(false);

    // Background refresh every 1 hour — only updates state if data changed
    const refreshInterval = setInterval(() => fetchServices(true), 60 * 60 * 1000);
    return () => clearInterval(refreshInterval);
  }, [storeId]);

  const getDisplayPrice = (svc: ServiceItem) => svc.customPrice ?? svc.price;

  // Filter services by search query (name or price)
  const filteredServices = searchQuery.trim()
    ? services.filter(svc => {
        const q = searchQuery.trim().toLowerCase();
        const price = getDisplayPrice(svc);
        if (svc.name.toLowerCase().includes(q)) return true;
        if (svc.category.toLowerCase().includes(q)) return true;
        if (price.toString().includes(q)) return true;
        return false;
      })
    : services;

  // Group services by category
  const grouped = filteredServices.reduce<Record<string, ServiceItem[]>>((acc, svc) => {
    const cat = svc.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(svc);
    return acc;
  }, {});

  const categories = Object.keys(grouped);

  const formatDuration = (mins: number) => {
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  // Fullscreen toggle
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
  }, []);

  // Listen for fullscreen changes
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // Slideshow logic — cycle through individual services
  const toggleSlideshow = useCallback(() => {
    setSlideshowActive(prev => !prev);
    setSlideshowIndex(0);
  }, []);

  useEffect(() => {
    if (slideshowActive && services.length > 0) {
      slideshowTimerRef.current = setInterval(() => {
        setSlideshowIndex(prev => (prev + 1) % services.length);
      }, 4000);
    } else if (slideshowTimerRef.current) {
      clearInterval(slideshowTimerRef.current);
      slideshowTimerRef.current = null;
    }
    return () => {
      if (slideshowTimerRef.current) clearInterval(slideshowTimerRef.current);
    };
  }, [slideshowActive, services.length]);

  const currentSlide = services[slideshowIndex];

  return (
    <div ref={containerRef} className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-8 py-6 flex items-center justify-between">
          {/* Left — Back */}
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {/* Center — Store Info */}
          <div className="text-center flex-1 min-w-0 px-8">
            {businessInfo?.name && (
              <p className="text-sm sm:text-base font-semibold text-indigo-400 uppercase tracking-wider mb-1">
                {businessInfo.tradingName || businessInfo.name}
              </p>
            )}
            <h1 className="text-xl sm:text-3xl lg:text-4xl font-bold text-white">{store.name}</h1>
            {store.address && (
              <p className="text-slate-400 text-sm sm:text-base mt-1.5 flex items-center justify-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{store.address}</span>
              </p>
            )}
          </div>

          {/* Right — Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Slideshow toggle */}
            {services.length > 0 && (
              <button
                onClick={toggleSlideshow}
                className={`p-2 rounded-xl border transition-all ${
                  slideshowActive
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
                title={slideshowActive ? 'Stop slideshow' : 'Start slideshow'}
              >
                {slideshowActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            )}

            {/* Fullscreen toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>

            {/* Branding */}
            <div className="flex items-center gap-2 opacity-60 ml-2 hidden sm:flex">
              <div className="bg-indigo-600 p-1.5 rounded-lg">
                <Scissors className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-xs font-bold text-slate-400">SalonMate</span>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {/* Search Bar */}
        {!loading && !error && services.length > 0 && !slideshowActive && (
          <div className="relative max-w-md mx-auto mb-8">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-slate-500" />
            </div>
            <input
              type="text"
              placeholder="Search by service name or price..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-10 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
            <p className="text-slate-400 text-lg">Loading services...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-32">
            <p className="text-red-400 text-lg mb-4">{error}</p>
            <button
              onClick={onBack}
              className="bg-slate-800 hover:bg-slate-700 text-white px-6 py-2 rounded-xl text-sm border border-slate-700 transition-colors"
            >
              Go Back
            </button>
          </div>
        ) : services.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4">
              <Scissors className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-slate-400 text-xl">No services available</p>
          </div>
        ) : !slideshowActive && searchQuery && filteredServices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Search className="w-10 h-10 text-slate-700 mb-4" />
            <p className="text-slate-400 text-lg">No services matching "{searchQuery}"</p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-4 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
            >
              Clear search
            </button>
          </div>
        ) : slideshowActive && currentSlide ? (
          /* Slideshow Mode */
          <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-indigo-400 text-sm font-semibold uppercase tracking-wider mb-3">
                {currentSlide.category}
              </p>
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white mb-6">
                {currentSlide.name}
              </h2>
              {currentSlide.description && (
                <p className="text-slate-400 text-lg sm:text-xl mb-8">{currentSlide.description}</p>
              )}
              <div className="flex items-center justify-center gap-6">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-800 border border-slate-700 text-base font-medium text-slate-300">
                  <Clock className="w-4 h-4 text-slate-500" />
                  {formatDuration(currentSlide.duration)}
                </span>
                <span className="text-4xl sm:text-5xl font-black text-white flex items-center">
                  <IndianRupee className="w-8 h-8" />
                  {getDisplayPrice(currentSlide).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Progress dots */}
            <div className="mt-12 flex items-center gap-1.5 flex-wrap justify-center max-w-lg">
              {services.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === slideshowIndex
                      ? 'w-6 bg-indigo-500'
                      : 'w-1.5 bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          /* Grid Mode */
          <div className="grid gap-8 lg:grid-cols-2">
            {categories.map((category) => (
              <div key={category} className="bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden">
                {/* Category Header */}
                <div className="px-6 py-4 border-b border-indigo-500/20 bg-indigo-500/5">
                  <h2 className="text-xl font-bold text-indigo-300">{category}</h2>
                  <p className="text-slate-500 text-sm mt-0.5">
                    {grouped[category].length} service{grouped[category].length !== 1 ? 's' : ''}
                  </p>
                </div>

                {/* Service Rows */}
                <div className="divide-y divide-slate-800/60">
                  {grouped[category].map((svc, idx) => (
                    <div
                      key={svc.id}
                      className={`px-6 py-4 flex items-center justify-between gap-4 ${
                        idx % 2 === 0 ? 'bg-slate-900/30' : 'bg-slate-900/10'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-lg font-medium text-white truncate">{svc.name}</p>
                        {svc.description && (
                          <p className="text-sm text-slate-500 truncate mt-0.5">{svc.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300">
                          <Clock className="w-3 h-3 text-slate-500" />
                          {formatDuration(svc.duration)}
                        </span>
                        <span className="text-xl font-bold text-white flex items-center">
                          <IndianRupee className="w-4 h-4" />
                          {getDisplayPrice(svc).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default StoreServicesDisplay;
