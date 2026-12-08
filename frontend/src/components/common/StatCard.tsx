import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  colorScheme?: 'purple' | 'emerald' | 'amber' | 'blue' | 'indigo' | 'rose';
  trend?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  colorScheme = 'purple',
  trend,
}) => {
  const schemeStyles = {
    purple: {
      iconBg: 'bg-purple-100 text-purple-700',
      border: 'border-purple-100 hover:border-purple-200',
      accent: 'text-purple-600',
    },
    emerald: {
      iconBg: 'bg-emerald-100 text-emerald-700',
      border: 'border-emerald-100 hover:border-emerald-200',
      accent: 'text-emerald-600',
    },
    amber: {
      iconBg: 'bg-amber-100 text-amber-700',
      border: 'border-amber-100 hover:border-amber-200',
      accent: 'text-amber-600',
    },
    blue: {
      iconBg: 'bg-blue-100 text-blue-700',
      border: 'border-blue-100 hover:border-blue-200',
      accent: 'text-blue-600',
    },
    indigo: {
      iconBg: 'bg-indigo-100 text-indigo-700',
      border: 'border-indigo-100 hover:border-indigo-200',
      accent: 'text-indigo-600',
    },
    rose: {
      iconBg: 'bg-rose-100 text-rose-700',
      border: 'border-rose-100 hover:border-rose-200',
      accent: 'text-rose-600',
    },
  }[colorScheme];

  return (
    <div
      className={`bg-white rounded-2xl p-6 border shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between ${schemeStyles.border}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{value}</h3>
        </div>
        <div className={`p-3 rounded-xl ${schemeStyles.iconBg}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      {(subtitle || trend) && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          {subtitle && <span>{subtitle}</span>}
          {trend && <span className={`font-semibold ${schemeStyles.accent}`}>{trend}</span>}
        </div>
      )}
    </div>
  );
};
