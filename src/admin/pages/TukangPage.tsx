import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SERVICE_CATEGORIES } from '../../data/catalogData';
import { supabase } from '../../lib/supabase';
import {
  AdminSetTukangResponse,
  AdminTukangRow,
  TukangFilterTab,
} from '../adminTypes';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { formatRupiah, formatTanggalWib } from '../lib/format';

function formatKeahlianLabel(kode: string): string {
  return SERVICE_CATEGORIES.find((s) => s.id === kode)?.title ?? kode;
}

interface RawTukangRpcRow {
  id: string;
  nama: string | null;
  no_hp: string | null;
  keahlian: string[] | null;
  tarif: number | string | null;
  siap: boolean | null;
  disetujui: boolean | null;
  lokasi_diatur: boolean | null;
  lat_kasar: number | string | null;
  lng_kasar: number | string | null;
  rating_rata: number | string | null;
  jumlah_ulasan: number | string | null;
  pesanan_selesai: number | string | null;
  pesanan_aktif: number | string | null;
  pesanan_dibatalkan: number | string | null;
  terdaftar_pada: string;
  diperbarui_pada: string;
}

function normalizeTukangRow(raw: RawTukangRpcRow): AdminTukangRow {
  return {
    id: raw.id,
    nama: raw.nama ?? 'Mitra Tukang',
    no_hp: raw.no_hp ?? '-',
    keahlian: Array.isArray(raw.keahlian) ? raw.keahlian : [],
    tarif: Number(raw.tarif ?? 0),
    siap: Boolean(raw.siap),
    disetujui: Boolean(raw.disetujui),
    lokasi_diatur: Boolean(raw.lokasi_diatur),
    lat_kasar:
      raw.lat_kasar !== null && raw.lat_kasar !== undefined
        ? Number(raw.lat_kasar)
        : null,
    lng_kasar:
      raw.lng_kasar !== null && raw.lng_kasar !== undefined
        ? Number(raw.lng_kasar)
        : null,
    rating_rata:
      raw.rating_rata !== null && raw.rating_rata !== undefined
        ? Number(raw.rating_rata)
        : null,
    jumlah_ulasan: Number(raw.jumlah_ulasan ?? 0),
    pesanan_selesai: Number(raw.pesanan_selesai ?? 0),
    pesanan_aktif: Number(raw.pesanan_aktif ?? 0),
    pesanan_dibatalkan: Number(raw.pesanan_dibatalkan ?? 0),
    terdaftar_pada: raw.terdaftar_pada,
    diperbarui_pada: raw.diperbarui_pada,
  };
}

const PAGE_SIZE = 20;

