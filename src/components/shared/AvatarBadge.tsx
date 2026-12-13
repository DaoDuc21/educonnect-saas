'use client';

import React, { useState } from 'react';
import { sanitizeAvatarUrl } from '@/lib/utils';

interface AvatarBadgeProps {
  name: string;
  avatar?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  shape?: 'circle' | 'rounded';
  tone?: 'red' | 'slate' | 'emerald' | 'amber' | 'sky';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
};

const TONE_MAP = {
  red: 'bg-[#FFF1F2] text-[#DC2626] border-[#FECDD3]',
  slate: 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function AvatarBadge({
  name,
  avatar,
  size = 'sm',
  shape = 'circle',
  tone = 'red',
  className = '',
}: AvatarBadgeProps) {
  const [imgError, setImgError] = useState(false);
  const safeAvatar = !imgError ? sanitizeAvatarUrl(avatar) : undefined;
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';
  const initial = (name || 'U').trim().charAt(0).toUpperCase() || 'U';

  if (safeAvatar) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safeAvatar}
        alt={name}
        onError={() => setImgError(true)}
        className={`${SIZE_MAP[size]} ${radiusClass} object-cover border border-[#E2E8F0] shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      className={`${SIZE_MAP[size]} ${radiusClass} ${TONE_MAP[tone]} border font-bold inline-flex items-center justify-center shrink-0 select-none ${className}`}
      aria-label={name}
    >
      {initial}
    </span>
  );
}
