import React from 'react';
import { Sparkles, Car, Scissors, Heart, Users, Home, Baby, Shield, Clock, Leaf, Crown, CheckCircle } from 'lucide-react';

const ICON_MAP: Record<string, React.FC<any>> = {
  Sparkles, Car, Scissors, Heart, Users, Home, Baby, Shield, Clock, Leaf, Crown, CheckCircle,
};

interface HighlightsSectionProps {
  items: Array<{ id: string; icon: string; title: string; description?: string }>;
}

export const HighlightsSection: React.FC<HighlightsSectionProps> = ({ items }) => {
  if (items.length === 0) return null;

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4">Why Choose Us</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map(item => {
          const Icon = ICON_MAP[item.icon] || CheckCircle;
          return (
            <div key={item.id} className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 text-center">
              <div className="w-10 h-10 bg-indigo-600/15 rounded-xl flex items-center justify-center mx-auto mb-2">
                <Icon className="w-5 h-5 text-indigo-400" />
              </div>
              <div className="text-sm font-bold text-white">{item.title}</div>
              {item.description && <p className="text-xs text-slate-500 mt-1">{item.description}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
};
