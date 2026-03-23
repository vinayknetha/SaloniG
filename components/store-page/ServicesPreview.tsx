import React from 'react';
import { Clock, Scissors } from 'lucide-react';

interface ServiceItem {
  serviceId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  duration?: number;
  price?: number;
  category?: string;
  gender?: string;
}

interface ServicesPreviewProps {
  services: ServiceItem[];
  onViewAll?: () => void;
}

const formatPrice = (price: number) => '₹' + price.toLocaleString('en-IN');

export const ServicesPreview: React.FC<ServicesPreviewProps> = ({ services, onViewAll }) => {
  if (services.length === 0) return null;

  return (
    <section className="px-4 py-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-black text-white">Our Services</h2>
        {onViewAll && (
          <button onClick={onViewAll} className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold">
            View All →
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {services.slice(0, 8).map(svc => (
          <div key={svc.serviceId} className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex gap-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-600/15 flex items-center justify-center shrink-0 overflow-hidden">
              {svc.imageUrl ? (
                <img src={svc.imageUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <Scissors className="w-5 h-5 text-indigo-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{svc.name}</div>
                  {svc.category && <span className="text-[10px] text-slate-500">{svc.category}</span>}
                </div>
                {svc.price && <span className="text-sm font-bold text-indigo-400 shrink-0">{formatPrice(svc.price)}</span>}
              </div>
              {svc.duration && (
                <div className="flex items-center gap-1 mt-1 text-xs text-slate-500">
                  <Clock className="w-3 h-3" /> {svc.duration} min
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
