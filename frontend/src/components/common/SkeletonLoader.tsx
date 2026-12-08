import React from 'react';

export const SkeletonCard: React.FC = () => (
  <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm animate-pulse">
    <div className="flex justify-between items-start mb-4">
      <div className="w-24 h-4 bg-slate-200 rounded"></div>
      <div className="w-10 h-10 bg-slate-200 rounded-xl"></div>
    </div>
    <div className="w-32 h-8 bg-slate-200 rounded mb-4"></div>
    <div className="w-full h-4 bg-slate-100 rounded"></div>
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm animate-pulse">
    <div className="h-12 bg-slate-100 border-b border-slate-200"></div>
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="w-1/4 h-4 bg-slate-200 rounded"></div>
          <div className="w-1/4 h-4 bg-slate-100 rounded"></div>
          <div className="w-1/6 h-4 bg-slate-200 rounded"></div>
          <div className="w-1/8 h-6 bg-slate-100 rounded-full"></div>
        </div>
      ))}
    </div>
  </div>
);
