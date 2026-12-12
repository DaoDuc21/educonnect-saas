'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: 'sm' | 'md';
  subtitle?: string;
  surface?: 'light' | 'neutral' | 'dark' | 'warm';
  className?: string;
}

/**
 * Biểu trưng hiện đại EduConnect (Red-Orange Modern).
 * Hình khối học thuật sắc nét, tương phản cao, không glow.
 */
export function BrandMark({
  size = 'md',
  subtitle,
  surface = 'light',
  className,
}: BrandMarkProps) {
  const isDark = surface === 'dark';
  const boxClass = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';

  return (
    <div className={cn('inline-flex items-center gap-2.5 min-w-0', className)}>
      <span
        aria-hidden="true"
        className={cn(
          boxClass,
          'shrink-0 inline-flex items-center justify-center bg-[#DC2626] text-white shadow-soft'
        )}
      >
        <svg
          width={size === 'sm' ? 16 : 18}
          height={size === 'sm' ? 16 : 18}
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="3.25"
            y="2.75"
            width="13.5"
            height="14.5"
            rx="2.25"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M6.5 7.25H13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.5 10.75H10.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.5 14.25H13.5" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      <div className="min-w-0">
        <span
          className={cn(
            'block font-bold tracking-[-0.02em] leading-none truncate',
            size === 'sm' ? 'text-[15px]' : 'text-[17px]',
            isDark ? 'text-white' : 'text-[#0F172A]'
          )}
        >
          EduConnect
        </span>
        {subtitle && (
          <span
            className={cn(
              'block text-[11px] font-medium leading-tight mt-1 truncate',
              isDark ? 'text-slate-400' : 'text-[#64748B]'
            )}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
