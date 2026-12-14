-- Fixit28 Versi 1 - L2: RLS Policies, SECURITY DEFINER Functions, & Private Bucket

-- 1. Helper Role & Status (ketat search_path = '')
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_order_accepted_by_me(p_order_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders
    where id = p_order_id
      and tukang = auth.uid()
      and status in ('diterima', 'survei', 'menunggu_persetujuan', 'disetujui', 'dikerjakan', 'selesai')
  );
$$;

-- 2. Trigger: Cegah ubah role & disetujui sendiri + sinkron profil baru
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() and new.role is distinct from old.role then
    raise exception 'Role tidak boleh diubah sendiri';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.guard_tukang_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() and new.disetujui is distinct from old.disetujui then
    raise exception 'Status persetujuan hanya bisa diubah admin';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_tukang on public.tukang;
create trigger trg_guard_tukang before update on public.tukang
  for each row execute function public.guard_tukang_update();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role public.user_role := case
    when (new.raw_user_meta_data ->> 'role') = 'tukang' then 'tukang'::public.user_role
    else 'klien'::public.user_role
  end;
begin
  insert into public.profiles (id, role, nama)
  values (new.id, v_role, coalesce(new.raw_user_meta_data ->> 'nama', ''));
  insert into public.profile_private (id, no_hp)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'no_hp', ''));
  if v_role = 'tukang' then
    insert into public.tukang (id) values (new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. RLS: profiles & profile_private (No HP klien hanya terbaca tukang setelah diterima)
create policy "profiles_select" on public.profiles for select using (
  id = auth.uid() or public.is_admin()
  or exists (select 1 from public.tukang t where t.id = profiles.id and t.disetujui = true)
  or exists (select 1 from public.orders o where (o.klien = profiles.id and o.tukang = auth.uid()) or (o.tukang = profiles.id and o.klien = auth.uid()))
);
create policy "profiles_update_self" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "profile_private_select" on public.profile_private for select using (
  id = auth.uid() or public.is_admin()
  or exists (
    select 1 from public.orders o
    where o.klien = profile_private.id and o.tukang = auth.uid()
      and o.status in ('diterima', 'survei', 'menunggu_persetujuan', 'disetujui', 'dikerjakan', 'selesai')
  )
);
create policy "profile_private_update_self" on public.profile_private for update using (id = auth.uid()) with check (id = auth.uid());

-- 4. RLS: tukang (Koordinat lat/lng HANYA terbaca pemilik & admin; klien pakai RPC cari_tukang)
create policy "tukang_select_own_or_admin" on public.tukang for select using (id = auth.uid() or public.is_admin());
create policy "tukang_update_self" on public.tukang for update using (id = auth.uid()) with check (id = auth.uid());
create policy "tukang_update_admin" on public.tukang for update using (public.is_admin()) with check (public.is_admin());

-- 5. RLS: orders & order_private
create policy "orders_select" on public.orders for select using (
  klien = auth.uid() or tukang = auth.uid() or public.is_admin()
);
create policy "orders_insert_klien" on public.orders for insert with check (
  klien = auth.uid() and status = 'menunggu' and app_fee = 0
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'klien')
  and exists (select 1 from public.tukang t where t.id = orders.tukang and t.disetujui = true and t.siap = true)
);

create policy "order_private_select" on public.order_private for select using (
  public.is_admin()
  or exists (select 1 from public.orders o where o.id = order_private.order_id and o.klien = auth.uid())
  or public.is_order_accepted_by_me(order_private.order_id)
);
create policy "order_private_insert_klien" on public.order_private for insert with check (
  exists (select 1 from public.orders o where o.id = order_private.order_id and o.klien = auth.uid() and o.status = 'menunggu')
);

-- 6. RLS: order_photos, messages, quotes, quote_items, reviews
create policy "photos_select" on public.order_photos for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_photos.order_id and (o.klien = auth.uid() or o.tukang = auth.uid()))
);
create policy "photos_insert" on public.order_photos for insert with check (
  uploader_id = auth.uid() and exists (select 1 from public.orders o where o.id = order_photos.order_id and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id)))
);

create policy "messages_select" on public.messages for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = messages.order_id and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id)))
);
create policy "messages_insert" on public.messages for insert with check (
  sender_id = auth.uid() and exists (select 1 from public.orders o where o.id = messages.order_id and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id)))
);

create policy "quotes_select" on public.quotes for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = quotes.order_id and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id)))
);
create policy "quotes_insert_tukang" on public.quotes for insert with check (
  tukang_id = auth.uid() and public.is_order_accepted_by_me(order_id)
);

create policy "quote_items_select" on public.quote_items for select using (
  exists (select 1 from public.quotes q join public.orders o on o.id = q.order_id where q.id = quote_items.quote_id and (public.is_admin() or o.klien = auth.uid() or public.is_order_accepted_by_me(o.id)))
);
create policy "quote_items_insert_tukang" on public.quote_items for insert with check (
  exists (select 1 from public.quotes q where q.id = quote_items.quote_id and q.tukang_id = auth.uid() and public.is_order_accepted_by_me(q.order_id))
);

