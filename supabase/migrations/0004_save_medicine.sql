-- Menyimpan obat beserta satuannya dalam satu transaksi (SECURITY INVOKER: RLS dan audit tetap berlaku
-- atas nama pemanggil). Satuan tidak dihapus di Tahap 1; daftar yang dikirim ditambahkan/diperbarui.
create or replace function save_medicine(
  p_id uuid, p_sku text, p_name text, p_ingredient text, p_classification text,
  p_base_unit text, p_description text, p_units jsonb
) returns uuid
language plpgsql security invoker set search_path = public, pg_temp as $$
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
  select e ->> 'unit_name' into v_default_name
    from jsonb_array_elements(p_units) e where (e ->> 'is_default')::boolean;

  if p_id is null then
    insert into medicines (sku_code, name, active_ingredient, classification, base_unit, description)
    values (p_sku, p_name, p_ingredient, p_classification, p_base_unit, p_description)
    returning id into v_id;
  else
    if exists (select 1 from medicine_batches mb where mb.medicine_id = p_id)
       and (select m.base_unit from medicines m where m.id = p_id) is distinct from p_base_unit then
      raise exception 'BASE_UNIT_LOCKED';
    end if;
    update medicines
       set sku_code = p_sku, name = p_name, active_ingredient = p_ingredient,
           classification = p_classification, base_unit = p_base_unit, description = p_description
     where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'MEDICINE_NOT_FOUND'; end if;
  end if;

  -- Lepas default lama lebih dulu agar indeks unik "satu default" tidak bentrok.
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

revoke all on function save_medicine(uuid, text, text, text, text, text, text, jsonb) from public, anon;
grant execute on function save_medicine(uuid, text, text, text, text, text, text, jsonb) to authenticated;
