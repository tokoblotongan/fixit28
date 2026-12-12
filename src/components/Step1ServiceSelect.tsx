import {
  ArrowRight,
  Check,
  Droplets,
  Grid3x3,
  House,
  Minus,
  Package,
  Plus,
  Wrench,
} from 'lucide-react';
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

const renderServiceIcon = (serviceId: string) => {
  switch (serviceId) {
    case 'roof-leak':
      return <House className="h-6 w-6" strokeWidth={2.2} />;
    case 'sink-repair':
      return <Droplets className="h-6 w-6" strokeWidth={2.2} />;
    case 'tile-work':
      return <Grid3x3 className="h-6 w-6" strokeWidth={2.2} />;
    default:
      return <Wrench className="h-6 w-6" strokeWidth={2.2} />;
  }
};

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
    <div className="space-y-5 pb-28">
      <div>
        <h2 className="title">Mau perbaiki apa?</h2>
        <p className="mt-1 text-sm text-muted">
          Pilih layanan perbaikan di rumah Anda.
        </p>
      </div>

      {/* Pilihan Kategori Layanan (Kartu Mendatar) */}
      <div className="space-y-2.5">
        {SERVICE_CATEGORIES.map((service) => {
          const isSelected = service.id === selectedServiceId;
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => onSelectService(service.id)}
              aria-pressed={isSelected}
              className={`flex w-full items-center gap-3.5 p-3.5 text-left transition ${
                isSelected ? 'card-selected' : 'card hover:border-brand/50'
              }`}
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition ${
                  isSelected
                    ? 'bg-brand text-white'
                    : 'bg-brand-soft text-brand'
                }`}
              >
                {renderServiceIcon(service.id)}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold leading-snug text-ink">
                  {service.title}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-muted">
                  Jasa mulai{' '}
                  <span className="font-bold text-ink">
                    {formatIDR(service.basePrice)}
                  </span>{' '}
                  per {service.unitLabel}
                </p>
              </div>

              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                  isSelected
                    ? 'border-brand bg-brand text-white'
                    : 'border-line bg-page text-transparent'
                }`}
              >
                <Check className="h-4 w-4" strokeWidth={2.8} />
              </div>
            </button>
          );
        })}
      </div>

      {activeService && (
        <>
          {/* Pengaturan Kuantitas */}
          <div className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="service-quantity"
                  className="block text-sm font-bold text-ink"
                >
                  Berapa banyak?
                </label>
                <p className="text-xs text-muted">
                  Satuan: {activeService.unitLabel}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={safeQuantity <= 1}
                  aria-label="Kurangi jumlah"
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-page text-ink transition hover:border-brand hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus className="h-5 w-5" strokeWidth={2.5} />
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
                  className="input h-12 w-16 px-1 text-center font-extrabold text-ink"
                />
                <button
                  type="button"
                  onClick={handleIncrement}
                  aria-label="Tambah jumlah"
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-page text-ink transition hover:border-brand hover:bg-brand-soft"
                >
                  <Plus className="h-5 w-5" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </div>

          {/* Pilihan Material */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-ink">
              Bahan perbaikannya bagaimana?
            </h3>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onToggleMaterialPackage(false)}
                aria-pressed={!includeMaterialPackage}
                className={`flex items-start justify-between gap-3 p-4 text-left transition ${
                  !includeMaterialPackage
                    ? 'card-selected'
                    : 'card hover:border-brand/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 shrink-0 text-brand" />
                    <span className="text-sm font-bold text-ink">
                      Jasa saja
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Bahan sudah Anda siapkan sendiri di rumah.
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    !includeMaterialPackage
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-page text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleMaterialPackage(true)}
                aria-pressed={includeMaterialPackage}
                className={`flex flex-col justify-between p-4 text-left transition ${
                  includeMaterialPackage
                    ? 'card-selected'
                    : 'card hover:border-brand/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 shrink-0 text-brand" />
                      <span className="text-sm font-bold text-ink">
                        Sekalian bahannya
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-brand">
                      +{formatIDR(activeService.materialPackagePrice)} per{' '}
                      {activeService.unitLabel} • Diantar dari {storeName}
                    </p>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      includeMaterialPackage
                        ? 'border-brand bg-brand text-white'
                        : 'border-line bg-page text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  </span>
                </div>

                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {activeService.materialItems.map((item) => (
                    <li
                      key={item}
                      className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Bilah Menempel (Sticky) di Bawah */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(18,33,63,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Perkiraan harga</p>
            <p className="truncate text-lg font-extrabold text-ink">
              {formatIDR(estimatedSubtotal)}
            </p>
          </div>

          <button
            type="button"
            onClick={onNext}
            disabled={!activeService}
            className="btn-primary shrink-0"
          >
            <span>Lanjut pilih lokasi</span>
            <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
};
