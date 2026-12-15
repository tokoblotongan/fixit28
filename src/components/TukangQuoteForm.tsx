import {
  ClipboardCheck,
  Loader2,
  Navigation,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { kirimPenawaran, ubahStatusOrder } from '../lib/supabase';
import type { OrderRow } from '../types/db';

interface MaterialDraft {
  nama: string;
  ukuran: string;
  jumlah: number;
  perkiraan_harga: number;
}

export interface TukangQuoteFormProps {
  order: OrderRow;
  onUpdated: () => Promise<void>;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export const TukangQuoteForm: React.FC<TukangQuoteFormProps> = ({
  order,
  onUpdated,
}) => {
  const [hargaJasa, setHargaJasa] = useState<number>(100000);
  const [catatan, setCatatan] = useState('');
  const [titipMaterial, setTitipMaterial] = useState(false);
  const [items, setItems] = useState<MaterialDraft[]>([
    { nama: '', ukuran: '', jumlah: 1, perkiraan_harga: 0 },
  ]);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleStepStatus = async (next: 'menuju_lokasi' | 'survei') => {
    setBusy(true);
    setErrMsg(null);
    try {
      await ubahStatusOrder(order.id, next);
      await onUpdated();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : next === 'menuju_lokasi'
          ? 'Gagal memperbarui status berangkat.'
          : 'Gagal memulai survei.'
      );
    } finally {
      setBusy(false);
    }
  };

  const updateItem = <K extends keyof MaterialDraft>(
    idx: number,
    key: K,
    val: MaterialDraft[K]
  ) => {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it))
    );
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      const validItems = titipMaterial
        ? items.filter((it) => it.nama.trim().length > 0)
        : [];
      await kirimPenawaran({
        p_order_id: order.id,
        p_harga_jasa: Math.max(0, hargaJasa),
        p_catatan: catatan.trim(),
        p_items: validItems,
      });
      await onUpdated();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error ? err.message : 'Gagal mengirim penawaran.'
      );
    } finally {
      setBusy(false);
    }
  };

  const totalMaterial = titipMaterial
    ? items.reduce(
        (sum, it) =>
          sum + Math.max(1, it.jumlah) * Math.max(0, it.perkiraan_harga),
        0
      )
    : 0;

  if (order.status === 'diterima') {
    return (
      <div className="space-y-2">
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-[11px] font-semibold text-ink">
          Pastikan siap berangkat sebelum menekan tombol di bawah.
        </p>
        {errMsg && (
          <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-danger">
            {errMsg}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStepStatus('menuju_lokasi')}
          className="btn-primary w-full text-xs"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Navigation className="h-4 w-4" />
          )}
          <span>Berangkat ke Lokasi</span>
        </button>
      </div>
    );
  }

  if (order.status === 'menuju_lokasi') {
    return (
      <div className="space-y-2">
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
          Sedang menuju lokasi klien. Tekan tombol di bawah hanya jika Anda
          sudah benar-benar sampai di lokasi.
        </p>
        {errMsg && (
          <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-danger">
            {errMsg}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStepStatus('survei')}
          className="btn-primary w-full text-xs"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ClipboardCheck className="h-4 w-4" />
          )}
          <span>Tiba di Lokasi & Mulai Survei</span>
        </button>
      </div>
    );
  }

  if (order.status === 'menunggu_persetujuan') {
    return (
      <div className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">
        Penawaran sudah dikirim. Menunggu klien menyetujui rincian biaya.
      </div>
    );
  }

  if (order.status !== 'survei') return null;

  return (
    <form onSubmit={handleSubmitQuote} className="space-y-3">
      <p className="text-xs font-extrabold text-brand">
        Buat Penawaran Hasil Survei
      </p>

      <div>
        <label className="block text-[11px] font-bold">
          Harga Pasti Jasa Tukang (Rp)
        </label>
        <input
          type="number"
          min={0}
          step={5000}
          required
          value={hargaJasa}
          onChange={(e) => setHargaJasa(Number(e.target.value))}
          className="input mt-1 text-xs"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold">
          Catatan Hasil Survei & Rincian Kerja
        </label>
        <textarea
          rows={2}
          required
          placeholder="Contoh: Ganti 4 genteng pecah & tambal talang bocor"
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          className="input mt-1 min-h-[64px] text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-page p-1">
        <button
          type="button"
          onClick={() => setTitipMaterial(false)}
          className={`min-h-9 rounded-lg text-[11px] font-bold ${
            !titipMaterial ? 'bg-brand text-white' : 'text-muted'
          }`}
        >
          Klien Beli Sendiri
        </button>
        <button
          type="button"
          onClick={() => setTitipMaterial(true)}
          className={`min-h-9 rounded-lg text-[11px] font-bold ${
            titipMaterial ? 'bg-brand text-white' : 'text-muted'
          }`}
        >
          Titip Beli Tukang
        </button>
      </div>

      {titipMaterial && (
        <div className="space-y-2 rounded-xl bg-page p-2.5">
          <p className="text-[11px] font-bold text-ink">
            Daftar Kebutuhan Material (Estimasi)
          </p>
          {items.map((it, idx) => (
            <div
              key={idx}
              className="space-y-1.5 rounded-lg border border-line bg-white p-2"
            >
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Nama bahan (mis. Cat No Drop)"
                  value={it.nama}
                  onChange={(e) => updateItem(idx, 'nama', e.target.value)}
                  className="input min-h-9 py-1 text-xs"
                />
                {items.length > 1 && (
                  <button
                    type="button"
                    aria-label="Hapus item"
                    onClick={() =>
                      setItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  placeholder="Ukuran (1kg)"
                  value={it.ukuran}
                  onChange={(e) => updateItem(idx, 'ukuran', e.target.value)}
                  className="input min-h-9 py-1 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Jml"
                  value={it.jumlah}
                  onChange={(e) =>
                    updateItem(idx, 'jumlah', Math.max(1, Number(e.target.value)))
                  }
                  className="input min-h-9 py-1 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  step={1000}
                  placeholder="Harga @Rp"
                  value={it.perkiraan_harga || ''}
                  onChange={(e) =>
                    updateItem(idx, 'perkiraan_harga', Number(e.target.value))
                  }
                  className="input min-h-9 py-1 text-xs"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                { nama: '', ukuran: '', jumlah: 1, perkiraan_harga: 0 },
              ])
            }
            className="inline-flex items-center gap-1 text-xs font-bold text-brand"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah item material
          </button>
        </div>
      )}

      <div className="rounded-xl bg-brand-soft/60 px-3 py-2 text-xs">
        <div className="flex justify-between">
          <span>Jasa Tukang:</span>
          <strong>{formatRp(hargaJasa)}</strong>
        </div>
        {titipMaterial && (
          <div className="flex justify-between">
            <span>Est. Material:</span>
            <strong>{formatRp(totalMaterial)}</strong>
          </div>
        )}
        {order.darurat && (
          <div className="flex justify-between">
            <span>Biaya Darurat:</span>
            <strong>{formatRp(20000)}</strong>
          </div>
        )}
      </div>

      {errMsg && (
        <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-danger">
          {errMsg}
        </p>
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full text-xs">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        <span>Kirim Penawaran ke Klien</span>
      </button>
    </form>
  );
};
