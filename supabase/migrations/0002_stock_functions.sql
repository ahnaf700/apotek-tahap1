-- Tahap 1: semua perubahan stok lewat fungsi ini. Tabel stok tidak ditulis langsung dari aplikasi.
-- Pelaku = auth.uid(). service_role (server tepercaya) diizinkan tanpa pelaku.

-- Pemeriksa peran internal. Dipakai oleh fungsi di bawah (security definer), tidak dipanggil klien.
create or replace function assert_role(variadic allowed text[]) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if auth.role() = 'service_role' then
    return null;
  end if;
  if v_uid is null then
    raise exception 'FORBIDDEN';
  end if;
  select p.role into v_role from profiles p where p.id = v_uid and p.is_active;
  if v_role is null or not (v_role = any (allowed)) then
    raise exception 'FORBIDDEN';
  end if;
  return v_uid;
end $$;

-- Stok masuk. Batch baru dibuat; batch yang sudah ada (obat + nomor batch sama) ditambah.
create or replace function receive_stock(
  p_medicine_id uuid, p_batch_number text, p_expiry_date date, p_qty int, p_cost_price numeric
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid;
  v_batch medicine_batches%rowtype;
  v_number text := btrim(coalesce(p_batch_number, ''));
begin
  v_actor := assert_role('pharmacist', 'admin');
  if p_qty is null or p_qty <= 0 then raise exception 'INVALID_QTY'; end if;
  if v_number = '' then raise exception 'INVALID_BATCH'; end if;
  if p_expiry_date is null then raise exception 'INVALID_EXPIRY'; end if;
  if not exists (select 1 from medicines m where m.id = p_medicine_id) then
    raise exception 'MEDICINE_NOT_FOUND';
  end if;

  insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty, cost_price_per_base)
  values (p_medicine_id, v_number, p_expiry_date, 0, p_cost_price)
  on conflict on constraint batch_unique do nothing;

  select * into v_batch from medicine_batches mb
   where mb.medicine_id = p_medicine_id and mb.batch_number = v_number
   for update;

  if v_batch.expiry_date <> p_expiry_date then raise exception 'EXPIRY_MISMATCH'; end if;

  update medicine_batches
     set stock_qty = stock_qty + p_qty,
         cost_price_per_base = coalesce(p_cost_price, cost_price_per_base)
   where id = v_batch.id;

  insert into stock_movements (batch_id, medicine_id, delta, reason, actor_id)
  values (v_batch.id, p_medicine_id, p_qty, 'receive', v_actor);

  return v_batch.id;
end $$;

-- Koreksi stok manual (selisih, rusak, penghapusan batch kedaluwarsa). Catatan wajib.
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
  if v_batch.stock_qty + p_delta < v_batch.reserved_qty then raise exception 'BELOW_RESERVED'; end if;

  update medicine_batches set stock_qty = stock_qty + p_delta where id = v_batch.id;
  insert into stock_movements (batch_id, medicine_id, delta, reason, note, actor_id)
  values (v_batch.id, v_batch.medicine_id, p_delta, p_reason, btrim(p_note), v_actor);
end $$;

-- Mengurangi stok dengan aturan FEFO: batch yang paling dekat kedaluwarsa dipakai lebih dulu.
-- Batch yang sudah lewat tanggal kedaluwarsa (zona Asia/Jakarta) dan stok yang ditahan dilewati.
-- Semua dalam satu transaksi dengan penguncian baris; gagal berarti tidak ada yang berubah.
create or replace function consume_fefo(
  p_medicine_id uuid, p_qty int, p_reason text, p_ref_type text, p_ref_id uuid
) returns table (batch_id uuid, qty int)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid;
  v_med medicines%rowtype;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_remaining int;
  v_take int;
  b record;
begin
  v_actor := assert_role('cashier', 'pharmacist', 'admin');
  if p_reason is distinct from 'sale' then raise exception 'INVALID_REASON'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'INVALID_QTY'; end if;

  select * into v_med from medicines m where m.id = p_medicine_id;
  if not found or not v_med.is_active then raise exception 'MEDICINE_NOT_SELLABLE'; end if;

  v_remaining := p_qty;
  for b in
    select mb.id, mb.stock_qty, mb.reserved_qty
      from medicine_batches mb
     where mb.medicine_id = p_medicine_id
       and mb.expiry_date >= v_today
       and mb.stock_qty - mb.reserved_qty > 0
     order by mb.expiry_date, mb.created_at, mb.id
       for update
  loop
    v_take := least(v_remaining, b.stock_qty - b.reserved_qty);
    update medicine_batches set stock_qty = stock_qty - v_take where id = b.id;
    insert into stock_movements (batch_id, medicine_id, delta, reason, ref_type, ref_id, actor_id)
    values (b.id, p_medicine_id, -v_take, 'sale', p_ref_type, p_ref_id, v_actor);

    batch_id := b.id;
    qty := v_take;
    return next;

    v_remaining := v_remaining - v_take;
    exit when v_remaining = 0;
  end loop;

  if v_remaining > 0 then raise exception 'INSUFFICIENT_STOCK'; end if;
end $$;

revoke all on function assert_role(variadic text[]) from public, anon, authenticated;
revoke all on function receive_stock(uuid, text, date, int, numeric) from public, anon;
revoke all on function adjust_stock(uuid, int, text, text) from public, anon;
revoke all on function consume_fefo(uuid, int, text, text, uuid) from public, anon;
grant execute on function receive_stock(uuid, text, date, int, numeric) to authenticated, service_role;
grant execute on function adjust_stock(uuid, int, text, text) to authenticated, service_role;
grant execute on function consume_fefo(uuid, int, text, text, uuid) to authenticated, service_role;

-- Peringatan kedaluwarsa. SECURITY INVOKER: RLS berlaku, jadi hanya staf yang melihat hasilnya.
-- Hanya batch yang masih punya stok; tanggal dihitung zona Asia/Jakarta.
create or replace function batches_expiring(p_days int)
returns table (batch_id uuid, medicine_id uuid, medicine_name text, batch_number text,
               expiry_date date, days_left int, stock_qty int)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_days is null or p_days < 0 then raise exception 'INVALID_DAYS'; end if;
  return query
    select mb.id, mb.medicine_id, m.name::text, mb.batch_number::text, mb.expiry_date,
           (mb.expiry_date - v_today)::int, mb.stock_qty
      from medicine_batches mb
      join medicines m on m.id = mb.medicine_id
     where mb.stock_qty > 0
       and mb.expiry_date >= v_today
       and mb.expiry_date <= v_today + p_days
     order by mb.expiry_date, m.name;
end $$;

create or replace function batches_expired()
returns table (batch_id uuid, medicine_id uuid, medicine_name text, batch_number text,
               expiry_date date, days_left int, stock_qty int)
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  return query
    select mb.id, mb.medicine_id, m.name::text, mb.batch_number::text, mb.expiry_date,
           (mb.expiry_date - v_today)::int, mb.stock_qty
      from medicine_batches mb
      join medicines m on m.id = mb.medicine_id
     where mb.stock_qty > 0
       and mb.expiry_date < v_today
     order by mb.expiry_date, m.name;
end $$;

revoke all on function batches_expiring(int) from public, anon;
revoke all on function batches_expired() from public, anon;
grant execute on function batches_expiring(int) to authenticated, service_role;
grant execute on function batches_expired() to authenticated, service_role;
