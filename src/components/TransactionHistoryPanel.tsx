import { ChevronDown, ChevronUp, ReceiptText, RefreshCw } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { supabase } from '../lib/supabase';
import type { OrderRow } from '../types/db';
import {
  DigitalReceiptCard,
  formatReceiptCode,
  formatWibDateTime,
} from './DigitalReceiptCard';

export interface TransactionHistoryPanelProps {
  userId: string;
  role: 'klien' | 'tukang';
}

export const TransactionHistoryPanel: React.FC<
  TransactionHistoryPanelProps
> = ({ userId, role }) => {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const col = role === 'klien' ? 'klien' : 'tukang';
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq(col, userId)
      .in('status', ['selesai', 'dibatalkan'])
      .order('updated_at', { ascending: false })
      .limit(30);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    const settled = ((data ?? []) as OrderRow[]).filter(
      (o) =>
        (o.status === 'selesai' && o.klien_bayar && o.tukang_terima) ||
        (o.status === 'dibatalkan' &&
          o.biaya_kunjungan > 0 &&
          o.kunjungan_diterima)
    );
    setOrders(settled);

    if (settled.length > 0) {
      setExpandedId((prev) =>
        prev && settled.some((o) => o.id === prev) ? prev : settled[0].id
      );

      const ids = Array.from(
        new Set(
          settled
            .flatMap((o) => [o.klien, o.tukang])
            .filter((v): v is string => Boolean(v))
        )
      );
      if (ids.length > 0) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, nama')
          .in('id', ids);
        if (profs) {
          setNames(
            Object.fromEntries(
              (profs as { id: string; nama: string }[]).map((p) => [
                p.id,
                p.nama,
              ])
            )
          );
        }
      }
    } else {
      setExpandedId(null);
    }

    setLoading(false);
  }, [userId, role]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between gap-2 p-4">
        <div>
          <h1 className="text-base font-extrabold text-ink">
            Riwayat Transaksi
          </h1>
          <p className="text-xs text-muted">
            Struk digital transaksi tunai yang sudah lunas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadHistory()}
          aria-label="Muat ulang riwayat"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-brand hover:bg-brand-soft"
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
        <div className="card space-y-2 p-6 text-center">
          <ReceiptText className="mx-auto h-7 w-7 text-muted" />
          <p className="text-sm font-bold text-ink">
            Belum ada riwayat transaksi lunas
          </p>
          <p className="text-xs text-muted">
            Struk digital akan tersimpan otomatis di sini setelah kedua pihak
            mengonfirmasi pembayaran tunai.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const isOpen = expandedId === o.id;
            const serviceTitle =
              SERVICE_CATEGORIES.find((s) => s.id === o.layanan)?.title ??
              o.layanan;
            const partnerId = role === 'klien' ? o.tukang : o.klien;
            const partnerName =
              (partnerId && names[partnerId]) ||
              (role === 'klien' ? 'Mitra Tukang' : 'Pelanggan');
            const isVisitFee = o.status === 'dibatalkan';

            return (
              <div key={o.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : o.id)}
                  className="card flex min-h-14 w-full items-center justify-between gap-3 p-3.5 text-left transition hover:border-brand"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono font-extrabold text-brand tabular-nums">
                        {formatReceiptCode(o.id)}
                      </span>
                      <span aria-hidden="true" className="text-muted">
                        ·
                      </span>
                      <span className="font-bold text-ink">
                        {isVisitFee ? 'Biaya Kunjungan' : serviceTitle}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-muted">
                      {role === 'klien' ? 'Tukang' : 'Klien'}: {partnerName} ·{' '}
                      {formatWibDateTime(o.paid_at || o.updated_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-ok whitespace-nowrap">
                      LUNAS
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <DigitalReceiptCard
                    order={o}
                    klienNama={names[o.klien]}
                    tukangNama={o.tukang ? names[o.tukang] : undefined}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
