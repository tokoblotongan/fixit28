import React, { useEffect } from 'react';
import { AdminRingkasan } from '../adminTypes';
import { useAdminRpc } from '../hooks/useAdminRpc';
import { formatRupiah } from '../lib/format';

export const DashboardPage: React.FC = () => {
  const { data, loading, error, execute } =
    useAdminRpc<AdminRingkasan>('admin_ringkasan');

  useEffect(() => {
    void execute();
    const intervalId = window.setInterval(() => {
      void execute();
    }, 30_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [execute]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#12213F]">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-[#5B6B8C]">
            Pantauan langsung Fixit28 Salatiga (diperbarui otomatis tiap 30
            detik).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void execute()}
          disabled={loading}
          className="btn-secondary min-h-10 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {loading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm"
        >
          Gagal memuat ringkasan: {error}
        </div>
      )}

      {!data && loading ? (
        <div className="card p-8 text-center text-[#5B6B8C] text-sm">
          Mengambil statistik operasional...
        </div>
      ) : !data ? (
        <div className="card p-8 text-center text-[#5B6B8C] text-sm">
          Data ringkasan belum tersedia. Klik Muat ulang untuk mencoba lagi.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Pesanan Hari Ini
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#12213F] tabular-nums">
                {data.pesanan_hari_ini}
              </p>
              <p className="mt-1 text-xs text-[#5B6B8C]">
                Zona waktu Asia/Jakarta
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Pesanan Bulan Ini
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#1A56DB] tabular-nums">
                {data.pesanan_bulan_ini}
              </p>
              <p className="mt-1 text-xs text-[#5B6B8C] tabular-nums">
                Total semua waktu: {data.pesanan_semua}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Pesanan Selesai
              </p>
              <p className="mt-2 text-3xl font-extrabold text-emerald-600 tabular-nums">
                {data.selesai}
              </p>
              <p className="mt-1 text-xs text-[#5B6B8C]">Transaksi tuntas</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Dibatalkan & Tingkat Batal
              </p>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-3xl font-extrabold text-rose-600">
                  {data.dibatalkan}
                </span>
                <span className="text-sm font-semibold text-[#5B6B8C]">
                  ({data.tingkat_batal_persen}%)
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5B6B8C]">
                Dari pesanan yang sudah direspons
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Perputaran Tunai Selesai
              </p>
              <p className="mt-2 text-2xl font-extrabold text-[#12213F] tabular-nums">
                {formatRupiah(data.perputaran_tunai)}
              </p>
              <p className="mt-1 text-xs text-[#5B6B8C]">
                Jasa disetujui + material titip tukang
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Biaya Kunjungan Batal (Lunas)
              </p>
              <p className="mt-2 text-2xl font-extrabold text-[#12213F] tabular-nums">
                {formatRupiah(data.biaya_kunjungan_total)}
              </p>
              <p className="mt-1 text-xs text-amber-700 font-medium tabular-nums">
                Belum dikonfirmasi terima:{' '}
                {formatRupiah(data.biaya_kunjungan_belum_diterima)}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E1E8F5]">
              <p className="text-xs font-semibold text-[#5B6B8C]">
                Mitra Tukang Salatiga
              </p>
              <div className="mt-2 flex items-baseline gap-4 tabular-nums">
                <div>
                  <span className="text-2xl font-extrabold text-[#1A56DB]">
                    {data.tukang_aktif}
                  </span>
                  <span className="ml-1.5 text-xs text-[#5B6B8C]">Aktif</span>
                </div>
                <div className="h-5 w-px bg-[#E1E8F5]" />
                <div>
                  <span className="text-2xl font-extrabold text-amber-600">
                    {data.tukang_menunggu}
                  </span>
                  <span className="ml-1.5 text-xs text-[#5B6B8C]">
                    Menunggu Persetujuan
                  </span>
                </div>
              </div>
              <p className="mt-1 text-xs text-[#5B6B8C]">
                Kelola persetujuan di tab Tukang
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
