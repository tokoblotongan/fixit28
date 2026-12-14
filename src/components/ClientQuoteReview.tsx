import { Check, Loader2, RotateCcw } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  supabase,
  tolakPenawaran,
  ubahStatusOrder,
} from '../lib/supabase';
import type { OrderRow, QuoteItemRow, QuoteRow } from '../types/db';

export interface ClientQuoteReviewProps {
  order: OrderRow;
  onOrderUpdated: (order: OrderRow) => void;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export const ClientQuoteReview: React.FC<ClientQuoteReviewProps> = ({
  order,
  onOrderUpdated,
}) => {
  const [quote, setQuote] = useState<QuoteRow | null>(null);
  const [items, setItems] = useState<QuoteItemRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadQuote = useCallback(async () => {
    const { data: qData } = await supabase
      .from('quotes')
      .select('*')
      .eq('order_id', order.id)
      .neq('status', 'ditolak')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!qData) {
      setQuote(null);
      setItems([]);
      return;
    }
    const q = qData as QuoteRow;
    setQuote(q);

    const { data: iData } = await supabase
      .from('quote_items')
      .select('*')
      .eq('quote_id', q.id);
    setItems((iData ?? []) as QuoteItemRow[]);
  }, [order.id]);

  useEffect(() => {
    void loadQuote();
  }, [loadQuote, order.status, order.updated_at]);

  if (!quote) return null;

  const estMaterial = items.reduce(
    (sum, it) => sum + it.jumlah * it.perkiraan_harga,
    0
  );
  const biayaDarurat = order.darurat ? 20000 : 0;
  const totalEstimasi = quote.harga_jasa + estMaterial + biayaDarurat;

  const handleApprove = async () => {
    setBusy(true);
    setErrMsg(null);
    try {
      const updated = await ubahStatusOrder(order.id, 'disetujui');
      onOrderUpdated(updated);
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error ? err.message : 'Gagal menyetujui penawaran.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReSurvey = async () => {
    setBusy(true);
    setErrMsg(null);
    try {
      const updated = await tolakPenawaran(order.id);
      onOrderUpdated(updated);
    } catch (err: unknown) {
      setErrMsg(
        err instanceof Error ? err.message : 'Gagal meminta survei ulang.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card space-y-3 p-4">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <h3 className="text-sm font-extrabold text-ink">
          Rincian Penawaran Survei
        </h3>
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold capitalize text-brand">
          {quote.status}
        </span>
      </div>

      {quote.catatan && (
        <p className="rounded-xl bg-page p-2.5 text-xs text-ink">
          <strong>Catatan survei:</strong> {quote.catatan}
        </p>
      )}

      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-muted">Harga pasti jasa tukang</span>
          <strong className="text-ink">{formatRp(quote.harga_jasa)}</strong>
        </div>

        {order.darurat && (
          <div className="flex justify-between">
            <span className="text-muted">Biaya panggilan darurat</span>
            <strong className="text-ink">{formatRp(20000)}</strong>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-muted">Pengadaan material</span>
          <strong className="text-ink">
            {quote.sumber_material === 'titip_tukang'
              ? 'Titip Beli Tukang'
              : 'Beli Sendiri oleh Klien'}
          </strong>
        </div>
      </div>

      {items.length > 0 && (
        <div className="space-y-1.5 rounded-xl bg-page p-2.5 text-xs">
          <p className="font-bold text-ink">Daftar Material (Perkiraan):</p>
          {items.map((it) => (
            <div key={it.id} className="flex justify-between gap-2 text-[11px]">
              <span>
                {it.nama} {it.ukuran ? `(${it.ukuran})` : ''} × {it.jumlah}
              </span>
              <span className="font-semibold">
                {formatRp(it.jumlah * it.perkiraan_harga)}
              </span>
            </div>
          ))}
          <p className="pt-1 text-[10px] text-muted">
            *Toko material belum terhubung otomatis di versi 1. Pembelian bahan
            dilakukan langsung di lapangan sesuai kesepakatan.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-line pt-2.5 text-sm">
        <span className="font-bold">Total Perkiraan</span>
        <span className="font-extrabold text-brand">
          {formatRp(totalEstimasi)}
        </span>
      </div>

      {errMsg && (
        <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-danger">
          {errMsg}
        </p>
      )}

      {order.status === 'menunggu_persetujuan' && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleReSurvey()}
            className="btn-secondary min-h-11 text-xs text-danger"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Survei Ulang</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleApprove()}
            className="btn-primary min-h-11 text-xs"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>Setujui Biaya</span>
          </button>
        </div>
      )}
    </section>
  );
};
