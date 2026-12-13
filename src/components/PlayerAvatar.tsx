import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import { getPresetAvatar } from '../lib/avatars';

interface PlayerAvatarProps {
  username: string;
  avatarUrl?: string | null;
  isUnknown?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
};

export function PlayerAvatar({
  username,
  avatarUrl,
  isUnknown = false,
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (isUnknown) {
    return (
      <div
        className={`relative rounded-full overflow-hidden border border-[#8B5CF6]/70 bg-[#090914] shrink-0 unknown-glitch ${sizeClasses[size]} ${className}`}
      >
        <img
          src="/src/assets/images/mystery_unknown_silhouette_1797171161866.jpg"
          alt="THE UNKNOWN silhouette"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
        <span className="sr-only">THE UNKNOWN</span>
      </div>
    );
  }

  const initials =
    username
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 2)
      .toUpperCase() || '?';

  const preset = getPresetAvatar(avatarUrl);
  if (preset) {
    return (
      <div
        className={`rounded-full flex items-center justify-center font-display font-bold bg-gradient-to-br ${preset.gradient} border ${preset.ring} text-white shadow-inner shrink-0 ${sizeClasses[size]} ${className}`}
        aria-label={`${username} avatar`}
      >
        {initials}
      </div>
    );
  }

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={`${username} avatar`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`rounded-full object-cover border border-white/15 bg-[#121225] shrink-0 ${sizeClasses[size]} ${className}`}
      />
    );
  }

  return (
    <div
      className={`rounded-full flex items-center justify-center font-display font-bold bg-gradient-to-br from-[#8B5CF6]/30 to-[#38BDF8]/20 border border-white/15 text-[#F8FAFC] shrink-0 ${sizeClasses[size]} ${className}`}
      aria-label={`${username} avatar`}
    >
      {avatarUrl === null && !initials ? <EyeOff className="w-4 h-4 text-[#A1A1AA]" /> : initials}
    </div>
  );
}
