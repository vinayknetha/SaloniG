import React from 'react';
import { MapPin, Phone, Clock, Star, MessageCircle, Navigation } from 'lucide-react';

const formatTime = (time?: string): string => {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

interface HeroSectionProps {
  store: any;
  page: any;
  busyness?: any;
  onBookNow?: () => void;
  onViewServices?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ store, page, busyness, onBookNow, onViewServices }) => {
  const today = DAYS[new Date().getDay()];
  const todayHours = store.operatingHours?.[today];
  const isOpenDay = todayHours?.isOpen ?? todayHours?.is_open ?? false;
  const openTime = todayHours?.openTime || todayHours?.open;
  const closeTime = todayHours?.closeTime || todayHours?.close;

  return (
    <section className="relative">
      {/* Cover Image */}
      <div className="relative h-48 sm:h-64 bg-gradient-to-br from-indigo-900/50 to-slate-900 overflow-hidden">
        {page?.coverImage ? (
          <img src={page.coverImage} alt={store.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-600/20 to-purple-600/20 flex items-center justify-center">
            <div className="text-6xl opacity-20">✂️</div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
      </div>

      {/* Store Info */}
      <div className="relative px-4 -mt-16 pb-6">
        {/* Logo + Name */}
        <div className="flex items-end gap-4 mb-4">
          {page?.logoImage ? (
            <img src={page.logoImage} alt="" className="w-16 h-16 rounded-2xl border-2 border-slate-800 bg-slate-900 object-cover" />
          ) : store.businessLogo ? (
            <img src={store.businessLogo} alt="" className="w-16 h-16 rounded-2xl border-2 border-slate-800 bg-slate-900 object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-2xl border-2 border-slate-800 bg-indigo-600/20 flex items-center justify-center">
              <span className="text-2xl font-black text-indigo-400">{store.name?.[0]}</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-black text-white truncate">{store.name}</h1>
            {page?.tagline && <p className="text-sm text-slate-400 mt-0.5">{page.tagline}</p>}
          </div>
        </div>

        {/* Status + Address */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center gap-2">
            {isOpenDay ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-green-500/15 text-green-400 border border-green-500/25 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                Open Now
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/20">Closed</span>
            )}
            {isOpenDay && openTime && closeTime && (
              <span className="text-xs text-slate-400">
                <Clock className="w-3 h-3 inline mr-1" />{formatTime(openTime)} – {formatTime(closeTime)}
              </span>
            )}
          </div>
          {/* Live busyness */}
          {busyness && busyness.status !== 'closed' && (() => {
            const colors: Record<string, string> = {
              no_wait: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
              available: 'bg-green-500/15 text-green-400 border-green-500/25',
              medium: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
              busy: 'bg-red-500/15 text-red-400 border-red-500/25',
            };
            return (
              <div className={`px-3 py-2 rounded-xl border ${colors[busyness.status] || colors.available}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{busyness.label}</span>
                  {busyness.totalStaff > 0 && (
                    <span className="text-[10px] opacity-80">{busyness.freeStaff} of {busyness.totalStaff} stylists free</span>
                  )}
                </div>
                {busyness.nextFreeAt && busyness.waitMinutes > 10 && (
                  <div className="text-[10px] mt-1 opacity-70">Next available around {busyness.nextFreeAt}</div>
                )}
              </div>
            );
          })()}
          <div className="flex items-start gap-2 text-sm text-slate-400">
            <MapPin className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
            <span>{[store.address, store.city, store.state, store.pincode].filter(Boolean).join(', ')}</span>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {onBookNow && (
            <button onClick={onBookNow} className="py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors">
              <Star className="w-3.5 h-3.5" /> Book Now
            </button>
          )}
          {onViewServices && (
            <button onClick={onViewServices} className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors">
              View Services
            </button>
          )}
          {store.phone && (
            <a href={`tel:${store.phone}`} className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors">
              <Phone className="w-3.5 h-3.5" /> Call
            </a>
          )}
          {store.whatsapp && (
            <a href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noreferrer" className="py-2.5 bg-green-600/20 hover:bg-green-600/30 text-green-400 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-green-600/30 transition-colors">
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
          )}
          {store.latitude && store.longitude && (
            <a href={`https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}`} target="_blank" rel="noreferrer" className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors">
              <Navigation className="w-3.5 h-3.5" /> Directions
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
