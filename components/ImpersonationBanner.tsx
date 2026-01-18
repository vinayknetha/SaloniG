import React from 'react';
import { Eye, UserCog, X, Building2 } from 'lucide-react';

interface ImpersonationBannerProps {
  mode: 'view_only' | 'full_access';
  impersonatedUserName: string;
  impersonatedBusinessName?: string;
  onExit: () => void;
}

export const ImpersonationBanner: React.FC<ImpersonationBannerProps> = ({
  mode,
  impersonatedUserName,
  impersonatedBusinessName,
  onExit
}) => {
  const isViewOnly = mode === 'view_only';

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-[100] ${
        isViewOnly
          ? 'bg-blue-600 border-b-2 border-blue-400'
          : 'bg-amber-600 border-b-2 border-amber-400'
      }`}
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-3">
            <div className={`p-1.5 rounded-lg ${isViewOnly ? 'bg-blue-500' : 'bg-amber-500'}`}>
              {isViewOnly ? (
                <Eye className="w-4 h-4 text-white" />
              ) : (
                <UserCog className="w-4 h-4 text-white" />
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">
                {isViewOnly ? 'Viewing as' : 'Acting as'}
              </span>
              <span className="font-black text-white">
                {impersonatedUserName}
              </span>
              {impersonatedBusinessName && (
                <span className="flex items-center gap-1 text-white/80 text-sm">
                  <Building2 className="w-3.5 h-3.5" />
                  {impersonatedBusinessName}
                </span>
              )}
              <span className={`ml-2 px-2 py-0.5 rounded text-xs font-bold uppercase ${
                isViewOnly
                  ? 'bg-blue-500 text-white'
                  : 'bg-amber-500 text-white'
              }`}>
                {isViewOnly ? 'Read-Only' : 'Full Access'}
              </span>
            </div>
          </div>

          <button
            onClick={onExit}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-bold text-sm transition-colors ${
              isViewOnly
                ? 'bg-blue-500 hover:bg-blue-400 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-white'
            }`}
          >
            <X className="w-4 h-4" />
            Exit Impersonation
          </button>
        </div>
      </div>
    </div>
  );
};
