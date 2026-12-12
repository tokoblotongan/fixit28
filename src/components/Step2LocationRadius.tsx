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
    'Titik GPS Pelanggan';
  const selectedService = SERVICE_CATEGORIES.find(
    (item) => item.id === selectedServiceId
  );

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus({
        loading: false,
        message: 'Browser Anda tidak mendukung fitur GPS.',
        isError: true,
      });
      return;
    }

    setGpsStatus({
      loading: true,
      message: 'Mengambil titik koordinat GPS Anda...',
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
          message: `Koordinat GPS terdeteksi (${coords.lat}, ${coords.lng}).`,
          isError: false,
        });
      },
      (error) => {
        setGpsStatus({
          loading: false,
          message: `Gagal membaca GPS (${error.message}). Silakan pilih titik simulasi Salatiga.`,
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
    <div className="space-y-6">
      <div>
        <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
          Langkah 2 dari 4
        </span>
        <h2 className="mt-2.5 text-xl font-bold tracking-tight text-slate-100">
          Data Pemesan & Verifikasi Radius {store.radiusKm} km
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Layanan dan pengiriman material berpusat dari{' '}
          <span className="font-semibold text-slate-200">{store.name}</span>.
        </p>
      </div>

      {/* Form Identitas & Alamat */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#1E293B]/60 p-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="customer-name"
            className="block text-xs font-bold uppercase tracking-wide text-slate-300"
          >
            Nama Lengkap *
          </label>
          <input
            id="customer-name"
            type="text"
            placeholder="Contoh: Budi Santoso"
            value={customerName}
            onChange={(e) => onChangeCustomerName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="customer-phone"
            className="block text-xs font-bold uppercase tracking-wide text-slate-300"
          >
            Nomor WhatsApp Aktif *
          </label>
          <input
            id="customer-phone"
            type="tel"
            placeholder="Contoh: 081234567890"
            value={customerPhone}
            onChange={(e) => onChangeCustomerPhone(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="customer-address"
            className="block text-xs font-bold uppercase tracking-wide text-slate-300"
          >
            Alamat Lengkap / Patokan Rumah *
          </label>
          <textarea
            id="customer-address"
            rows={2}
            placeholder="Contoh: Jl. Fatmawati No. 14, Blotongan (dekat pertigaan lampu merah)"
            value={customerAddress}
            onChange={(e) => onChangeCustomerAddress(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Penentuan Titik Koordinat GPS / Simulasi */}
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#1E293B]/60 p-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Titik Koordinat Lokasi Pengerjaan
            </h3>
            <p className="font-mono text-xs text-slate-400">
              Koordinat aktif: {customerCoords.lat.toFixed(4)},{' '}
              {customerCoords.lng.toFixed(4)}
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsStatus.loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0F172A] px-4 py-2 text-xs font-bold text-slate-100 transition hover:border-amber-500/50 hover:bg-slate-800 disabled:opacity-50"
          >
            <span>📍</span>
            <span>
              {gpsStatus.loading
                ? 'Mendeteksi GPS...'
                : 'Gunakan Lokasi GPS Saya'}
            </span>
          </button>
        </div>

        {gpsStatus.message && (
          <p
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              gpsStatus.isError
                ? 'border-red-500/30 bg-red-500/10 text-red-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {gpsStatus.message}
          </p>
        )}

        <div>
          <label
            htmlFor="simulation-location"
            className="block text-xs font-semibold text-slate-300"
          >
            Atau Pilih Titik Simulasi Area Salatiga & Sekitarnya:
          </label>
          <select
            id="simulation-location"
            value={selectedSimId}
            onChange={(e) => handleSelectSimulation(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0F172A] px-3 py-2.5 text-sm font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
          >
            <option value="" disabled>
              -- Koordinat Kustom / GPS --
            </option>
            {SIMULATION_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Indikator Status Radius */}
      {withinCoverage ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-200">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-extrabold text-slate-950">
            ✓
          </span>
          <div>
            <p className="text-sm font-bold text-emerald-300">
              Dalam Jangkauan Layanan ({distanceFromStoreKm.toFixed(1)} km dari{' '}
              {store.name})
            </p>
            <p className="mt-0.5 text-xs text-emerald-200/80">
              Lokasi Anda berada dalam batas maksimal {store.radiusKm} km.
              Pengiriman material dan penugasan tukang siap diproses.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-500 text-xs font-extrabold text-white">
            !
          </span>
          <div>
            <p className="text-sm font-bold text-red-300">
              Di Luar Jangkauan Layanan ({distanceFromStoreKm.toFixed(1)} km
              dari {store.name})
            </p>
            <p className="mt-0.5 text-xs text-red-200/80">
              Maaf, saat ini Fixit28 hanya melayani jarak maksimal{' '}
              {store.radiusKm} km dari {store.name}. Silakan ubah titik lokasi
              yang lebih dekat untuk melanjutkan pemesanan.
            </p>
          </div>
        </div>
      )}

      {/* Visualisasi Radar Jangkauan 10 km */}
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

      {/* Daftar Mitra Tukang Tersedia */}
      {withinCoverage && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">
              Mitra Tukang Tersedia ({availableTukang.length} orang terdekat)
            </h3>
            {selectedTukangId && (
              <button
                type="button"
                onClick={() => onSelectTukang(undefined)}
                className="text-xs font-semibold text-amber-400 hover:underline"
              >
                Reset (Pilih Otomatis Terdekat)
              </button>
            )}
          </div>

          {availableTukang.length === 0 ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              Belum ada tukang online yang memiliki spesialisasi ini dalam
              radius {store.radiusKm} km. Anda tetap dapat melanjutkan pesanan
              untuk dijadwalkan oleh admin toko.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {availableTukang.map((tukang, index) => {
                const isChosen =
                  selectedTukangId === tukang.id ||
                  (!selectedTukangId && index === 0);

                return (
                  <button
                    key={tukang.id}
                    type="button"
                    onClick={() => onSelectTukang(tukang.id)}
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      isChosen
                        ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                        : 'border-white/10 bg-[#1E293B]/60 hover:border-white/20 hover:bg-[#1E293B]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-100">
                          {tukang.name}
                        </span>
                        {tukang.verified && (
                          <span className="rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            Terverifikasi
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        <span className="text-amber-400">★</span>{' '}
                        {tukang.rating.toFixed(1)} • {tukang.completedJobs}{' '}
                        pekerjaan selesai
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="inline-block rounded-lg border border-amber-500/30 bg-[#0F172A] px-2.5 py-1 text-xs font-extrabold text-amber-400">
                        {tukang.distanceToCustomerKm.toFixed(1)} km
                      </span>
                      {index === 0 && (
                        <p className="mt-1 text-[10px] font-semibold text-emerald-400">
                          Terdekat
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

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
          onClick={onNext}
          disabled={!isFormValid}
          className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lanjut ke Detail Kerusakan & Jadwal →
        </button>
      </div>
    </div>
  );
};
