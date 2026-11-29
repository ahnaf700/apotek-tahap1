begin;

create function t.pu(n int) returns uuid language sql immutable as
  $$ select ('cccccccc-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.pm(n int) returns uuid language sql immutable as
  $$ select ('dddddddd-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.ptoday() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Jakarta')::date $$;

insert into auth.users (id, email)
select t.pu(n), 'purchase' || n || '@x.invalid' from generate_series(1, 4) n;
insert into profiles (id, name, phone_number, role) values
  (t.pu(1), 'Admin pembelian', '+628110001001', 'admin'),
  (t.pu(2), 'Apoteker pembelian', '+628110001002', 'pharmacist'),
  (t.pu(3), 'Kasir pembelian', '+628110001003', 'cashier'),
  (t.pu(4), 'Pasien pembelian', '+628110001004', 'patient');
insert into medicines (id, name, classification, base_unit) values
  (t.pm(1), 'Parasetamol pembelian', 'free', 'tablet'),
  (t.pm(2), 'Amoksisilin pembelian', 'hard', 'kapsul');
insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default) values
  (t.pm(1), 'tablet', 1, 100, true), (t.pm(1), 'strip', 10, 900, false),
  (t.pm(2), 'kapsul', 1, 500, true);

select t.login(t.pu(2));
select t.eq(save_supplier(null, 'PT Sehat Sentosa', '08123456789', 'Jakarta', 'Utama') is not null,
  true, 'pemasok dapat dibuat oleh apoteker');
select t.logout();

select t.login(t.pu(2));
select t.throws($$select receive_purchase(gen_random_uuid(), 'INV-TIDAK-ADA', t.ptoday(), null, '[]'::jsonb)$$,
  'SUPPLIER_NOT_FOUND', 'pemasok yang tidak ada ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-KOSONG', t.ptoday(), null, '[]'::jsonb)$$,
  'ITEMS_REQUIRED', 'faktur tanpa item ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-QTY-0', t.ptoday(), null,
  jsonb_build_array(jsonb_build_object('medicine_id',t.pm(1),'batch_number','Q0','expiry_date',t.ptoday()+60,'qty_base',0,'cost_per_base',1)))$$,
  'INVALID_QTY', 'jumlah nol ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-QTY-NEG', t.ptoday(), null,
  jsonb_build_array(jsonb_build_object('medicine_id',t.pm(1),'batch_number','QN','expiry_date',t.ptoday()+60,'qty_base',-2,'cost_per_base',1)))$$,
  'INVALID_QTY', 'jumlah negatif ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-COST', t.ptoday(), null,
  jsonb_build_array(jsonb_build_object('medicine_id',t.pm(1),'batch_number','COST','expiry_date',t.ptoday()+60,'qty_base',2,'cost_per_base',-1)))$$,
  'INVALID_COST', 'harga beli negatif ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-DATE', null, null,
  jsonb_build_array(jsonb_build_object('medicine_id',t.pm(1),'batch_number','DATE','expiry_date',t.ptoday()+60,'qty_base',2,'cost_per_base',1)))$$,
  'INVALID_DATE', 'tanggal penerimaan tidak sah ditolak');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'INV-ATOM', t.ptoday(), null,
  jsonb_build_array(
    jsonb_build_object('medicine_id',t.pm(1),'batch_number','ATOM-A','expiry_date',t.ptoday()+60,'qty_base',4,'cost_per_base',2),
    jsonb_build_object('medicine_id',t.pm(2),'batch_number','ATOM-B','expiry_date',t.ptoday()+70,'qty_base',5,'cost_per_base',3),
    jsonb_build_object('medicine_id',gen_random_uuid(),'batch_number','ATOM-C','expiry_date',t.ptoday()+80,'qty_base',6,'cost_per_base',4)))$$,
  'MEDICINE_NOT_FOUND', 'item ketiga tidak sah menggagalkan satu faktur penuh');
select t.eq((select count(*) from purchase_receipts)::int, 0, 'kegagalan atomik tidak meninggalkan faktur');
select t.eq((select count(*) from stock_movements)::int, 0, 'kegagalan atomik tidak meninggalkan pergerakan stok');
select t.eq((select count(*) from medicine_batches)::int, 0, 'kegagalan atomik tidak mengubah batch');

