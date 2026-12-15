-- Fixit28 Versi 1.2 (Tahap 1) - 07a_admin_dashboard.sql
-- Aman dijalankan ulang (idempotent). Jalankan SETELAH 01..06. Tidak mengubah migrasi 01..06.

-- 1. Tabel log tindakan admin (hanya bisa dibaca admin, ditulis lewat RPC)
create table if not exists public.admin_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null,
  aksi text not null,
  target_order uuid,
  alasan text not null default '',
  created_at timestamptz not null default now()
);

alter table public.admin_log enable row level security;

drop policy if exists admin_log_select_policy on public.admin_log;
create policy admin_log_select_policy
  on public.admin_log
  for select
  to authenticated
  using (public.is_admin());

-- Tidak ada policy INSERT / UPDATE / DELETE agar hanya fungsi SECURITY DEFINER yang dapat menulis.

-- 2. RPC Ringkasan Dashboard Admin
create or replace function public.admin_ringkasan()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now_jkt timestamp;
  v_today_jkt date;
  v_month_start_jkt timestamp;
  v_pesanan_hari_ini bigint := 0;
  v_pesanan_bulan_ini bigint := 0;
  v_pesanan_semua bigint := 0;
  v_selesai bigint := 0;
  v_dibatalkan bigint := 0;
  v_lewat_menunggu bigint := 0;
  v_tingkat_batal numeric := 0;
  v_perputaran_tunai numeric := 0;
  v_biaya_kunjungan_total numeric := 0;
  v_biaya_kunjungan_belum numeric := 0;
  v_tukang_aktif bigint := 0;
  v_tukang_menunggu bigint := 0;
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;

  v_now_jkt := timezone('Asia/Jakarta', now());
  v_today_jkt := v_now_jkt::date;
  v_month_start_jkt := date_trunc('month', v_now_jkt);

  select
    count(*) filter (where (timezone('Asia/Jakarta', created_at))::date = v_today_jkt),
    count(*) filter (where timezone('Asia/Jakarta', created_at) >= v_month_start_jkt),
    count(*),
    count(*) filter (where status = 'selesai'),
    count(*) filter (where status = 'dibatalkan'),
    count(*) filter (where status <> 'menunggu'),
    coalesce(sum(biaya_kunjungan) filter (where status = 'dibatalkan' and kunjungan_diterima = true), 0),
    coalesce(sum(biaya_kunjungan) filter (where status = 'dibatalkan' and coalesce(kunjungan_diterima, false) = false and coalesce(biaya_kunjungan, 0) > 0), 0)
  into
    v_pesanan_hari_ini,
    v_pesanan_bulan_ini,
    v_pesanan_semua,
    v_selesai,
    v_dibatalkan,
    v_lewat_menunggu,
    v_biaya_kunjungan_total,
    v_biaya_kunjungan_belum
  from public.orders;

  if v_lewat_menunggu > 0 then
    v_tingkat_batal := round((v_dibatalkan::numeric / v_lewat_menunggu::numeric) * 100, 1);
  else
    v_tingkat_batal := 0;
  end if;

  -- Perputaran tunai: harga_jasa disetujui pada pesanan selesai + material hanya jika titip_tukang
  select coalesce(sum(
    coalesce(q.harga_jasa, 0) +
    case
      when q.sumber_material = 'titip_tukang' then (
        select coalesce(sum(coalesce(qi.jumlah, 0) * coalesce(qi.perkiraan_harga, 0)), 0)
        from public.quote_items qi
        where qi.quote_id = q.id
      )
      else 0
    end
  ), 0)
  into v_perputaran_tunai
  from public.quotes q
  join public.orders o on o.id = q.order_id
  where o.status = 'selesai'
    and q.status = 'disetujui';

  select
    count(*) filter (where coalesce(disetujui, false) = true),
    count(*) filter (where coalesce(disetujui, false) = false)
  into
    v_tukang_aktif,
    v_tukang_menunggu
  from public.tukang;

  return json_build_object(
    'pesanan_hari_ini', v_pesanan_hari_ini,
    'pesanan_bulan_ini', v_pesanan_bulan_ini,
    'pesanan_semua', v_pesanan_semua,
    'selesai', v_selesai,
    'dibatalkan', v_dibatalkan,
    'tingkat_batal_persen', v_tingkat_batal,
    'perputaran_tunai', v_perputaran_tunai,
    'biaya_kunjungan_total', v_biaya_kunjungan_total,
    'biaya_kunjungan_belum_diterima', v_biaya_kunjungan_belum,
    'tukang_aktif', v_tukang_aktif,
    'tukang_menunggu', v_tukang_menunggu
  );
