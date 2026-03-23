import React from 'react';
import { MapPin, Phone, MessageCircle, Clock, Navigation } from 'lucide-react';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_LABELS: Record<string, string> = {
  sunday: 'Sunday', monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday'
};

const formatTime = (time?: string): string => {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

interface ContactSectionProps {
  store: any;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ store }) => {
  const todayIdx = new Date().getDay();
  const rotatedDays = [...DAYS.slice(todayIdx), ...DAYS.slice(0, todayIdx)];

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4">Visit Us</h2>
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-5 space-y-5">
        {/* Address */}
        <div className="flex items-start gap-3">
          <MapPin className="w-5 h-5 text-indigo-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm text-slate-300">{[store.address, store.city, store.state, store.pincode].filter(Boolean).join(', ')}</p>
            {store.latitude && store.longitude && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}`} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1 mt-2 text-xs text-indigo-400 hover:text-indigo-300 font-semibold">
                <Navigation className="w-3 h-3" /> Get Directions
              </a>
            )}
          </div>
        </div>

        {/* Phone & WhatsApp */}
        <div className="flex gap-4">
          {store.phone && (
            <a href={`tel:${store.phone}`} className="flex items-center gap-2 text-sm text-slate-300 hover:text-white">
              <Phone className="w-4 h-4 text-indigo-400" /> {store.phone}
            </a>
          )}
          {store.whatsapp && (
            <a href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-green-400 hover:text-green-300">
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          )}
        </div>

        {/* Business Hours */}
        {store.operatingHours && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-bold text-white">Business Hours</span>
            </div>
            <div className="space-y-1">
              {rotatedDays.map(day => {
                const hours = store.operatingHours?.[day];
                const isOpen = hours?.isOpen ?? hours?.is_open ?? false;
                const openTime = hours?.openTime || hours?.open;
                const closeTime = hours?.closeTime || hours?.close;
                const isToday = day === DAYS[todayIdx];

                return (
                  <div key={day} className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-sm ${isToday ? 'bg-indigo-600/15 border border-indigo-500/30' : ''}`}>
                    <span className={`text-xs font-semibold w-24 ${isToday ? 'text-indigo-400' : 'text-slate-400'}`}>
                      {DAY_LABELS[day]}
                    </span>
                    {isOpen && openTime ? (
                      <span className={`text-xs ${isToday ? 'text-indigo-300' : 'text-slate-400'}`}>
                        {formatTime(openTime)} – {formatTime(closeTime)}
                      </span>
                    ) : (
                      <span className="text-xs text-red-400/70">Closed</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