export const TukangPage: React.FC = () => {
  const [rows, setRows] = useState<AdminTukangRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TukangFilterTab>('menunggu');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [approveConfirmOpen, setApproveConfirmOpen] = useState<boolean>(false);
  const [deactivateModalOpen, setDeactivateModalOpen] =
    useState<boolean>(false);
  const [deactivateReason, setDeactivateReason] = useState<string>('');
  const [activeOrderWarning, setActiveOrderWarning] = useState<{
    count: number;
    message: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const initialTabResolvedRef = useRef<boolean>(false);

  const fetchTukang = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc(
        'admin_daftar_tukang'
      );
      if (rpcError) {
        throw new Error(
          rpcError.message || 'Gagal memuat daftar mitra tukang.'
        );
      }
      const list = Array.isArray(data)
        ? (data as RawTukangRpcRow[]).map(normalizeTukangRow)
        : [];
      setRows(list);

      if (!initialTabResolvedRef.current) {
        initialTabResolvedRef.current = true;
        const hasPending = list.some((item) => !item.disetujui);
        setActiveTab(hasPending ? 'menunggu' : 'aktif');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengambil data tukang.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTukang();
  }, [fetchTukang]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const summary = useMemo(() => {
    let menunggu = 0;
    let aktif = 0;
    let nonaktif = 0;

    for (const item of rows) {
      if (item.disetujui) {
        aktif += 1;
      } else if (
        item.pesanan_selesai > 0 ||
        item.pesanan_aktif > 0 ||
        item.pesanan_dibatalkan > 0
      ) {
        nonaktif += 1;
      } else {
        menunggu += 1;
      }
    }

    return { menunggu, aktif, nonaktif };
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((item) => {
      if (activeTab === 'menunggu' && item.disetujui) return false;
      if (activeTab === 'aktif' && !item.disetujui) return false;

      if (!debouncedSearch) return true;

      const keahlianText = item.keahlian
        .map((k) => `${k} ${formatKeahlianLabel(k)}`)
        .join(' ')
        .toLowerCase();

      return (
        item.nama.toLowerCase().includes(debouncedSearch) ||
        item.no_hp.toLowerCase().includes(debouncedSearch) ||
        keahlianText.includes(debouncedSearch)
      );
    });
  }, [rows, activeTab, debouncedSearch]);

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, page]);

  const selectedTukang = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId]
  );

  const resetActionDialogs = useCallback(() => {
    setApproveConfirmOpen(false);
    setDeactivateModalOpen(false);
    setDeactivateReason('');
    setActiveOrderWarning(null);
    setActionError(null);
  }, []);

  useEffect(() => {
    if (!selectedTukang) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !actionLoading) {
        setSelectedId(null);
        resetActionDialogs();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedTukang, actionLoading, resetActionDialogs]);

  const handleOpenDetail = (row: AdminTukangRow) => {
    setSelectedId(row.id);
    resetActionDialogs();
  };

  const handleApproveSubmit = async () => {
    if (!selectedTukang || actionLoading) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_set_tukang', {
        p_id: selectedTukang.id,
        p_setuju: true,
        p_alasan: '',
        p_paksa: false,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const res = data as AdminSetTukangResponse | null;
      if (res && !res.ok) {
        throw new Error(res.pesan || 'Gagal menyetujui tukang.');
      }

      const approvedName = selectedTukang.nama;
      resetActionDialogs();
      await fetchTukang();
      setSuccessBanner(
        `Mitra tukang "${approvedName}" berhasil disetujui dan aktif.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyetujui tukang.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeactivateSubmit = async (force: boolean) => {
    if (!selectedTukang || actionLoading) return;
    const trimmedReason = deactivateReason.trim();
    if (trimmedReason.length < 3) {
      setActionError('Alasan penonaktifan wajib diisi minimal 3 karakter.');
      return;
    }

    setActionLoading(true);
    setActionError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('admin_set_tukang', {
        p_id: selectedTukang.id,
        p_setuju: false,
        p_alasan: trimmedReason,
        p_paksa: force,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      const res = data as AdminSetTukangResponse | null;
      if (res && !res.ok) {
        setActiveOrderWarning({
          count: Number(res.pesanan_aktif ?? 0),
          message:
            res.pesan ||
            `Tukang masih punya ${res.pesanan_aktif} pesanan aktif. Pesanan itu tidak dibatalkan otomatis.`,
        });
        return;
      }

      const deactivatedName = selectedTukang.nama;
      resetActionDialogs();
      await fetchTukang();
      setSuccessBanner(
        `Mitra tukang "${deactivatedName}" telah dinonaktifkan.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menonaktifkan tukang.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const columns: DataTableColumn<AdminTukangRow>[] = useMemo(
    () => [
      {
        key: 'nama',
        header: 'Nama Mitra',
        sortValue: (r) => r.nama,
        render: (r) => (
          <div>
            <div className="font-semibold text-[#12213F]">{r.nama}</div>
            <div className="text-xs text-[#5B6B8C] tabular-nums">{r.no_hp}</div>
          </div>
        ),
      },
      {
        key: 'keahlian',
        header: 'Keahlian',
        render: (r) =>
          r.keahlian.length === 0 ? (
            <span className="text-xs text-[#5B6B8C]">-</span>
          ) : (
            <div className="text-xs text-[#12213F] max-w-xs">
              {r.keahlian.map((k) => formatKeahlianLabel(k)).join(' · ')}
            </div>
          ),
      },
      {
        key: 'tarif',
        header: 'Tarif Mulai',
        align: 'right',
        sortValue: (r) => r.tarif,
        render: (r) => (
          <span className="font-semibold whitespace-nowrap tabular-nums">
            {formatRupiah(r.tarif)}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortValue: (r) => (r.disetujui ? (r.siap ? 2 : 1) : 0),
        render: (r) => {
          const isFormerActive =
            !r.disetujui &&
            (r.pesanan_selesai > 0 ||
              r.pesanan_aktif > 0 ||
              r.pesanan_dibatalkan > 0);
          return (
            <div className="flex flex-col items-start gap-1">
              {r.disetujui ? (
                <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
                  Aktif
                </span>
              ) : isFormerActive ? (
                <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-rose-50 text-rose-700 border-rose-200">
                  Nonaktif
                </span>
              ) : (
                <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-amber-50 text-amber-800 border-amber-200">
                  Menunggu
                </span>
              )}

              {r.disetujui && (
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    r.siap ? 'text-emerald-700' : 'text-[#5B6B8C]'
                  }`}
                >
                  {r.siap ? 'Siap terima order' : 'Sedang istirahat'}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: 'rating',
        header: 'Rating',
        sortValue: (r) => r.rating_rata ?? -1,
        render: (r) =>
          r.jumlah_ulasan > 0 && r.rating_rata !== null ? (
            <span className="font-semibold text-[#12213F] whitespace-nowrap tabular-nums">
              {r.rating_rata.toFixed(1)} ({r.jumlah_ulasan})
            </span>
          ) : (
            <span className="text-xs text-[#5B6B8C] whitespace-nowrap">
              Belum ada
            </span>
          ),
      },
      {
        key: 'selesai',
        header: 'Selesai',
        align: 'center',
        sortValue: (r) => r.pesanan_selesai,
        render: (r) => (
          <span className="font-semibold text-emerald-700 tabular-nums">
            {r.pesanan_selesai}
          </span>
        ),
      },
      {
        key: 'aktif',
        header: 'Aktif',
        align: 'center',
        sortValue: (r) => r.pesanan_aktif,
        render: (r) => (
          <span className="font-semibold text-[#1A56DB] tabular-nums">
            {r.pesanan_aktif}
          </span>
        ),
      },
      {
        key: 'batal',
        header: 'Batal',
        align: 'center',
        sortValue: (r) => r.pesanan_dibatalkan,
        render: (r) => (
          <span className="text-[#5B6B8C] tabular-nums">
            {r.pesanan_dibatalkan}
          </span>
        ),
      },
      {
        key: 'lokasi',
        header: 'Lokasi',
        sortValue: (r) => (r.lokasi_diatur ? 1 : 0),
        render: (r) => (
          <span
            className={`text-xs font-medium whitespace-nowrap ${
              r.lokasi_diatur ? 'text-[#12213F]' : 'text-amber-700'
            }`}
          >
            {r.lokasi_diatur ? 'Sudah diatur' : 'Belum'}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#12213F]">Mitra Tukang</h1>
          <p className="text-sm text-[#5B6B8C]">
            Kelola persetujuan pendaftaran, keahlian, dan status operasional
            mitra tukang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccessBanner(null);
            void fetchTukang();
          }}
          disabled={loading}
          className="btn-secondary min-h-10 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {loading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      {successBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-3">
          <span>{successBanner}</span>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-xs font-bold text-emerald-900 hover:underline whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">
            Menunggu Persetujuan
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-600 tabular-nums">
            {summary.menunggu}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">Mitra Aktif</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#1A56DB] tabular-nums">
            {summary.aktif}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">Nonaktif</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#5B6B8C] tabular-nums">
            {summary.nonaktif}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-[#E1E8F5]">
          {(
            [
              { id: 'menunggu', label: 'Menunggu' },
              { id: 'aktif', label: 'Aktif' },
              { id: 'semua', label: 'Semua' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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
            placeholder="Cari nama, no HP, keahlian..."
            className="input w-full text-sm"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
        >
          Gagal memuat data tukang: {error}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={paginatedRows}
        rowKey={(r) => r.id}
        loading={loading}
        emptyText="Tidak ada mitra tukang yang sesuai dengan filter saat ini."
        onRowClick={handleOpenDetail}
        totalRows={filteredRows.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {selectedTukang && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail mitra tukang ${selectedTukang.nama}`}
          onClick={() => {
            if (!actionLoading) {
              setSelectedId(null);
              resetActionDialogs();
            }
          }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl border-l border-[#E1E8F5] p-6 space-y-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E1E8F5] pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#12213F]">
                  {selectedTukang.nama}
                </h2>
                <p className="text-xs text-[#5B6B8C] mt-0.5 tabular-nums">
                  {selectedTukang.no_hp}
                </p>
              </div>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setSelectedId(null);
                  resetActionDialogs();
                }}
                className="btn-secondary min-h-10 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Tutup ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#F8FAFC] p-4 rounded-xl border border-[#E1E8F5] text-xs">
              <div>
                <span className="text-[#5B6B8C]">Status Akun:</span>
                <p className="font-bold text-[#12213F] mt-0.5">
                  {selectedTukang.disetujui
                    ? 'Aktif (Disetujui)'
                    : 'Belum Aktif / Menunggu'}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Kesiapan Terima Order:</span>
                <p className="font-semibold text-[#12213F] mt-0.5">
                  {selectedTukang.disetujui
                    ? selectedTukang.siap
                      ? 'Siap menerima pesanan'
                      : 'Tidak siap / Istirahat'
                    : '-'}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Perkiraan Tarif Mulai:</span>
                <p className="font-bold text-[#12213F] mt-0.5 tabular-nums">
                  {formatRupiah(selectedTukang.tarif)}
                </p>
              </div>
              <div>
                <span className="text-[#5B6B8C]">Terdaftar Pada:</span>
                <p className="font-medium text-[#12213F] mt-0.5 tabular-nums">
                  {formatTanggalWib(selectedTukang.terdaftar_pada)}
                </p>
              </div>
              <div className="col-span-2 pt-2 border-t border-[#E1E8F5]">
                <span className="text-[#5B6B8C]">
                  Titik Lokasi Layanan (± 1 km):
                </span>
                <p className="font-medium text-[#12213F] mt-0.5 tabular-nums">
                  {selectedTukang.lokasi_diatur &&
                  selectedTukang.lat_kasar !== null &&
                  selectedTukang.lng_kasar !== null
                    ? `${selectedTukang.lat_kasar.toFixed(2)}, ${selectedTukang.lng_kasar.toFixed(
                        2
                      )} (± 1 km)`
                    : 'Belum mengatur titik lokasi'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#5B6B8C]">
                Bidang Keahlian
              </h3>
              {selectedTukang.keahlian.length === 0 ? (
                <p className="text-xs text-[#5B6B8C]">
                  Belum ada keahlian dipilih.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTukang.keahlian.map((k) => (
                    <span
                      key={k}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1A56DB] text-xs font-semibold"
                    >
                      {formatKeahlianLabel(k)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#5B6B8C]">
                Statistik Pekerjaan
              </h3>
              <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                <div className="p-2.5 rounded-xl border border-[#E1E8F5] bg-white">
                  <div className="text-base font-extrabold text-[#12213F]">
                    {selectedTukang.jumlah_ulasan > 0 &&
                    selectedTukang.rating_rata !== null
                      ? selectedTukang.rating_rata.toFixed(1)
                      : '-'}
                  </div>
                  <div className="text-[10px] text-[#5B6B8C]">
                    Rating ({selectedTukang.jumlah_ulasan})
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-[#E1E8F5] bg-white">
                  <div className="text-base font-extrabold text-emerald-600">
                    {selectedTukang.pesanan_selesai}
                  </div>
                  <div className="text-[10px] text-[#5B6B8C]">Selesai</div>
                </div>
                <div className="p-2.5 rounded-xl border border-[#E1E8F5] bg-white">
                  <div className="text-base font-extrabold text-[#1A56DB]">
                    {selectedTukang.pesanan_aktif}
                  </div>
                  <div className="text-[10px] text-[#5B6B8C]">Aktif</div>
                </div>
                <div className="p-2.5 rounded-xl border border-[#E1E8F5] bg-white">
                  <div className="text-base font-extrabold text-rose-600">
                    {selectedTukang.pesanan_dibatalkan}
                  </div>
                  <div className="text-[10px] text-[#5B6B8C]">Batal</div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E1E8F5] space-y-3">
              {actionError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs"
                >
                  {actionError}
                </div>
              )}

              {!selectedTukang.disetujui ? (
                !approveConfirmOpen ? (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => {
                      setActionError(null);
                      setApproveConfirmOpen(true);
                    }}
                    className="btn-primary w-full py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    Setujui tukang
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-3">
                    <p className="text-sm font-semibold text-[#12213F]">
                      Setujui {selectedTukang.nama}?
                    </p>
                    <p className="text-xs text-[#5B6B8C]">
                      Mitra tukang akan langsung aktif dan dapat menerima
                      pesanan dari klien.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleApproveSubmit()}
                        className="btn-primary min-h-10 px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {actionLoading ? 'Menyimpan...' : 'Ya, Setujui'}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setApproveConfirmOpen(false)}
                        className="btn-secondary min-h-10 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )
              ) : !deactivateModalOpen ? (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => {
                    setActionError(null);
                    setActiveOrderWarning(null);
                    setDeactivateModalOpen(true);
                  }}
                  className="w-full min-h-12 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition-colors disabled:opacity-50"
                >
                  Nonaktifkan
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                  <p className="text-sm font-bold text-rose-900">
                    Nonaktifkan {selectedTukang.nama}
                  </p>
                  <div>
                    <label
                      htmlFor="deactivate-reason"
                      className="block text-xs font-semibold text-[#12213F] mb-1"
                    >
                      Alasan penonaktifan (wajib, minimal 3 karakter)
                    </label>
                    <textarea
                      id="deactivate-reason"
                      rows={3}
                      value={deactivateReason}
                      disabled={actionLoading}
                      onChange={(e) => {
                        setDeactivateReason(e.target.value);
                        if (activeOrderWarning) setActiveOrderWarning(null);
                      }}
                      placeholder="Contoh: Nomor HP tidak aktif / sedang cuti..."
                      className="input w-full text-xs"
                    />
                  </div>

                  {activeOrderWarning && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2.5">
                      <p className="font-semibold">
                        {activeOrderWarning.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => void handleDeactivateSubmit(true)}
                          className="min-h-10 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {actionLoading ? 'Memproses...' : 'Tetap nonaktifkan'}
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => {
                            setDeactivateModalOpen(false);
                            setActiveOrderWarning(null);
                            setDeactivateReason('');
                          }}
                          className="btn-secondary min-h-10 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}

                  {!activeOrderWarning && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleDeactivateSubmit(false)}
                        className="min-h-10 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        {actionLoading
                          ? 'Memproses...'
                          : 'Konfirmasi Nonaktifkan'}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setDeactivateModalOpen(false);
                          setDeactivateReason('');
                          setActionError(null);
                        }}
                        className="btn-secondary min-h-10 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
