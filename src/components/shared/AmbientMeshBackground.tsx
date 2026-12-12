'use client';

import React from 'react';

interface AmbientMeshBackgroundProps {
  variant?: 'page' | 'hero' | 'login' | 'section' | 'portal';
}

export function AmbientMeshBackground({ variant = 'hero' }: AmbientMeshBackgroundProps) {
  if (variant === 'portal') {
    return null;
  }

  if (variant === 'page') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0"
      >
        <div className="absolute inset-0 bg-architectural-grid opacity-55" />
        <div
          className="absolute -top-36 -left-32 w-[620px] h-[620px] rounded-full blur-3xl opacity-50"
          style={{
            background:
              'radial-gradient(circle, rgba(220, 38, 38, 0.14) 0%, rgba(234, 88, 12, 0.06) 52%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[18%] -right-36 w-[640px] h-[640px] rounded-full blur-3xl opacity-55"
          style={{
            background:
              'radial-gradient(circle, rgba(234, 88, 12, 0.15) 0%, rgba(245, 158, 11, 0.07) 54%, transparent 74%)',
          }}
        />
        <div
          className="absolute bottom-[-160px] left-[20%] w-[700px] h-[520px] rounded-full blur-3xl opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 158, 11, 0.14) 0%, rgba(220, 38, 38, 0.05) 55%, transparent 76%)',
          }}
        />
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.22]"
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="page-arc-warm" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DC2626" stopOpacity="0.28" />
              <stop offset="50%" stopColor="#EA580C" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M -120 220 Q 420 40 980 280 T 1560 190"
            stroke="url(#page-arc-warm)"
            strokeWidth="1.25"
            fill="none"
          />
          <path
            d="M -80 680 Q 480 510 1020 710 T 1540 580"
            stroke="url(#page-arc-warm)"
            strokeWidth="1"
            strokeDasharray="6 8"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'hero') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none z-0"
      >
        <div
          className="absolute top-6 left-[4%] w-[420px] h-[360px] rounded-full blur-3xl opacity-65"
          style={{
            background:
              'radial-gradient(circle, rgba(220, 38, 38, 0.12) 0%, rgba(234, 88, 12, 0.04) 58%, transparent 76%)',
          }}
        />
        <div
          className="absolute top-10 right-[8%] w-[460px] h-[380px] rounded-full blur-3xl opacity-60"
          style={{
            background:
              'radial-gradient(circle, rgba(234, 88, 12, 0.13) 0%, rgba(245, 158, 11, 0.05) 56%, transparent 76%)',
          }}
        />
      </div>
    );
  }

  if (variant === 'login') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0"
      >
        <div className="absolute inset-0 bg-architectural-grid opacity-70" />
        <div
          className="absolute -top-24 -left-24 w-[480px] h-[480px] rounded-full blur-3xl opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(220, 38, 38, 0.16) 0%, rgba(234, 88, 12, 0.06) 56%, transparent 74%)',
          }}
        />
        <div
          className="absolute -bottom-24 -right-24 w-[500px] h-[500px] rounded-full blur-3xl opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(234, 88, 12, 0.16) 0%, rgba(245, 158, 11, 0.06) 56%, transparent 74%)',
          }}
        />
      </div>
    );
  }

  return null;
}