create policy "reviews_select" on public.reviews for select using (auth.uid() is not null);
create policy "reviews_insert_klien" on public.reviews for insert with check (
  klien_id = auth.uid() and exists (select 1 from public.orders o where o.id = reviews.order_id and o.klien = auth.uid() and o.tukang = reviews.tukang_id and o.status = 'selesai')
);

-- 7. Fungsi Pencarian Tukang (Haversine <= 10 km tanpa membocorkan lat/lng tukang)
create or replace function public.cari_tukang(p_lat double precision, p_lng double precision, p_layanan text)
returns table (
  id uuid, nama text, keahlian text[], tarif integer, foto text,
  jarak_km numeric, rating_rata numeric, total_ulasan bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Harus login'; end if;
  return query
  with hitung as (
    select t.id, p.nama, t.keahlian, t.tarif, t.foto,
      round((6371 * 2 * asin(sqrt(
        power(sin(radians(t.lat - p_lat) / 2), 2) +
        cos(radians(p_lat)) * cos(radians(t.lat)) * power(sin(radians(t.lng - p_lng) / 2), 2)
      )))::numeric, 1) as jarak
    from public.tukang t
    join public.profiles p on p.id = t.id
    where t.disetujui = true and t.siap = true
      and t.lat is not null and t.lng is not null
      and p_layanan = any(t.keahlian)
  )
  select h.id, h.nama, h.keahlian, h.tarif, h.foto, h.jarak,
    round(avg(r.rating)::numeric, 1), count(r.id)
  from hitung h
  left join public.reviews r on r.tukang_id = h.id
  where h.jarak <= 10.0
  group by h.id, h.nama, h.keahlian, h.tarif, h.foto, h.jarak
  order by h.jarak asc;
end;
$$;

-- 8. Fungsi Perubahan Status, Penawaran, & Konfirmasi Bayar (Validasi Pelaku, Urutan, & expires_at)
create or replace function public.ubah_status_order(p_order_id uuid, p_status_baru public.order_status)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.orders;
begin
  if v_uid is null then raise exception 'Harus login'; end if;
  select * into v_ord from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;

  if v_ord.status = 'menunggu' and v_ord.expires_at < now() then
    update public.orders set status = 'kedaluwarsa', updated_at = now() where id = p_order_id returning * into v_ord;
    return v_ord;
  end if;

  if p_status_baru in ('diterima', 'ditolak') and v_ord.tukang = v_uid and v_ord.status = 'menunggu' then
    null;
  elsif p_status_baru = 'survei' and v_ord.tukang = v_uid and v_ord.status = 'diterima' then
    null;
  elsif p_status_baru = 'menunggu_persetujuan' and v_ord.tukang = v_uid and v_ord.status = 'survei' then
    null;
  elsif p_status_baru = 'disetujui' and v_ord.klien = v_uid and v_ord.status = 'menunggu_persetujuan' then
    update public.quotes set status = 'disetujui' where order_id = p_order_id and status = 'menunggu';
  elsif p_status_baru = 'dikerjakan' and v_ord.tukang = v_uid and v_ord.status = 'disetujui' then
    null;
  elsif p_status_baru = 'selesai' and v_ord.tukang = v_uid and v_ord.status = 'dikerjakan' then
    null;
  elsif p_status_baru = 'dibatalkan' and (v_ord.klien = v_uid or public.is_admin())
    and v_ord.status in ('menunggu', 'diterima', 'survei', 'menunggu_persetujuan', 'disetujui') then
    null;
  else
    raise exception 'Perubahan status tidak sah';
  end if;

  update public.orders set status = p_status_baru, updated_at = now() where id = p_order_id returning * into v_ord;
  return v_ord;
end;
$$;

create or replace function public.konfirmasi_bayar(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ord public.orders;
begin
  if v_uid is null then raise exception 'Harus login'; end if;
  select * into v_ord from public.orders where id = p_order_id for update;
  if not found or v_ord.status <> 'selesai' then raise exception 'Pesanan belum selesai'; end if;
  if v_ord.klien = v_uid then
    update public.orders set klien_bayar = true, updated_at = now() where id = p_order_id returning * into v_ord;
  elsif v_ord.tukang = v_uid then
    update public.orders set tukang_terima = true, updated_at = now() where id = p_order_id returning * into v_ord;
  else
    raise exception 'Akses ditolak';
  end if;
  return v_ord;
end;
$$;

-- 9. Bucket Privat Foto Kerusakan & Chat
insert into storage.buckets (id, name, public) values ('order-files', 'order-files', false)
on conflict (id) do update set public = false;

create policy "storage_order_files_select" on storage.objects for select using (
  bucket_id = 'order-files' and auth.uid() is not null and (
    public.is_admin() or exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1]
        and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id))
    )
  )
);
create policy "storage_order_files_insert" on storage.objects for insert with check (
  bucket_id = 'order-files' and auth.uid() is not null and exists (
    select 1 from public.orders o
    where o.id::text = (storage.foldername(name))[1]
      and (o.klien = auth.uid() or public.is_order_accepted_by_me(o.id))
  )
);
