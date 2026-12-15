import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SERVICE_CATEGORIES } from '../../data/catalogData';
import { supabase } from '../../lib/supabase';
import {
  AdminBukuBesarRow,
  AdminBukuBesarTotal,
  BukuBesarJenisFilter,
} from '../adminTypes';
import { DataTable, DataTableColumn } from '../components/DataTable';
import { buildCsv, downloadCsv } from '../lib/csv';
import { formatRupiah, formatTanggalWib } from '../lib/format';

interface RawBukuBesarRow {
  id: string;
  kode: string;
  tanggal: string;
  jenis: 'pekerjaan' | 'biaya_kunjungan';
  layanan: string | null;
  klien_nama: string | null;
  tukang_nama: string | null;
  jasa: number | string | null;
  material_titip: number | string | null;
  jumlah: number | string | null;
  total_baris: number | string | null;
}

interface RawBukuBesarTotal {
  jumlah_transaksi: number | string | null;
  jumlah_pekerjaan: number | string | null;
  jumlah_kunjungan: number | string | null;
  total_pekerjaan: number | string | null;
  total_kunjungan: number | string | null;
  total_semua: number | string | null;
}

function formatLayananLabel(kode: string): string {
  return SERVICE_CATEGORIES.find((s) => s.id === kode)?.title ?? kode;
}

function normalizeBukuBesarRow(raw: RawBukuBesarRow): AdminBukuBesarRow {
  return {
    id: raw.id,
    kode: raw.kode,
    tanggal: raw.tanggal,
    jenis: raw.jenis,
    layanan: raw.layanan ?? '-',
    klien_nama: raw.klien_nama ?? '-',
    tukang_nama: raw.tukang_nama ?? '-',
    jasa: Number(raw.jasa ?? 0),
    material_titip: Number(raw.material_titip ?? 0),
    jumlah: Number(raw.jumlah ?? 0),
    total_baris: Number(raw.total_baris ?? 0),
  };
}

function getDefaultJakartaDateRange(): { dari: string; sampai: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  return {
    dari: `${year}-${month}-01`,
    sampai: `${year}-${month}-${day}`,
  };
}

