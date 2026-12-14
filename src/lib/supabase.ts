import { createClient } from '@supabase/supabase-js';
import type {
  BuatPesananArgs,
  CariTukangResult,
  KirimPenawaranArgs,
  OrderRow,
  OrderStatus,
  QuoteRow,
} from '../types/db';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY wajib diisi di environment.'
  );
}

export const BUCKET_ORDER_FILES = 'order-files';
export const BUCKET_FOTO_TUKANG = 'foto-tukang';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export async function cariTukang(
  lat: number,
  lng: number,
  layanan: string
): Promise<CariTukangResult[]> {
  const { data, error } = await supabase.rpc('cari_tukang', {
    p_lat: lat,
    p_lng: lng,
    p_layanan: layanan,
  });
  if (error) throw error;
  return (data ?? []) as CariTukangResult[];
}

export async function buatPesanan(args: BuatPesananArgs): Promise<OrderRow> {
  const { data, error } = await supabase.rpc('buat_pesanan', args);
  if (error) throw error;
  return data as OrderRow;
}

export async function kirimPenawaran(
  args: KirimPenawaranArgs
): Promise<QuoteRow> {
  const { data, error } = await supabase.rpc('kirim_penawaran', args);
  if (error) throw error;
  return data as QuoteRow;
}

export async function tolakPenawaran(orderId: string): Promise<OrderRow> {
  const { data, error } = await supabase.rpc('tolak_penawaran', {
    p_order_id: orderId,
  });
  if (error) throw error;
  return data as OrderRow;
}

export async function ubahStatusOrder(
  orderId: string,
  statusBaru: OrderStatus
): Promise<OrderRow> {
  const { data, error } = await supabase.rpc('ubah_status_order', {
    p_order_id: orderId,
    p_status_baru: statusBaru,
  });
  if (error) throw error;
  return data as OrderRow;
}

export async function konfirmasiBayar(orderId: string): Promise<OrderRow> {
  const { data, error } = await supabase.rpc('konfirmasi_bayar', {
    p_order_id: orderId,
  });
  if (error) throw error;
  return data as OrderRow;
}

export async function konfirmasiKunjungan(orderId: string): Promise<OrderRow> {
  const { data, error } = await supabase.rpc('konfirmasi_kunjungan', {
    p_order_id: orderId,
  });
  if (error) throw error;
  return data as OrderRow;
}
