import React from 'react';
import {
  FixitOrder,
  OrderStatus,
  ServiceCategory,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';
import {
  buildOrderWhatsAppUrl,
  formatIDR,
} from '../utils/whatsappFormatter';

export interface Step5OrderTrackingProps {
  order: FixitOrder;
  service: ServiceCategory;
  store: StorePartner;
  assignedTukang?: TukangPartner;
  onCreateNewOrder: () => void;
}

interface StatusStepItem {
  status: OrderStatus;
  title: string;
  description: string;
}

const ORDER_STATUS_STEPS: StatusStepItem[] = [
  {
    status: 'searching',
    title: 'Mencari Tukang Terdekat',
    description:
      'Sistem memverifikasi ketersediaan tukang terverifikasi di sekitar lokasi Anda.',
  },
  {
    status: 'accepted',
    title: 'Tukang Diterima',
    description:
      'Mitra tukang telah mengonfirmasi pesanan dan menyiapkan peralatan kerja.',
  },
  {
    status: 'on_the_way',
    title: 'Dalam Perjalanan',
    description:
      'Tukang (bersama paket material TB Blotongan jika dipilih) sedang menuju lokasi Anda.',
  },
  {
    status: 'working',
    title: 'Sedang Dikerjakan',
    description:
      'Perbaikan berlangsung sesuai volume dan standar keamanan yang disepakati.',
  },
  {
    status: 'completed',
    title: 'Pekerjaan Selesai',
    description:
      'Pekerjaan telah selesai diperiksa dan masuk masa garansi retensi.',
  },
];

export const Step5OrderTracking: React.FC<Step5OrderTrackingProps> = ({
  order,
  service,
  store,
  assignedTukang,
  onCreateNewOrder,
}) => {
  const currentStepIndex = ORDER_STATUS_STEPS.findIndex(
    (step) => step.status === order.status
  );

  const whatsappUrl = buildOrderWhatsAppUrl(order, store, service.title);

  return (
    <div className="space-y-6">
      {/* Header Status Order */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B1120] p-5 sm:flex-row sm:items-center">
        <div>
          <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
            ID Order: {order.id}
          </span>
          <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-100">
            Pelacakan Pesanan Real-Time
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Hub Toko: <span className="text-slate-200">{store.name}</span> •
            Jarak: {order.distanceFromStoreKm.toFixed(1)} km
          </p>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
        >
          <span>💬</span>
          <span>Kirim Rincian ke WhatsApp Toko</span>
        </a>
      </div>

      {/* Stepper Progres Status */}
      <div className="rounded-xl border border-white/10 bg-[#1E293B]/60 p-5">
        <h3 className="mb-4 text-sm font-bold text-slate-100">
          Status Pengerjaan Saat Ini
        </h3>

        <ol className="space-y-4">
          {ORDER_STATUS_STEPS.map((step, index) => {
            const isCompleted = index < currentStepIndex;
            const isCurrent = index === currentStepIndex;

            return (
              <li key={step.status} className="flex items-start gap-3.5">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isCompleted
                        ? 'bg-emerald-500 text-slate-950'
                        : isCurrent
                        ? 'bg-amber-500 text-slate-950 ring-4 ring-amber-500/20'
                        : 'border border-white/10 bg-[#0F172A] text-slate-500'
                    }`}
                  >
                    {isCompleted ? '✓' : index + 1}
                  </span>
                  {index < ORDER_STATUS_STEPS.length - 1 && (
                    <span
                      className={`mt-1 h-7 w-0.5 ${
                        isCompleted ? 'bg-emerald-500' : 'bg-slate-800'
                      }`}
                    />
                  )}
                </div>

                <div className="pt-0.5">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-bold ${
                        isCurrent
                          ? 'text-amber-400'
                          : isCompleted
                          ? 'text-slate-100'
                          : 'text-slate-500'
                      }`}
                    >
                      {step.title}
                    </p>
                    {isCurrent && (
                      <span className="rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                        Aktif
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {step.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Catatan Garansi Retensi 7 Hari saat Selesai */}
        {order.status === 'completed' && (
          <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-100">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-slate-950">
                🛡️
              </span>
              <div>
                <p className="text-sm font-extrabold text-emerald-300">
                  Garansi Retensi Perbaikan 7 Hari Aktif
                </p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-200/90">
                  Pekerjaan dilindungi garansi retensi selama{' '}
                  <strong className="text-white">7 hari kalender</strong> sejak
                  dinyatakan selesai. Jika terjadi kebocoran ulang atau kendala
                  pada titik yang sama, hubungi {store.name} dengan menyertakan
                  ID Order <strong className="text-white">{order.id}</strong>{' '}
                  untuk pengecekan ulang gratis.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ringkasan Pesanan Aktif */}
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#1E293B]/60 p-5 text-sm">
        <h3 className="text-sm font-bold text-slate-100">
          Ringkasan Pesanan Anda
        </h3>

        <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">Layanan</p>
            <p className="font-bold text-slate-100">
              {service.title} ({order.quantity} {service.unitLabel})
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Mitra Tukang</p>
            <p className="font-bold text-slate-100">
              {assignedTukang
                ? `${assignedTukang.name} (★ ${assignedTukang.rating.toFixed(1)})`
                : 'Penugasan Admin Toko'}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Pemesan & Alamat</p>
            <p className="font-semibold text-slate-200">
              {order.customerName} ({order.customerPhone})
            </p>
            <p className="text-xs text-slate-400">{order.customerAddress}</p>
          </div>

          <div>
            <p className="text-xs text-slate-400">Paket Material</p>
            <p className="font-semibold text-slate-200">
              {order.includeMaterialPackage
                ? `${service.materialPackageTitle} (${formatIDR(
                    order.materialSubtotal
                  )})`
                : 'Tanpa Paket Material (Jasa Saja)'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <span className="font-bold text-slate-300">Total Pembayaran</span>
          <span className="text-lg font-extrabold tracking-tight text-amber-400">
            {formatIDR(order.totalPrice)}
          </span>
        </div>
      </div>

      {/* Tombol Buat Pesanan Baru */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B1120] p-4 sm:flex-row">
        <p className="text-xs text-slate-400">
          Tip: Anda dapat mengubah progres status pesanan melalui tab{' '}
          <strong className="text-slate-200">Mode Tukang & Admin Toko</strong>{' '}
          di bagian atas.
        </p>
        <button
          type="button"
          onClick={onCreateNewOrder}
          className="w-full shrink-0 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 sm:w-auto"
        >
          + Buat Pesanan Baru
        </button>
      </div>
    </div>
  );
};
