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
    badgeClass: 'border border-white/15 bg-slate-800 text-slate-200',
  },
  {
    status: 'accepted',
    buttonLabel: 'Tukang Diterima',
    badgeClass: 'border border-sky-500/30 bg-sky-500/15 text-sky-300',
  },
  {
    status: 'on_the_way',
    buttonLabel: 'Dalam Perjalanan',
    badgeClass: 'border border-amber-500/30 bg-amber-500/15 text-amber-300',
  },
  {
    status: 'working',
    buttonLabel: 'Sedang Dikerjakan',
    badgeClass: 'border border-purple-500/30 bg-purple-500/15 text-purple-300',
  },
  {
    status: 'completed',
    buttonLabel: 'Selesai',
    badgeClass: 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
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
    <div className="space-y-6">
      {/* Ringkasan Operasional Toko */}
      <div className="rounded-2xl border border-white/10 bg-[#131C31] p-5 shadow-xl shadow-black/25">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-300">
              Dashboard Operasional Mitra & Toko
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-100">
              {store.name}
            </h2>
            <p className="text-xs text-slate-400">
              {store.address} • Radius Layanan {store.radiusKm} km
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl border border-white/10 bg-[#0B1120] px-4 py-2.5">
              <p className="text-xs text-slate-400">Order Berjalan</p>
              <p className="text-xl font-extrabold text-amber-400">
                {activeCount}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0B1120] px-4 py-2.5">
              <p className="text-xs text-slate-400">Order Selesai</p>
              <p className="text-xl font-extrabold text-emerald-400">
                {completedCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Pesanan Masuk */}
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-[#131C31]/70 p-10 text-center">
          <p className="text-base font-bold text-slate-100">
            Belum Ada Pesanan Masuk
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Pesanan yang dibuat melalui Mode Pelanggan akan langsung muncul di
            panel ini dan tersimpan otomatis di browser.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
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
              <div
                key={order.id}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#131C31] shadow-xl shadow-black/25"
              >
                {/* Header Kartu Order */}
                <div className="flex flex-col justify-between gap-2 border-b border-white/10 bg-[#0B1120]/80 px-5 py-3.5 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-slate-100">
                      {order.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${currentMeta.badgeClass}`}
                    >
                      {currentMeta.buttonLabel}
                    </span>
                    {order.scheduleType === 'urgent' && (
                      <span className="rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-0.5 text-xs font-extrabold text-red-300">
                        ⚡ DARURAT
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>
                      {new Date(order.createdAt).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectOrderForTracking(order.id)}
                      className="font-bold text-amber-400 hover:underline"
                    >
                      Lihat Pelacakan →
                    </button>
                  </div>
                </div>

                {/* Isi Detail Order */}
                <div className="space-y-4 p-5">
                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-400">
                        Pelanggan & Lokasi
                      </p>
                      <p className="font-bold text-slate-100">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-slate-300">
                        {order.customerPhone} •{' '}
                        {order.distanceFromStoreKm.toFixed(1)} km dari toko
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {order.customerAddress}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-400">
                        Layanan & Mitra Tukang
                      </p>
                      <p className="font-bold text-slate-100">
                        {serviceTitle} ({order.quantity} {unitLabel})
                      </p>
                      <p className="text-xs text-slate-300">
                        Tukang:{' '}
                        <span className="font-semibold text-slate-100">
                          {tukang ? tukang.name : 'Penugasan Admin'}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Jadwal:{' '}
                        {order.scheduleType === 'urgent'
                          ? 'Segera (Darurat)'
                          : `${order.scheduledDate} (${order.scheduledTimeSlot})`}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-xs font-semibold text-slate-400">
                        Total Tagihan Pelanggan
                      </p>
                      <p className="text-lg font-extrabold tracking-tight text-amber-400">
                        {formatIDR(order.totalPrice)}
                      </p>
                      <p className="text-xs text-slate-400">
                        Jasa {formatIDR(order.serviceSubtotal)} + Material{' '}
                        {formatIDR(order.materialSubtotal)}
                      </p>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                      >
                        Buka WA Order
                      </a>
                    </div>
                  </div>

                  {order.notes && order.notes.trim().length > 0 && (
                    <div className="rounded-lg border border-white/10 bg-[#0B1120] px-3 py-2 text-xs text-slate-300">
                      <span className="font-bold text-slate-100">
                        Catatan Kerusakan:{' '}
                      </span>
                      {order.notes}
                    </div>
                  )}

                  {/* Slip Persiapan Material TB Blotongan (Khusus jika includeMaterialPackage === true) */}
                  {order.includeMaterialPackage && service && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                      <div className="flex flex-col justify-between gap-2 border-b border-amber-500/20 pb-2.5 sm:flex-row sm:items-center">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                            Gudang & Kasir Material
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-100">
                            Slip Persiapan Material TB Blotongan
                          </h4>
                        </div>
                        <div className="text-left sm:text-right">
                          <span className="text-xs text-slate-300">
                            Estimasi Biaya Material ({order.quantity}{' '}
                            {service.unitLabel}):
                          </span>
                          <p className="text-sm font-extrabold text-amber-300">
                            {formatIDR(order.materialSubtotal)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3">
                        <p className="text-xs font-semibold text-slate-300">
                          Paket:{' '}
                          <span className="font-bold text-slate-100">
                            {service.materialPackageTitle}
                          </span>{' '}
                          × {order.quantity} {service.unitLabel}
                        </p>
                        <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {service.materialItems.map((item) => (
                            <li
                              key={item}
                              className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-100"
                            >
                              <span>✓ {item}</span>
                              <span className="font-bold text-amber-400">
                                {order.quantity} paket
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Kontrol Update Status Order */}
                  <div className="border-t border-white/10 pt-3">
                    <p className="mb-2 text-xs font-bold text-slate-300">
                      Perbarui Status Pengerjaan (Sinkron Real-Time ke
                      Pelanggan):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {STATUS_TRANSITIONS.map((item) => {
                        const isActive = order.status === item.status;
                        return (
                          <button
                            key={item.status}
                            type="button"
                            onClick={() =>
                              onUpdateOrderStatus(order.id, item.status)
                            }
                            className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                              isActive
                                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/25'
                                : 'border border-white/10 bg-[#1E293B] text-slate-300 hover:border-amber-500/40 hover:text-white'
                            }`}
                          >
                            {isActive
                              ? `● ${item.buttonLabel}`
                              : item.buttonLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
