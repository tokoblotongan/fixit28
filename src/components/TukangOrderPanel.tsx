import {
  Banknote,
  Check,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import {
  BUCKET_ORDER_FILES,
  konfirmasiKunjungan,
  supabase,
  ubahStatusOrder,
} from '../lib/supabase';
import type {
  OrderPhotoRow,
  OrderPrivateRow,
  OrderRow,
  TukangRow,
} from '../types/db';
import { calculateDistanceKm } from '../utils/distance';
import { OrderChatBox } from './OrderChatBox';
import { TukangQuoteForm } from './TukangQuoteForm';
import { TukangWorkControls } from './TukangWorkControls';

interface OrderDetailCache {
  priv?: OrderPrivateRow;
  klienNama?: string;
  klienHp?: string;
  fotoUrl?: string;
}

export const TukangOrderPanel: React.FC<{ userId: string }> = ({ userId }) => {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [myLoc, setMyLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [details, setDetails] = useState<Record<string, OrderDetailCache>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [{ data: tRow }, { data: ordRows, error }] = await Promise.all([
      supabase.from('tukang').select('lat, lng').eq('id', userId).single(),
      supabase
        .from('orders')
        .select('*')
        .eq('tukang', userId)
        .not('status', 'in', '("ditolak","kedaluwarsa")')
        .order('created_at', { ascending: false }),
    ]);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    const t = tRow as Pick<TukangRow, 'lat' | 'lng'> | null;
    if (t?.lat != null && t?.lng != null) setMyLoc({ lat: t.lat, lng: t.lng });

    const list = ((ordRows ?? []) as OrderRow[]).filter(
      (o) =>
        o.status !== 'dibatalkan' ||
        (o.biaya_kunjungan > 0 && !o.kunjungan_diterima)
    );
    setOrders(list);

    const map: Record<string, OrderDetailCache> = {};
    await Promise.all(
      list.map(async (o) => {
        const entry: OrderDetailCache = {};
        const { data: photos } = await supabase
          .from('order_photos')
          .select('storage_path')
          .eq('order_id', o.id)
          .limit(1);
        const p = (photos?.[0] as Pick<OrderPhotoRow, 'storage_path'> | undefined)
          ?.storage_path;
        if (p) {
          const { data: signed } = await supabase.storage
            .from(BUCKET_ORDER_FILES)
            .createSignedUrl(p, 3600);
          if (signed?.signedUrl) entry.fotoUrl = signed.signedUrl;
        }

        if (o.status !== 'menunggu') {
          const [{ data: priv }, { data: prof }, { data: hp }] =
            await Promise.all([
              supabase
                .from('order_private')
                .select('*')
                .eq('order_id', o.id)
                .maybeSingle(),
              supabase
                .from('profiles')
                .select('nama')
                .eq('id', o.klien)
                .maybeSingle(),
              supabase
                .from('profile_private')
                .select('no_hp')
                .eq('id', o.klien)
                .maybeSingle(),
            ]);
          if (priv) entry.priv = priv as OrderPrivateRow;
          if (prof?.nama) entry.klienNama = prof.nama;
          if (hp?.no_hp) entry.klienHp = hp.no_hp;
        }
        map[o.id] = entry;
      })
    );
    setDetails(map);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadData();
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const channel = supabase
      .channel(`tukang-orders-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `tukang=eq.${userId}`,
        },
        () => void loadData()
      )
      .subscribe();

    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId, loadData]);

  const handleAction = async (orderId: string, next: 'diterima' | 'ditolak') => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      await ubahStatusOrder(orderId, next);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmVisitFee = async (orderId: string) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      await konfirmasiKunjungan(orderId);
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengonfirmasi penerimaan biaya kunjungan.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const titleLayanan = (id: string) =>
    SERVICE_CATEGORIES.find((s) => s.id === id)?.title ?? id;

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between p-4">
        <div>
          <h1 className="text-base font-extrabold">Pesanan Masuk</h1>
          <p className="text-xs text-muted">
            Terima cepat sebelum batas waktu habis.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          aria-label="Muat ulang"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-brand"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {errorMsg && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">
          {errorMsg}
        </p>
      )}

      {!loading && orders.length === 0 ? (
        <div className="card p-6 text-center text-sm text-muted">
          Belum ada pesanan masuk. Pastikan status <strong>Siap</strong> aktif di
          tab Profil.
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const det = details[o.id];
            const jarak = myLoc
              ? calculateDistanceKm(myLoc, { lat: o.lat_kira, lng: o.lng_kira })
              : null;
            const sisa = Math.max(
              0,
              Math.floor((new Date(o.expires_at).getTime() - nowMs) / 1000)
            );
            const mm = String(Math.floor(sisa / 60)).padStart(2, '0');
            const ss = String(sisa % 60).padStart(2, '0');
            const waNum = (det?.klienHp ?? '')
              .replace(/^0/, '62')
              .replace(/\D/g, '');

            return (
              <div key={o.id} className="space-y-3">
                <article className="card space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                        {o.darurat ? 'Darurat (15m)' : 'Terjadwal'}
                      </span>
                      <h2 className="mt-1 text-sm font-extrabold">
                        {titleLayanan(o.layanan)}
                      </h2>
                      {jarak !== null && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                          <MapPin className="h-3.5 w-3.5 text-brand" />
                          <span>Perkiraan jarak ~{jarak} km</span>
                        </p>
                      )}
                    </div>

                    {o.status === 'menunggu' ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-800">
                        <Clock className="h-3.5 w-3.5" /> {mm}:{ss}
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold capitalize text-ok">
                        {o.status.replace('_', ' ')}
                      </span>
                    )}
                  </div>

                  {det?.fotoUrl && (
                    <img
                      src={det.fotoUrl}
                      alt="Foto kerusakan"
                      className="max-h-44 w-full rounded-xl border border-line object-contain"
                    />
                  )}

                  {o.status === 'dibatalkan' ? (
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <div className="flex items-center gap-2 text-amber-900">
                        <Banknote className="h-4 w-4 shrink-0" />
                        <span className="font-extrabold">
                          Tagihan Biaya Kunjungan
                        </span>
                      </div>
                      <p className="text-amber-950">
                        Pesanan dari{' '}
                        <strong>{det?.klienNama || 'Pelanggan'}</strong>{' '}
                        dibatalkan setelah Anda tiba di lokasi. Tagihan tunai:{' '}
                        <strong>
                          Rp{o.biaya_kunjungan.toLocaleString('id-ID')}
                        </strong>
                        .
                      </p>
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => void handleConfirmVisitFee(o.id)}
                        className="btn-primary w-full text-xs"
                      >
                        {busyId === o.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        <span>Sudah terima Rp25.000</span>
                      </button>
                    </div>
                  ) : o.status === 'menunggu' ? (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => void handleAction(o.id, 'ditolak')}
                        className="btn-secondary min-h-11 text-xs text-danger"
                      >
                        <X className="h-4 w-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === o.id || sisa === 0}
                        onClick={() => void handleAction(o.id, 'diterima')}
                        className="btn-primary min-h-11 text-xs"
                      >
                        {busyId === o.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        <span>Terima</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-xl bg-page p-3 text-xs">
                      <p className="font-extrabold text-ink">
                        Klien: {det?.klienNama || 'Pelanggan'}
                      </p>
                      {det?.priv?.catatan && (
                        <p className="text-ink">
                          <strong>Keluhan:</strong> {det.priv.catatan}
                        </p>
                      )}
                      {det?.priv?.alamat && (
                        <p className="text-ink">
                          <strong>Alamat lengkap:</strong> {det.priv.alamat}
                        </p>
                      )}
                      {det?.klienHp && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <a
                            href={`tel:${det.klienHp}`}
                            className="btn-secondary min-h-10 text-xs"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            <span>Telepon</span>
                          </a>
                          <a
                            href={`https://wa.me/${waNum}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary min-h-10 text-xs"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </article>

                {o.status !== 'menunggu' && o.status !== 'dibatalkan' && (
                  <>
                    <OrderChatBox orderId={o.id} userId={userId} />
                    <div className="card p-4 empty:hidden">
                      <TukangQuoteForm order={o} onUpdated={loadData} />
                    </div>
                    <TukangWorkControls
                      order={o}
                      userId={userId}
                      onUpdated={loadData}
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
