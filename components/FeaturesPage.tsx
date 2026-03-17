import React, { useState, useEffect } from 'react';
import { Calendar, CreditCard, Globe, Zap, Smartphone, Users, MessageSquare, Package, FileText, Gift, RefreshCw, Megaphone, Tag, Clock, ShoppingBag, UserCog, BarChart3, Building2, DollarSign, Scissors, ArrowLeft, CheckCircle2, Loader2, type LucideIcon } from 'lucide-react';

interface FeaturesPageProps {
  onBack: () => void;
}

interface FeatureData {
  id: string;
  featureId: string;
  label: string;
  icon: string;
  category: string;
  shortDesc: string;
  headline: string;
  description: string;
  highlights: string[];
  sortOrder: number;
}

// Map icon string names to Lucide components
const iconMap: Record<string, LucideIcon> = {
  Calendar, CreditCard, Globe, Zap, Smartphone, Users, MessageSquare, Package, FileText, Gift, RefreshCw, Megaphone, Tag, Clock, ShoppingBag, UserCog, BarChart3, Building2, DollarSign,
};

const categoryColors: Record<string, { bg: string; border: string; text: string; iconBg: string }> = {
  'Scheduling & Payments': { bg: 'bg-indigo-500/10', border: 'border-indigo-500/30', text: 'text-indigo-400', iconBg: 'bg-indigo-600/20' },
  'Client Relationships': { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', iconBg: 'bg-emerald-600/20' },
  'Marketing & Automation': { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', iconBg: 'bg-amber-600/20' },
  'Management': { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', iconBg: 'bg-rose-600/20' },
};

// Fallback data
const defaultFeatures: FeatureData[] = [
  { id: '1', featureId: 'calendar-scheduling', label: 'Calendar & Scheduling', icon: 'Calendar', category: 'Scheduling & Payments', shortDesc: 'Single-screen calendar & checkout', headline: 'Your Entire Day, One Beautiful Screen', description: 'Manage your entire appointment book from a single, intuitive calendar view.', highlights: ['Drag-and-drop appointment scheduling', 'Automated email & SMS confirmations', 'Smart reminders reduce no-shows by up to 40%'], sortOrder: 1 },
  { id: '2', featureId: 'payments-pos', label: 'Payments & POS', icon: 'CreditCard', category: 'Scheduling & Payments', shortDesc: 'Contactless checkout & card-on-file', headline: 'Faster Checkout, Happier Clients', description: 'Accept payments seamlessly with card-on-file, contactless checkout, and self-checkout via text.', highlights: ['Card-on-file for instant repeat payments', 'Contactless tap-to-pay support'], sortOrder: 2 },
];

const defaultCategories = ['Scheduling & Payments', 'Client Relationships', 'Marketing & Automation', 'Management'];

export const FeaturesPage: React.FC<FeaturesPageProps> = ({ onBack }) => {
  const [selectedFeature, setSelectedFeature] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [features, setFeatures] = useState<FeatureData[]>(defaultFeatures);
  const [settings, setSettings] = useState<Record<string, any>>({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/website/features');
        if (res.ok) {
          const data = await res.json();
          if (data.features?.length) setFeatures(data.features);
          if (data.settings) setSettings(data.settings);
        }
      } catch (error) {
        console.error('Failed to fetch features data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const heroTitle = settings.features_hero_title ? String(settings.features_hero_title).replace(/^"|"$/g, '') : 'Everything You Need to Run Your Salon';
  const heroSubtitle = settings.features_hero_subtitle ? String(settings.features_hero_subtitle).replace(/^"|"$/g, '') : 'Powerful tools designed specifically for salons, spas, and barbershops. Click any feature to learn more.';

  const activeFeature = selectedFeature ? features.find(f => f.featureId === selectedFeature) : null;
  const categories = [...new Set(features.map(f => f.category))];

  const handleBack = () => {
    if (selectedFeature) {
      setSelectedFeature(null);
    } else {
      onBack();
    }
  };

  const getIcon = (iconName: string): LucideIcon => iconMap[iconName] || Zap;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Scissors className="text-white w-5 h-5" />
            </div>
            <span className="text-xl font-black tracking-tighter text-white">SalonMate</span>
          </div>
          <button
            onClick={handleBack}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
          >
            <ArrowLeft className="w-4 h-4" />
            {selectedFeature ? 'Back to Features' : 'Back'}
          </button>
        </div>
      </header>

      {activeFeature ? (
        <FeatureDetailView feature={activeFeature} getIcon={getIcon} onBackToFeatures={() => setSelectedFeature(null)} />
      ) : (
        <>
          {/* Hero */}
          <div className="text-center py-16 px-4">
            <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-4 py-1.5 mb-4">
              <Zap className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-bold text-indigo-300">All-in-One Platform</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-black text-white mb-3">
              {heroTitle.includes('Run Your Salon') ? (
                <>
                  {heroTitle.split('Run Your Salon')[0]}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                    Run Your Salon
                  </span>
                  {heroTitle.split('Run Your Salon')[1] || ''}
                </>
              ) : (
                heroTitle
              )}
            </h1>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">{heroSubtitle}</p>
          </div>

          {/* Feature Cards by Category */}
          <div className="max-w-6xl mx-auto px-4 pb-20 space-y-12">
            {categories.map(category => {
              const colors = categoryColors[category] || categoryColors['Management'];
              const categoryFeatures = features.filter(f => f.category === category);
              const CategoryIcon = getIcon(categoryFeatures[0]?.icon || 'Zap');
              return (
                <div key={category}>
                  <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
                    <div className={`w-10 h-10 ${colors.iconBg} rounded-xl flex items-center justify-center border ${colors.border}`}>
                      <CategoryIcon className={`w-5 h-5 ${colors.text}`} />
                    </div>
                    {category}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryFeatures.map(feature => {
                      const Icon = getIcon(feature.icon);
                      return (
                        <button
                          key={feature.featureId}
                          onClick={() => setSelectedFeature(feature.featureId)}
                          className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-left transition-all hover:border-indigo-500/50 hover:bg-slate-900/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
                        >
                          <div className={`w-14 h-14 ${colors.iconBg} rounded-2xl flex items-center justify-center border ${colors.border} mb-4 transition-transform group-hover:scale-110`}>
                            <Icon className={`w-7 h-7 ${colors.text}`} />
                          </div>
                          <h3 className="text-lg font-bold text-white mb-1">{feature.label}</h3>
                          <p className="text-sm text-slate-400">{feature.shortDesc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/50">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Scissors className="w-5 h-5 text-indigo-500" />
              <span className="font-bold text-white">SalonMate</span>
            </div>
            <p className="text-slate-500 text-sm text-center sm:text-right">
              Powered by SalonMate. Find your perfect salon experience.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

function FeatureDetailView({ feature, getIcon, onBackToFeatures }: { feature: FeatureData; getIcon: (name: string) => LucideIcon; onBackToFeatures: () => void }) {
  const Icon = getIcon(feature.icon);
  const colors = categoryColors[feature.category] || categoryColors['Management'];

  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      {/* Category badge */}
      <div className="mb-6">
        <span className={`inline-flex items-center gap-2 ${colors.bg} border ${colors.border} rounded-full px-4 py-1.5`}>
          <Icon className={`w-4 h-4 ${colors.text}`} />
          <span className={`text-sm font-bold ${colors.text}`}>{feature.category}</span>
        </span>
      </div>

      {/* Icon + Headline */}
      <div className="flex items-start gap-5 mb-8">
        <div className={`w-16 h-16 ${colors.iconBg} rounded-2xl flex items-center justify-center border ${colors.border} shrink-0`}>
          <Icon className={`w-8 h-8 ${colors.text}`} />
        </div>
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-white mb-2">{feature.headline}</h1>
          <p className="text-lg text-slate-400">{feature.label}</p>
        </div>
      </div>

      {/* Description */}
      <p className="text-slate-300 text-lg leading-relaxed mb-10">{feature.description}</p>

      {/* Highlights */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 mb-10">
        <h2 className="text-xl font-bold text-white mb-6">Key Highlights</h2>
        <ul className="space-y-4">
          {(feature.highlights || []).map((highlight, i) => (
            <li key={i} className="flex items-start gap-3">
              <CheckCircle2 className={`w-5 h-5 ${colors.text} shrink-0 mt-0.5`} />
              <span className="text-slate-300">{highlight}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Back button */}
      <button
        onClick={onBackToFeatures}
        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-6 py-3 rounded-xl font-bold text-sm border border-slate-700 transition-all hover:border-indigo-500"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Features
      </button>
    </div>
  );
}

export default FeaturesPage;
