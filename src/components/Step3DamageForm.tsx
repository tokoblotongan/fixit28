import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Trash2,
  Zap,
} from 'lucide-react';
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
    <div className="space-y-5">
      <div>
        <h2 className="title">Ceritakan kerusakannya</h2>
        <p className="mt-1 text-sm text-muted">
          Tambahkan foto dan catatan supaya tukang bawa alat yang pas.
        </p>
      </div>

      {/* Area Unggah Foto Besar */}
      <div className="card space-y-3 p-4">
        <label
          htmlFor="damage-photo-input"
          className="block text-sm font-bold text-ink"
        >
          Foto kerusakan (opsional)
        </label>

        {!previewUrl ? (
          <label
            htmlFor="damage-photo-input"
            className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand/35 bg-brand-soft/60 px-4 py-7 text-center transition hover:border-brand hover:bg-brand-soft"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white shadow-xs">
              <Camera className="h-6 w-6" strokeWidth={2.2} />
            </div>
            <span className="mt-3 text-sm font-bold text-ink">
              Ketuk untuk ambil atau pilih foto
            </span>
            <span className="mt-1 text-xs text-muted">
              Bantu tukang melihat bagian yang rusak
            </span>
          </label>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-line bg-page">
              <img
                src={previewUrl}
                alt="Pratinjau foto kerusakan"
                className="max-h-60 w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold text-ink">
                {photoFile?.name}
              </span>
              <button
                type="button"
                onClick={() => onChangePhotoFile(null)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 font-bold text-danger transition hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus foto</span>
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
      <div className="card p-4">
        <label
          htmlFor="damage-notes"
          className="block text-sm font-bold text-ink"
        >
          Catatan tambahan
        </label>
        <textarea
          id="damage-notes"
          rows={3}
          placeholder="Contoh: Genteng bocor di dapur dekat talang, tinggi atap sekitar 3,5 meter."
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          className="input mt-2 min-h-[88px]"
        />
      </div>

      {/* Pilihan Waktu */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-ink">Kapan tukang datang?</h3>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeScheduleType('urgent')}
            aria-pressed={scheduleType === 'urgent'}
            className={`flex items-start justify-between gap-3 p-4 text-left transition ${
              scheduleType === 'urgent'
                ? 'card-selected'
                : 'card hover:border-brand/50'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-accent" fill="currentColor" />
                <span className="text-sm font-bold text-ink">
                  Sekarang (darurat)
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-brand">
                +{formatIDR(URGENT_FEE)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Tukang terdekat langsung berangkat (sekitar 30–60 menit).
              </p>
            </div>

            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                scheduleType === 'urgent'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-page text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeScheduleType('scheduled')}
            aria-pressed={scheduleType === 'scheduled'}
            className={`flex items-start justify-between gap-3 p-4 text-left transition ${
              scheduleType === 'scheduled'
                ? 'card-selected'
                : 'card hover:border-brand/50'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-brand" />
                <span className="text-sm font-bold text-ink">
                  Terjadwal (pilih jam)
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-ok">
                Gratis biaya jadwal
              </p>
              <p className="mt-1 text-xs text-muted">
                Pilih tanggal dan sesi jam sesuai waktu luang Anda.
              </p>
            </div>

            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                scheduleType === 'scheduled'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-page text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
            </span>
          </button>
        </div>

        {scheduleType === 'scheduled' && (
          <div className="card grid grid-cols-1 gap-3.5 p-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="schedule-date"
                className="block text-sm font-bold text-ink"
              >
                Tanggal kunjungan *
              </label>
              <input
                id="schedule-date"
                type="date"
                min={todayIso}
                value={scheduledDate}
                onChange={(e) => onChangeScheduledDate(e.target.value)}
                className="input mt-1.5"
              />
            </div>

            <div>
              <label
                htmlFor="schedule-slot"
                className="block text-sm font-bold text-ink"
              >
                Pilih jam *
              </label>
              <select
                id="schedule-slot"
                value={scheduledTimeSlot}
                onChange={(e) => onChangeScheduledTimeSlot(e.target.value)}
                className="input mt-1.5"
              >
                <option value="">-- Pilih jam kunjungan --</option>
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

      {/* Tombol Navigasi Bawah */}
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary w-full sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!isScheduleValid}
          className="btn-primary w-full sm:w-auto"
        >
          <span>Lanjut cek pesanan</span>
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
};
