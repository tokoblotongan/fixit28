import {
  Banknote,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Hammer,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Send,
  Star,
  User,
  XCircle,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import {
  BUCKET_ORDER_FILES,
  konfirmasiBayar,
  supabase,
  ubahStatusOrder,
} from '../lib/supabase';
import type {
  OrderPhotoRow,
  OrderPrivateRow,
  OrderRow,
  OrderStatus,
  ReviewRow,
} from '../types/db';
import { playEnrouteNotificationSound } from '../utils/soundAlert';
import { ClientQuoteReview } from './ClientQuoteReview';
import { DigitalReceiptCard, formatWibDateTime } from './DigitalReceiptCard';
import { OrderChatBox } from './OrderChatBox';

export interface ClientOrderViewProps {
  order: OrderRow;
  userId: string;
  onOrderUpdated: (order: OrderRow | null) => void;
  onCreateNewOrder: () => void;
}

interface SignedPhotoItem extends OrderPhotoRow {
  signedUrl: string;
}

const PROGRESS_STEPS: {
  status: OrderStatus;
  label: string;
}[] = [
  { status: 'diterima', label: 'Diterima' },
  { status: 'menuju_lokasi', label: 'Menuju Lokasi' },
  { status: 'survei', label: 'Survei' },
  { status: 'menunggu_persetujuan', label: 'Penawaran' },
  { status: 'dikerjakan', label: 'Dikerjakan' },
  { status: 'selesai', label: 'Selesai' },
];

const STATUS_COPY: Record<
  string,
  { title: string; desc: string; badge: string }
> = {
  diterima: {
    title: 'Pesanan diterima tukang!',
    desc: 'Tukang sedang bersiap untuk berangkat menuju lokasi Anda.',
    badge: 'Diterima',
  },
  menuju_lokasi: {
    title: 'Tukang sedang menuju lokasi!',
    desc: 'Tukang sudah berangkat dan sedang dalam perjalanan ke alamat Anda.',
    badge: 'Menuju Lokasi',
  },
  survei: {
    title: 'Tukang sedang survei lokasi',
    desc: 'Tukang memeriksa kerusakan dan menyiapkan rincian biaya pasti.',
    badge: 'Survei',
  },
  menunggu_persetujuan: {
    title: 'Menunggu persetujuan biaya',
    desc: 'Silakan tinjau penawaran survei dari tukang di bawah ini.',
    badge: 'Penawaran Masuk',
  },
  disetujui: {
    title: 'Biaya disetujui',
    desc: 'Tukang akan segera memulai pekerjaan perbaikan.',
    badge: 'Disetujui',
  },
  dikerjakan: {
    title: 'Sedang dikerjakan',
    desc: 'Perbaikan sedang berlangsung di lokasi Anda.',
    badge: 'Dikerjakan',
  },
  selesai: {
    title: 'Pekerjaan selesai!',
    desc: 'Silakan konfirmasi pembayaran tunai dan beri ulasan untuk tukang.',
    badge: 'Selesai',
  },
};

const getStepIndex = (status: OrderStatus): number => {
  if (status === 'diterima') return 0;
  if (status === 'menuju_lokasi') return 1;
  if (status === 'survei') return 2;
  if (status === 'menunggu_persetujuan' || status === 'disetujui') return 3;
  if (status === 'dikerjakan') return 4;
  if (status === 'selesai') return 5;
  return 0;
};

export const ClientOrderView: React.FC<ClientOrderViewProps> = ({
  order,
  userId,
  onOrderUpdated,
  onCreateNewOrder,
}) => {
  const [klienNama, setKlienNama] = useState<string>('');
  const [tukangNama, setTukangNama] = useState<string>('Mitra Tukang');
  const [tukangHp, setTukangHp] = useState<string>('');
  const [orderPrivate, setOrderPrivate] = useState<OrderPrivateRow | null>(
    null
  );
  const [photos, setPhotos] = useState<SignedPhotoItem[]>([]);
  const [review, setReview] = useState<ReviewRow | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [komentar, setKomentar] = useState<string>('');
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busyAction, setBusyAction] = useState<
    'cancel' | 'pay' | 'review' | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const prevStatusRef = useRef<OrderStatus>(order.status);

  useEffect(() => {
    if (
      prevStatusRef.current !== 'menuju_lokasi' &&
      order.status === 'menuju_lokasi'
    ) {
      playEnrouteNotificationSound();
    }
    prevStatusRef.current = order.status;
  }, [order.status]);

  const loadPhotos = useCallback(async () => {
    const { data } = await supabase
      .from('order_photos')
      .select('*')
      .eq('order_id', order.id)
      .order('created_at', { ascending: true });

    const rows = (data ?? []) as OrderPhotoRow[];
    if (rows.length === 0) {
      setPhotos([]);
      return;
    }

    const signed = await Promise.all(
      rows.map(async (row) => {
        const { data: urlData } = await supabase.storage
          .from(BUCKET_ORDER_FILES)
          .createSignedUrl(row.storage_path, 3600);
        return {
          ...row,
          signedUrl: urlData?.signedUrl ?? '',
        };
      })
    );
    setPhotos(signed.filter((item) => Boolean(item.signedUrl)));
  }, [order.id]);

  const loadOrderContext = useCallback(async () => {
    const [{ data: priv }, { data: rev }, { data: myProf }] = await Promise.all([
      supabase
        .from('order_private')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle(),
      supabase
        .from('reviews')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle(),
      supabase
        .from('profiles')
        .select('nama')
        .eq('id', userId)
        .maybeSingle(),
    ]);

    if (priv) setOrderPrivate(priv as OrderPrivateRow);
    if (rev) setReview(rev as ReviewRow);
    if (myProf?.nama) setKlienNama(myProf.nama);

    if (order.tukang) {
      const [{ data: prof }, { data: hp }] = await Promise.all([
        supabase
          .from('profiles')
          .select('nama')
          .eq('id', order.tukang)
          .maybeSingle(),
        supabase
          .from('profile_private')
          .select('no_hp')
          .eq('id', order.tukang)
          .maybeSingle(),
      ]);

      if (prof?.nama) setTukangNama(prof.nama);
      if (hp?.no_hp) setTukangHp(hp.no_hp);
    }

    await loadPhotos();
  }, [order.id, order.tukang, userId, loadPhotos]);

  useEffect(() => {
    void loadOrderContext();
  }, [loadOrderContext]);

  useEffect(() => {
    const orderChannel = supabase
      .channel(`client-active-order-${order.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          const updated = payload.new as OrderRow;
          if (updated.status === 'dibatalkan' && updated.biaya_kunjungan <= 0) {
            onOrderUpdated(null);
          } else {
            onOrderUpdated(updated);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'order_photos',
          filter: `order_id=eq.${order.id}`,
        },
        () => {
          void loadPhotos();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(orderChannel);
    };
  }, [order.id, onOrderUpdated, loadPhotos]);

  const handleCancelOrder = async () => {
    setBusyAction('cancel');
    setErrorMsg(null);
    try {
      const updated = await ubahStatusOrder(order.id, 'dibatalkan');
      setConfirmingCancel(false);
      if (updated.biaya_kunjungan > 0 && !updated.kunjungan_diterima) {
        onOrderUpdated(updated);
      } else {
        onOrderUpdated(null);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membatalkan pesanan.'
      );
      setConfirmingCancel(false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmCashPaid = async () => {
    setBusyAction('pay');
    setErrorMsg(null);
    try {
      const updated = await konfirmasiBayar(order.id);
      onOrderUpdated(updated);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order.tukang || busyAction) return;
    setBusyAction('review');
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('reviews')
        .insert({
          order_id: order.id,
          klien_id: userId,
          tukang_id: order.tukang,
          rating,
          komentar: komentar.trim(),
        })
        .select('*')
        .single();

      if (error) throw error;
      setReview(data as ReviewRow);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan ulasan.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const serviceTitle =
    SERVICE_CATEGORIES.find((s) => s.id === order.layanan)?.title ??
    order.layanan;
  const copy = STATUS_COPY[order.status] ?? {
    title: 'Pesanan aktif',
    desc: 'Pantau perkembangan perbaikan Anda di bawah ini.',
    badge: order.status.replace('_', ' '),
  };
  const currentStepIdx = getStepIndex(order.status);
  const waNum = tukangHp.replace(/^0/, '62').replace(/\D/g, '');
  const canCancel = [
    'diterima',
    'menuju_lokasi',
    'survei',
    'menunggu_persetujuan',
    'disetujui',
  ].includes(order.status);
  const hasVisitFeeOnCancel = [
    'menuju_lokasi',
    'survei',
    'menunggu_persetujuan',
    'disetujui',
  ].includes(order.status);
  const showQuotePanel = [
    'menunggu_persetujuan',
    'disetujui',
    'dikerjakan',
    'selesai',
  ].includes(order.status);
  const completionPhotos = photos.filter(
    (p) =>
      p.uploader_id === order.tukang ||
      p.keterangan.toLowerCase().includes('selesai')
  );

  if (order.status === 'dibatalkan') {
    const formattedFee = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(order.biaya_kunjungan);

    return (
      <div className="space-y-4">
        <section className="card space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-ink">
                  Pesanan Dibatalkan
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Layanan {serviceTitle} • Mitra {tukangNama}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                order.kunjungan_diterima
                  ? 'bg-emerald-50 text-ok'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {order.kunjungan_diterima ? 'Lunas' : 'Tagihan Kunjungan'}
            </span>
          </div>

          {order.biaya_kunjungan > 0 && (
            <div
              className={`space-y-2 rounded-xl p-3.5 text-xs ${
                order.kunjungan_diterima
                  ? 'bg-emerald-50 text-ok'
                  : 'border border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold">Biaya Kunjungan Tukang</span>
                <strong className="text-sm font-extrabold tabular-nums">
                  {formattedFee}
                </strong>
              </div>
              {order.kunjungan_diterima ? (
                <p className="font-semibold">
                  Tukang telah mengonfirmasi penerimaan biaya kunjungan sebesar{' '}
                  {formattedFee}.
                </p>
              ) : (
                <p className="font-semibold">
                  Pesanan dibatalkan saat tukang menuju atau sudah tiba di
                  lokasi. Harap bayar biaya kunjungan {formattedFee} secara
                  tunai langsung ke tukang ({tukangNama}). Status ini akan tetap
                  tampil hingga tukang mengonfirmasi penerimaan.
                </p>
              )}
            </div>
          )}

          {(order.biaya_kunjungan <= 0 || order.kunjungan_diterima) && (
            <button
              type="button"
              onClick={onCreateNewOrder}
              className="btn-primary w-full text-xs"
            >
              Buat Pesanan Baru
            </button>
          )}
        </section>

        {order.biaya_kunjungan > 0 && order.kunjungan_diterima && (
          <DigitalReceiptCard
            order={order}
            klienNama={klienNama}
            tukangNama={tukangNama}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Kotak Status Pesanan + Progress Bar */}
      <section className="card space-y-3.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ok">
              {order.status === 'dikerjakan' ? (
                <Hammer className="h-5 w-5" />
              ) : order.status === 'menuju_lokasi' ? (
                <Navigation className="h-5 w-5 text-brand" />
              ) : order.status === 'survei' ? (
                <Search className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-ink">
                {copy.title}
              </h2>
              <p className="mt-0.5 text-xs text-muted">{copy.desc}</p>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand whitespace-nowrap">
            {copy.badge}
          </span>
        </div>

        {/* Garis Tahap 6 Langkah */}
        <div className="grid grid-cols-6 gap-1 pt-1">
          {PROGRESS_STEPS.map((step, idx) => {
            const done = idx < currentStepIdx || order.status === 'selesai';
            const active = idx === currentStepIdx && order.status !== 'selesai';
            return (
              <div key={step.status} className="space-y-1 text-center">
                <div
                  className={`h-1.5 rounded-full transition ${
                    done
                      ? 'bg-ok'
                      : active
                      ? 'bg-brand'
                      : 'bg-line'
                  }`}
                />
                <p
                  className={`text-[9.5px] leading-tight font-bold ${
                    done ? 'text-ok' : active ? 'text-brand' : 'text-muted'
                  }`}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>

        {order.status === 'menuju_lokasi' && (
          <div className="rounded-xl bg-brand-soft px-3 py-2.5 text-xs text-ink">
            <p className="font-bold text-brand">
              Tukang sedang dalam perjalanan menuju alamat Anda.
            </p>
            {order.enroute_at && (
              <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                Berangkat pukul {formatWibDateTime(order.enroute_at)}
              </p>
            )}
          </div>
        )}

        {canCancel && (
          <div className="border-t border-line pt-2.5">
            {!confirmingCancel ? (
              <button
                type="button"
                onClick={() => setConfirmingCancel(true)}
                className="inline-flex items-center gap-1 text-xs font-bold text-danger hover:underline"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Batalkan pesanan</span>
              </button>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs">
                <p className="font-semibold text-danger">
                  {hasVisitFeeOnCancel
                    ? 'Tukang sedang dalam perjalanan / sudah tiba di lokasi. Membatalkan sekarang dikenai biaya kunjungan Rp25.000, dibayar tunai ke tukang.'
                    : 'Yakin batalkan pesanan ini? Pembatalan sekarang masih gratis (Rp 0) karena tukang belum berangkat.'}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busyAction === 'cancel'}
                    onClick={() => setConfirmingCancel(false)}
                    className="rounded-lg border border-line bg-white px-3 py-1.5 font-bold text-ink"
                  >
                    Tidak
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'cancel'}
                    onClick={() => void handleCancelOrder()}
                    className="rounded-lg bg-danger px-3 py-1.5 font-bold text-white"
                  >
                    {busyAction === 'cancel' ? 'Membatalkan...' : 'Ya, Batalkan'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {errorMsg && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">
          {errorMsg}
        </p>
      )}

      {/* 2. Kartu Detail Pesanan & Info Tukang */}
      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-extrabold text-brand">
              {tukangNama ? tukangNama.slice(0, 1).toUpperCase() : <User className="h-5 w-5" />}
            </div>
            <div>
              <p className="text-[11px] font-semibold text-muted">Mitra Tukang</p>
              <h3 className="text-sm font-extrabold text-ink">{tukangNama}</h3>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-lg bg-page px-2.5 py-1 text-[11px] font-bold text-ink">
            {order.darurat ? (
              <>
                <Zap className="h-3.5 w-3.5 fill-accent text-accent" />
                <span>Darurat</span>
              </>
            ) : (
              <>
                <CalendarClock className="h-3.5 w-3.5 text-brand" />
                <span>Terjadwal</span>
              </>
            )}
          </span>
        </div>

        {tukangHp ? (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`tel:${tukangHp}`}
              className="btn-secondary min-h-10 text-xs"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>Telepon Tukang</span>
            </a>
            <a
              href={`https://wa.me/${waNum}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary min-h-10 text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Tukang</span>
            </a>
          </div>
        ) : (
          <p className="rounded-xl bg-page px-3 py-2 text-[11px] text-muted">
            Koordinasi langsung dengan tukang melalui obrolan pesanan di bawah.
          </p>
        )}

        <div className="space-y-2 rounded-xl bg-page p-3 text-xs">
          <div className="flex items-start gap-2">
            <ClipboardList className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <div>
              <p className="font-bold text-ink">{serviceTitle}</p>
              {order.jadwal && !order.darurat && (
                <p className="text-[11px] text-muted">
                  Jadwal: {new Date(order.jadwal).toLocaleString('id-ID')}
                </p>
              )}
            </div>
          </div>

          {orderPrivate?.catatan && (
            <p className="text-ink">
              <strong>Keluhan:</strong> {orderPrivate.catatan}
            </p>
          )}

          {orderPrivate?.alamat && (
            <p className="inline-flex items-start gap-1.5 text-ink">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
              <span>{orderPrivate.alamat}</span>
            </p>
          )}
        </div>

        {photos.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-ink">
              Foto Kerusakan & Bukti Kerja ({photos.length})
            </p>
            <div className="grid grid-cols-2 gap-2">
              {photos.map((p) => (
                <div
                  key={p.id}
                  className="overflow-hidden rounded-xl border border-line bg-page"
                >
                  <img
                    src={p.signedUrl}
                    alt={p.keterangan || 'Foto pesanan'}
                    className="h-28 w-full object-cover"
                  />
                  {p.keterangan && (
                    <p className="truncate px-2 py-1 text-[10px] font-semibold text-muted">
                      {p.keterangan}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Obrolan Pesanan Real-Time (messages + foto order-files) */}
      <OrderChatBox orderId={order.id} userId={userId} />

      {/* 4. Panel Penawaran Biaya Survei (L13) */}
      {showQuotePanel && (
        <ClientQuoteReview
          order={order}
          onOrderUpdated={(updated) => onOrderUpdated(updated)}
        />
      )}

      {/* 5. Foto Hasil Kerja, Konfirmasi Pembayaran Tunai & Ulasan Bintang 1-5 (L14) */}
      {order.status === 'selesai' && (
        <section className="card space-y-4 p-4">
          {completionPhotos.length > 0 && (
            <div className="space-y-2 border-b border-line pb-3.5">
              <p className="text-xs font-extrabold text-ink">
                Foto Hasil Kerja ({completionPhotos.length})
              </p>
              <div className="grid grid-cols-2 gap-2">
                {completionPhotos.map((p) => (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-xl border border-line bg-page"
                  >
                    <img
                      src={p.signedUrl}
                      alt={p.keterangan || 'Foto hasil kerja'}
                      className="h-28 w-full object-cover"
                    />
                    {p.keterangan && (
                      <p className="truncate px-2 py-1 text-[10px] font-semibold text-muted">
                        {p.keterangan}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 text-ok" />
              <h3 className="text-sm font-extrabold text-ink">
                Konfirmasi Pembayaran Tunai
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-page p-2.5">
                <span className="text-muted">Status Klien</span>
                <p
                  className={`mt-0.5 font-extrabold ${
                    order.klien_bayar ? 'text-ok' : 'text-amber-700'
                  }`}
                >
                  {order.klien_bayar ? 'Sudah Bayar' : 'Belum Konfirmasi'}
                </p>
              </div>
              <div className="rounded-xl bg-page p-2.5">
                <span className="text-muted">Status Tukang</span>
                <p
                  className={`mt-0.5 font-extrabold ${
                    order.tukang_terima ? 'text-ok' : 'text-muted'
                  }`}
                >
                  {order.tukang_terima ? 'Sudah Terima' : 'Menunggu Tukang'}
                </p>
              </div>
            </div>

            {!order.klien_bayar && (
              <button
                type="button"
                disabled={busyAction === 'pay'}
                onClick={() => void handleConfirmCashPaid()}
                className="btn-primary w-full text-xs"
              >
                {busyAction === 'pay' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>Konfirmasi Pembayaran Tunai</span>
              </button>
            )}
          </div>

          {order.tukang && (
            <div className="border-t border-line pt-3.5">
              {review ? (
                <div className="space-y-1.5 rounded-xl bg-emerald-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-ok">
                      Ulasan Anda Terkirim
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= review.rating
                              ? 'fill-accent text-accent'
                              : 'text-line'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {review.komentar && (
                    <p className="text-xs text-ink">{review.komentar}</p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div>
                    <p className="text-xs font-extrabold text-ink">
                      Beri Rating & Ulasan Tukang
                    </p>
                    <div className="mt-2 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-label={`Beri ${n} bintang`}
                          onClick={() => setRating(n)}
                          className="rounded-lg p-1 transition hover:scale-105"
                        >
                          <Star
                            className={`h-7 w-7 ${
                              n <= rating
                                ? 'fill-accent text-accent'
                                : 'text-line'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Ceritakan hasil kerja tukang (opsional)..."
                    value={komentar}
                    onChange={(e) => setKomentar(e.target.value)}
                    className="input min-h-[68px] text-xs"
                  />

                  <button
                    type="submit"
                    disabled={busyAction === 'review'}
                    className="btn-secondary w-full text-xs"
                  >
                    {busyAction === 'review' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>Kirim Ulasan</span>
                  </button>
                </form>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onCreateNewOrder}
            className="btn-secondary w-full text-xs font-bold text-brand"
          >
            Buat Pesanan Baru
          </button>
        </section>
      )}

      {order.status === 'selesai' &&
        order.klien_bayar &&
        order.tukang_terima && (
          <DigitalReceiptCard
            order={order}
            klienNama={klienNama}
            tukangNama={tukangNama}
          />
        )}
    </div>
  );
};
