import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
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
    <div className="space-y-5">
      <div>
        <h2 className="title">Cek pesanan Anda</h2>
        <p className="mt-1 text-sm text-muted">
          Pastikan detail pekerjaan dan biaya sudah sesuai sebelum pesan.
        </p>
      </div>

      {/* Ringkasan Detail Pesanan */}
      <div className="card space-y-3 p-4 text-sm">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <span className="text-muted">Layanan</span>
          <span className="text-right font-bold text-ink">
            {service.title} ({orderDraft.quantity} {service.unitLabel})
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <span className="text-muted">Bahan</span>
          <span className="text-right font-bold text-ink">
            {orderDraft.includeMaterialPackage
              ? `Sekalian bahannya (${service.materialPackageTitle})`
              : 'Jasa saja'}
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <span className="text-muted">Pemesan & lokasi</span>
          <span className="text-right font-semibold text-ink">
            {orderDraft.customerName} ({orderDraft.distanceFromStoreKm.toFixed(1)}{' '}
            km dari {store.name})
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <span className="text-muted">Jadwal</span>
          <span className="text-right font-semibold text-ink">
            {orderDraft.scheduleType === 'urgent'
              ? 'Darurat (berangkat segera)'
              : `${orderDraft.scheduledDate} • ${orderDraft.scheduledTimeSlot}`}
          </span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <span className="text-muted">Tukang</span>
          <span className="text-right font-semibold text-ink">
            {assignedTukang
              ? `${assignedTukang.name} (${assignedTukang.rating.toFixed(1)})`
              : 'Dipilihkan admin toko'}
          </span>
        </div>
      </div>

      {/* Rincian Biaya Transparan */}
      <div className="card space-y-2.5 p-4 text-sm">
        <h3 className="text-sm font-extrabold text-ink">Rincian biaya</h3>

        <div className="flex justify-between gap-3 text-muted">
          <span>
            Biaya jasa ({orderDraft.quantity} {service.unitLabel} ×{' '}
            {formatIDR(service.basePrice)})
          </span>
          <span className="shrink-0 font-semibold text-ink">
            {formatIDR(orderDraft.serviceSubtotal)}
          </span>
        </div>

        {orderDraft.includeMaterialPackage && (
          <div className="flex justify-between gap-3 text-muted">
            <span>
              Paket bahan {store.name} ({orderDraft.quantity}{' '}
              {service.unitLabel})
            </span>
            <span className="shrink-0 font-semibold text-ink">
              {formatIDR(orderDraft.materialSubtotal)}
            </span>
          </div>
        )}

        {orderDraft.scheduleType === 'urgent' && (
          <div className="flex justify-between gap-3 text-muted">
            <span>Biaya datang segera ({formatIDR(URGENT_FEE)})</span>
            <span className="shrink-0 font-semibold text-ink">
              {formatIDR(orderDraft.urgentFee)}
            </span>
          </div>
        )}

        <div className="flex justify-between gap-3 text-muted">
          <span>Biaya layanan ({formatIDR(PLATFORM_FEE)})</span>
          <span className="shrink-0 font-semibold text-ink">
            {formatIDR(orderDraft.platformFee)}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-3">
          <span className="text-base font-extrabold text-ink">
            Total perkiraan
          </span>
          <span className="text-xl font-extrabold tracking-tight text-brand">
            {formatIDR(orderDraft.totalPrice)}
          </span>
        </div>
      </div>

      {/* 3 Centang Keselamatan & Ketentuan Kerja */}
      <div className="card space-y-3.5 border-brand/30 bg-brand-soft/45 p-4">
        <div className="flex items-center gap-2 text-brand">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          <h3 className="text-sm font-extrabold text-ink">
            Persetujuan kerja & keselamatan (wajib dicentang)
          </h3>
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink">
          <input
            type="checkbox"
            checked={agreeSafety}
            onChange={(e) => setAgreeSafety(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line bg-white accent-brand"
          />
          <span>
            <strong>Keamanan area & ketinggian:</strong> Saya memastikan area
            kerja aman, bebas kabel listrik terbuka, dan memberi tahu jika butuh
            tangga khusus.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink">
          <input
            type="checkbox"
            checked={agreeOnSiteEstimate}
            onChange={(e) => setAgreeOnSiteEstimate(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line bg-white accent-brand"
          />
          <span>
            <strong>Tambahan bahan di lokasi:</strong> Jika ditemukan kerusakan
            lain yang butuh tambahan kerja atau bahan dari {store.name}, hanya
            dikerjakan setelah saya setuju.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink">
          <input
            type="checkbox"
            checked={agreeCancelFee}
            onChange={(e) => setAgreeCancelFee(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line bg-white accent-brand"
          />
          <span>
            <strong>Pembatalan mendadak:</strong> Jika saya membatalkan sepihak
            saat tukang sudah tiba di rumah, saya bersedia membayar biaya datang{' '}
            <strong className="text-brand">
              {formatIDR(CANCEL_VISIT_FEE)}
            </strong>
            .
          </span>
        </label>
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
          onClick={onConfirmOrder}
          disabled={!allChecked}
          className="btn-primary w-full sm:w-auto"
        >
          <CheckCircle2 className="h-5 w-5" strokeWidth={2.4} />
          <span>Konfirmasi & Buat Order</span>
        </button>
      </div>
    </div>
  );
};
