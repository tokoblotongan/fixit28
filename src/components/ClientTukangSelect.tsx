import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  BUCKET_FOTO_TUKANG,
  BUCKET_ORDER_FILES,
  buatPesanan,
  cariTukang,
  supabase,
  ubahStatusOrder,
} from '../lib/supabase';
import type { CariTukangResult, OrderRow } from '../types/db';
import type { ClientOrderDraft } from './ClientOrderForm';
import { ClientOrderView } from './ClientOrderView';

export interface ClientTukangSelectProps {
  userId: string;
  draft: ClientOrderDraft;
  activeOrder: OrderRow | null;
  onOrderCreated: (order: OrderRow) => void;
  onOrderUpdated: (order: OrderRow | null) => void;
  onBackToForm: () => void;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export const ClientTukangSelect: React.FC<ClientTukangSelectProps> = ({
  userId,
  draft,
  activeOrder,
  onOrderCreated,
  onOrderUpdated,
  onBackToForm,
}) => {
  const [tukangList, setTukangList] = useState<CariTukangResult[]>([]);
  const [fotoUrls, setFotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchTukang = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const hasil = await cariTukang(draft.lat, draft.lng, draft.layanan);
      setTukangList(hasil);

      const entries = await Promise.all(
        hasil
          .filter((t) => Boolean(t.foto))
          .map(async (t) => {
            const { data } = await supabase.storage
              .from(BUCKET_FOTO_TUKANG)
              .createSignedUrl(t.foto as string, 3600);
            return [t.id, data?.signedUrl ?? ''] as const;
          })
      );
      setFotoUrls(Object.fromEntries(entries.filter(([, url]) => Boolean(url))));
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mencari tukang terdekat.'
      );
    } finally {
      setLoading(false);
    }
  }, [draft.lat, draft.lng, draft.layanan]);

  useEffect(() => {
    if (!activeOrder) {
      void fetchTukang();
    }
  }, [activeOrder, fetchTukang]);

  useEffect(() => {
    setConfirmingCancel(false);
  }, [activeOrder?.id, activeOrder?.status]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'menunggu') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const channel = supabase
      .channel(`order-client-${activeOrder.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${activeOrder.id}`,
        },
        (payload) => {
          const updated = payload.new as OrderRow;
          onOrderUpdated(updated.status === 'dibatalkan' ? null : updated);
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [activeOrder, onOrderUpdated]);

  const handleCancelWaitingOrder = async () => {
    if (!activeOrder || canceling) return;
    setCanceling(true);
    setErrorMsg(null);
    try {
      await ubahStatusOrder(activeOrder.id, 'dibatalkan');
      setConfirmingCancel(false);
      onOrderUpdated(null);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membatalkan pesanan.'
      );
      setConfirmingCancel(false);
    } finally {
      setCanceling(false);
    }
  };

  const handlePilihTukang = async (tukang: CariTukangResult) => {
    setSubmittingId(tukang.id);
    setErrorMsg(null);
    try {
      const order = await buatPesanan({
        p_tukang: tukang.id,
        p_layanan: draft.layanan,
        p_darurat: draft.darurat,
        p_jadwal: draft.jadwal,
        p_lat: draft.lat,
        p_lng: draft.lng,
        p_alamat: draft.alamat,
        p_catatan: draft.catatan,
      });

      if (draft.fotoFile) {
        const ext = draft.fotoFile.name.split('.').pop() || 'jpg';
        const path = `${order.id}/awal_${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from(BUCKET_ORDER_FILES)
          .upload(path, draft.fotoFile);
        if (!upErr) {
          await supabase.from('order_photos').insert({
            order_id: order.id,
            uploader_id: userId,
            storage_path: path,
            keterangan: 'Foto awal kerusakan',
          });
        }
      }

      onOrderCreated(order);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim pesanan.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  if (activeOrder) {
    const sisaDetik = Math.max(
      0,
      Math.floor((new Date(activeOrder.expires_at).getTime() - nowMs) / 1000)
    );
    const menit = String(Math.floor(sisaDetik / 60)).padStart(2, '0');
    const detik = String(sisaDetik % 60).padStart(2, '0');
    const isExpired =
      activeOrder.status === 'kedaluwarsa' ||
      (activeOrder.status === 'menunggu' && sisaDetik === 0);
    const isRejected = activeOrder.status === 'ditolak';

    if (!isRejected && !isExpired && activeOrder.status !== 'menunggu') {
      return (
        <ClientOrderView
          order={activeOrder}
          userId={userId}
          onOrderUpdated={onOrderUpdated}
          onCreateNewOrder={onBackToForm}
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="card space-y-3 p-5">
          {isRejected || isExpired ? (
            <>
              <div className="flex items-center gap-2 text-danger">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-extrabold">
                  {isRejected
                    ? 'Tukang belum bisa menerima'
                    : 'Waktu tunggu habis'}
                </h2>
              </div>
              <p className="text-sm text-muted">
                Data keluhan dan lokasi Anda masih tersimpan. Langsung pilih
                tukang lain tanpa perlu mengisi ulang formulir.
              </p>
              <button
                type="button"
                onClick={() => onOrderUpdated(null)}
                className="btn-primary w-full"
              >
                Pilih tukang lain
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand">
                  <Clock className="h-4 w-4 animate-pulse" />
                  Menunggu konfirmasi tukang
                </span>
                <span className="rounded-lg bg-brand-soft px-2.5 py-1 font-mono text-xs font-extrabold text-brand">
                  {menit}:{detik}
                </span>
              </div>
              <p className="text-xs text-muted">
                Alamat lengkap & nomor HP Anda baru terbuka setelah tukang
                menerima pesanan ini.
              </p>

              {errorMsg && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">
                  {errorMsg}
                </p>
              )}

              <div className="border-t border-line pt-3">
                {!confirmingCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-danger hover:underline"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Batalkan pesanan</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-xs">
                    <span className="font-semibold text-danger">
                      Yakin batalkan pesanan ini?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={canceling}
                        onClick={() => setConfirmingCancel(false)}
                        className="rounded-lg border border-line bg-white px-3 py-1.5 font-bold text-ink"
                      >
                        Tidak
                      </button>
                      <button
                        type="button"
                        disabled={canceling}
                        onClick={() => void handleCancelWaitingOrder()}
                        className="inline-flex items-center gap-1 rounded-lg bg-danger px-3 py-1.5 font-bold text-white"
                      >
                        {canceling && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>{canceling ? 'Membatalkan...' : 'Ya, Batalkan'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToForm}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand"
        >
          <ArrowLeft className="h-4 w-4" /> Ubah keluhan / lokasi
        </button>
        <button
          type="button"
          onClick={() => void fetchTukang()}
          aria-label="Muat ulang daftar tukang"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-brand"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div>
        <h1 className="text-lg font-extrabold">Pilih tukang terdekat</h1>
        <p className="text-xs text-muted">
          Menampilkan tukang aktif dalam radius maksimal 10 km dari titik Anda.
        </p>
      </div>

      {errorMsg && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">
          {errorMsg}
        </p>
      )}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 p-6 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          <span>Mencari tukang dalam 10 km...</span>
        </div>
      ) : tukangList.length === 0 ? (
        <div className="card space-y-3 p-5 text-center">
          <p className="text-sm font-extrabold text-ink">
            Belum ada tukang siap dalam 10 km
          </p>
          <p className="text-xs text-muted">
            Saat ini belum ada tukang yang aktif untuk layanan ini di sekitar
            lokasi Anda. Coba geser titik lokasi atau ubah ke pesanan terjadwal.
          </p>
          <button
            type="button"
            onClick={onBackToForm}
            className="btn-secondary w-full text-xs"
          >
            Kembali ke formulir
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tukangList.map((t) => (
            <article key={t.id} className="card space-y-3 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-soft font-extrabold text-brand">
                  {fotoUrls[t.id] ? (
                    <img
                      src={fotoUrls[t.id]}
                      alt={t.nama}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    t.nama.slice(0, 1).toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-extrabold">{t.nama}</h2>
                    {Number(t.total_ulasan) === 0 ? (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand">
                        Baru
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                        {t.rating_rata} ({t.total_ulasan})
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3.5 w-3.5 text-brand" />
                    <span>{t.jarak_km} km dari Anda</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-line pt-3">
                <div>
                  <p className="text-[11px] text-muted">Perkiraan tarif mulai</p>
                  <p className="text-sm font-extrabold text-ink">
                    {formatRp(t.tarif)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingId !== null}
                  onClick={() => void handlePilihTukang(t)}
                  className="btn-primary min-h-11 px-4 text-xs"
                >
                  {submittingId === t.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                  <span>Pilih & Pesan</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
