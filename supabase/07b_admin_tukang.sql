-- Fixit28 Versi 1.2 (Tahap 2) - 07b_admin_tukang.sql
-- Jalankan SETELAH 01..07a. Aman dijalankan ulang. Tidak mengubah 01..07a.

-- 1. Kolom target pada log admin (untuk tindakan ke akun tukang)
alter table public.admin_log add column if not exists target_profile uuid;

-- 2. Daftar tukang + statistik (satu panggilan, khusus admin)
drop function if exists public.admin_daftar_tukang();
create or replace function public.admin_daftar_tukang()
returns table (
  id uuid,
  nama text,
  no_hp text,
  keahlian text[],
  tarif integer,
  siap boolean,
  disetujui boolean,
  lokasi_diatur boolean,
  lat_kasar numeric,
  lng_kasar numeric,
  rating_rata numeric,
  jumlah_ulasan bigint,
  pesanan_selesai bigint,
  pesanan_aktif bigint,
  pesanan_dibatalkan bigint,
  terdaftar_pada timestamptz,
  diperbarui_pada timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;

  return query
  select
    t.id,
    coalesce(nullif(p.nama, ''), 'Tanpa Nama')::text,
    coalesce(nullif(pp.no_hp, ''), '-')::text,
    coalesce(t.keahlian, '{}'::text[]),
    t.tarif,
    t.siap,
    t.disetujui,
    (t.lat is not null and t.lng is not null),
    case when t.lat is null then null else round(t.lat::numeric, 2) end,
    case when t.lng is null then null else round(t.lng::numeric, 2) end,
    (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.tukang_id = t.id),
    (select count(*) from public.reviews r where r.tukang_id = t.id),
    (select count(*) from public.orders o where o.tukang = t.id and o.status = 'selesai'),
    (select count(*) from public.orders o where o.tukang = t.id
       and o.status::text in ('diterima','menuju_lokasi','survei','menunggu_persetujuan','disetujui','dikerjakan')),
    (select count(*) from public.orders o where o.tukang = t.id and o.status = 'dibatalkan'),
    p.created_at,
    t.updated_at
  from public.tukang t
  left join public.profiles p on p.id = t.id
  left join public.profile_private pp on pp.id = t.id
  order by t.disetujui asc, t.updated_at desc;
end;
$$;

revoke execute on function public.admin_daftar_tukang() from public, anon;
grant execute on function public.admin_daftar_tukang() to authenticated;

-- 3. Setujui / nonaktifkan tukang (tercatat di admin_log)
drop function if exists public.admin_set_tukang(uuid, boolean, text, boolean);
create or replace function public.admin_set_tukang(
  p_id uuid,
  p_setuju boolean,
  p_alasan text default '',
  p_paksa boolean default false
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aktif bigint;
  v_alasan text := trim(coalesce(p_alasan, ''));
begin
  if not public.is_admin() then
    raise exception 'Khusus admin';
  end if;
  if not exists (select 1 from public.tukang where id = p_id) then
    raise exception 'Tukang tidak ditemukan';
  end if;

  if not p_setuju then
    if length(v_alasan) < 3 then
      raise exception 'Alasan penonaktifan wajib diisi';
    end if;
    select count(*) into v_aktif from public.orders o
      where o.tukang = p_id
        and o.status::text in ('diterima','menuju_lokasi','survei','menunggu_persetujuan','disetujui','dikerjakan');
    if v_aktif > 0 and not p_paksa then
      return json_build_object('ok', false, 'pesanan_aktif', v_aktif,
        'pesan', 'Tukang masih punya pesanan aktif. Konfirmasi lagi untuk tetap menonaktifkan.');
    end if;
  end if;

  update public.tukang
    set disetujui = p_setuju,
        siap = case when p_setuju then siap else false end
    where id = p_id;

  insert into public.admin_log (admin_id, aksi, target_profile, alasan)
  values (auth.uid(),
          case when p_setuju then 'setujui_tukang' else 'nonaktifkan_tukang' end,
          p_id, v_alasan);

  return json_build_object('ok', true);
end;
$$;

revoke execute on function public.admin_set_tukang(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.admin_set_tukang(uuid, boolean, text, boolean) to authenticated;
