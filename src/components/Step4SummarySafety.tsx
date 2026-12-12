import React, { useState } from 'react';
import {
  CANCEL_VISIT_FEE,
  PLATFORM_FEE,
  URGENT_FEE,
} from '../config/fixitConfig';
import {
  FixitOrder,
  ServiceCategory,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';
import { formatIDR } from '../utils/whatsappFormatter';

export interface Step4SummarySafetyProps {
  orderDraft: Omit<FixitOrder, 'id' | 'status' | 'createdAt'>;
  service: ServiceCategory;
  store: StorePartner;
  assignedTukang?: TukangPartner;
  onBack: () => void;
  onConfirmOrder: () => void;
}

export const Step4SummarySafety: React.FC<Step4SummarySafetyProps> = ({
  orderDraft,
  service,
  store,
  assignedTukang,
  onBack,
  onConfirmOrder,
}) => {
  const [agreeSafety, setAgreeSafety] = useState(false);
  const [agreeOnSiteEstimate, setAgreeOnSiteEstimate] = useState(false);
  const [agreeCancelFee, setAgreeCancelFee] = useState(false);

  const allChecked = agreeSafety && agreeOnSiteEstimate && agreeCancelFee;

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Langkah 4 dari 4
        </span>
        <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-100">
          Ringkasan Biaya & Persetujuan Keselamatan
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Periksa kembali detail pesanan dan centang seluruh persetujuan kerja
          sebelum mengirim order.
        </p>
      </div>

      {/* Ringkasan Detail Pesanan */}
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#1E293B]/60 p-4 text-sm">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <span className="text-slate-400">Hub Toko Material</span>
          <span className="font-bold text-slate-100">{store.name}</span>
        </div>

        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <span className="text-slate-400">Layanan & Volume</span>
          <span className="font-bold text-slate-100">
            {service.title} ({orderDraft.quantity} {service.unitLabel})
          </span>
        </div>

        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <span className="text-slate-400">Pemesan & Lokasi</span>
          <span className="text-right font-semibold text-slate-100">
            {orderDraft.customerName} ({orderDraft.distanceFromStoreKm.toFixed(1)}{' '}
            km)
          </span>
        </div>

        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <span className="text-slate-400">Jadwal Pengerjaan</span>
          <span className="font-semibold text-slate-100">
            {orderDraft.scheduleType === 'urgent'
              ? 'Darurat (Berangkat Segera)'
              : `${orderDraft.scheduledDate} • ${orderDraft.scheduledTimeSlot}`}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-400">Mitra Tukang</span>
          <span className="font-semibold text-slate-100">
            {assignedTukang
              ? `${assignedTukang.name} (★ ${assignedTukang.rating.toFixed(1)})`
              : 'Penugasan Otomatis oleh Admin Toko'}
          </span>
        </div>
      </div>

      {/* Rincian Biaya Transparan */}
      <div className="space-y-2.5 rounded-xl border border-amber-500/25 bg-[#0B1120] p-5 text-sm shadow-inner">
        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
          Rincian Biaya Transparan
        </h3>

        <div className="flex justify-between text-slate-400">
          <span>
            Biaya Jasa ({orderDraft.quantity} {service.unitLabel} ×{' '}
            {formatIDR(service.basePrice)})
          </span>
          <span className="font-semibold text-slate-100">
            {formatIDR(orderDraft.serviceSubtotal)}
          </span>
        </div>

        {orderDraft.includeMaterialPackage && (
          <div className="flex justify-between text-slate-400">
            <span>
              Paket Material TB Blotongan ({orderDraft.quantity}{' '}
              {service.unitLabel})
            </span>
            <span className="font-semibold text-slate-100">
              {formatIDR(orderDraft.materialSubtotal)}
            </span>
          </div>
        )}

        {orderDraft.scheduleType === 'urgent' && (
          <div className="flex justify-between text-slate-400">
            <span>Biaya Layanan Darurat ({formatIDR(URGENT_FEE)})</span>
            <span className="font-semibold text-slate-100">
              {formatIDR(orderDraft.urgentFee)}
            </span>
          </div>
        )}

        <div className="flex justify-between text-slate-400">
          <span>Biaya Layanan & Aplikasi ({formatIDR(PLATFORM_FEE)})</span>
          <span className="font-semibold text-slate-100">
            {formatIDR(orderDraft.platformFee)}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-base font-bold text-slate-100">
            Total Estimasi Pembayaran
          </span>
          <span className="text-xl font-extrabold tracking-tight text-amber-400">
            {formatIDR(orderDraft.totalPrice)}
          </span>
        </div>
      </div>

      {/* 3 Checkbox Persetujuan Wajib */}
      <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
        <h3 className="text-sm font-bold text-amber-300">
          Persetujuan Keselamatan & Ketentuan Kerja (Wajib Dicentang)
        </h3>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-200">
          <input
            type="checkbox"
            checked={agreeSafety}
            onChange={(e) => setAgreeSafety(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-900 accent-amber-500"
          />
          <span>
            <strong className="text-white">
              Keamanan Area & Ketinggian:
            </strong>{' '}
            Saya memastikan akses kerja di lokasi aman, bebas kabel listrik
            terbuka, serta menginformasikan apabila pekerjaan berada di
            ketinggian yang memerlukan tangga khusus.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-200">
          <input
            type="checkbox"
            checked={agreeOnSiteEstimate}
            onChange={(e) => setAgreeOnSiteEstimate(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-900 accent-amber-500"
          />
          <span>
            <strong className="text-white">
              Konfirmasi Volume & Material Tambahan:
            </strong>{' '}
            Apabila ditemukan kerusakan tersembunyi di lokasi yang memerlukan
            tambahan satuan kerja atau material dari {store.name}, pengerjaan
            tambahan hanya dilakukan setelah persetujuan saya.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-200">
          <input
            type="checkbox"
            checked={agreeCancelFee}
            onChange={(e) => setAgreeCancelFee(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-900 accent-amber-500"
          />
          <span>
            <strong className="text-white">
              Kebijakan Pembatalan Kunjungan:
            </strong>{' '}
            Jika saya membatalkan pesanan secara sepihak setelah mitra tukang
            tiba di lokasi, saya bersedia membayar biaya kunjungan dan
            transportasi sebesar{' '}
            <strong className="text-amber-300">
              {formatIDR(CANCEL_VISIT_FEE)}
            </strong>
            .
          </span>
        </label>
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
          onClick={onConfirmOrder}
          disabled={!allChecked}
          className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Konfirmasi & Buat Order Fixit28 ✓
        </button>
      </div>
    </div>
  );
};
