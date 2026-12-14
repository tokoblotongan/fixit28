-- Fixit28 Versi 1 - 05_biaya_kunjungan.sql. Jalankan SETELAH 01-04. Aman dijalankan ulang.
-- Klien yang membatalkan setelah tukang menekan "Tiba di Lokasi" kena Rp25.000, tunai ke tukang.

alter table public.orders
  add column if not exists biaya_kunjungan integer not null default 0 check (biaya_kunjungan >= 0),
  add column if not exists kunjungan_diterima boolean not null default false;

create or replace function public.catat_biaya_kunjungan()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'dibatalkan' and old.status in ('survei', 'menunggu_persetujuan', 'disetujui')
     and auth.uid() = old.klien then
    new.biaya_kunjungan := 25000;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_biaya_kunjungan on public.orders;
create trigger trg_biaya_kunjungan before update on public.orders
  for each row execute function public.catat_biaya_kunjungan();

create or replace function public.konfirmasi_kunjungan(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare
  v_ord public.orders;
begin
  update public.orders set kunjungan_diterima = true, updated_at = now()
    where id = p_order_id and tukang = auth.uid()
      and status = 'dibatalkan' and biaya_kunjungan > 0
    returning * into v_ord;
  if not found then raise exception 'Tidak ada biaya kunjungan untuk dikonfirmasi'; end if;
  return v_ord;
end;
$$;