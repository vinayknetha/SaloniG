import React from 'react';
import { Instagram, Facebook, Youtube, Globe, MessageCircle } from 'lucide-react';

const PLATFORM_ICONS: Record<string, React.FC<any>> = {
  instagram: Instagram,
  facebook: Facebook,
  youtube: Youtube,
  website: Globe,
  whatsapp: MessageCircle,
};

const PLATFORM_COLORS: Record<string, string> = {
  instagram: 'text-pink-400 hover:text-pink-300 bg-pink-500/10 border-pink-500/20',
  facebook: 'text-blue-400 hover:text-blue-300 bg-blue-500/10 border-blue-500/20',
  youtube: 'text-red-400 hover:text-red-300 bg-red-500/10 border-red-500/20',
  website: 'text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 border-indigo-500/20',
  whatsapp: 'text-green-400 hover:text-green-300 bg-green-500/10 border-green-500/20',
};

interface SocialLinksSectionProps {
  links: Array<{ id: string; platform: string; url: string }>;
}

export const SocialLinksSection: React.FC<SocialLinksSectionProps> = ({ links }) => {
  if (links.length === 0) return null;

  return (
    <section className="px-4 py-6">
      <h2 className="text-lg font-black text-white mb-4">Connect With Us</h2>
      <div className="flex flex-wrap gap-3">
        {links.map(link => {
          const Icon = PLATFORM_ICONS[link.platform] || Globe;
          const colors = PLATFORM_COLORS[link.platform] || PLATFORM_COLORS.website;
          return (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${colors}`}
            >
              <Icon className="w-4 h-4" />
              {link.platform.charAt(0).toUpperCase() + link.platform.slice(1)}
            </a>
          );
        })}
      </div>
    </section>
  );
};
