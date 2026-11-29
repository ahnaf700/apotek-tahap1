-- Tahap 2: pemasok dan penerimaan barang per faktur.

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  note text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint supplier_name_nonempty check (length(btrim(name)) > 0)
);
create unique index suppliers_name_ci_unique on suppliers (lower(name));

create table purchase_receipts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id),
  invoice_number text not null,
  received_on date not null,
  note text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  constraint purchase_invoice_nonempty check (length(btrim(invoice_number)) > 0),
  constraint purchase_invoice_supplier_unique unique (supplier_id, invoice_number)
);
create index purchase_receipts_recent_idx on purchase_receipts (created_at desc);

create table purchase_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references purchase_receipts(id),
  medicine_id uuid not null references medicines(id),
  batch_id uuid not null references medicine_batches(id),
  batch_number text not null,
  expiry_date date not null,
  qty_base int not null,
  cost_per_base numeric(12,4) not null,
  constraint purchase_item_qty_positive check (qty_base > 0),
  constraint purchase_item_cost_nonnegative check (cost_per_base >= 0),
  constraint purchase_item_qty_limit check (qty_base <= 2000000000)
);
create index purchase_receipt_items_receipt_idx on purchase_receipt_items (receipt_id);

alter table suppliers enable row level security;
alter table purchase_receipts enable row level security;
alter table purchase_receipt_items enable row level security;

create policy suppliers_select on suppliers for select to authenticated
  using (app_role() in ('admin', 'pharmacist'));
create policy purchase_receipts_select on purchase_receipts for select to authenticated
  using (app_role() in ('admin', 'pharmacist'));
create policy purchase_receipt_items_select on purchase_receipt_items for select to authenticated
  using (app_role() in ('admin', 'pharmacist'));

revoke all on suppliers, purchase_receipts, purchase_receipt_items from anon;
revoke insert, update, delete, truncate, references, trigger on suppliers, purchase_receipts, purchase_receipt_items from authenticated;
grant select on suppliers, purchase_receipts, purchase_receipt_items to authenticated, service_role;

create trigger suppliers_no_truncate before truncate on suppliers
  for each statement execute function forbid_change();
create trigger purchase_receipts_immutable before update or delete on purchase_receipts
  for each row execute function forbid_change();
create trigger purchase_receipts_no_truncate before truncate on purchase_receipts
  for each statement execute function forbid_change();
create trigger purchase_receipt_items_immutable before update or delete on purchase_receipt_items
  for each row execute function forbid_change();
create trigger purchase_receipt_items_no_truncate before truncate on purchase_receipt_items
  for each statement execute function forbid_change();

create or replace function save_supplier(
  p_id uuid, p_name text, p_phone text, p_address text, p_note text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if coalesce(app_role(), '') not in ('admin', 'pharmacist') and auth.role() <> 'service_role' then
    raise exception 'FORBIDDEN';
  end if;
  if v_name = '' then raise exception 'INVALID_SUPPLIER'; end if;
  if p_id is null then
    insert into suppliers (name, phone, address, note)
    values (v_name, nullif(btrim(p_phone), ''), nullif(btrim(p_address), ''), nullif(btrim(p_note), ''))
    returning id into v_id;
  else
    update suppliers set name = v_name, phone = nullif(btrim(p_phone), ''),
      address = nullif(btrim(p_address), ''), note = nullif(btrim(p_note), '')
      where id = p_id returning id into v_id;
    if v_id is null then raise exception 'SUPPLIER_NOT_FOUND'; end if;
  end if;
  return v_id;
end $$;

create or replace function set_supplier_active(p_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(app_role(), '') not in ('admin', 'pharmacist') and auth.role() <> 'service_role' then
    raise exception 'FORBIDDEN';
  end if;
  update suppliers set is_active = p_active where id = p_id;
  if not found then raise exception 'SUPPLIER_NOT_FOUND'; end if;
end $$;

create or replace function receive_purchase(
  p_supplier_id uuid, p_invoice text, p_received_on date, p_note text, p_items jsonb
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_receipt_id uuid;
  v_item jsonb;
  v_medicine_id uuid;
  v_batch_number text;
  v_expiry_date date;
  v_qty numeric;
  v_cost numeric;
  v_batch_id uuid;
  v_invoice text := btrim(coalesce(p_invoice, ''));
begin
  if coalesce(app_role(), '') not in ('admin', 'pharmacist') and auth.role() <> 'service_role' then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (select 1 from suppliers s where s.id = p_supplier_id and s.is_active) then
    raise exception 'SUPPLIER_NOT_FOUND';
  end if;
  if v_invoice = '' or p_received_on is null or not isfinite(p_received_on)
     or p_received_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'INVALID_DATE';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'ITEMS_REQUIRED'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'ITEMS_REQUIRED'; end if;
  if exists (select 1 from purchase_receipts r where r.supplier_id = p_supplier_id and r.invoice_number = v_invoice) then
    raise exception 'DUPLICATE_INVOICE';
  end if;

  begin
    insert into purchase_receipts (supplier_id, invoice_number, received_on, note, created_by)
    values (p_supplier_id, v_invoice, p_received_on, nullif(btrim(p_note), ''), v_actor)
    returning id into v_receipt_id;
  exception when unique_violation then
    raise exception 'DUPLICATE_INVOICE';
  end;

  for v_item in select value from jsonb_array_elements(p_items) loop
    begin
      v_medicine_id := nullif(v_item ->> 'medicine_id', '')::uuid;
      v_batch_number := btrim(coalesce(v_item ->> 'batch_number', ''));
      v_expiry_date := (v_item ->> 'expiry_date')::date;
      v_qty := (v_item ->> 'qty_base')::numeric;
      v_cost := (v_item ->> 'cost_per_base')::numeric;
    exception when others then
      raise exception 'INVALID_DATE';
    end;
    if v_batch_number = '' or v_expiry_date is null or not isfinite(v_expiry_date)
       or v_expiry_date < (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'INVALID_DATE';
    end if;
    if v_qty is null or v_qty <= 0 or trunc(v_qty) <> v_qty or v_qty > 2000000000 then
      raise exception 'INVALID_QTY';
    end if;
    if v_cost is null or v_cost < 0 or v_cost > 99999999 then
      raise exception 'INVALID_COST';
    end if;

    v_batch_id := receive_stock(v_medicine_id, v_batch_number, v_expiry_date, v_qty::int, v_cost);
    insert into purchase_receipt_items
      (receipt_id, medicine_id, batch_id, batch_number, expiry_date, qty_base, cost_per_base)
    values (v_receipt_id, v_medicine_id, v_batch_id, v_batch_number, v_expiry_date, v_qty::int, v_cost);
  end loop;
  return v_receipt_id;
end $$;

revoke all on function save_supplier(uuid, text, text, text, text) from public, anon;
revoke all on function set_supplier_active(uuid, boolean) from public, anon;
revoke all on function receive_purchase(uuid, text, date, text, jsonb) from public, anon;
grant execute on function save_supplier(uuid, text, text, text, text) to authenticated, service_role;
grant execute on function set_supplier_active(uuid, boolean) to authenticated, service_role;
grant execute on function receive_purchase(uuid, text, date, text, jsonb) to authenticated, service_role;
