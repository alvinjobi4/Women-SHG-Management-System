import React from 'react';
import { Download } from 'lucide-react';
import { exportToCsv } from '../../utils/formatters';

interface ExportCsvButtonProps {
  filename: string;
  data: Record<string, any>[];
  label?: string;
  className?: string;
}

export const ExportCsvButton: React.FC<ExportCsvButtonProps> = ({
  filename,
  data,
  label = 'Export CSV',
  className = '',
}) => {
  const handleExport = () => {
    if (!data || data.length === 0) return;
    exportToCsv(filename, data);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={!data || data.length === 0}
      className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      <Download className="w-3.5 h-3.5 text-slate-500" />
      <span>{label}</span>
    </button>
  );
};
