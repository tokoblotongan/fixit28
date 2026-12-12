import {
  Check,
  MessageCircle,
  Plus,
  ShieldCheck,
} from 'lucide-react';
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
    title: 'Mencari tukang terdekat',
    description: 'Kami sedang menghubungkan pesanan Anda ke tukang siap jalan.',
  },
  {
    status: 'accepted',
    title: 'Tukang siap',
    description: 'Tukang sudah menerima pesanan dan menyiapkan alat kerja.',
  },
  {
    status: 'on_the_way',
    title: 'Dalam perjalanan',
    description:
      'Tukang menuju rumah Anda (bersama bahan jika dipilih).',
  },
  {
    status: 'working',
    title: 'Sedang dikerjakan',
    description: 'Perbaikan sedang berlangsung di lokasi Anda.',
  },
  {
    status: 'completed',
    title: 'Selesai',
    description: 'Pekerjaan selesai dan garansi 7 hari aktif.',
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

  const activeStep =
    ORDER_STATUS_STEPS[currentStepIndex] ?? ORDER_STATUS_STEPS[0];

  const whatsappUrl = buildOrderWhatsAppUrl(order, store, service.title);

  return (
    <div className="space-y-5">
      {/* Banner Biru Status & ID Pesanan */}
      <section className="rounded-2xl bg-brand p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-extrabold text-white">
            ID {order.id}
          </span>
          <span className="text-xs font-semibold text-blue-100">
            Jarak {order.distanceFromStoreKm.toFixed(1)} km
          </span>
        </div>

        <h2 className="mt-3 text-xl font-extrabold leading-snug tracking-tight">
          {activeStep.title}
        </h2>
        <p className="mt-1 text-sm text-blue-100">{activeStep.description}</p>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ok px-4 py-3 text-sm font-extrabold text-white shadow-xs transition hover:brightness-110"
        >
          <MessageCircle className="h-5 w-5 shrink-0" />
          <span>Kirim ke WhatsApp toko</span>
        </a>
      </section>

      {/* Garis Waktu 5 Tahap Status */}
      <section className="card p-4">
        <h3 className="mb-4 text-sm font-extrabold text-ink">
          Perkembangan pesanan
        </h3>

        <ol className="space-y-4">
          {ORDER_STATUS_STEPS.map((step, index) => {
            const isCompleted = index < currentStepIndex;
            const isCurrent = index === currentStepIndex;

            return (
              <li key={step.status} className="flex items-start gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isCompleted
                        ? 'bg-brand text-white'
                        : isCurrent
                        ? 'bg-accent text-ink ring-4 ring-accent/25'
                        : 'border border-line bg-page text-muted'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" strokeWidth={2.8} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  {index < ORDER_STATUS_STEPS.length - 1 && (
                    <span
                      className={`mt-1 h-7 w-0.5 ${
                        isCompleted ? 'bg-brand' : 'bg-line'
                      }`}
                    />
                  )}
                </div>

                <div className="min-w-0 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-bold ${
                        isCurrent
                          ? 'text-ink'
                          : isCompleted
                          ? 'text-brand'
                          : 'text-muted'
                      }`}
                    >
                      {step.title}
                    </p>
                    {isCurrent && (
                      <span className="rounded-md bg-accent/25 px-2 py-0.5 text-[11px] font-extrabold text-ink">
                        Saat ini
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {step.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Info Garansi 7 Hari saat Selesai */}
        {order.status === 'completed' && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-ok">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-extrabold">
                Garansi perbaikan 7 hari aktif
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/85">
                Jika bagian yang sama bermasalah dalam 7 hari, hubungi{' '}
                {store.name} dengan kode <strong>{order.id}</strong> untuk cek
                ulang gratis.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Ringkasan Pesanan */}
      <section className="card space-y-3 p-4 text-sm">
        <h3 className="text-sm font-extrabold text-ink">Ringkasan pesanan</h3>

        <div className="space-y-2.5 border-t border-line pt-3">
          <div className="flex items-start justify-between gap-3">
            <span className="text-muted">Layanan</span>
            <span className="text-right font-bold text-ink">
              {service.title} ({order.quantity} {service.unitLabel})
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

          <div className="flex items-start justify-between gap-3">
            <span className="text-muted">Bahan</span>
            <span className="text-right font-semibold text-ink">
              {order.includeMaterialPackage
                ? `Sekalian bahannya (${formatIDR(order.materialSubtotal)})`
                : 'Jasa saja'}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <span className="text-muted">Alamat</span>
            <span className="text-right text-xs font-medium text-ink">
              {order.customerName} • {order.customerAddress}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-3">
          <span className="font-bold text-ink">Total perkiraan</span>
          <span className="text-lg font-extrabold text-brand">
            {formatIDR(order.totalPrice)}
          </span>
        </div>
      </section>

      {/* Petunjuk & Tombol Pesan Baru */}
      <div className="card space-y-3 p-4">
        <p className="text-xs text-muted">
          Untuk simulasi perubahan status, ketuk tombol{' '}
          <strong className="text-ink">Tukang / Admin</strong> di kanan atas.
        </p>

        <button
          type="button"
          onClick={onCreateNewOrder}
          className="btn-primary w-full"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
          <span>Buat pesanan baru</span>
        </button>
      </div>
    </div>
  );
};
