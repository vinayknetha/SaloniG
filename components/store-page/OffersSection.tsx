import React from 'react';
import { Tag, Calendar } from 'lucide-react';

interface Offer {
  id: string;
  title: string;
  description?: string;
  discountText?: string;
  validFrom?: string;
  validUntil?: string;
  image?: string;
}

interface OffersSectionProps {
  offers: Offer[];
}

export const OffersSection: React.FC<OffersSectionProps> = ({ offers }) => {
  if (offers.length === 0) return null;

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4 flex items-center gap-2">
        <Tag className="w-5 h-5 text-emerald-400" /> Offers & Promotions
      </h2>
      <div className="space-y-3">
        {offers.map(offer => (
          <div key={offer.id} className="bg-gradient-to-r from-emerald-500/10 to-indigo-500/10 border border-emerald-500/20 rounded-xl p-4 flex gap-4">
            {offer.image && (
              <img src={offer.image} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{offer.title}</h3>
                {offer.discountText && (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-full shrink-0 border border-emerald-500/30">
                    {offer.discountText}
                  </span>
                )}
              </div>
              {offer.description && <p className="text-xs text-slate-400 mt-1">{offer.description}</p>}
              {offer.validUntil && (
                <div className="flex items-center gap-1 mt-2 text-[10px] text-slate-500">
                  <Calendar className="w-3 h-3" />
                  Valid till {formatDate(offer.validUntil)}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
