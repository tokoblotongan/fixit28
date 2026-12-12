import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  LocateFixed,
  Star,
} from 'lucide-react';
import React, { useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import {
  Coordinates,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';
import {
  calculateDistanceKm,
  filterAvailableTukang,
  isWithinRadius,
  SIMULATION_LOCATIONS,
} from '../utils/distance';
import { RadarRadiusView } from './RadarRadiusView';

export interface Step2LocationRadiusProps {
  store: StorePartner;
  selectedServiceId: string;
  tukangList: TukangPartner[];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerCoords: Coordinates;
  selectedTukangId?: string;
  onChangeCustomerName: (name: string) => void;
  onChangeCustomerPhone: (phone: string) => void;
  onChangeCustomerAddress: (address: string) => void;
  onChangeCustomerCoords: (coords: Coordinates) => void;
  onSelectTukang: (tukangId: string | undefined) => void;
  onBack: () => void;
  onNext: () => void;
}

const getInitials = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
};

export const Step2LocationRadius: React.FC<Step2LocationRadiusProps> = ({
  store,
  selectedServiceId,
  tukangList,
  customerName,
  customerPhone,
  customerAddress,
  customerCoords,
  selectedTukangId,
  onChangeCustomerName,
  onChangeCustomerPhone,
  onChangeCustomerAddress,
  onChangeCustomerCoords,
  onSelectTukang,
  onBack,
  onNext,
}) => {
  const [selectedSimId, setSelectedSimId] = useState<string>(
    SIMULATION_LOCATIONS[0]?.id ?? ''
  );
  const [gpsStatus, setGpsStatus] = useState<{
    loading: boolean;
    message: string | null;
    isError: boolean;
  }>({
    loading: false,
    message: null,
    isError: false,
  });

  const distanceFromStoreKm = calculateDistanceKm(
    { lat: store.lat, lng: store.lng },
    customerCoords
  );
  const withinCoverage = isWithinRadius(distanceFromStoreKm, store.radiusKm);

  const availableTukang = withinCoverage
    ? filterAvailableTukang(
        tukangList,
        store,
        customerCoords,
        selectedServiceId
      )
    : [];

  const activeLocationLabel =
    SIMULATION_LOCATIONS.find((loc) => loc.id === selectedSimId)?.name ??
    'Lokasi GPS Anda';
  const selectedService = SERVICE_CATEGORIES.find(
    (item) => item.id === selectedServiceId
  );

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus({
        loading: false,
        message: 'Perangkat Anda tidak mendukung GPS.',
        isError: true,
      });
      return;
    }

    setGpsStatus({
      loading: true,
      message: 'Mencari lokasi Anda...',
      isError: false,
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coordinates = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        setSelectedSimId('');
        onChangeCustomerCoords(coords);
        onSelectTukang(undefined);
        setGpsStatus({
          loading: false,
          message: 'Lokasi GPS Anda berhasil dipakai.',
          isError: false,
        });
      },
      () => {
        setGpsStatus({
          loading: false,
          message: 'Gagal membaca GPS. Silakan pilih area contoh di bawah.',
          isError: true,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSelectSimulation = (simId: string) => {
    setSelectedSimId(simId);
    const found = SIMULATION_LOCATIONS.find((loc) => loc.id === simId);
    if (found) {
      onChangeCustomerCoords(found.coords);
      onSelectTukang(undefined);
      setGpsStatus({
        loading: false,
        message: null,
        isError: false,
      });
    }
  };

  const isFormValid =
    customerName.trim().length >= 2 &&
    customerPhone.trim().length >= 8 &&
    customerAddress.trim().length >= 5 &&
    withinCoverage;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="title">Di mana rumah Anda?</h2>
        <p className="mt-1 text-sm text-muted">
          Isi data kontak dan titik lokasi supaya tukang cepat sampai.
        </p>
      </div>

      {/* Form Identitas & Alamat */}
      <div className="card space-y-4 p-4">
        <div>
          <label
            htmlFor="customer-name"
            className="block text-xs font-bold text-ink"
          >
            Nama Anda
          </label>
          <input
            id="customer-name"
            type="text"
            placeholder="Contoh: Budi Santoso"
            value={customerName}
            onChange={(e) => onChangeCustomerName(e.target.value)}
            className="input mt-1.5"
          />
        </div>

        <div>
          <label
            htmlFor="customer-phone"
            className="block text-xs font-bold text-ink"
          >
            Nomor WhatsApp
          </label>
          <input
            id="customer-phone"
            type="tel"
            placeholder="Contoh: 081234567890"
            value={customerPhone}
            onChange={(e) => onChangeCustomerPhone(e.target.value)}
            className="input mt-1.5"
          />
        </div>

        <div>
          <label
            htmlFor="customer-address"
            className="block text-xs font-bold text-ink"
          >
            Alamat lengkap / patokan
          </label>
          <textarea
            id="customer-address"
            rows={2}
            placeholder="Contoh: Jl. Fatmawati No. 14, dekat pertigaan Blotongan"
            value={customerAddress}
            onChange={(e) => onChangeCustomerAddress(e.target.value)}
            className="input mt-1.5 min-h-[76px]"
          />
        </div>
      </div>

      {/* Penentuan Titik Lokasi */}
      <div className="card space-y-3.5 p-4">
        <button
          type="button"
          onClick={handleUseGps}
          disabled={gpsStatus.loading}
          className="btn-secondary w-full border-brand/30 bg-brand-soft text-brand hover:bg-brand hover:text-white"
        >
          <LocateFixed className="h-4 w-4 shrink-0" />
          <span>
            {gpsStatus.loading
              ? 'Mencari lokasi...'
              : 'Pakai lokasi saya sekarang'}
          </span>
        </button>

        {gpsStatus.message && (
          <p
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${
              gpsStatus.isError
                ? 'bg-red-50 text-danger'
                : 'bg-emerald-50 text-ok'
            }`}
          >
            {gpsStatus.message}
          </p>
        )}

        <div>
          <label
            htmlFor="simulation-location"
            className="block text-xs font-bold text-ink"
          >
            Atau pilih area contoh
          </label>
          <select
            id="simulation-location"
            value={selectedSimId}
            onChange={(e) => handleSelectSimulation(e.target.value)}
            className="input mt-1.5"
          >
            <option value="" disabled>
              Lokasi GPS saat ini
            </option>
            {SIMULATION_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Status Jangkauan */}
      {withinCoverage ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-ok">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">
              Bisa kami layani ({distanceFromStoreKm.toFixed(1)} km)
            </p>
            <p className="mt-0.5 text-xs text-emerald-900/80">
              Masuk jarak layanan maksimal {store.radiusKm} km dari{' '}
              {store.name}.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-danger">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">
              Di luar jangkauan ({distanceFromStoreKm.toFixed(1)} km)
            </p>
            <p className="mt-0.5 text-xs text-red-900/80">
              Kami hanya melayani jarak maksimal {store.radiusKm} km dari{' '}
              {store.name}. Pilih lokasi lain yang lebih dekat.
            </p>
          </div>
        </div>
      )}

      {/* Peta Radar Jangkauan 10 km */}
      <RadarRadiusView
        customerCoords={customerCoords}
        customerLabel={activeLocationLabel}
        store={store}
        tukangList={availableTukang}
        selectedTukangId={selectedTukangId}
        maxRadiusKm={store.radiusKm}
        baseServicePrice={selectedService?.basePrice}
        onSelectTukang={onSelectTukang}
      />

      {/* Daftar Tukang Tersedia */}
      {withinCoverage && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">
              Tukang siap datang ({availableTukang.length})
            </h3>
            {selectedTukangId && (
              <button
                type="button"
                onClick={() => onSelectTukang(undefined)}
                className="text-xs font-bold text-brand hover:underline"
              >
                Pilih otomatis
              </button>
            )}
          </div>

          {availableTukang.length === 0 ? (
            <div className="card p-4 text-xs text-muted">
              Belum ada tukang online di sekitar lokasi ini. Anda tetap bisa
              lanjut, admin toko akan mencarikan tukang terdekat.
            </div>
          ) : (
            <div className="space-y-2">
              {availableTukang.map((tukang, index) => {
                const isChosen =
                  selectedTukangId === tukang.id ||
                  (!selectedTukangId && index === 0);

                return (
                  <button
                    key={tukang.id}
                    type="button"
                    onClick={() => onSelectTukang(tukang.id)}
                    aria-pressed={isChosen}
                    className={`flex w-full items-center gap-3 p-3.5 text-left transition ${
                      isChosen ? 'card-selected' : 'card hover:border-brand/50'
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                        isChosen
                          ? 'bg-brand text-white'
                          : 'bg-brand-soft text-brand'
                      }`}
                    >
                      {getInitials(tukang.name)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">
                        {tukang.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink">
                          <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                          {tukang.rating.toFixed(1)}
                        </span>
                        <span>•</span>
                        <span>{tukang.distanceToCustomerKm.toFixed(1)} km</span>
                        {index === 0 && (
                          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-ok">
                            Terdekat
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        isChosen
                          ? 'border-brand bg-brand text-white'
                          : 'border-line bg-page text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Navigasi Langkah */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!isFormValid}
          className="btn-primary flex-1"
        >
          <span>Lanjut isi detail</span>
          <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
};
