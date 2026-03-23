import React, { useState, useEffect } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { HeroSection } from './store-page/HeroSection';
import { GallerySection } from './store-page/GallerySection';
import { AboutSection } from './store-page/AboutSection';
import { HighlightsSection } from './store-page/HighlightsSection';
import { TeamSection } from './store-page/TeamSection';
import { ServicesPreview } from './store-page/ServicesPreview';
import { OffersSection } from './store-page/OffersSection';
import { ContactSection } from './store-page/ContactSection';
import { SocialLinksSection } from './store-page/SocialLinksSection';

interface PublicStorePageProps {
  storeId: string;
  onBack: () => void;
  onBookNow?: () => void;
  onViewServices?: () => void;
}

export const PublicStorePage: React.FC<PublicStorePageProps> = ({ storeId, onBack, onBookNow, onViewServices }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyness, setBusyness] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`/api/store-page/${storeId}`);
        if (res.ok) {
          setData(await res.json());
        } else {
          setError('Store page not found');
        }
      } catch (e) {
        setError('Failed to load store page');
      } finally {
        setLoading(false);
      }
    };
    fetchData();

    // Fetch busyness, refresh every 30s
    const fetchBusyness = () => {
      fetch(`/api/store-busyness/${storeId}`)
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d) setBusyness(d); })
        .catch(() => {});
    };
    fetchBusyness();
    const interval = setInterval(fetchBusyness, 30000);
    return () => clearInterval(interval);
  }, [storeId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-400 mb-4">{error || 'Something went wrong'}</p>
          <button onClick={onBack} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold">Go Back</button>
        </div>
      </div>
    );
  }

  const { store, page, gallery, highlights, team, offers, socialLinks, sections, services } = data;

  // Section visibility helper
  const isSectionVisible = (key: string): boolean => {
    const section = sections.find((s: any) => s.key === key);
    return section ? section.isVisible : true; // default visible
  };

  // Sort sections by order
  const defaultOrder = ['hero', 'gallery', 'about', 'highlights', 'team', 'services', 'offers', 'contact', 'social'];
  const orderedSections = defaultOrder.map(key => {
    const section = sections.find((s: any) => s.key === key);
    return { key, sortOrder: section?.sortOrder ?? defaultOrder.indexOf(key), isVisible: section?.isVisible ?? true };
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Back button */}
      <div className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-sm border-b border-slate-800/50">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-slate-800 rounded-xl transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
          <span className="text-white font-bold text-sm truncate">{store.name}</span>
        </div>
      </div>

      <div className="max-w-5xl mx-auto">
        {orderedSections.map(({ key, isVisible }) => {
          if (!isVisible) return null;

          switch (key) {
            case 'hero':
              return <HeroSection key={key} store={store} page={page} busyness={busyness} onBookNow={onBookNow} onViewServices={onViewServices} />;
            case 'gallery':
              return gallery.length > 0 ? <GallerySection key={key} items={gallery} /> : null;
            case 'about':
              return (page?.aboutText || page?.brandStory) ? <AboutSection key={key} page={page} /> : null;
            case 'highlights':
              return highlights.length > 0 ? <HighlightsSection key={key} items={highlights} /> : null;
            case 'team':
              return team.length > 0 ? <TeamSection key={key} members={team} onBookNow={onBookNow} /> : null;
            case 'services':
              return services.length > 0 ? <ServicesPreview key={key} services={services} onViewAll={onViewServices} /> : null;
            case 'offers':
              return offers.length > 0 ? <OffersSection key={key} offers={offers} /> : null;
            case 'contact':
              return <ContactSection key={key} store={store} />;
            case 'social':
              return socialLinks.length > 0 ? <SocialLinksSection key={key} links={socialLinks} /> : null;
            default:
              return null;
          }
        })}
      </div>

      {/* Bottom CTA */}
      {onBookNow && (
        <div className="sticky bottom-0 bg-slate-950/95 backdrop-blur-sm border-t border-slate-800/50 p-4">
          <div className="max-w-5xl mx-auto">
            <button onClick={onBookNow} className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm transition-colors">
              Book Now at {store.name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
