export type UserRole = 'klien' | 'tukang' | 'admin';

export type OrderStatus =
  | 'menunggu'
  | 'diterima'
  | 'menuju_lokasi'
  | 'survei'
  | 'menunggu_persetujuan'
  | 'disetujui'
  | 'dikerjakan'
  | 'selesai'
  | 'ditolak'
  | 'kedaluwarsa'
  | 'dibatalkan';

export type SumberMaterial = 'beli_sendiri' | 'titip_tukang';
export type QuoteStatus = 'menunggu' | 'disetujui' | 'ditolak';

export interface ProfileRow {
  id: string;
  role: UserRole;
  nama: string;
  created_at: string;
}

export interface ProfilePrivateRow {
  id: string;
  no_hp: string;
  updated_at: string;
}

export interface TukangRow {
  id: string;
  keahlian: string[];
  lat: number | null;
  lng: number | null;
  tarif: number;
  siap: boolean;
  disetujui: boolean;
  foto: string | null;
  updated_at: string;
}

export interface OrderRow {
  id: string;
  klien: string;
  tukang: string | null;
  layanan: string;
  status: OrderStatus;
  darurat: boolean;
  jadwal: string | null;
  lat_kira: number;
  lng_kira: number;
  expires_at: string;
  app_fee: number;
  klien_bayar: boolean;
  tukang_terima: boolean;
  biaya_kunjungan: number;
  kunjungan_diterima: boolean;
  enroute_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderPrivateRow {
  order_id: string;
  alamat: string;
  lat: number;
  lng: number;
  catatan: string;
}

export interface OrderPhotoRow {
  id: string;
  order_id: string;
  uploader_id: string;
  storage_path: string;
  keterangan: string;
  created_at: string;
}

export interface MessageRow {
  id: string;
  order_id: string;
  sender_id: string;
  isi: string;
  foto_path: string | null;
  created_at: string;
}

export interface QuoteRow {
  id: string;
  order_id: string;
  tukang_id: string;
  harga_jasa: number;
  sumber_material: SumberMaterial | string;
  catatan: string;
  status: QuoteStatus;
  created_at: string;
}

export interface QuoteItemRow {
  id: string;
  quote_id: string;
  nama: string;
  ukuran: string;
  jumlah: number;
  perkiraan_harga: number;
}

export interface ReviewRow {
  id: string;
  order_id: string;
  klien_id: string;
  tukang_id: string;
  rating: number;
  komentar: string;
  created_at: string;
}

export interface CariTukangResult {
  id: string;
  nama: string;
  keahlian: string[];
  tarif: number;
  foto: string | null;
  jarak_km: number;
  rating_rata: number | null;
  total_ulasan: number;
}

export interface QuoteItemInput {
  nama: string;
  ukuran: string;
  jumlah: number;
  perkiraan_harga: number;
}

export interface BuatPesananArgs {
  p_tukang: string;
  p_layanan: string;
  p_darurat: boolean;
  p_jadwal: string | null;
  p_lat: number;
  p_lng: number;
  p_alamat: string;
  p_catatan: string;
}

export interface KirimPenawaranArgs {
  p_order_id: string;
  p_harga_jasa: number;
  p_catatan: string;
  p_items: QuoteItemInput[];
}
