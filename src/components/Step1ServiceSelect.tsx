import React from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { ServiceCategory } from '../types/fixitTypes';
import { formatIDR } from '../utils/whatsappFormatter';

export interface Step1ServiceSelectProps {
  selectedServiceId: string;
  quantity: number;
  includeMaterialPackage: boolean;
  storeName: string;
  onSelectService: (serviceId: string) => void;
  onChangeQuantity: (quantity: number) => void;
  onToggleMaterialPackage: (include: boolean) => void;
  onNext: () => void;
}

export const Step1ServiceSelect: React.FC<Step1ServiceSelectProps> = ({
  selectedServiceId,
  quantity,
  includeMaterialPackage,
  storeName,
  onSelectService,
  onChangeQuantity,
  onToggleMaterialPackage,
  onNext,
}) => {
  const activeService: ServiceCategory | undefined = SERVICE_CATEGORIES.find(
    (item) => item.id === selectedServiceId
  );

  const safeQuantity = Math.max(1, quantity);
  const serviceSubtotal = activeService
    ? activeService.basePrice * safeQuantity
    : 0;
  const materialSubtotal =
    activeService && includeMaterialPackage
      ? activeService.materialPackagePrice * safeQuantity
      : 0;
  const estimatedSubtotal = serviceSubtotal + materialSubtotal;

  const handleDecrement = () => {
    if (safeQuantity > 1) {
      onChangeQuantity(safeQuantity - 1);
    }
  };

  const handleIncrement = () => {
    onChangeQuantity(safeQuantity + 1);
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Langkah 1 dari 4
        </span>
        <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-100">
          Pilih Jenis Layanan & Paket Material
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Tentukan jenis perbaikan, volume pekerjaan, dan kebutuhan suplai
          material dari <span className="text-slate-200">{storeName}</span>.
        </p>
      </div>

      {/* Pilihan Kategori Layanan */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {SERVICE_CATEGORIES.map((service) => {
          const isSelected = service.id === selectedServiceId;
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => onSelectService(service.id)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-amber-500 bg-amber-500/10 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/40'
                  : 'border-white/10 bg-[#1E293B]/70 hover:border-amber-400/50 hover:bg-[#1E293B]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-100">{service.title}</h3>
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-600 bg-slate-900'
                    }`}
                  >
                    {isSelected && (
                      <span className="h-2 w-2 rounded-full bg-slate-950" />
                    )}
                  </span>
                </div>
                <p className="mt-3 text-xs text-slate-400">
                  Tarif Jasa Dasar:
                </p>
                <p className="mt-0.5 text-lg font-extrabold tracking-tight text-white">
                  {formatIDR(service.basePrice)}{' '}
                  <span className="text-xs font-medium text-slate-400">
                    / {service.unitLabel}
                  </span>
                </p>
              </div>

              <div className="mt-3.5 border-t border-white/10 pt-2.5 text-xs font-medium text-amber-300">
                Paket Material: +{formatIDR(service.materialPackagePrice)}/
                {service.unitLabel}
              </div>
            </button>
          );
        })}
      </div>

      {activeService && (
        <>
          {/* Pengaturan Kuantitas */}
          <div className="rounded-xl border border-white/10 bg-[#1E293B]/60 p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <label
                  htmlFor="service-quantity"
                  className="block text-sm font-bold text-slate-100"
                >
                  Volume / Jumlah Pekerjaan ({activeService.unitLabel})
                </label>
                <p className="text-xs text-slate-400">
                  Minimal pemesanan 1 {activeService.unitLabel}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={safeQuantity <= 1}
                  aria-label="Kurangi jumlah"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0F172A] text-lg font-bold text-slate-100 transition hover:border-amber-500/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>
                <input
                  id="service-quantity"
                  type="number"
                  min={1}
                  value={safeQuantity}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    onChangeQuantity(
                      Number.isNaN(parsed) || parsed < 1 ? 1 : parsed
                    );
                  }}
                  className="h-10 w-20 rounded-lg border border-white/10 bg-[#0F172A] text-center text-base font-extrabold text-amber-400 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleIncrement}
                  aria-label="Tambah jumlah"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0F172A] text-lg font-bold text-slate-100 transition hover:border-amber-500/50 hover:bg-slate-800"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Opsi Paket Material */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-100">
              Opsi Penyediaan Material
            </h3>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onToggleMaterialPackage(false)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  !includeMaterialPackage
                    ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                    : 'border-white/10 bg-[#1E293B]/60 hover:border-white/20 hover:bg-[#1E293B]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-100">
                    Jasa Tukang Saja
                  </span>
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-slate-300 ring-1 ring-white/10">
                    {formatIDR(0)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Material sudah Anda siapkan sendiri di lokasi rumah.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onToggleMaterialPackage(true)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  includeMaterialPackage
                    ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                    : 'border-white/10 bg-[#1E293B]/60 hover:border-white/20 hover:bg-[#1E293B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">
                    Bundling Material TB Blotongan
                  </span>
                  <span className="shrink-0 rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-extrabold text-amber-300">
                    +{formatIDR(activeService.materialPackagePrice)}/
                    {activeService.unitLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-300">
                  {activeService.materialPackageTitle}
                </p>
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {activeService.materialItems.map((item) => (
                    <li
                      key={item}
                      className="rounded-md border border-white/10 bg-[#0F172A] px-2.5 py-1 text-xs font-medium text-slate-200"
                    >
                      • {item}
                    </li>
                  ))}
                </ul>
              </button>
            </div>
          </div>

          {/* Ringkasan Subtotal Langkah 1 */}
          <div className="rounded-xl border border-white/10 bg-[#0B1120] p-4 shadow-inner">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>
                  Jasa ({safeQuantity} {activeService.unitLabel} ×{' '}
                  {formatIDR(activeService.basePrice)})
                </span>
                <span className="font-semibold text-slate-100">
                  {formatIDR(serviceSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>
                  Bundling Material{' '}
                  {includeMaterialPackage
                    ? `(${safeQuantity} ${activeService.unitLabel})`
                    : '(Tidak dipilih)'}
                </span>
                <span className="font-semibold text-slate-100">
                  {formatIDR(materialSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                <span className="font-semibold text-slate-200">
                  Estimasi Subtotal Layanan
                </span>
                <span className="text-lg font-extrabold tracking-tight text-amber-400">
                  {formatIDR(estimatedSubtotal)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          disabled={!activeService}
          className="w-full rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          Lanjut ke Lokasi & Radius →
        </button>
      </div>
    </div>
  );
};
