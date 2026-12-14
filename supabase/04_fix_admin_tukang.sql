-- Fixit28 Versi 1 - 04_fix_admin_tukang.sql
-- Jalankan di Supabase SQL Editor untuk memperbaiki hak akses & trigger persetujuan tukang oleh Admin.
-- Aman dijalankan ulang (idempotent).

-- 1. Pastikan helper is_admin() memeriksa tabel public.profiles dengan SECURITY DEFINER
--    (mencegah rekursi RLS antara profiles <-> tukang)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated;

-- 2. Pastikan trigger guard_tukang_update() mengecualikan Admin (role = 'admin')
--    dan SQL Editor / service role (auth.uid() is null), namun tetap memblokir non-admin
create or replace function public.guard_tukang_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := false;
begin
  if v_uid is not null then
    select exists (
      select 1
      from public.profiles
      where id = v_uid
        and role = 'admin'
    ) into v_is_admin;

    if not v_is_admin and new.disetujui is distinct from old.disetujui then
      raise exception 'Status persetujuan hanya bisa diubah admin';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_tukang on public.tukang;
create trigger trg_guard_tukang
  before update on public.tukang
  for each row
  execute function public.guard_tukang_update();

-- 3. Pastikan RLS aktif dan policy SELECT / UPDATE untuk Admin pada public.tukang lengkap
alter table public.tukang enable row level security;

drop policy if exists "tukang_select_own_or_admin" on public.tukang;
create policy "tukang_select_own_or_admin"
  on public.tukang
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "tukang_update_self" on public.tukang;
create policy "tukang_update_self"
  on public.tukang
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "tukang_update_admin" on public.tukang;
create policy "tukang_update_admin"
  on public.tukang
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
