import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SERVICE_CATEGORIES } from '../../data/catalogData';
import { supabase } from '../../lib/supabase';
import {
  AdminMessageDetail,
  AdminOrderDetail,
  AdminPesananRow,
  AdminQuoteDetail,
  AdminQuoteItemDetail,
  OrderFilterStatus,
} from '../adminTypes';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { useAdminRpc } from '../hooks/useAdminRpc';
import {
  formatKodePesanan,
  formatRupiah,
  formatTanggalWib,
} from '../lib/format';

const FILTER_TABS: { id: OrderFilterStatus; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'aktif', label: 'Aktif' },
  { id: 'menuju_survei', label: 'Menuju / Survei' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'dibatalkan', label: 'Dibatalkan' },
];

const PAGE_SIZE = 20;

const formatLayananLabel = (id: string) =>
  SERVICE_CATEGORIES.find((s) => s.id === id)?.title ?? id;

export const PesananPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<OrderFilterStatus>('semua');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const { data, loading, error, execute } = useAdminRpc<
    AdminPesananRow[],
    {
      p_status: string;
      p_cari: string | null;
      p_limit: number;
      p_offset: number;
    }
  >('admin_daftar_pesanan');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchOrders = useCallback(() => {
    void execute({
      p_status: statusFilter,
      p_cari: debouncedSearch.length > 0 ? debouncedSearch : null,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    });
  }, [execute, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedOrder(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder]);

  const handleOpenDetail = async (row: AdminPesananRow) => {
    setDetailLoading(true);
    setDetailError(null);
    setSelectedOrder({
      id: row.id,
      kode: formatKodePesanan(row.id),
      status: row.status,
      darurat: row.darurat,
      layanan: row.layanan,
      klien_id: null,
      tukang_id: null,
      keluhan: null,
      klien_nama: row.klien_nama,
      tukang_nama: row.tukang_nama,
      biaya_kunjungan: row.biaya_kunjungan,
      kunjungan_diterima: row.kunjungan_diterima,
      created_at: row.created_at,
      enroute_at: null,
      paid_at: null,
      quotes: [],
      messages: [],
    });

    try {
      const [orderRes, privateRes, quotesRes, messagesRes] = await Promise.all([
        supabase
          .from('orders')
          .select('id, klien, tukang, enroute_at, paid_at')
          .eq('id', row.id)
          .single(),
        supabase
          .from('order_private')
          .select('catatan')
          .eq('order_id', row.id)
          .maybeSingle(),
        supabase
          .from('quotes')
          .select(
            'id, status, harga_jasa, sumber_material, catatan, created_at, quote_items(id, nama, ukuran, jumlah, perkiraan_harga)'
          )
          .eq('order_id', row.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('messages')
          .select('id, sender_id, isi, foto_path, created_at')
          .eq('order_id', row.id)
          .order('created_at', { ascending: true }),
      ]);

      if (orderRes.error) throw new Error(orderRes.error.message);
      if (privateRes.error) throw new Error(privateRes.error.message);
      if (quotesRes.error) throw new Error(quotesRes.error.message);
      if (messagesRes.error) throw new Error(messagesRes.error.message);

      const rawQuotes = (quotesRes.data ?? []) as Array<{
        id: string;
        status: string;
        harga_jasa: number;
        sumber_material: string;
        catatan: string | null;
        created_at: string;
        quote_items: AdminQuoteItemDetail[] | null;
      }>;

      const parsedQuotes: AdminQuoteDetail[] = rawQuotes.map((q) => ({
        id: q.id,
        status: q.status,
        harga_jasa: Number(q.harga_jasa ?? 0),
        sumber_material: q.sumber_material,
        catatan: q.catatan,
        created_at: q.created_at,
        items: (q.quote_items ?? []).map((it) => ({
          id: it.id,
          nama: it.nama,
          ukuran: it.ukuran ?? '',
          jumlah: Number(it.jumlah ?? 0),
          perkiraan_harga: Number(it.perkiraan_harga ?? 0),
        })),
      }));

      const parsedMessages: AdminMessageDetail[] = (
        (messagesRes.data ?? []) as AdminMessageDetail[]
      ).map((m) => ({
        id: m.id,
        sender_id: m.sender_id,
        isi: m.isi ?? '',
        foto_path: m.foto_path ?? null,
        created_at: m.created_at,
      }));

      setSelectedOrder((prev) =>
        prev
          ? {
              ...prev,
              kode: formatKodePesanan(row.id),
              klien_id: (orderRes.data?.klien as string | null) ?? null,
              tukang_id: (orderRes.data?.tukang as string | null) ?? null,
              keluhan:
                ((privateRes.data?.catatan as string | null)?.trim() || null) ??
                null,
              enroute_at: (orderRes.data?.enroute_at as string | null) ?? null,
              paid_at: (orderRes.data?.paid_at as string | null) ?? null,
              quotes: parsedQuotes,
              messages: parsedMessages,
            }
          : null
      );
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Gagal memuat rincian pesanan.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const columns: DataTableColumn<AdminPesananRow>[] = useMemo(
    () => [
      {
        key: 'kode',
        header: 'Kode',
        sortValue: (r) => r.kode,
        render: (r) => (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-mono font-bold text-[#1A56DB] tabular-nums">
              #{r.kode}
            </span>
            {r.darurat && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                Darurat
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortValue: (r) => r.status,
        render: (r) => <StatusBadge status={r.status} />,
      },
      {
        key: 'layanan',
        header: 'Layanan',
        sortValue: (r) => formatLayananLabel(r.layanan),
        render: (r) => (
          <span className="font-medium">{formatLayananLabel(r.layanan)}</span>
        ),
      },
      {
        key: 'klien_nama',
        header: 'Klien',
        sortValue: (r) => r.klien_nama,
        render: (r) => <span>{r.klien_nama}</span>,
      },
      {
        key: 'tukang_nama',
        header: 'Mitra Tukang',
        sortValue: (r) => r.tukang_nama,
        render: (r) => <span className="text-[#5B6B8C]">{r.tukang_nama}</span>,
      },
      {
        key: 'nominal',
        header: 'Nominal',
        align: 'right',
        sortValue: (r) =>
          r.status === 'dibatalkan' ? r.biaya_kunjungan : r.total_jasa,
        render: (r) => {
          if (r.status === 'dibatalkan' && r.biaya_kunjungan > 0) {
            return (
              <div className="text-right tabular-nums">
                <div className="font-semibold text-rose-700">
                  {formatRupiah(r.biaya_kunjungan)}
                </div>
                <div className="text-[11px] text-[#5B6B8C]">
                  {r.kunjungan_diterima ? 'Kunjungan Lunas' : 'Menunggu Terima'}
                </div>
              </div>
            );
          }
          return (
            <span className="font-semibold tabular-nums">
              {r.total_jasa > 0 ? formatRupiah(r.total_jasa) : '-'}
            </span>
          );
        },
      },
      {
        key: 'created_at',
        header: 'Waktu Buat',
        sortValue: (r) => new Date(r.created_at).getTime(),
        render: (r) => (
          <span className="text-xs text-[#5B6B8C] whitespace-nowrap tabular-nums">
            {formatTanggalWib(r.created_at)}
          </span>
        ),
      },
    ],
    []
  );

  const rows = data ?? [];
  const totalRows =
    rows.length > 0 ? Number(rows[0].total_baris ?? rows.length) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#12213F]">Monitor Pesanan</h1>
          <p className="text-sm text-[#5B6B8C]">
            Klik baris pesanan untuk melihat penawaran dan riwayat obrolan
            (mode baca).
          </p>
        </div>
        <button
          type="button"
          onClick={fetchOrders}
          disabled={loading}
          className="btn-secondary min-h-10 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {loading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-[#E1E8F5]">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#1A56DB] text-white'
                    : 'text-[#5B6B8C] hover:text-[#12213F] hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="w-full sm:w-72">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari kode FX28, nama klien, tukang..."
            className="input w-full text-sm"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
        >
          Gagal memuat daftar pesanan: {error}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        emptyText="Belum ada pesanan yang cocok dengan filter saat ini."
        onRowClick={(row) => void handleOpenDetail(row)}
        totalRows={totalRows}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail pesanan ${selectedOrder.kode}`}
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-[#E1E8F5] p-6 space-y-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E1E8F5] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-extrabold text-[#1A56DB] tabular-nums">
                    {selectedOrder.kode}
                  </span>
                  <StatusBadge status={selectedOrder.status} />
                </div>
                <p className="mt-1 text-sm font-semibold text-[#12213F]">
                  {formatLayananLabel(selectedOrder.layanan)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="btn-secondary min-h-10 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Tutup ✕
              </button>
            </div>

            {detailError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs"
              >
                {detailError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 bg-[#F8FAFC] p-4 rounded-xl border border-[#E1E8F5] text-xs">
              <div>
                <span className="text-[#5B6B8C]">Klien:</span>
                <p className="font-semibold text-[#12213F] mt-0.5">
                  {selectedOrder.klien_nama}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Mitra Tukang:</span>
                <p className="font-semibold text-[#12213F] mt-0.5">
                  {selectedOrder.tukang_nama}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Dibuat:</span>
                <p className="font-medium text-[#12213F] mt-0.5 tabular-nums">
                  {formatTanggalWib(selectedOrder.created_at)}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Berangkat / Lunas:</span>
                <p className="font-medium text-[#12213F] mt-0.5 tabular-nums">
                  {selectedOrder.paid_at
                    ? `Lunas ${formatTanggalWib(selectedOrder.paid_at)}`
                    : selectedOrder.enroute_at
                      ? `Jalan ${formatTanggalWib(selectedOrder.enroute_at)}`
                      : '-'}
                </p>
              </div>
              {selectedOrder.keluhan && (
                <div className="col-span-2 pt-2 border-t border-[#E1E8F5]">
                  <span className="text-[#5B6B8C]">Catatan Keluhan:</span>
                  <p className="text-[#12213F] mt-0.5 whitespace-pre-wrap">
                    {selectedOrder.keluhan}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#12213F]">
                Penawaran Survei
              </h2>
              {detailLoading ? (
                <p className="text-xs text-[#5B6B8C]">Memuat penawaran...</p>
              ) : selectedOrder.quotes.length === 0 ? (
                <p className="text-xs text-[#5B6B8C] bg-[#F8FAFC] p-3 rounded-xl border border-[#E1E8F5]">
                  Belum ada penawaran pada pesanan ini.
                </p>
              ) : (
                selectedOrder.quotes.map((q) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl border border-[#E1E8F5] bg-white space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#12213F] tabular-nums">
                        Jasa: {formatRupiah(q.harga_jasa)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#5B6B8C] font-semibold uppercase text-[10px]">
                        {q.status}
                      </span>
                    </div>
                    <p className="text-[#5B6B8C]">
                      Material:{' '}
                      <strong className="text-[#12213F]">
                        {q.sumber_material === 'titip_tukang'
                          ? 'Titip Beli Tukang'
                          : 'Klien Beli Sendiri'}
                      </strong>
                    </p>
                    {q.catatan && (
                      <p className="text-[#12213F]">Catatan: {q.catatan}</p>
                    )}
                    {q.items.length > 0 && (
                      <ul className="pt-1.5 border-t border-[#E1E8F5] space-y-1 tabular-nums">
                        {q.items.map((it) => (
                          <li
                            key={it.id}
                            className="flex justify-between gap-2 text-[#5B6B8C]"
                          >
                            <span>
                              {it.nama}{' '}
                              {it.ukuran ? `(${it.ukuran}) ` : ''}× {it.jumlah}
                            </span>
                            <span className="font-medium text-[#12213F] whitespace-nowrap">
                              {formatRupiah(it.jumlah * it.perkiraan_harga)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#12213F]">
                Obrolan Pesanan
              </h2>
              {detailLoading ? (
                <p className="text-xs text-[#5B6B8C]">Memuat obrolan...</p>
              ) : selectedOrder.messages.length === 0 ? (
                <p className="text-xs text-[#5B6B8C] bg-[#F8FAFC] p-3 rounded-xl border border-[#E1E8F5]">
                  Tidak ada pesan obrolan.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto p-3 rounded-xl bg-[#F8FAFC] border border-[#E1E8F5]">
                  {selectedOrder.messages.map((m) => {
                    const senderLabel =
                      m.sender_id === selectedOrder.klien_id
                        ? `Klien · ${selectedOrder.klien_nama}`
                        : m.sender_id === selectedOrder.tukang_id
                          ? `Tukang · ${selectedOrder.tukang_nama}`
                          : m.sender_id.slice(0, 8);
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-lg bg-white border border-[#E1E8F5] text-xs"
                      >
                        <div className="flex justify-between gap-2 text-[11px] text-[#5B6B8C] mb-1">
                          <span className="font-semibold text-[#12213F]">
                            {senderLabel}
                          </span>
                          <span className="tabular-nums whitespace-nowrap">
                            {formatTanggalWib(m.created_at)}
                          </span>
                        </div>
                        {m.foto_path && (
                          <p className="text-[11px] font-medium text-[#1A56DB] mb-0.5">
                            [Lampiran foto]
                          </p>
                        )}
                        {m.isi ? (
                          <p className="text-[#12213F] whitespace-pre-wrap">
                            {m.isi}
                          </p>
                        ) : (
                          !m.foto_path && (
                            <p className="text-[#5B6B8C] italic">-</p>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
