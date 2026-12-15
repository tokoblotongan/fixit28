import {
  Banknote,
  Camera,
  Check,
  CheckCircle2,
  Hammer,
  Loader2,
  Play,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  BUCKET_ORDER_FILES,
  konfirmasiBayar,
  supabase,
  ubahStatusOrder,
} from '../lib/supabase';
import type { OrderPhotoRow, OrderRow } from '../types/db';
import { DigitalReceiptCard } from './DigitalReceiptCard';

export interface TukangWorkControlsProps {
  order: OrderRow;
  userId: string;
  onUpdated: () => Promise<void>;
}

interface SignedProofPhoto extends OrderPhotoRow {
  signedUrl: string;
}

export const TukangWorkControls: React.FC<TukangWorkControlsProps> = ({
  order,
  userId,
  onUpdated,
}) => {
  const [proofPhotos, setProofPhotos] = useState<SignedProofPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<
    'start' | 'complete' | 'confirm_cash' | null
  >(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadProofPhotos = useCallback(async () => {
    const { data } = await supabase
      .from('order_photos')
      .select('*')
      .eq('order_id', order.id)
      .eq('uploader_id', userId)
      .order('created_at', { ascending: true });

    const rows = (data ?? []) as OrderPhotoRow[];
    if (rows.length === 0) {
      setProofPhotos([]);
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
    setProofPhotos(signed.filter((item) => Boolean(item.signedUrl)));
  }, [order.id, userId]);

  useEffect(() => {
    if (
      order.status === 'dikerjakan' ||
      order.status === 'selesai'
    ) {
      void loadProofPhotos();
    }
  }, [order.status, loadProofPhotos]);

  const handleStartWork = async () => {
    setBusy('start');
    setErrMsg(null);
    try {
      await ubahStatusOrder(order.id, 'dikerjakan');
      await onUpdated();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error ? err.message : 'Gagal memulai pengerjaan.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleUploadProof = async (file: File) => {
    setUploading(true);
    setErrMsg(null);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${order.id}/selesai_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET_ORDER_FILES)
        .upload(path, file);
      if (upErr) throw upErr;

      const { error: insErr } = await supabase.from('order_photos').insert({
        order_id: order.id,
        uploader_id: userId,
        storage_path: path,
        keterangan: 'Foto bukti selesai',
      });
      if (insErr) throw insErr;

      await loadProofPhotos();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto bukti selesai.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleCompleteWork = async () => {
    setBusy('complete');
    setErrMsg(null);
    try {
      await ubahStatusOrder(order.id, 'selesai');
      await onUpdated();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error ? err.message : 'Gagal menyelesaikan pekerjaan.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmReceivedCash = async () => {
    setBusy('confirm_cash');
    setErrMsg(null);
    try {
      await konfirmasiBayar(order.id);
      await onUpdated();
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengonfirmasi penerimaan tunai.'
      );
    } finally {
      setBusy(null);
    }
  };

  if (
    order.status !== 'disetujui' &&
    order.status !== 'dikerjakan' &&
    order.status !== 'selesai'
  ) {
    return null;
  }

  return (
    <section className="card space-y-3 p-4">
      {order.status === 'disetujui' && (
        <>
          <div className="flex items-center gap-2 text-ok">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <h3 className="text-sm font-extrabold text-ink">
              Biaya Disetujui Klien
            </h3>
          </div>
          <p className="text-xs text-muted">
            Klien sudah menyetujui rincian penawaran. Ketuk tombol di bawah
            saat Anda mulai mengerjakan perbaikan.
          </p>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleStartWork()}
            className="btn-primary w-full text-xs"
          >
            {busy === 'start' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Mulai Pengerjaan</span>
          </button>
        </>
      )}

      {order.status === 'dikerjakan' && (
        <>
          <div className="flex items-center gap-2 text-brand">
            <Hammer className="h-4 w-4 shrink-0" />
            <h3 className="text-sm font-extrabold text-ink">
              Tahap Pengerjaan
            </h3>
          </div>

          <div className="space-y-2 rounded-xl bg-page p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">
                Foto Bukti Selesai
              </span>
              <span className="text-[11px] text-muted">
                {proofPhotos.length} foto diunggah
              </span>
            </div>

            {proofPhotos.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {proofPhotos.map((p) => (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-xl border border-line bg-white"
                  >
                    <img
                      src={p.signedUrl}
                      alt={p.keterangan || 'Bukti selesai'}
                      className="h-24 w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            <label className="btn-secondary w-full cursor-pointer text-xs">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4 text-brand" />
              )}
              <span>
                {uploading
                  ? 'Mengunggah foto...'
                  : 'Unggah Foto Bukti Selesai'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadProof(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <button
            type="button"
            disabled={busy !== null || uploading}
            onClick={() => void handleCompleteWork()}
            className="btn-primary w-full text-xs"
          >
            {busy === 'complete' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>Selesaikan Pekerjaan</span>
          </button>
        </>
      )}

      {order.status === 'selesai' && (
        <>
          <div className="flex items-center gap-2 text-ok">
            <Banknote className="h-4 w-4 shrink-0" />
            <h3 className="text-sm font-extrabold text-ink">
              Pembayaran Tunai Dua Pihak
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
                {order.klien_bayar ? 'Sudah Bayar' : 'Menunggu Klien'}
              </p>
            </div>
            <div className="rounded-xl bg-page p-2.5">
              <span className="text-muted">Status Tukang</span>
              <p
                className={`mt-0.5 font-extrabold ${
                  order.tukang_terima ? 'text-ok' : 'text-amber-700'
                }`}
              >
                {order.tukang_terima ? 'Sudah Terima' : 'Belum Konfirmasi'}
              </p>
            </div>
          </div>

          {!order.tukang_terima ? (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleConfirmReceivedCash()}
              className="btn-primary w-full text-xs"
            >
              {busy === 'confirm_cash' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>Konfirmasi Terima Pembayaran Tunai</span>
            </button>
          ) : (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-ok">
              Pembayaran tunai sudah Anda konfirmasi diterima.
            </p>
          )}

          {order.klien_bayar && order.tukang_terima && (
            <div className="pt-1">
              <DigitalReceiptCard order={order} />
            </div>
          )}
        </>
      )}

      {errMsg && (
        <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-danger">
          {errMsg}
        </p>
      )}
    </section>
  );
};
