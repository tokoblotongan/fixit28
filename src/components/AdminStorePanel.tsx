import {
  Check,
  ClipboardList,
  ExternalLink,
  MessageCircle,
  PackageCheck,
  Zap,
} from 'lucide-react';
import React from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import {
  FixitOrder,
  OrderStatus,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';
import {
  buildOrderWhatsAppUrl,
  formatIDR,
} from '../utils/whatsappFormatter';

export interface AdminStorePanelProps {
  orders: FixitOrder[];
  store: StorePartner;
  tukangList: TukangPartner[];
  onUpdateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onSelectOrderForTracking: (orderId: string) => void;
}

const STATUS_TRANSITIONS: {
  status: OrderStatus;
  buttonLabel: string;
  badgeClass: string;
}[] = [
  {
    status: 'searching',
    buttonLabel: 'Mencari Tukang',
    badgeClass: 'bg-brand-soft text-brand',
  },
  {
    status: 'accepted',
    buttonLabel: 'Tukang Diterima',
    badgeClass: 'bg-blue-100 text-brand',
  },
  {
    status: 'on_the_way',
    buttonLabel: 'Dalam Perjalanan',
    badgeClass: 'bg-amber-100 text-amber-900',
  },
  {
    status: 'working',
    buttonLabel: 'Sedang Dikerjakan',
    badgeClass: 'bg-indigo-100 text-indigo-800',
  },
  {
    status: 'completed',
    buttonLabel: 'Selesai',
    badgeClass: 'bg-emerald-50 text-ok',
  },
];

export const AdminStorePanel: React.FC<AdminStorePanelProps> = ({
  orders,
  store,
  tukangList,
  onUpdateOrderStatus,
  onSelectOrderForTracking,
}) => {
  const activeCount = orders.filter((o) => o.status !== 'completed').length;
  const completedCount = orders.filter((o) => o.status === 'completed').length;

  return (
    <div className="space-y-5">
      {/* Ringkasan Operasional Toko */}
      <section className="rounded-2xl bg-brand p-5 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              Panel Tukang & Admin
            </span>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight">
              {store.name}
            </h2>
            <p className="mt-0.5 text-xs text-blue-100">
              {store.address} • Jangkauan {store.radiusKm} km
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-xl bg-white/15 px-4 py-2.5">
              <p className="text-xs text-blue-100">Berjalan</p>
              <p className="text-xl font-extrabold text-accent">
                {activeCount}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 px-4 py-2.5">
              <p className="text-xs text-blue-100">Selesai</p>
              <p className="text-xl font-extrabold text-white">
                {completedCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Daftar Pesanan Masuk */}
      {orders.length === 0 ? (
        <div className="card flex flex-col items-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <ClipboardList className="h-6 w-6" />
          </div>
          <p className="mt-3 text-base font-extrabold text-ink">
            Belum ada pesanan masuk
          </p>
          <p className="mt-1 max-w-xs text-xs text-muted">
            Pesanan yang dibuat pelanggan akan otomatis muncul di halaman ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const service = SERVICE_CATEGORIES.find(
              (s) => s.id === order.serviceId
            );
            const tukang = tukangList.find((t) => t.id === order.tukangId);
            const currentMeta =
              STATUS_TRANSITIONS.find((s) => s.status === order.status) ??
              STATUS_TRANSITIONS[0];
            const serviceTitle = service ? service.title : order.serviceId;
            const unitLabel = service ? service.unitLabel : 'satuan';
            const whatsappUrl = buildOrderWhatsAppUrl(
              order,
              store,
              serviceTitle
            );

            return (
              <article key={order.id} className="card overflow-hidden">
                {/* Header Kartu Order */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-page px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-ink">
                      {order.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${currentMeta.badgeClass}`}
                    >
                      {currentMeta.buttonLabel}
                    </span>
                    {order.scheduleType === 'urgent' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-extrabold text-danger">
                        <Zap className="h-3 w-3 fill-current" />
                        <span>Darurat</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectOrderForTracking(order.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                  >
                    <span>Pantau</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Isi Detail Order */}
                <div className="space-y-4 p-4">
                  <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-muted">
                        Pemesan & alamat
                      </p>
                      <p className="font-bold text-ink">{order.customerName}</p>
                      <p className="text-xs text-muted">
                        {order.customerPhone} •{' '}
                        {order.distanceFromStoreKm.toFixed(1)} km
                      </p>
                      <p className="mt-1 text-xs text-ink">
                        {order.customerAddress}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-muted">
                        Layanan & tukang
                      </p>
                      <p className="font-bold text-ink">
                        {serviceTitle} ({order.quantity} {unitLabel})
                      </p>
                      <p className="text-xs text-muted">
                        Tukang:{' '}
                        <span className="font-semibold text-ink">
                          {tukang ? tukang.name : 'Dipilihkan admin'}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Waktu:{' '}
                        <span className="font-semibold text-ink">
                          {order.scheduleType === 'urgent'
                            ? 'Sekarang (darurat)'
                            : `${order.scheduledDate} (${order.scheduledTimeSlot})`}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Total & Tombol WA */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-page p-3">
                    <div>
                      <p className="text-xs text-muted">Total perkiraan</p>
                      <p className="text-base font-extrabold text-brand">
                        {formatIDR(order.totalPrice)}
                      </p>
                      <p className="text-[11px] text-muted">
                        Jasa {formatIDR(order.serviceSubtotal)} + Bahan{' '}
                        {formatIDR(order.materialSubtotal)}
                      </p>
                    </div>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-ok px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:brightness-110"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Kirim WA Order</span>
                    </a>
                  </div>

                  {order.notes && order.notes.trim().length > 0 && (
                    <div className="rounded-xl border border-line bg-page px-3.5 py-2.5 text-xs text-ink">
                      <span className="font-bold text-muted">Catatan: </span>
                      {order.notes}
                    </div>
                  )}

                  {/* Slip Persiapan Material TB Blotongan */}
                  {order.includeMaterialPackage && service && (
                    <div className="rounded-2xl border border-brand/30 bg-brand-soft/60 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-brand/15 pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                            <PackageCheck className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-brand">
                              Siapkan bahan toko
                            </p>
                            <h3 className="text-sm font-extrabold text-ink">
                              Slip Persiapan Material TB Blotongan
                            </h3>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <span className="text-[11px] text-muted">
                            Perkiraan bahan ({order.quantity}{' '}
                            {service.unitLabel})
                          </span>
                          <p className="text-sm font-extrabold text-brand">
                            {formatIDR(order.materialSubtotal)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <p className="text-xs font-semibold text-muted">
                          Paket:{' '}
                          <span className="font-bold text-ink">
                            {service.materialPackageTitle}
                          </span>{' '}
                          × {order.quantity} {service.unitLabel}
                        </p>
                        <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {service.materialItems.map((item) => (
                            <li
                              key={item}
                              className="flex items-center justify-between rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Check className="h-3.5 w-3.5 text-ok" />
                                <span>{item}</span>
                              </span>
                              <span className="font-extrabold text-brand">
                                {order.quantity} paket
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Kontrol Update Status Order */}
                  <div className="border-t border-line pt-3">
                    <p className="mb-2 text-xs font-bold text-ink">
                      Ubah status pekerjaan:
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                      {STATUS_TRANSITIONS.map((item) => {
                        const isActive = order.status === item.status;
                        return (
                          <button
                            key={item.status}
                            type="button"
                            onClick={() =>
                              onUpdateOrderStatus(order.id, item.status)
                            }
                            aria-pressed={isActive}
                            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                              isActive
                                ? 'bg-brand text-white shadow-xs'
                                : 'border border-line bg-white text-ink hover:border-brand hover:bg-brand-soft'
                            }`}
                          >
                            {isActive && (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{item.buttonLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
