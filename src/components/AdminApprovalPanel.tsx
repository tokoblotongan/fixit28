import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { supabase } from '../lib/supabase';
import type { TukangRow } from '../types/db';

interface TukangAdminItem extends TukangRow {
  nama: string;
  no_hp: string;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const skillLabel = (id: string) =>
  SERVICE_CATEGORIES.find((s) => s.id === id)?.title ?? id;

export const AdminApprovalPanel: React.FC = () => {
  const [list, setList] = useState<TukangAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'baru' | 'semua'>('baru');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchTukang = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const { data: tukangRows, error } = await supabase
      .from('tukang')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    const rows = (tukangRows ?? []) as TukangRow[];
    if (rows.length === 0) {
      setList([]);
      setLoading(false);
      return;
    }

    const ids = rows.map((r) => r.id);
    const [{ data: profs }, { data: privs }] = await Promise.all([
      supabase.from('profiles').select('id, nama').in('id', ids),
      supabase.from('profile_private').select('id, no_hp').in('id', ids),
    ]);

    const namaMap = new Map((profs ?? []).map((p) => [p.id, p.nama]));
    const hpMap = new Map((privs ?? []).map((p) => [p.id, p.no_hp]));

    setList(
      rows.map((r) => ({
        ...r,
        nama: namaMap.get(r.id) || 'Tanpa Nama',
        no_hp: hpMap.get(r.id) || '-',
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchTukang();
  }, [fetchTukang]);

  const handleDecision = async (id: string, approve: boolean) => {
    setBusyId(id);
    setErrorMsg(null);
    const payload = approve
      ? { disetujui: true }
      : { disetujui: false, siap: false };

    try {
      const { data, error } = await supabase
        .from('tukang')
        .update(payload)
        .eq('id', id)
        .select('id, disetujui, siap, updated_at')
        .maybeSingle();

      if (error) {
        setErrorMsg(`Gagal memperbarui status tukang: ${error.message}`);
        return;
      }

      if (!data) {
        setErrorMsg(
          'Perubahan tidak tersimpan di database (0 baris diperbarui). Pastikan akun memiliki role admin dan policy UPDATE tabel tukang sudah aktif.'
        );
        return;
      }

      setList((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                disetujui: data.disetujui,
                siap: data.siap,
                updated_at: data.updated_at,
              }
            : item
        )
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `Gagal memperbarui status tukang: ${err.message}`
          : 'Terjadi kesalahan saat menyimpan persetujuan tukang.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const shown =
    filter === 'baru' ? list.filter((item) => !item.disetujui) : list;

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between gap-2 p-4">
        <div>
          <h1 className="text-base font-extrabold">Persetujuan Mitra Tukang</h1>
          <p className="text-xs text-muted">
            {list.filter((t) => !t.disetujui).length} menunggu •{' '}
            {list.filter((t) => t.disetujui).length} disetujui
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchTukang()}
          aria-label="Muat ulang"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-brand hover:bg-brand-soft"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-line">
        <button
          type="button"
          onClick={() => setFilter('baru')}
          className={`min-h-10 rounded-lg text-xs font-bold transition ${
            filter === 'baru' ? 'bg-brand text-white' : 'text-muted'
          }`}
        >
          Menunggu ({list.filter((t) => !t.disetujui).length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('semua')}
          className={`min-h-10 rounded-lg text-xs font-bold transition ${
            filter === 'semua' ? 'bg-brand text-white' : 'text-muted'
          }`}
        >
          Semua Tukang ({list.length})
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!loading && shown.length === 0 ? (
        <div className="card p-6 text-center text-sm text-muted">
          {filter === 'baru'
            ? 'Tidak ada pendaftaran tukang baru.'
            : 'Belum ada tukang terdaftar.'}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((t) => (
            <article key={t.id} className="card space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold">{t.nama}</h2>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                    <Phone className="h-3.5 w-3.5" /> {t.no_hp}
                  </p>
                </div>
                {t.disetujui ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-ok">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    <Clock className="h-3.5 w-3.5" /> Baru
                  </span>
                )}
              </div>

              <div className="space-y-1 text-xs text-muted">
                <p>
                  Tarif mulai:{' '}
                  <strong className="text-ink">{formatRp(t.tarif)}</strong>
                </p>
                <p className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {t.lat !== null && t.lng !== null
                      ? `${t.lat.toFixed(4)}, ${t.lng.toFixed(4)}`
                      : 'Titik lokasi belum diisi'}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {t.keahlian.length > 0 ? (
                  t.keahlian.map((k) => (
                    <span
                      key={k}
                      className="rounded-lg bg-brand-soft px-2 py-1 text-[11px] font-bold text-brand"
                    >
                      {skillLabel(k)}
                    </span>
                  ))
                ) : (
                  <span className="text-xs italic text-muted">
                    Keahlian belum dipilih
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={() => void handleDecision(t.id, false)}
                  className="btn-secondary min-h-11 text-xs text-danger hover:border-danger hover:bg-red-50"
                >
                  <X className="h-4 w-4" />
                  <span>{t.disetujui ? 'Nonaktifkan' : 'Tolak'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === t.id || t.disetujui}
                  onClick={() => void handleDecision(t.id, true)}
                  className="btn-primary min-h-11 text-xs"
                >
                  <Check className="h-4 w-4" />
                  <span>{t.disetujui ? 'Sudah Disetujui' : 'Setujui'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
