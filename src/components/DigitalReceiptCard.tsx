import { Check, CheckCircle2, Copy, ReceiptText } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { SERVICE_CATEGORIES } from '../data/catalogData';
import { supabase } from '../lib/supabase';
import type { OrderRow, QuoteItemRow, QuoteRow } from '../types/db';

export interface DigitalReceiptCardProps {
  order: OrderRow;
  klienNama?: string;
  tukangNama?: string;
}

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

export const formatReceiptCode = (orderId: string): string =>
  `#FX28-${orderId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

export const formatWibDateTime = (iso: string): string => {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
  return `${formatted} WIB`;
};

export const DigitalReceiptCard: React.FC<DigitalReceiptCardProps> = ({
  order,
  klienNama: klienNamaProp,
  tukangNama: tukangNamaProp,
}) => {
  const isPaidCompleted =
    order.status === 'selesai' && order.klien_bayar && order.tukang_terima;
  const isPaidVisitFee =
    order.status === 'dibatalkan' &&
    order.biaya_kunjungan > 0 &&
    order.kunjungan_diterima;
  const isEligible = isPaidCompleted || isPaidVisitFee;

  const [klienNama, setKlienNama] = useState(klienNamaProp || '');
  const [tukangNama, setTukangNama] = useState(tukangNamaProp || '');
  const [quote, setQuote] = useState<QuoteRow | null>(null);
  const [items, setItems] = useState<QuoteItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (klienNamaProp) setKlienNama(klienNamaProp);
  }, [klienNamaProp]);

  useEffect(() => {
    if (tukangNamaProp) setTukangNama(tukangNamaProp);
  }, [tukangNamaProp]);

  useEffect(() => {
    if (!isEligible) return;
    let active = true;

    void (async () => {
      setLoading(true);
      try {
        const missingIds: string[] = [];
        if (!klienNamaProp) missingIds.push(order.klien);
        if (!tukangNamaProp && order.tukang) missingIds.push(order.tukang);

        const [profilesRes, quoteRes] = await Promise.all([
          missingIds.length > 0
            ? supabase
                .from('profiles')
                .select('id, nama')
                .in('id', missingIds)
            : Promise.resolve({ data: null }),
          isPaidCompleted
            ? supabase
                .from('quotes')
                .select('*')
                .eq('order_id', order.id)
                .neq('status', 'ditolak')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

        if (!active) return;

        if (profilesRes.data) {
          for (const p of profilesRes.data as { id: string; nama: string }[]) {
            if (p.id === order.klien) setKlienNama(p.nama || 'Pelanggan');
            if (p.id === order.tukang) setTukangNama(p.nama || 'Mitra Tukang');
          }
        }

        if (quoteRes.data) {
          const q = quoteRes.data as QuoteRow;
          setQuote(q);
          const { data: iData } = await supabase
            .from('quote_items')
            .select('*')
            .eq('quote_id', q.id);
          if (active) setItems((iData ?? []) as QuoteItemRow[]);
        } else {
          setQuote(null);
          setItems([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    isEligible,
    isPaidCompleted,
    order.id,
    order.klien,
    order.tukang,
    klienNamaProp,
    tukangNamaProp,
  ]);

  if (!isEligible) return null;

  const receiptCode = formatReceiptCode(order.id);
  const paidTimestamp = order.paid_at || order.updated_at;
  const serviceTitle =
    SERVICE_CATEGORIES.find((s) => s.id === order.layanan)?.title ??
    order.layanan;

  const estMaterial = items.reduce(
    (sum, it) => sum + it.jumlah * it.perkiraan_harga,
    0
  );
  const emergencyFee = isPaidCompleted && order.darurat ? 20000 : 0;
  const jasaFee = isPaidCompleted ? quote?.harga_jasa ?? 0 : 0;
  const totalNominal = isPaidVisitFee
    ? order.biaya_kunjungan
    : jasaFee + emergencyFee + estMaterial;

  const handleCopyReceipt = async () => {
    const lines = [
      `STRUK DIGITAL FIXIT28 ${receiptCode}`,
      `Status: LUNAS (Tunai)`,
      `Waktu Lunas: ${formatWibDateTime(paidTimestamp)}`,
      `Klien: ${klienNama || 'Pelanggan'}`,
      `Tukang: ${tukangNama || 'Mitra Tukang'}`,
      `Layanan: ${serviceTitle}`,
      isPaidVisitFee
        ? `Biaya Kunjungan / Batal: ${formatRp(order.biaya_kunjungan)}`
        : `Jasa Tukang: ${formatRp(jasaFee)}`,
    ];
    if (emergencyFee > 0) {
      lines.push(`Biaya Panggilan Darurat: ${formatRp(emergencyFee)}`);
    }
    if (estMaterial > 0) {
      lines.push(`Estimasi Material: ${formatRp(estMaterial)}`);
    }
    lines.push(`Total Lunas: ${formatRp(totalNominal)}`);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  return (
    <section className="card overflow-hidden p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-ok">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-muted">
              Struk Digital Resmi
            </p>
            <h3 className="font-mono text-sm font-extrabold tracking-tight text-ink tabular-nums">
              {receiptCode}
            </h3>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-ok whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>LUNAS (Tunai)</span>
        </span>
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Waktu Lunas</span>
          <span className="font-semibold text-ink tabular-nums">
            {formatWibDateTime(paidTimestamp)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Klien</span>
          <span className="font-bold text-ink">
            {klienNama || 'Pelanggan'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Mitra Tukang</span>
          <span className="font-bold text-ink">
            {tukangNama || 'Mitra Tukang'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Jenis Layanan</span>
          <span className="text-right font-bold text-ink">{serviceTitle}</span>
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl bg-page p-3 text-xs">
        <p className="font-extrabold text-ink">Rincian Biaya</p>

        {loading ? (
          <p className="text-[11px] text-muted">Memuat rincian transaksi...</p>
        ) : isPaidVisitFee ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">
              Biaya Kunjungan / Pembatalan di Jalan
            </span>
            <span className="font-bold text-ink tabular-nums">
              {formatRp(order.biaya_kunjungan)}
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Jasa Perbaikan Tukang</span>
              <span className="font-bold text-ink tabular-nums">
                {formatRp(jasaFee)}
              </span>
            </div>

            {emergencyFee > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted">Biaya Panggilan Darurat</span>
                <span className="font-bold text-ink tabular-nums">
                  {formatRp(emergencyFee)}
                </span>
              </div>
            )}

            {items.length > 0 && (
              <div className="space-y-1 border-t border-line pt-1.5">
                <p className="text-[11px] font-bold text-muted">
                  Material (
                  {quote?.sumber_material === 'titip_tukang'
                    ? 'Titip Beli Tukang'
                    : 'Beli Sendiri'}
                  ):
                </p>
                {items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="text-ink">
                      {it.nama} {it.ukuran ? `(${it.ukuran})` : ''} ×{' '}
                      {it.jumlah}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatRp(it.jumlah * it.perkiraan_harga)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line pt-3">
        <span className="text-xs font-extrabold text-ink">Total Dibayar</span>
        <span className="text-base font-extrabold text-ok tabular-nums">
          {formatRp(totalNominal)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => void handleCopyReceipt()}
        className="btn-secondary min-h-11 w-full text-xs"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-ok" />
            <span className="text-ok">Ringkasan Struk Tersalin</span>
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 text-brand" />
            <span>Salin Bukti Struk</span>
          </>
        )}
      </button>
    </section>
  );
};