end;
$$;

revoke execute on function public.admin_ringkasan() from public, anon;
grant execute on function public.admin_ringkasan() to authenticated;

-- 3. RPC Daftar Pesanan Admin (Filter + Pencarian + Paginasi)
create or replace function public.admin_daftar_pesanan(
  p_status text default null,
  p_cari text default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  id uuid,
  kode text,
  status text,
  darurat boolean,
  layanan text,
  klien_nama text,
  tukang_nama text,
  total_jasa numeric,
  biaya_kunjungan numeric,
  kunjungan_diterima boolean,
  created_at timestamptz,
  updated_at timestamptz,
  total_baris bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int := greatest(1, least(coalesce(p_limit, 50), 100));
  v_offset int := greatest(0, coalesce(p_offset, 0));
  v_status text := nullif(trim(lower(coalesce(p_status, ''))), '');
  v_cari text := nullif(trim(coalesce(p_cari, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;

  return query
  with base as (
    select
      o.id,
      upper('FX28-' || left(o.id::text, 6)) as kode,
      o.status::text as status,
      coalesce(o.darurat, false) as darurat,
      coalesce(o.layanan, '-')::text as layanan,
      coalesce(nullif(pk.nama, ''), 'Klien')::text as klien_nama,
      coalesce(nullif(pt.nama, ''), '-')::text as tukang_nama,
      coalesce((
        select
          coalesce(q.harga_jasa, 0) +
          case
            when q.sumber_material = 'titip_tukang' then (
              select coalesce(sum(coalesce(qi.jumlah, 0) * coalesce(qi.perkiraan_harga, 0)), 0)
              from public.quote_items qi
              where qi.quote_id = q.id
            )
            else 0
          end
        from public.quotes q
        where q.order_id = o.id
          and q.status = 'disetujui'
        order by q.created_at desc
        limit 1
      ), 0)::numeric as total_jasa,
      coalesce(o.biaya_kunjungan, 0)::numeric as biaya_kunjungan,
      coalesce(o.kunjungan_diterima, false) as kunjungan_diterima,
      o.created_at,
      o.updated_at
    from public.orders o
    left join public.profiles pk on pk.id = o.klien
    left join public.tukang t on t.id = o.tukang
    left join public.profiles pt on pt.id = t.id
    where
      (
        v_status is null
        or v_status = 'semua'
        or (v_status = 'aktif' and o.status::text in ('diterima', 'menuju_lokasi', 'survei', 'menunggu_persetujuan', 'disetujui', 'dikerjakan'))
        or (v_status = 'menuju_survei' and o.status::text in ('menuju_lokasi', 'survei'))
        or (v_status not in ('semua', 'aktif', 'menuju_survei') and o.status::text = v_status)
      )
      and (
        v_cari is null
        or upper('FX28-' || left(o.id::text, 6)) ilike ('%' || v_cari || '%')
        or o.id::text ilike ('%' || v_cari || '%')
        or coalesce(pk.nama, '') ilike ('%' || v_cari || '%')
        or coalesce(pt.nama, '') ilike ('%' || v_cari || '%')
      )
  )
  select
    b.id,
    b.kode,
    b.status,
    b.darurat,
    b.layanan,
    b.klien_nama,
    b.tukang_nama,
    b.total_jasa,
    b.biaya_kunjungan,
    b.kunjungan_diterima,
    b.created_at,
    b.updated_at,
    count(*) over() as total_baris
  from base b
  order by b.created_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke execute on function public.admin_daftar_pesanan(text, text, int, int) from public, anon;
grant execute on function public.admin_daftar_pesanan(text, text, int, int) to authenticated;
