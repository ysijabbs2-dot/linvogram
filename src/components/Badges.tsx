import React from 'react';
import { BadgeCheck, Crown } from 'lucide-react';

export const BlueTick: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <BadgeCheck
    size={size}
    className="inline-block text-[#38BDF8] fill-[#38BDF8]/20 shrink-0 align-middle"
  />
);

export const PremiumBadge: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <Crown
    size={size}
    className="inline-block text-[#A855F7] fill-[#A855F7]/25 shrink-0 align-middle"
  />
);

export const DisplayName: React.FC<{
  name: string;
  isPremium?: boolean;
  isVerified?: boolean;
  className?: string;
}> = ({ name, isPremium, isVerified, className = '' }) => (
  <span className={`inline-flex items-center gap-1 font-semibold truncate ${className}`}>
    <span
      className={
        isPremium
          ? 'bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#38BDF8] bg-clip-text text-transparent animate-name-glow'
          : 'text-[#F5F5FA]'
      }
    >
      {name}
    </span>
    {isVerified && <BlueTick />}
    {isPremium && <PremiumBadge />}
  </span>
);

export const Avatar: React.FC<{
  name: string;
  url?: string;
  isPremium?: boolean;
  online?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, url, isPremium, online, size = 'md' }) => {
  const sizes = {
    sm: 'w-9 h-9 text-sm',
    md: 'w-12 h-12 text-base',
    lg: 'w-16 h-16 text-xl'
  };
  const initials = (name || 'L').slice(0, 2).toUpperCase();
  return (
    <div className="relative shrink-0">
      <div
        className={`${sizes[size]} rounded-full flex items-center justify-center font-bold overflow-hidden ${
          isPremium
            ? 'p-[2px] bg-gradient-to-tr from-[#7C3AED] via-[#C084FC] to-[#38BDF8]'
            : 'bg-[#202034]'
        }`}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-[#181827] flex items-center justify-center text-white">
          {url ? (
            <img src={url} alt={name} className="w-full h-full object-cover" />
          ) : (
            <span>{initials}</span>
          )}
        </div>
      </div>
      {online && (
        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#09090F]" />
      )}
    </div>
  );
};
