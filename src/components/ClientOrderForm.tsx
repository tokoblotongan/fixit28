import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  LocateFixed,
  Trash2,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { SIMULATION_LOCATIONS } from '../utils/distance';

export interface ClientOrderDraft {
  layanan: string;
  catatan: string;
  fotoFile: File | null;
  lat: number;
  lng: number;
  alamat: string;
  darurat: boolean;
  jadwal: string | null;
}

export interface ClientOrderFormProps {
  initialDraft?: ClientOrderDraft | null;
  onSubmitDraft: (draft: ClientOrderDraft) => void;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export const ClientOrderForm: React.FC<ClientOrderFormProps> = ({
  initialDraft,
  onSubmitDraft,
}) => {
  const defaultCoords = SIMULATION_LOCATIONS[2]?.coords ?? {
    lat: -7.3312,
    lng: 110.5014,
  };

  const [layanan, setLayanan] = useState(
    initialDraft?.layanan ?? SERVICE_CATEGORIES[0].id
  );
  const [catatan, setCatatan] = useState(initialDraft?.catatan ?? '');
  const [fotoFile, setFotoFile] = useState<File | null>(
    initialDraft?.fotoFile ?? null
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lat, setLat] = useState(initialDraft?.lat ?? defaultCoords.lat);
  const [lng, setLng] = useState(initialDraft?.lng ?? defaultCoords.lng);
  const [alamat, setAlamat] = useState(initialDraft?.alamat ?? '');
  const [darurat, setDarurat] = useState(initialDraft?.darurat ?? true);
  const [jadwalInput, setJadwalInput] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!fotoFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(fotoFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [fotoFile]);

  useEffect(() => {
    const el = mapDivRef.current;
    if (!el || mapRef.current) return;
    const map = L.map(el, { center: [lat, lng], zoom: 13 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    const marker = L.circleMarker([lat, lng], {
      radius: 9,
      color: '#1A56DB',
      fillColor: '#FFB020',
      fillOpacity: 1,
      weight: 3,
    }).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      setLat(Number(e.latlng.lat.toFixed(6)));
      setLng(Number(e.latlng.lng.toFixed(6)));
    });
    mapRef.current = map;
    markerRef.current = marker;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    markerRef.current?.setLatLng([lat, lng]);
    mapRef.current?.panTo([lat, lng]);
  }, [lat, lng]);

  const handleGps = () => {
    if (!('geolocation' in navigator)) return;
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsLoading(false);
      },
      () => setGpsLoading(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const canSubmit =
    catatan.trim().length >= 5 &&
    alamat.trim().length >= 5 &&
    (darurat || jadwalInput.trim().length > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmitDraft({
      layanan,
      catatan: catatan.trim(),
      fotoFile,
      lat,
      lng,
      alamat: alamat.trim(),
      darurat,
      jadwal: darurat ? null : new Date(jadwalInput).toISOString(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <h1 className="text-lg font-extrabold">Mau perbaiki apa?</h1>
        {SERVICE_CATEGORIES.map((s) => {
          const active = layanan === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setLayanan(s.id)}
              className={`card flex w-full items-center justify-between p-3.5 text-left transition ${
                active ? 'border-2 border-brand bg-brand-soft/60' : ''
              }`}
            >
              <div>
                <p className="text-sm font-extrabold">{s.title}</p>
                <p className="text-xs text-muted">
                  Perkiraan jasa mulai {formatRp(s.basePrice)}/{s.unitLabel}
                </p>
              </div>
              <span
                className={`h-5 w-5 rounded-full border-2 ${
                  active ? 'border-brand bg-brand' : 'border-line bg-white'
                }`}
              />
            </button>
          );
        })}
        <p className="text-[11px] text-muted">
          *Harga awal hanya perkiraan. Harga pasti diberikan tukang setelah survei.
        </p>
      </div>

      <div className="card space-y-3 p-4">
        <div>
          <label className="block text-xs font-bold">Keluhan kerusakan</label>
          <textarea
            rows={2}
            required
            placeholder="Contoh: Genteng dapur bocor saat hujan deras"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            className="input mt-1 min-h-[72px]"
          />
        </div>

        <div>
          <span className="block text-xs font-bold">Foto kerusakan (opsional)</span>
          {!previewUrl ? (
            <label className="mt-1 flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-brand/40 bg-brand-soft/50 p-3 text-center">
              <Camera className="h-5 w-5 text-brand" />
              <span className="mt-1 text-xs font-bold text-brand">
                Ambil / pilih foto
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFotoFile(e.target.files?.[0] ?? null)}
              />
            </label>
          ) : (
            <div className="mt-1 space-y-2">
              <img
                src={previewUrl}
                alt="Foto kerusakan"
                className="max-h-44 w-full rounded-xl border border-line object-contain"
              />
              <button
                type="button"
                onClick={() => setFotoFile(null)}
                className="inline-flex items-center gap-1 text-xs font-bold text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus foto
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">Titik lokasi (ketuk peta)</span>
          <button
            type="button"
            onClick={handleGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1 text-xs font-bold text-brand"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>{gpsLoading ? 'Mencari...' : 'GPS saya'}</span>
          </button>
        </div>

        <select
          aria-label="Pilih area Salatiga"
          defaultValue=""
          onChange={(e) => {
            const loc = SIMULATION_LOCATIONS.find((l) => l.id === e.target.value);
            if (loc) {
              setLat(loc.coords.lat);
              setLng(loc.coords.lng);
            }
          }}
          className="input text-xs"
        >
          <option value="" disabled>
            Atau pilih area cepat di Salatiga...
          </option>
          {SIMULATION_LOCATIONS.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>

        <div
          ref={mapDivRef}
          className="h-44 w-full overflow-hidden rounded-xl border border-line"
        />

        <div>
          <label className="block text-xs font-bold">
            Alamat lengkap & patokan (aman, tampil ke tukang setelah diterima)
          </label>
          <textarea
            rows={2}
            required
            placeholder="Contoh: Jl. Sukowati No. 12, pagar hitam"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            className="input mt-1 min-h-[70px]"
          />
        </div>
      </div>

      <div className="card space-y-3 p-4">
        <span className="block text-xs font-bold">Kapan dikerjakan?</span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDarurat(true)}
            className={`rounded-xl border p-3 text-left transition ${
              darurat ? 'border-2 border-brand bg-brand-soft/60' : 'border-line'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <Zap className="h-4 w-4 text-accent fill-accent" />
              <span>Darurat</span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-brand">+Rp20.000</p>
          </button>

          <button
            type="button"
            onClick={() => setDarurat(false)}
            className={`rounded-xl border p-3 text-left transition ${
              !darurat ? 'border-2 border-brand bg-brand-soft/60' : 'border-line'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <CalendarClock className="h-4 w-4 text-brand" />
              <span>Jadwal</span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-ok">Gratis</p>
          </button>
        </div>

        {!darurat && (
          <input
            type="datetime-local"
            required
            value={jadwalInput}
            onChange={(e) => setJadwalInput(e.target.value)}
            className="input"
          />
        )}
      </div>

      <button type="submit" disabled={!canSubmit} className="btn-primary w-full">
        <span>Cari tukang terdekat (maks. 10 km)</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
};
