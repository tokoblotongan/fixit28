-- Fixit28 Versi 1.2 (Tahap 3) - 07c_admin_intervensi_keuangan.sql
-- Jalankan SETELAH 01..07b. Aman dijalankan ulang. Tidak mengubah 01..07b.
-- Isi: batalkan paksa, selesaikan paksa, buku besar + total (khusus admin, tercatat di admin_log).

-- 1. Batalkan paksa (tanpa biaya kunjungan, wajib alasan)
drop function if exists public.admin_batalkan_paksa(uuid, text);
create or replace function public.admin_batalkan_paksa(p_order uuid, p_alasan text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alasan text := trim(coalesce(p_alasan, ''));
  v_ord public.orders;
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  if length(v_alasan) < 3 then raise exception 'Alasan wajib diisi'; end if;

  select * into v_ord from public.orders where id = p_order for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_ord.status::text not in ('menunggu','diterima','menuju_lokasi','survei','menunggu_persetujuan','disetujui','dikerjakan') then
    raise exception 'Pesanan berstatus % tidak bisa dibatalkan paksa', v_ord.status::text;
  end if;

  update public.orders
    set status = 'dibatalkan', updated_at = now()
    where id = p_order;

  insert into public.admin_log (admin_id, aksi, target_order, alasan)
  values (auth.uid(), 'batalkan_paksa', p_order, v_alasan);

  return json_build_object('ok', true, 'status_lama', v_ord.status::text);
end;
$$;
revoke execute on function public.admin_batalkan_paksa(uuid, text) from public, anon;
grant execute on function public.admin_batalkan_paksa(uuid, text) to authenticated;

-- 2. Selesaikan paksa (hanya dari 'dikerjakan', wajib alasan)
--    Konfirmasi pembayaran klien/tukang TIDAK diisi otomatis: tetap dikonfirmasi oleh mereka sendiri.
drop function if exists public.admin_selesaikan_paksa(uuid, text);
create or replace function public.admin_selesaikan_paksa(p_order uuid, p_alasan text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alasan text := trim(coalesce(p_alasan, ''));
  v_ord public.orders;
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  if length(v_alasan) < 3 then raise exception 'Alasan wajib diisi'; end if;

  select * into v_ord from public.orders where id = p_order for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_ord.status::text <> 'dikerjakan' then
    raise exception 'Hanya pesanan berstatus dikerjakan yang bisa diselesaikan paksa';
  end if;

  update public.orders
    set status = 'selesai', updated_at = now()
    where id = p_order;

  insert into public.admin_log (admin_id, aksi, target_order, alasan)
  values (auth.uid(), 'selesaikan_paksa', p_order, v_alasan);

  return json_build_object('ok', true);
end;
$$;
revoke execute on function public.admin_selesaikan_paksa(uuid, text) from public, anon;
grant execute on function public.admin_selesaikan_paksa(uuid, text) to authenticated;

-- 3. Buku besar: hanya transaksi LUNAS
--    pekerjaan       : status selesai, klien_bayar dan tukang_terima sama-sama true
--    biaya_kunjungan : status dibatalkan, biaya_kunjungan > 0, kunjungan_diterima true
--    Tanggal = paid_at (jika kosong: updated_at), dihitung dalam zona Asia/Jakarta.
--    Fungsi dasar (tanpa batas baris) TIDAK bisa dipanggil langsung dari aplikasi; hanya lewat fungsi admin di bawah.
drop function if exists public.buku_besar_dasar(date, date, text);
create or replace function public.buku_besar_dasar(p_dari date, p_sampai date, p_jenis text)
returns table (
  id uuid, kode text, tanggal timestamptz, jenis text, layanan text,
  klien_nama text, tukang_nama text, jasa numeric, material_titip numeric, jumlah numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with trx as (
    select
      o.id,
      upper('FX28-' || left(o.id::text, 6)) as kode,
      coalesce(o.paid_at, o.updated_at) as tanggal,
      'pekerjaan'::text as jenis,
      coalesce(o.layanan, '-')::text as layanan,
      coalesce(nullif(pk.nama, ''), 'Klien')::text as klien_nama,
      coalesce(nullif(pt.nama, ''), '-')::text as tukang_nama,
      coalesce(q.harga_jasa, 0)::numeric as jasa,
      case when q.sumber_material = 'titip_tukang' then (
        select coalesce(sum(coalesce(qi.jumlah, 0) * coalesce(qi.perkiraan_harga, 0)), 0)
        from public.quote_items qi where qi.quote_id = q.id
      ) else 0 end::numeric as material_titip
    from public.orders o
    left join lateral (
      select q1.* from public.quotes q1
      where q1.order_id = o.id and q1.status = 'disetujui'
      order by q1.created_at desc limit 1
    ) q on true
    left join public.profiles pk on pk.id = o.klien
    left join public.profiles pt on pt.id = o.tukang
    where o.status = 'selesai' and o.klien_bayar and o.tukang_terima

    union all

    select
      o.id,
      upper('FX28-' || left(o.id::text, 6)),
      coalesce(o.paid_at, o.updated_at),
      'biaya_kunjungan'::text,
      coalesce(o.layanan, '-')::text,
      coalesce(nullif(pk.nama, ''), 'Klien')::text,
      coalesce(nullif(pt.nama, ''), '-')::text,
      coalesce(o.biaya_kunjungan, 0)::numeric,
      0::numeric
    from public.orders o
    left join public.profiles pk on pk.id = o.klien
    left join public.profiles pt on pt.id = o.tukang
    where o.status = 'dibatalkan' and coalesce(o.biaya_kunjungan, 0) > 0 and o.kunjungan_diterima
  ),
  f as (
    select * from trx t
    where (p_jenis = 'semua' or t.jenis = p_jenis)
      and (p_dari is null or (timezone('Asia/Jakarta', t.tanggal))::date >= p_dari)
      and (p_sampai is null or (timezone('Asia/Jakarta', t.tanggal))::date <= p_sampai)
  )
  select f.id, f.kode, f.tanggal, f.jenis, f.layanan, f.klien_nama, f.tukang_nama,
         f.jasa, f.material_titip, (f.jasa + f.material_titip)
  from f;
end;
$$;
revoke execute on function public.buku_besar_dasar(date, date, text) from public, anon, authenticated;

drop function if exists public.admin_buku_besar(date, date, text, int, int);
create or replace function public.admin_buku_besar(
  p_dari date default null,
  p_sampai date default null,
  p_jenis text default 'semua',
  p_limit int default 200,
  p_offset int default 0
)
returns table (
  id uuid, kode text, tanggal timestamptz, jenis text, layanan text,
  klien_nama text, tukang_nama text, jasa numeric, material_titip numeric, jumlah numeric,
  total_baris bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 200), 1000));
  v_offset int := greatest(0, coalesce(p_offset, 0));
  v_jenis text := coalesce(nullif(trim(lower(coalesce(p_jenis, ''))), ''), 'semua');
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  if v_jenis not in ('semua', 'pekerjaan', 'biaya_kunjungan') then
    raise exception 'Jenis tidak dikenal';
  end if;

  return query
  select d.id, d.kode, d.tanggal, d.jenis, d.layanan, d.klien_nama, d.tukang_nama,
         d.jasa, d.material_titip, d.jumlah, count(*) over()
  from public.buku_besar_dasar(p_dari, p_sampai, v_jenis) d
  order by d.tanggal desc
  limit v_limit offset v_offset;
end;
$$;
revoke execute on function public.admin_buku_besar(date, date, text, int, int) from public, anon;
grant execute on function public.admin_buku_besar(date, date, text, int, int) to authenticated;

-- 4. Total buku besar untuk rentang tanggal (kartu ringkasan, tanpa batas 1000 baris)
drop function if exists public.admin_buku_besar_total(date, date);
create or replace function public.admin_buku_besar_total(p_dari date default null, p_sampai date default null)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_res json;
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;

  select json_build_object(
    'jumlah_transaksi', count(*),
    'jumlah_pekerjaan', count(*) filter (where b.jenis = 'pekerjaan'),
    'jumlah_kunjungan', count(*) filter (where b.jenis = 'biaya_kunjungan'),
    'total_pekerjaan', coalesce(sum(b.jumlah) filter (where b.jenis = 'pekerjaan'), 0),
    'total_kunjungan', coalesce(sum(b.jumlah) filter (where b.jenis = 'biaya_kunjungan'), 0),
    'total_semua', coalesce(sum(b.jumlah), 0)
  ) into v_res
  from public.buku_besar_dasar(p_dari, p_sampai, 'semua') b;

  return v_res;
end;
$$;
revoke execute on function public.admin_buku_besar_total(date, date) from public, anon;
grant execute on function public.admin_buku_besar_total(date, date) to authenticated;
