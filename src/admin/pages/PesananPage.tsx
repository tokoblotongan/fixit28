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

const INTERVENTION_ALLOWED_STATUSES = new Set([
  'menunggu',
  'diterima',
  'menuju_lokasi',
  'survei',
  'menunggu_persetujuan',
  'disetujui',
  'dikerjakan',
]);

const PAGE_SIZE = 20;

const formatLayananLabel = (id: string) =>
  SERVICE_CATEGORIES.find((s) => s.id === id)?.title ?? id;

function readInitialSearchFromHash(): string {
  const hash = window.location.hash;
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return '';
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  return params.get('cari')?.trim() ?? '';
}

export const PesananPage: React.FC = () => {
  const initialSearch = useMemo(() => readInitialSearchFromHash(), []);
  const [statusFilter, setStatusFilter] = useState<OrderFilterStatus>('semua');
  const [searchInput, setSearchInput] = useState<string>(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialSearch);
  const [page, setPage] = useState<number>(1);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDetail | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [interventionMode, setInterventionMode] = useState<
    'cancel' | 'complete' | null
  >(null);
  const [interventionReason, setInterventionReason] = useState<string>('');
  const [interventionLoading, setInterventionLoading] =
    useState<boolean>(false);
  const [interventionError, setInterventionError] = useState<string | null>(
    null
  );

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
    const onHashChange = () => {
      const nextCari = readInitialSearchFromHash();
      if (nextCari) {
        setSearchInput(nextCari);
        setDebouncedSearch(nextCari);
        setStatusFilter('semua');
        setPage(1);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchOrders = useCallback(async () => {
    return execute({
      p_status: statusFilter,
      p_cari: debouncedSearch.length > 0 ? debouncedSearch : null,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    });
  }, [execute, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const closeDetailDrawer = useCallback(() => {
    if (interventionLoading) return;
    setSelectedOrder(null);
    setInterventionMode(null);
    setInterventionReason('');
    setInterventionError(null);
  }, [interventionLoading]);

  useEffect(() => {
    if (!selectedOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDetailDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrder, closeDetailDrawer]);

  const loadOrderDetailById = useCallback(
    async (baseInfo: {
      id: string;
      kode: string;
      status: string;
      darurat: boolean;
      layanan: string;
      klien_nama: string;
      tukang_nama: string;
      biaya_kunjungan: number;
      kunjungan_diterima: boolean;
      created_at: string;
    }) => {
      setDetailLoading(true);
      setDetailError(null);
      setSelectedOrder({
        id: baseInfo.id,
        kode: formatKodePesanan(baseInfo.id),
        status: baseInfo.status,
        darurat: baseInfo.darurat,
        layanan: baseInfo.layanan,
        klien_id: null,
        tukang_id: null,
        keluhan: null,
        klien_nama: baseInfo.klien_nama,
        tukang_nama: baseInfo.tukang_nama,
        biaya_kunjungan: baseInfo.biaya_kunjungan,
        kunjungan_diterima: baseInfo.kunjungan_diterima,
        created_at: baseInfo.created_at,
        enroute_at: null,
        paid_at: null,
        quotes: [],
        messages: [],
      });

      try {
        const [orderRes, privateRes, quotesRes, messagesRes] =
          await Promise.all([
            supabase
              .from('orders')
              .select(
                'id, status, klien, tukang, biaya_kunjungan, kunjungan_diterima, enroute_at, paid_at'
              )
              .eq('id', baseInfo.id)
              .single(),
            supabase
              .from('order_private')
              .select('catatan')
              .eq('order_id', baseInfo.id)
              .maybeSingle(),
            supabase
              .from('quotes')
              .select(
                'id, status, harga_jasa, sumber_material, catatan, created_at, quote_items(id, nama, ukuran, jumlah, perkiraan_harga)'
              )
              .eq('order_id', baseInfo.id)
              .order('created_at', { ascending: false }),
            supabase
              .from('messages')
              .select('id, sender_id, isi, foto_path, created_at')
              .eq('order_id', baseInfo.id)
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
                kode: formatKodePesanan(baseInfo.id),
                status:
                  (orderRes.data?.status as string | undefined) ?? prev.status,
                klien_id: (orderRes.data?.klien as string | null) ?? null,
                tukang_id: (orderRes.data?.tukang as string | null) ?? null,
                keluhan:
                  ((privateRes.data?.catatan as string | null)?.trim() ||
                    null) ??
                  null,
                biaya_kunjungan: Number(
                  orderRes.data?.biaya_kunjungan ?? prev.biaya_kunjungan
                ),
                kunjungan_diterima: Boolean(
                  orderRes.data?.kunjungan_diterima ?? prev.kunjungan_diterima
                ),
                enroute_at:
                  (orderRes.data?.enroute_at as string | null) ?? null,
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
    },
    []
  );

  const handleOpenDetail = (row: AdminPesananRow) => {
    setInterventionMode(null);
    setInterventionReason('');
    setInterventionError(null);
    void loadOrderDetailById(row);
  };

  const handleInterventionSubmit = async () => {
    if (!selectedOrder || !interventionMode || interventionLoading) return;

    const trimmedReason = interventionReason.trim();
    if (trimmedReason.length < 3) {
      setInterventionError('Alasan tindakan wajib diisi minimal 3 karakter.');
      return;
    }

    setInterventionLoading(true);
    setInterventionError(null);

    try {
      const rpcName =
        interventionMode === 'cancel'
          ? 'admin_batalkan_paksa'
          : 'admin_selesaikan_paksa';

      const { error: rpcError } = await supabase.rpc(rpcName, {
        p_order: selectedOrder.id,
        p_alasan: trimmedReason,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const orderKode = selectedOrder.kode;
      const currentOrderSnapshot = { ...selectedOrder };
      const isCancel = interventionMode === 'cancel';

      setInterventionMode(null);
      setInterventionReason('');
      setInterventionError(null);
      setActionSuccess(
        isCancel
          ? `Pesanan ${orderKode} berhasil dibatalkan paksa tanpa biaya kunjungan.`
          : `Pesanan ${orderKode} berhasil ditandai selesai paksa.`
      );

      await Promise.all([
        fetchOrders(),
        loadOrderDetailById({
          ...currentOrderSnapshot,
          status: isCancel ? 'dibatalkan' : 'selesai',
        }),
      ]);
    } catch (err) {
      setInterventionError(
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan tindakan admin.'
      );
    } finally {
      setInterventionLoading(false);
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
  const canIntervene =
    selectedOrder !== null &&
    INTERVENTION_ALLOWED_STATUSES.has(selectedOrder.status.toLowerCase());

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#12213F]">Monitor Pesanan</h1>
          <p className="text-sm text-[#5B6B8C]">
            Klik baris pesanan untuk melihat penawaran, obrolan, atau melakukan
            intervensi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActionSuccess(null);
            void fetchOrders();
          }}
          disabled={loading}
          className="btn-secondary min-h-10 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {loading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-3">
          <span>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-xs font-bold text-emerald-900 hover:underline whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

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
        onRowClick={handleOpenDetail}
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
          onClick={closeDetailDrawer}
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
                disabled={interventionLoading}
                onClick={closeDetailDrawer}
                className="btn-secondary min-h-10 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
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

            {canIntervene && (
              <div className="p-4 rounded-xl border border-[#E1E8F5] bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-[#12213F]">
                    Tindakan Admin
                  </h2>
                  <span className="text-[11px] text-[#5B6B8C]">
                    Tercatat di log audit
                  </span>
                </div>

                {!interventionMode ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={interventionLoading}
                      onClick={() => {
                        setInterventionError(null);
                        setInterventionReason('');
                        setInterventionMode('cancel');
                      }}
                      className="min-h-10 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                    >
                      Batalkan paksa
                    </button>

                    {selectedOrder.status.toLowerCase() === 'dikerjakan' && (
                      <button
                        type="button"
                        disabled={interventionLoading}
                        onClick={() => {
                          setInterventionError(null);
                          setInterventionReason('');
                          setInterventionMode('complete');
                        }}
                        className="btn-primary min-h-10 px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Selesaikan paksa
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={`p-3.5 rounded-xl border space-y-3 ${
                      interventionMode === 'cancel'
                        ? 'bg-rose-50 border-rose-200'
                        : 'bg-blue-50 border-blue-200'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        interventionMode === 'cancel'
                          ? 'text-rose-900'
                          : 'text-[#12213F]'
                      }`}
                    >
                      {interventionMode === 'cancel'
                        ? 'Pesanan akan dibatalkan TANPA biaya kunjungan. Tidak bisa dikembalikan.'
                        : 'Pesanan ditandai selesai. Konfirmasi pembayaran tetap dilakukan klien dan tukang.'}
                    </p>

                    <div>
                      <label
                        htmlFor="intervention-reason"
                        className="block text-xs font-semibold text-[#12213F] mb-1"
                      >
                        Alasan tindakan (wajib, minimal 3 karakter)
                      </label>
                      <textarea
                        id="intervention-reason"
                        rows={3}
                        value={interventionReason}
                        disabled={interventionLoading}
                        onChange={(e) => setInterventionReason(e.target.value)}
                        placeholder="Tuliskan alasan intervensi admin secara jelas..."
                        className="input w-full text-xs bg-white"
                      />
                    </div>

                    {interventionError && (
                      <div
                        role="alert"
                        className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs"
                      >
                        {interventionError}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={interventionLoading}
                        onClick={() => void handleInterventionSubmit()}
                        className={`min-h-10 px-4 py-2 rounded-xl text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          interventionMode === 'cancel'
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-[#1A56DB] hover:bg-blue-700'
                        }`}
                      >
                        {interventionLoading
                          ? 'Memproses...'
                          : interventionMode === 'cancel'
                            ? 'Ya, batalkan'
                            : 'Ya, selesaikan'}
                      </button>
                      <button
                        type="button"
                        disabled={interventionLoading}
                        onClick={() => {
                          setInterventionMode(null);
                          setInterventionReason('');
                          setInterventionError(null);
                        }}
                        className="btn-secondary min-h-10 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Kembali
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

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
