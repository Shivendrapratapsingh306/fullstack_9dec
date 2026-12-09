import React from 'react';

export function CardSkeleton() {
  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card animate-pulse space-y-4">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-slate-200" />
        <div className="flex-1 space-y-2">
          <div className="h-5 bg-slate-200 rounded w-1/2" />
          <div className="h-3.5 bg-slate-200 rounded w-3/4" />
        </div>
      </div>
      <div className="h-24 bg-slate-100 rounded-2xl" />
      <div className="flex gap-2">
        <div className="h-6 w-20 bg-slate-200 rounded-full" />
        <div className="h-6 w-24 bg-slate-200 rounded-full" />
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3 animate-pulse"
        >
          <div className="w-11 h-11 rounded-full bg-slate-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-200 rounded w-1/3" />
            <div className="h-3 bg-slate-100 rounded w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
