export type AdminRoute = 'ringkasan' | 'pesanan' | 'tukang';

export type OrderFilterStatus =
  | 'semua'
  | 'aktif'
  | 'menuju_survei'
  | 'selesai'
  | 'dibatalkan';

export interface AdminRingkasan {
  pesanan_hari_ini: number;
  pesanan_bulan_ini: number;
  pesanan_semua: number;
  selesai: number;
  dibatalkan: number;
  tingkat_batal_persen: number;
  perputaran_tunai: number;
  biaya_kunjungan_total: number;
  biaya_kunjungan_belum_diterima: number;
  tukang_aktif: number;
  tukang_menunggu: number;
}

export interface AdminPesananRow {
  id: string;
  kode: string;
  status: string;
  darurat: boolean;
  layanan: string;
  klien_nama: string;
  tukang_nama: string;
  total_jasa: number;
  biaya_kunjungan: number;
  kunjungan_diterima: boolean;
  created_at: string;
  updated_at: string;
  total_baris: number;
}

export interface AdminQuoteItemDetail {
  id: string;
  nama: string;
  ukuran: string;
  jumlah: number;
  perkiraan_harga: number;
}

export interface AdminQuoteDetail {
  id: string;
  status: string;
  harga_jasa: number;
  sumber_material: string;
  catatan: string | null;
  created_at: string;
  items: AdminQuoteItemDetail[];
}

export interface AdminMessageDetail {
  id: string;
  sender_id: string;
  isi: string;
  foto_path: string | null;
  created_at: string;
}

export interface AdminOrderDetail {
  id: string;
  kode: string;
  status: string;
  darurat: boolean;
  layanan: string;
  klien_id: string | null;
  tukang_id: string | null;
  keluhan: string | null;
  klien_nama: string;
  tukang_nama: string;
  biaya_kunjungan: number;
  kunjungan_diterima: boolean;
  created_at: string;
  enroute_at: string | null;
  paid_at: string | null;
  quotes: AdminQuoteDetail[];
  messages: AdminMessageDetail[];
}
