import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Camera, CheckCircle2, Clock, LocateFixed, Save } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { BUCKET_FOTO_TUKANG, supabase } from '../lib/supabase';
import type { TukangRow } from '../types/db';

const DEFAULT_SALATIGA: [number, number] = [-7.3305, 110.5084];

export interface TukangProfilePanelProps {
  userId: string;
  nama: string;
}

export const TukangProfilePanel: React.FC<TukangProfilePanelProps> = ({
  userId,
  nama,
}) => {
  const [data, setData] = useState<TukangRow | null>(null);
  const [keahlian, setKeahlian] = useState<string[]>([]);
  const [tarif, setTarif] = useState<number>(100000);
  const [lat, setLat] = useState<number>(DEFAULT_SALATIGA[0]);
  const [lng, setLng] = useState<number>(DEFAULT_SALATIGA[1]);
  const [siap, setSiap] = useState<boolean>(false);
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null);

  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    void (async () => {
      const { data: row } = await supabase
        .from('tukang')
        .select('*')
        .eq('id', userId)
        .single();
      if (!row) return;
      const t = row as TukangRow;
      setData(t);
      setKeahlian(t.keahlian ?? []);
      setTarif(t.tarif ?? 100000);
      setSiap(Boolean(t.siap));
      if (t.lat !== null && t.lng !== null) {
        setLat(t.lat);
        setLng(t.lng);
      }
      if (t.foto) {
        const { data: signed } = await supabase.storage
          .from(BUCKET_FOTO_TUKANG)
          .createSignedUrl(t.foto, 3600);
        if (signed?.signedUrl) setFotoUrl(signed.signedUrl);
      }
    })();
  }, [userId]);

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

  const toggleSkill = (id: string) => {
    setKeahlian((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGps = () => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Number(pos.coords.latitude.toFixed(6)));
      setLng(Number(pos.coords.longitude.toFixed(6)));
    });
  };

  const handleUploadFoto = async (file: File) => {
    setMsg(null);
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${userId}/profil_${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET_FOTO_TUKANG)
      .upload(path, file, { upsert: true });
    if (upErr) {
      setMsg({ text: upErr.message, err: true });
      return;
    }
    await supabase.from('tukang').update({ foto: path }).eq('id', userId);
    const { data: signed } = await supabase.storage
      .from(BUCKET_FOTO_TUKANG)
      .createSignedUrl(path, 3600);
    if (signed?.signedUrl) setFotoUrl(signed.signedUrl);
    setMsg({ text: 'Foto profil diperbarui.', err: false });
  };

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    const { data: updated, error } = await supabase
      .from('tukang')
      .update({ keahlian, tarif, lat, lng, siap })
      .eq('id', userId)
      .select('*')
      .single();
    if (error) {
      setMsg({ text: error.message, err: true });
    } else {
      setData(updated as TukangRow);
      setMsg({ text: 'Profil tukang disimpan.', err: false });
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between gap-3 p-4">
        <div>
          <h1 className="text-base font-extrabold">{nama || 'Mitra Tukang'}</h1>
          <p className="mt-0.5 text-xs text-muted">
            Lengkapi keahlian & titik lokasi agar muncul di pencarian klien.
          </p>
        </div>
        {data?.disetujui ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-ok">
            <CheckCircle2 className="h-3.5 w-3.5" /> Disetujui
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
            <Clock className="h-3.5 w-3.5" /> Menunggu persetujuan admin
          </span>
        )}
      </div>

      <div className="card flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold">Siap menerima pesanan</p>
          <p className="text-xs text-muted">
            Aktifkan saat siap dipanggil (maks. 10 km).
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={siap}
          onClick={() => setSiap(!siap)}
          className={`relative h-8 w-14 shrink-0 rounded-full transition ${
            siap ? 'bg-ok' : 'bg-line'
          }`}
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-xs transition ${
              siap ? 'left-7' : 'left-1'
            }`}
          />
        </button>
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-brand-soft text-brand">
            {fotoUrl ? (
              <img src={fotoUrl} alt="Foto tukang" className="h-full w-full object-cover" />
            ) : (
              <Camera className="h-6 w-6" />
            )}
          </div>
          <label className="btn-secondary cursor-pointer text-xs">
            <span>Unggah foto profil</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadFoto(f);
              }}
            />
          </label>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold">Keahlian</p>
          <div className="flex flex-wrap gap-2">
            {SERVICE_CATEGORIES.map((s) => {
              const active = keahlian.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSkill(s.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-white text-ink'
                  }`}
                >
                  {s.title}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold">
            Tarif mulai jasa (Rp)
          </label>
          <input
            type="number"
            min={0}
            step={5000}
            value={tarif}
            onChange={(e) => setTarif(Math.max(0, Number(e.target.value)))}
            className="input mt-1"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Titik lokasi (ketuk peta)</span>
            <button
              type="button"
              onClick={handleGps}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand"
            >
              <LocateFixed className="h-3.5 w-3.5" /> GPS saya
            </button>
          </div>
          <div
            ref={mapDivRef}
            className="h-48 w-full overflow-hidden rounded-xl border border-line"
          />
          <p className="text-[11px] text-muted">
            Koordinat privat Anda: {lat}, {lng}
          </p>
        </div>
      </div>

      {msg && (
        <p
          className={`rounded-xl px-3 py-2 text-xs font-semibold ${
            msg.err ? 'bg-red-50 text-danger' : 'bg-emerald-50 text-ok'
          }`}
        >
          {msg.text}
        </p>
      )}

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving}
        className="btn-primary w-full"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? 'Menyimpan...' : 'Simpan profil tukang'}</span>
      </button>
    </div>
  );
};
