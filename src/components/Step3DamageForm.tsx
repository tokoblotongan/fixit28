import React, { useEffect, useState } from 'react';
import { URGENT_FEE } from '../config/fixitConfig';
import { OrderScheduleType } from '../types/fixitTypes';
import { formatIDR } from '../utils/whatsappFormatter';

export interface Step3DamageFormProps {
  photoFile: File | null;
  notes: string;
  scheduleType: OrderScheduleType;
  scheduledDate: string;
  scheduledTimeSlot: string;
  onChangePhotoFile: (file: File | null) => void;
  onChangeNotes: (notes: string) => void;
  onChangeScheduleType: (type: OrderScheduleType) => void;
  onChangeScheduledDate: (date: string) => void;
  onChangeScheduledTimeSlot: (timeSlot: string) => void;
  onBack: () => void;
  onNext: () => void;
}

const TIME_SLOTS = [
  '08:00 - 10:00 WIB',
  '10:00 - 12:00 WIB',
  '13:00 - 15:00 WIB',
  '15:00 - 17:00 WIB',
];

export const Step3DamageForm: React.FC<Step3DamageFormProps> = ({
  photoFile,
  notes,
  scheduleType,
  scheduledDate,
  scheduledTimeSlot,
  onChangePhotoFile,
  onChangeNotes,
  onChangeScheduleType,
  onChangeScheduledDate,
  onChangeScheduledTimeSlot,
  onBack,
  onNext,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!photoFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(photoFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [photoFile]);

  const todayIso = new Date().toISOString().split('T')[0];

  const isScheduleValid =
    scheduleType === 'urgent' ||
    (scheduledDate.trim().length > 0 && scheduledTimeSlot.trim().length > 0);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Langkah 3 dari 4
        </span>
        <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-100">
          Foto Kerusakan & Jadwal Kunjungan
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Unggah foto kondisi kerusakan agar tukang dan admin TB Blotongan dapat
          menyiapkan peralatan yang tepat.
        </p>
      </div>

      {/* Upload Foto Kerusakan */}
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#1E293B]/60 p-4">
        <label
          htmlFor="damage-photo-input"
          className="block text-sm font-bold text-slate-100"
        >
          Foto Kondisi Kerusakan (Opsional namun Disarankan)
        </label>

        {!previewUrl ? (
          <label
            htmlFor="damage-photo-input"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#0F172A]/80 px-4 py-8 text-center transition hover:border-amber-500/70 hover:bg-amber-500/5"
          >
            <span className="text-2xl">📷</span>
            <span className="mt-2 text-sm font-bold text-slate-100">
              Pilih atau Ambil Foto Kerusakan
            </span>
            <span className="mt-1 text-xs text-slate-400">
              Format JPG, PNG, atau WebP
            </span>
          </label>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B1120]">
              <img
                src={previewUrl}
                alt="Preview foto kerusakan"
                className="max-h-64 w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-medium text-slate-300">
                {photoFile?.name}
              </span>
              <button
                type="button"
                onClick={() => onChangePhotoFile(null)}
                className="font-bold text-red-400 hover:underline"
              >
                Hapus Foto
              </button>
            </div>
          </div>
        )}

        <input
          id="damage-photo-input"
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            onChangePhotoFile(file);
          }}
          className="hidden"
        />
      </div>

      {/* Catatan Kerusakan */}
      <div className="rounded-xl border border-white/10 bg-[#1E293B]/60 p-4">
        <label
          htmlFor="damage-notes"
          className="block text-sm font-bold text-slate-100"
        >
          Catatan Detail Kerusakan
        </label>
        <textarea
          id="damage-notes"
          rows={3}
          placeholder="Contoh: Genteng bocor di bagian dapur dekat talang air, tinggi plafon sekitar 3,5 meter."
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          className="mt-2 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
        />
      </div>

      {/* Pilihan Jadwal */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-100">
          Pilih Waktu Penanganan
        </h3>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeScheduleType('urgent')}
            className={`rounded-xl border p-4 text-left transition ${
              scheduleType === 'urgent'
                ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                : 'border-white/10 bg-[#1E293B]/60 hover:border-white/20 hover:bg-[#1E293B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-100">
                ⚡ Darurat (Berangkat Segera)
              </span>
              <span className="rounded-md bg-amber-500 px-2 py-0.5 text-xs font-extrabold text-slate-950">
                +{formatIDR(URGENT_FEE)}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Prioritas penugasan tukang terdekat secepat mungkin (estimasi
              tiba 30–60 menit).
            </p>
          </button>

          <button
            type="button"
            onClick={() => onChangeScheduleType('scheduled')}
            className={`rounded-xl border p-4 text-left transition ${
              scheduleType === 'scheduled'
                ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                : 'border-white/10 bg-[#1E293B]/60 hover:border-white/20 hover:bg-[#1E293B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-100">
                📅 Terjadwal (Pilih Hari & Jam)
              </span>
              <span className="rounded-md border border-white/10 bg-[#0F172A] px-2 py-0.5 text-xs font-bold text-slate-300">
                Gratis Biaya Jadwal
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Tentukan tanggal dan sesi waktu kunjungan sesuai ketersediaan
              Anda di rumah.
            </p>
          </button>
        </div>

        {scheduleType === 'scheduled' && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#1E293B]/60 p-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="schedule-date"
                className="block text-xs font-bold uppercase tracking-wide text-slate-300"
              >
                Tanggal Kunjungan *
              </label>
              <input
                id="schedule-date"
                type="date"
                min={todayIso}
                value={scheduledDate}
                onChange={(e) => onChangeScheduledDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="schedule-slot"
                className="block text-xs font-bold uppercase tracking-wide text-slate-300"
              >
                Sesi Jam Kunjungan *
              </label>
              <select
                id="schedule-slot"
                value={scheduledTimeSlot}
                onChange={(e) => onChangeScheduledTimeSlot(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Pilih Jam --</option>
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Navigasi Langkah */}
      <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-white/10 bg-[#1E293B] px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-slate-700"
        >
          ← Kembali
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!isScheduleValid}
          className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lanjut ke Ringkasan & Konfirmasi →
        </button>
      </div>
    </div>
  );
};