function formatCsvDateTimeWib(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

const PAGE_SIZE = 50;

export const KeuanganPage: React.FC = () => {
  const defaultRange = useMemo(() => getDefaultJakartaDateRange(), []);

  const [inputDari, setInputDari] = useState<string>(defaultRange.dari);
  const [inputSampai, setInputSampai] = useState<string>(defaultRange.sampai);
  const [inputJenis, setInputJenis] = useState<BukuBesarJenisFilter>('semua');

  const [appliedFilter, setAppliedFilter] = useState<{
    dari: string;
    sampai: string;
    jenis: BukuBesarJenisFilter;
  }>({
    dari: defaultRange.dari,
    sampai: defaultRange.sampai,
    jenis: 'semua',
  });

  const [page, setPage] = useState<number>(1);
  const [rows, setRows] = useState<AdminBukuBesarRow[]>([]);
  const [totals, setTotals] = useState<AdminBukuBesarTotal | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const pDari = appliedFilter.dari.trim() || null;
      const pSampai = appliedFilter.sampai.trim() || null;

      const [rowsRes, totalRes] = await Promise.all([
        supabase.rpc('admin_buku_besar', {
          p_dari: pDari,
          p_sampai: pSampai,
          p_jenis: appliedFilter.jenis,
          p_limit: PAGE_SIZE,
          p_offset: (page - 1) * PAGE_SIZE,
        }),
        supabase.rpc('admin_buku_besar_total', {
          p_dari: pDari,
          p_sampai: pSampai,
        }),
      ]);

      if (rowsRes.error) {
        throw new Error(rowsRes.error.message || 'Gagal memuat buku besar.');
      }
      if (totalRes.error) {
        throw new Error(
          totalRes.error.message || 'Gagal memuat ringkasan keuangan.'
        );
      }

      const parsedRows = Array.isArray(rowsRes.data)
        ? (rowsRes.data as RawBukuBesarRow[]).map(normalizeBukuBesarRow)
        : [];
      setRows(parsedRows);

      const rawTotal = totalRes.data as RawBukuBesarTotal | null;
      if (rawTotal) {
        setTotals({
          jumlah_transaksi: Number(rawTotal.jumlah_transaksi ?? 0),
          jumlah_pekerjaan: Number(rawTotal.jumlah_pekerjaan ?? 0),
          jumlah_kunjungan: Number(rawTotal.jumlah_kunjungan ?? 0),
          total_pekerjaan: Number(rawTotal.total_pekerjaan ?? 0),
          total_kunjungan: Number(rawTotal.total_kunjungan ?? 0),
          total_semua: Number(rawTotal.total_semua ?? 0),
        });
      } else {
        setTotals(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mengambil data keuangan.'
      );
    } finally {
      setLoading(false);
    }
  }, [appliedFilter, page]);

  useEffect(() => {
    void fetchLedger();
  }, [fetchLedger]);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputDari && inputSampai && inputDari > inputSampai) {
      setValidationError(
        'Tanggal "Dari" tidak boleh lebih besar dari tanggal "Sampai".'
      );
      return;
    }
    setValidationError(null);
    setPage(1);
    setAppliedFilter({
      dari: inputDari,
      sampai: inputSampai,
      jenis: inputJenis,
    });
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    setError(null);

    try {
      const pDari = appliedFilter.dari.trim() || null;
      const pSampai = appliedFilter.sampai.trim() || null;
      const batchSize = 1000;
      let offset = 0;
      const allRows: AdminBukuBesarRow[] = [];

      while (true) {
        const { data, error: rpcError } = await supabase.rpc(
          'admin_buku_besar',
          {
            p_dari: pDari,
            p_sampai: pSampai,
            p_jenis: appliedFilter.jenis,
            p_limit: batchSize,
            p_offset: offset,
          }
        );

        if (rpcError) {
          throw new Error(
            rpcError.message || 'Gagal mengambil data ekspor CSV.'
          );
        }

        const chunk = Array.isArray(data)
          ? (data as RawBukuBesarRow[]).map(normalizeBukuBesarRow)
          : [];

        allRows.push(...chunk);

        if (chunk.length < batchSize) {
          break;
        }
        offset += batchSize;
      }

      const headers = [
        'Tanggal (WIB)',
        'Kode Pesanan',
        'Jenis Transaksi',
        'Layanan',
        'Klien',
        'Mitra Tukang',
        'Jasa (Rp)',
        'Material Titip (Rp)',
        'Jumlah Total (Rp)',
      ];

      const csvData = allRows.map((item) => [
        formatCsvDateTimeWib(item.tanggal),
        item.kode,
        item.jenis === 'pekerjaan' ? 'Pekerjaan' : 'Biaya kunjungan',
        formatLayananLabel(item.layanan),
        item.klien_nama,
        item.tukang_nama,
        item.jasa,
        item.material_titip,
        item.jumlah,
      ]);

      const fromTag = (appliedFilter.dari || 'awal').replace(/-/g, '');
      const toTag = (appliedFilter.sampai || 'akhir').replace(/-/g, '');
      const filename = `fixit28-buku-besar-${fromTag}-${toTag}.csv`;

      const csvText = buildCsv(headers, csvData, ';');
      downloadCsv(filename, csvText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor CSV.');
    } finally {
      setExporting(false);
    }
  };

  const columns: DataTableColumn<AdminBukuBesarRow>[] = useMemo(
    () => [
      {
        key: 'tanggal',
        header: 'Tanggal (WIB)',
        sortValue: (r) => new Date(r.tanggal).getTime(),
        render: (r) => (
          <span className="text-xs text-[#5B6B8C] whitespace-nowrap tabular-nums">
            {formatTanggalWib(r.tanggal)}
          </span>
        ),
      },
      {
        key: 'kode',
        header: 'Kode',
        sortValue: (r) => r.kode,
        render: (r) => (
          <a
            href={`#/admin/pesanan?cari=${encodeURIComponent(r.kode)}`}
            className="font-mono font-bold text-[#1A56DB] hover:underline whitespace-nowrap tabular-nums"
            title="Buka pesanan ini di Monitor Pesanan"
          >
            #{r.kode}
          </a>
        ),
      },
      {
        key: 'jenis',
        header: 'Jenis',
        sortValue: (r) => r.jenis,
        render: (r) =>
          r.jenis === 'pekerjaan' ? (
            <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
              Pekerjaan
            </span>
          ) : (
            <span className="inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-md text-xs font-semibold border bg-amber-50 text-amber-800 border-amber-200">
              Biaya kunjungan
            </span>
          ),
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
        header: 'Tukang',
        sortValue: (r) => r.tukang_nama,
        render: (r) => <span className="text-[#5B6B8C]">{r.tukang_nama}</span>,
      },
      {
        key: 'jasa',
        header: 'Jasa',
        align: 'right',
        sortValue: (r) => r.jasa,
        render: (r) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatRupiah(r.jasa)}
          </span>
        ),
      },
      {
        key: 'material_titip',
        header: 'Material Titip',
        align: 'right',
        sortValue: (r) => r.material_titip,
        render: (r) => (
          <span className="whitespace-nowrap text-[#5B6B8C] tabular-nums">
            {formatRupiah(r.material_titip)}
          </span>
        ),
      },
      {
        key: 'jumlah',
        header: 'Jumlah',
        align: 'right',
        sortValue: (r) => r.jumlah,
        render: (r) => (
          <span className="font-bold text-[#12213F] whitespace-nowrap tabular-nums">
            {formatRupiah(r.jumlah)}
          </span>
        ),
      },
    ],
    []
  );

  const totalRows =
    rows.length > 0 ? Number(rows[0].total_baris ?? rows.length) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#12213F]">
            Buku Besar Keuangan
          </h1>
          <p className="text-sm text-[#5B6B8C]">
            Transaksi tunai yang sudah lunas
          </p>
        </div>
        <button
          type="button"
          disabled={exporting || loading}
          onClick={() => void handleExportCsv()}
          className="btn-primary min-h-10 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {exporting ? 'Menyiapkan...' : 'Ekspor CSV'}
        </button>
      </div>

      <form
        onSubmit={handleApplyFilter}
        className="bg-white rounded-2xl p-4 border border-[#E1E8F5] flex flex-wrap items-end gap-3"
      >
        <div>
          <label
            htmlFor="ledger-dari"
            className="block text-xs font-semibold text-[#5B6B8C] mb-1"
          >
            Dari Tanggal
          </label>
          <input
            id="ledger-dari"
            type="date"
            value={inputDari}
            onChange={(e) => setInputDari(e.target.value)}
            className="input text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="ledger-sampai"
            className="block text-xs font-semibold text-[#5B6B8C] mb-1"
          >
            Sampai Tanggal
          </label>
          <input
            id="ledger-sampai"
            type="date"
            value={inputSampai}
            onChange={(e) => setInputSampai(e.target.value)}
            className="input text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="ledger-jenis"
            className="block text-xs font-semibold text-[#5B6B8C] mb-1"
          >
            Jenis Transaksi
          </label>
          <select
            id="ledger-jenis"
            value={inputJenis}
            onChange={(e) =>
              setInputJenis(e.target.value as BukuBesarJenisFilter)
            }
            className="input text-sm bg-white"
          >
            <option value="semua">Semua</option>
            <option value="pekerjaan">Pekerjaan</option>
            <option value="biaya_kunjungan">Biaya kunjungan</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-secondary min-h-12 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          Terapkan
        </button>
      </form>

      {validationError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm"
        >
          {validationError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
        >
          Gagal memuat data buku besar: {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">
            Total Semua Lunas
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#12213F] tabular-nums">
            {formatRupiah(totals?.total_semua ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#5B6B8C] tabular-nums">
            {totals?.jumlah_transaksi ?? 0} transaksi lunas
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">
            Pekerjaan Selesai Lunas
          </p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(totals?.total_pekerjaan ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#5B6B8C] tabular-nums">
            {totals?.jumlah_pekerjaan ?? 0} pekerjaan (jasa + material titip)
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
          <p className="text-xs font-semibold text-[#5B6B8C]">
            Biaya Kunjungan Lunas
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1A56DB] tabular-nums">
            {formatRupiah(totals?.total_kunjungan ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#5B6B8C] tabular-nums">
            {totals?.jumlah_kunjungan ?? 0} pembatalan berbayar
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => `${r.id}-${r.jenis}`}
        loading={loading}
        emptyText="Belum ada transaksi lunas pada rentang ini"
        totalRows={totalRows}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  );
};
