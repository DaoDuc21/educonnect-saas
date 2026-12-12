'use client';

import React from 'react';

interface PortalPageSkeletonProps {
  variant?: 'dashboard' | 'table' | 'schedule' | 'cards';
  label?: string;
}

export function PortalPageSkeleton({
  variant = 'cards',
  label = 'Đang tải dữ liệu',
}: PortalPageSkeletonProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1">
          <div className="h-5 w-48 bg-[#E2E8F0] rounded-lg" />
          <div className="h-3.5 w-72 max-w-full bg-[#F1F5F9] rounded-md" />
        </div>
        <div className="h-9 w-28 bg-[#E2E8F0] rounded-xl shrink-0" />
      </div>

      {variant === 'dashboard' || variant === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3"
            >
              <div className="h-3.5 w-24 bg-[#F1F5F9] rounded" />
              <div className="h-7 w-20 bg-[#E2E8F0] rounded-md" />
              <div className="h-3 w-32 bg-[#F1F5F9] rounded" />
            </div>
          ))}
        </div>
      ) : null}

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
        {variant === 'schedule' ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((col) => (
              <div key={col} className="space-y-3">
                <div className="h-8 bg-[#F1F5F9] rounded-lg" />
                <div className="h-24 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]" />
                <div className="h-20 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] flex items-center px-4 gap-4"
              >
                <div className="w-8 h-8 rounded-full bg-[#E2E8F0] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-48 max-w-full bg-[#E2E8F0] rounded" />
                  <div className="h-2.5 w-32 bg-[#F1F5F9] rounded" />
                </div>
                <div className="h-6 w-20 bg-[#F1F5F9] rounded-md shrink-0" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