create temp table purchase_id (id uuid);
insert into purchase_id select receive_purchase((select id from suppliers limit 1), 'FAK-001', t.ptoday(), 'Penerimaan rutin',
  jsonb_build_array(
    jsonb_build_object('medicine_id',t.pm(1),'batch_number','P-A','expiry_date',t.ptoday()+60,'qty_base',4,'cost_per_base',2.25),
    jsonb_build_object('medicine_id',t.pm(1),'batch_number','P-B','expiry_date',t.ptoday()+70,'qty_base',5,'cost_per_base',3.5),
    jsonb_build_object('medicine_id',t.pm(2),'batch_number','P-C','expiry_date',t.ptoday()+80,'qty_base',6,'cost_per_base',4)));
select t.logout();
select t.eq((select count(*) from purchase_receipt_items)::int, 3, 'faktur menyimpan tiga item');
select t.eq((select count(*) from stock_movements where reason='receive')::int, 3, 'tiga item memanggil receive_stock');
select t.eq((select count(distinct batch_id) from purchase_receipt_items)::int, 3, 'setiap item menyimpan batch_id');
select t.eq((select count(*) from stock_movements where actor_id=t.pu(2))::int, 3, 'pelaku apoteker tercatat pada buku besar');
select t.eq((select created_by from purchase_receipts where id=(select id from purchase_id)), t.pu(2), 'pelaku penerimaan tercatat pada faktur');
select t.eq((select stock_qty from medicine_batches where medicine_id=t.pm(1) and batch_number='P-A'), 4, 'stok batch pertama bertambah');
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'FAK-001', t.ptoday(), null,
  jsonb_build_array(jsonb_build_object('medicine_id',t.pm(1),'batch_number','DUP','expiry_date',t.ptoday()+90,'qty_base',1,'cost_per_base',1)))$$,
  'DUPLICATE_INVOICE', 'nomor faktur ganda per pemasok ditolak');
select t.eq((select count(*) from purchase_receipts)::int, 1, 'faktur ganda tidak menambah catatan');

select t.login(t.pu(3));
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'KSR', t.ptoday(), null, '[]'::jsonb)$$,
  'FORBIDDEN', 'kasir tidak boleh membuat penerimaan');
select t.throws($$select save_supplier(null, 'Dilarang kasir', null, null, null)$$,
  'FORBIDDEN', 'kasir tidak boleh menyimpan pemasok');
select t.eq((select count(*)::int from purchase_receipts), 0, 'kasir tidak bisa membaca faktur karena RLS');
select t.logout();
select t.login(t.pu(4));
select t.throws($$select receive_purchase((select id from suppliers limit 1), 'PAT', t.ptoday(), null, '[]'::jsonb)$$,
  'FORBIDDEN', 'pasien tidak boleh membuat penerimaan');
select t.logout();
select t.login_anon();
select t.throws($$select receive_purchase(gen_random_uuid(), 'ANON', t.ptoday(), null, '[]'::jsonb)$$,
  'permission denied', 'tamu tidak memiliki hak eksekusi');
select t.logout();

select t.logout();
select t.throws(format('update purchase_receipts set note = %L where id = (select id from purchase_id)', 'ubah'),
  'IMMUTABLE', 'faktur tidak bisa diubah');
select t.throws('delete from purchase_receipts', 'IMMUTABLE', 'faktur tidak bisa dihapus');
select t.throws('truncate purchase_receipts', 'IMMUTABLE', 'faktur tidak bisa di-TRUNCATE');
select t.throws('update purchase_receipt_items set qty_base = qty_base + 1', 'IMMUTABLE', 'item faktur tidak bisa diubah');
select t.throws('delete from purchase_receipt_items', 'IMMUTABLE', 'item faktur tidak bisa dihapus');
select t.logout();
select t.throws('truncate purchase_receipt_items', 'IMMUTABLE', 'item faktur tidak bisa di-TRUNCATE');

select t.login(t.pu(2));
select t.ok((select count(*) from purchase_receipts) = 1, 'apoteker bisa membaca faktur');
select t.logout();
select t.ok(not exists (
  select 1 from medicine_batches b
  where b.stock_qty <> coalesce((select sum(m.delta) from stock_movements m where m.batch_id=b.id),0)),
  'invarian buku besar dan stok tetap berlaku');
select t.ok((select relrowsecurity from pg_class where oid='suppliers'::regclass), 'RLS pemasok aktif');
select t.ok((select relrowsecurity from pg_class where oid='purchase_receipts'::regclass), 'RLS faktur aktif');
select t.ok((select relrowsecurity from pg_class where oid='purchase_receipt_items'::regclass), 'RLS item faktur aktif');

rollback;
