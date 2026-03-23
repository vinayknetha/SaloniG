import React from 'react';
import { Award } from 'lucide-react';

interface AboutSectionProps {
  page: { aboutText?: string; brandStory?: string; yearsInBusiness?: number };
}

export const AboutSection: React.FC<AboutSectionProps> = ({ page }) => {
  if (!page?.aboutText && !page?.brandStory) return null;

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4">About Us</h2>
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-5 space-y-4">
        {page.yearsInBusiness && (
          <div className="flex items-center gap-2 text-indigo-400 text-sm font-semibold">
            <Award className="w-4 h-4" />
            {page.yearsInBusiness}+ Years in Business
          </div>
        )}
        {page.aboutText && (
          <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">{page.aboutText}</p>
        )}
        {page.brandStory && (
          <div className="border-t border-slate-800 pt-4">
            <h3 className="text-sm font-bold text-white mb-2">Our Story</h3>
            <p className="text-slate-400 text-sm leading-relaxed whitespace-pre-line">{page.brandStory}</p>
          </div>
        )}
      </div>
    </section>
  );
};
