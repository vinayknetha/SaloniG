import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface GallerySectionProps {
  items: Array<{ id: string; mediaType: string; mediaData: string; caption?: string }>;
}

export const GallerySection: React.FC<GallerySectionProps> = ({ items }) => {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (items.length === 0) return null;

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4">Gallery</h2>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {items.map((item, idx) => (
          <button
            key={item.id}
            onClick={() => setLightboxIdx(idx)}
            className="aspect-square rounded-xl overflow-hidden bg-slate-800 hover:opacity-80 transition-opacity"
          >
            {item.mediaType === 'video' ? (
              <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-500">
                <span className="text-3xl">▶</span>
              </div>
            ) : (
              <img src={item.mediaData} alt={item.caption || ''} className="w-full h-full object-cover" />
            )}
          </button>
        ))}
      </div>

      {/* Lightbox */}
      {lightboxIdx !== null && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center" onClick={() => setLightboxIdx(null)}>
          <button onClick={() => setLightboxIdx(null)} className="absolute top-4 right-4 p-2 text-white/70 hover:text-white">
            <X className="w-6 h-6" />
          </button>
          {lightboxIdx > 0 && (
            <button onClick={(e) => { e.stopPropagation(); setLightboxIdx(lightboxIdx - 1); }} className="absolute left-4 p-2 text-white/70 hover:text-white">
              <ChevronLeft className="w-8 h-8" />
            </button>
          )}
          {lightboxIdx < items.length - 1 && (
            <button onClick={(e) => { e.stopPropagation(); setLightboxIdx(lightboxIdx + 1); }} className="absolute right-4 p-2 text-white/70 hover:text-white">
              <ChevronRight className="w-8 h-8" />
            </button>
          )}
          <div className="max-w-4xl max-h-[85vh] px-4" onClick={e => e.stopPropagation()}>
            {items[lightboxIdx].mediaType === 'video' ? (
              <video src={items[lightboxIdx].mediaData} controls className="max-w-full max-h-[80vh] rounded-xl" />
            ) : (
              <img src={items[lightboxIdx].mediaData} alt="" className="max-w-full max-h-[80vh] object-contain rounded-xl" />
            )}
            {items[lightboxIdx].caption && (
              <p className="text-white/70 text-sm text-center mt-3">{items[lightboxIdx].caption}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
