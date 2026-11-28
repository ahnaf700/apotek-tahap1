-- Tahap 1: hak akses per peran (RLS) dan catatan audit.

-- Peran pengguna saat ini; null untuk tamu, pengguna tanpa profil, atau akun nonaktif.
create or replace function app_role() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select p.role from profiles p where p.id = auth.uid() and p.is_active
$$;
revoke all on function app_role() from public, anon;
grant execute on function app_role() to authenticated, service_role;

-- Tamu (anon) tidak punya akses ke tabel mana pun. Katalog publik (Tahap 3) akan lewat view/fungsi tersendiri.
revoke all on all tables in schema public from anon;
-- Penulisan stok dan audit hanya lewat fungsi security definer.
revoke insert, update, delete on medicine_batches, stock_movements, audit_logs from authenticated;
revoke truncate, references, trigger on all tables in schema public from authenticated;

alter table profiles enable row level security;
alter table medicines enable row level security;
alter table medicine_units enable row level security;
alter table medicine_batches enable row level security;
alter table stock_movements enable row level security;
alter table audit_logs enable row level security;

-- profiles: baca milik sendiri atau semua (staf); ubah hanya admin. Tidak ada insert/delete lewat klien.
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or app_role() in ('admin', 'pharmacist', 'cashier'));
create policy profiles_update on profiles for update to authenticated
  using (app_role() = 'admin') with check (app_role() = 'admin');

-- medicines, medicine_units: baca staf; tulis apoteker/admin. Tidak ada delete (obat hanya dinonaktifkan).
create policy medicines_select on medicines for select to authenticated
  using (app_role() in ('admin', 'pharmacist', 'cashier'));
create policy medicines_insert on medicines for insert to authenticated
  with check (app_role() in ('admin', 'pharmacist'));
create policy medicines_update on medicines for update to authenticated
  using (app_role() in ('admin', 'pharmacist')) with check (app_role() in ('admin', 'pharmacist'));

create policy medicine_units_select on medicine_units for select to authenticated
  using (app_role() in ('admin', 'pharmacist', 'cashier'));
create policy medicine_units_insert on medicine_units for insert to authenticated
  with check (app_role() in ('admin', 'pharmacist'));
create policy medicine_units_update on medicine_units for update to authenticated
  using (app_role() in ('admin', 'pharmacist')) with check (app_role() in ('admin', 'pharmacist'));

-- batch dan buku besar: baca staf saja.
create policy medicine_batches_select on medicine_batches for select to authenticated
  using (app_role() in ('admin', 'pharmacist', 'cashier'));
create policy stock_movements_select on stock_movements for select to authenticated
  using (app_role() in ('admin', 'pharmacist', 'cashier'));

-- audit: baca admin saja.
create policy audit_logs_select on audit_logs for select to authenticated
  using (app_role() = 'admin');

-- Buku besar dan audit tidak boleh diubah atau dihapus oleh siapa pun, termasuk service_role dan pemilik tabel.
create or replace function forbid_change() returns trigger language plpgsql as $$
begin
  raise exception 'IMMUTABLE: % tidak boleh diubah atau dihapus', tg_table_name;
end $$;
create trigger stock_movements_immutable before update or delete on stock_movements
  for each row execute function forbid_change();
create trigger audit_logs_immutable before update or delete on audit_logs
  for each row execute function forbid_change();

-- Catatan audit otomatis untuk obat, satuan/harga, dan profil (termasuk perubahan peran).
create or replace function audit_row_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(new) = to_jsonb(old) then
    return new;
  end if;
  insert into audit_logs (actor_id, action, entity_type, entity_id, before, after)
  values (
    auth.uid(), tg_op, tg_table_name,
    case when tg_op = 'DELETE' then (to_jsonb(old) ->> 'id')::uuid else (to_jsonb(new) ->> 'id')::uuid end,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;
revoke all on function audit_row_change() from public, anon, authenticated;

create trigger medicines_audit after insert or update or delete on medicines
  for each row execute function audit_row_change();
create trigger medicine_units_audit after insert or update or delete on medicine_units
  for each row execute function audit_row_change();
create trigger profiles_audit after insert or update or delete on profiles
  for each row execute function audit_row_change();
