import React from 'react';
import { Star, Award, User } from 'lucide-react';

interface TeamMember {
  staffId: string;
  name: string;
  photo?: string;
  designation?: string;
  specializations?: string[];
  skillLevel?: string;
  rating?: number;
  totalReviews?: number;
  totalServices?: number;
  bio?: string;
  badge?: string;
  isFeatured?: boolean;
}

interface TeamSectionProps {
  members: TeamMember[];
  onBookNow?: () => void;
}

export const TeamSection: React.FC<TeamSectionProps> = ({ members, onBookNow }) => {
  if (members.length === 0) return null;

  const featured = members.filter(m => m.isFeatured && m.badge);
  const regular = members.filter(m => !m.badge);

  return (
    <section className="px-4 py-6">
      {/* Star Employee Board */}
      {featured.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-black text-white mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" /> Star Team
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {featured.map(member => (
              <div key={member.staffId} className="bg-gradient-to-br from-amber-500/10 to-indigo-500/10 border border-amber-500/20 rounded-2xl p-4 flex gap-4">
                <div className="w-16 h-16 rounded-xl bg-slate-800 overflow-hidden shrink-0">
                  {member.photo ? (
                    <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><User className="w-8 h-8 text-slate-600" /></div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">{member.name}</span>
                    {member.rating && (
                      <span className="flex items-center gap-0.5 text-xs text-amber-400">
                        <Star className="w-3 h-3 fill-amber-400" /> {Number(member.rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                  {member.badge && (
                    <span className="inline-block mt-1 px-2 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] font-bold rounded-full border border-amber-500/30">
                      {member.badge}
                    </span>
                  )}
                  {member.designation && <p className="text-xs text-slate-400 mt-1">{member.designation}</p>}
                  {member.bio && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{member.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Regular Team */}
      {(regular.length > 0 || (featured.length === 0 && members.length > 0)) && (
        <div>
          <h2 className="text-lg font-black text-white mb-4">Our Team</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {(featured.length === 0 ? members : regular).map(member => (
              <div key={member.staffId} className="bg-slate-900/50 border border-slate-800 rounded-xl p-3 text-center">
                <div className="w-14 h-14 rounded-full bg-slate-800 overflow-hidden mx-auto mb-2">
                  {member.photo ? (
                    <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><User className="w-6 h-6 text-slate-600" /></div>
                  )}
                </div>
                <div className="text-sm font-bold text-white truncate">{member.name}</div>
                {member.designation && <p className="text-[10px] text-slate-500 truncate">{member.designation}</p>}
                {member.rating && (
                  <div className="flex items-center justify-center gap-0.5 mt-1 text-xs text-amber-400">
                    <Star className="w-3 h-3 fill-amber-400" /> {Number(member.rating).toFixed(1)}
                    {member.totalReviews && <span className="text-slate-500 ml-1">({member.totalReviews})</span>}
                  </div>
                )}
                {member.specializations && Array.isArray(member.specializations) && member.specializations.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                    {member.specializations.slice(0, 2).map((s, i) => (
                      <span key={i} className="px-1.5 py-0.5 bg-indigo-600/15 text-indigo-300 text-[9px] rounded-full">{s}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
