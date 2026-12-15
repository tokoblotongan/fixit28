import React from 'react';

interface StatusBadgeProps {
  status: string;
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  menunggu: {
    label: 'Menunggu',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  diterima: {
    label: 'Diterima',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  menuju_lokasi: {
    label: 'Menuju Lokasi',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  survei: {
    label: 'Survei',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  menunggu_persetujuan: {
    label: 'Menunggu ACC',
    className: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  disetujui: {
    label: 'Disetujui',
    className: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  dikerjakan: {
    label: 'Dikerjakan',
    className: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  selesai: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  ditolak: {
    label: 'Ditolak',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  kedaluwarsa: {
    label: 'Kedaluwarsa',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const key = status.toLowerCase();
  const meta = STATUS_META[key] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border ${meta.className}`}
    >
      {meta.label}
    </span>
  );
};
