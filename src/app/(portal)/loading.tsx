import React from 'react';

export default function PortalLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-3xl bg-white border border-slate-200/70" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-32 rounded-3xl bg-white border border-slate-200/70" />
        <div className="h-32 rounded-3xl bg-white border border-slate-200/70" />
        <div className="h-32 rounded-3xl bg-white border border-slate-200/70" />
      </div>
      <div className="h-96 rounded-3xl bg-white border border-slate-200/70" />
    </div>
  );
}
