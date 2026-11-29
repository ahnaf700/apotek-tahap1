-- 0006: perbaikan dari peninjauan independen T1-3 (docs/laporan/T1-3-peninjauan-independen.md).
-- Migrasi 0001-0005 sudah terpasang di database asli dan tidak diubah; semua perubahan ada di sini.

-- #5 Format nomor HP juga dijaga database: +62, digit pertama 1-9 (tanpa 0 setelah kode negara).
alter table profiles add constraint phone_format check (phone_number ~ '^\+62[1-9][0-9]{8,12}$');

-- #7 Kasir tidak perlu membaca profil (nomor HP) orang lain. Hanya admin dan apoteker.
drop policy profiles_select on profiles;
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or app_role() in ('admin', 'pharmacist'));

-- #2 Admin membuat profil atas namanya sendiri, sehingga audit mencatat pelakunya (bukan "Sistem").
create policy profiles_insert on profiles for insert to authenticated
  with check (app_role() = 'admin');

-- #6 TRUNCATE buku besar dan audit juga ditolak.
create trigger stock_movements_no_truncate before truncate on stock_movements
  for each statement execute function forbid_change();
create trigger audit_logs_no_truncate before truncate on audit_logs
  for each statement execute function forbid_change();

-- #8 "Buang kedaluwarsa" hanya untuk batch yang memang sudah lewat tanggalnya (tanggal Asia/Jakarta).
create or replace function adjust_stock(
  p_batch_id uuid, p_delta int, p_reason text, p_note text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid;
  v_batch medicine_batches%rowtype;
begin
  v_actor := assert_role('pharmacist', 'admin');
  if p_reason is null or p_reason not in ('adjustment', 'writeoff_expired') then
    raise exception 'INVALID_REASON';
  end if;
  if p_delta is null or p_delta = 0 or (p_reason = 'writeoff_expired' and p_delta > 0) then
    raise exception 'INVALID_QTY';
  end if;
  if p_note is null or btrim(p_note) = '' then raise exception 'NOTE_REQUIRED'; end if;

  select * into v_batch from medicine_batches mb where mb.id = p_batch_id for update;
  if not found then raise exception 'BATCH_NOT_FOUND'; end if;
  if p_reason = 'writeoff_expired'
     and v_batch.expiry_date >= (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'BATCH_NOT_EXPIRED';
  end if;
  if v_batch.stock_qty + p_delta < v_batch.reserved_qty then raise exception 'BELOW_RESERVED'; end if;

  update medicine_batches set stock_qty = stock_qty + p_delta where id = v_batch.id;
  insert into stock_movements (batch_id, medicine_id, delta, reason, note, actor_id)
  values (v_batch.id, v_batch.medicine_id, p_delta, p_reason, btrim(p_note), v_actor);
end $$;

-- #9 Invarian satuan dijaga di database. Tabel obat dan satuan tidak lagi bisa ditulis langsung dari klien;
-- semua penulisan lewat fungsi di bawah (yang memeriksa peran sendiri dan tetap mencatat audit atas nama pemanggil).
create or replace function save_medicine(
  p_id uuid, p_sku text, p_name text, p_ingredient text, p_classification text,
  p_base_unit text, p_description text, p_units jsonb
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_default_name text;
  u jsonb;
begin
  if coalesce(app_role(), '') not in ('admin', 'pharmacist') then
    raise exception 'FORBIDDEN';
  end if;
  if jsonb_typeof(p_units) is distinct from 'array' or jsonb_array_length(p_units) = 0 then
    raise exception 'UNITS_REQUIRED';
  end if;
  if (select count(*) from jsonb_array_elements(p_units) e where (e ->> 'is_default')::boolean) <> 1 then
    raise exception 'DEFAULT_UNIT_REQUIRED';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(p_units) e
     where lower(e ->> 'unit_name') = lower(p_base_unit) and (e ->> 'factor_to_base')::int = 1
  ) then
    raise exception 'BASE_UNIT_REQUIRED';
  end if;
  select e ->> 'unit_name' into v_default_name
    from jsonb_array_elements(p_units) e where (e ->> 'is_default')::boolean;

  if p_id is null then
    insert into medicines (sku_code, name, active_ingredient, classification, base_unit, description)
    values (p_sku, p_name, p_ingredient, p_classification, p_base_unit, p_description)
    returning id into v_id;
  else
    if exists (select 1 from medicine_batches mb where mb.medicine_id = p_id) then
      if (select m.base_unit from medicines m where m.id = p_id) is distinct from p_base_unit then
        raise exception 'BASE_UNIT_LOCKED';
      end if;
      if exists (
        select 1 from jsonb_array_elements(p_units) e
          join medicine_units mu on mu.medicine_id = p_id and mu.unit_name = e ->> 'unit_name'
         where mu.factor_to_base <> (e ->> 'factor_to_base')::int
      ) then
        raise exception 'UNIT_FACTOR_LOCKED';
      end if;
    end if;
    update medicines
       set sku_code = p_sku, name = p_name, active_ingredient = p_ingredient,
           classification = p_classification, base_unit = p_base_unit, description = p_description
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'MEDICINE_NOT_FOUND'; end if;
  end if;

  update medicine_units set is_default = false
   where medicine_id = v_id and is_default and unit_name <> v_default_name;

  for u in select * from jsonb_array_elements(p_units) loop
    insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
    values (v_id, u ->> 'unit_name', (u ->> 'factor_to_base')::int, (u ->> 'price')::numeric,
            (u ->> 'is_default')::boolean)
    on conflict on constraint unit_name_unique do update
      set factor_to_base = excluded.factor_to_base, price = excluded.price, is_default = excluded.is_default;
  end loop;

  return v_id;
end $$;

create or replace function set_medicine_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(app_role(), '') not in ('admin', 'pharmacist') then
    raise exception 'FORBIDDEN';
  end if;
  update medicines set is_active = p_active where id = p_id;
  if not found then raise exception 'MEDICINE_NOT_FOUND'; end if;
end $$;

revoke all on function save_medicine(uuid, text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function save_medicine(uuid, text, text, text, text, text, text, jsonb) to authenticated;
revoke all on function set_medicine_active(uuid, boolean) from public, anon;
grant execute on function set_medicine_active(uuid, boolean) to authenticated;

revoke insert, update, delete on medicines, medicine_units from authenticated;
drop policy medicines_insert on medicines;
drop policy medicines_update on medicines;
drop policy medicine_units_insert on medicine_units;
drop policy medicine_units_update on medicine_units;
