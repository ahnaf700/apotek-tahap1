begin;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'a@x.invalid');
insert into profiles (id, name, phone_number, role)
  values ('00000000-0000-0000-0000-0000000000a1', 'Admin Uji', '+6281234567890', 'admin');

-- Kontrol positif: data valid berhasil masuk, sehingga galat di bawah bukan karena fixture rusak.
insert into medicines (id, sku_code, name, classification, base_unit)
  values ('00000000-0000-0000-0000-0000000000b1', 'SKU-1', 'Paracetamol 500 mg', 'free', 'tablet');
insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values ('00000000-0000-0000-0000-0000000000b1', 'tablet', 1, 1000, true),
         ('00000000-0000-0000-0000-0000000000b1', 'strip', 10, 9000, false);
insert into medicine_batches (id, medicine_id, batch_number, expiry_date, stock_qty, reserved_qty)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 'B1', '2027-12-31', 10, 2);
select t.ok((select count(*) from medicine_batches) = 1, 'data valid bisa disimpan');

select t.throws($$insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty)
  values ('00000000-0000-0000-0000-0000000000b1', 'B2', '2027-12-31', -1)$$,
  'check constraint', 'stok negatif ditolak');
select t.throws($$insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty, reserved_qty)
  values ('00000000-0000-0000-0000-0000000000b1', 'B3', '2027-12-31', 5, 6)$$,
  'reserved_within_stock', 'stok ditahan melebihi stok ditolak');
select t.throws($$insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty, reserved_qty)
  values ('00000000-0000-0000-0000-0000000000b1', 'B4', '2027-12-31', 5, -1)$$,
  'reserved_nonneg', 'stok ditahan negatif ditolak');
select t.throws($$insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values ('00000000-0000-0000-0000-0000000000b1', 'box', 0, 1, false)$$,
  'factor_positive', 'faktor konversi 0 ditolak');
select t.throws($$insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values ('00000000-0000-0000-0000-0000000000b1', 'box', 100, -5, false)$$,
  'price_nonneg', 'harga negatif ditolak');
select t.throws($$insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values ('00000000-0000-0000-0000-0000000000b1', 'botol', 50, 1, true)$$,
  'one_default_unit', 'dua satuan default pada satu obat ditolak');
select t.throws($$insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values ('00000000-0000-0000-0000-0000000000b1', 'strip', 10, 1, false)$$,
  'unit_name_unique', 'nama satuan ganda pada satu obat ditolak');
select t.throws($$insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty)
  values ('00000000-0000-0000-0000-0000000000b1', 'B1', '2028-01-01', 1)$$,
  'batch_unique', 'nomor batch ganda pada obat yang sama ditolak');
select t.throws($$insert into profiles (id, name, phone_number, role)
  values (gen_random_uuid(), 'X', '+6281111111111', 'owner')$$,
  'role_valid', 'peran di luar daftar ditolak');
select t.throws($$insert into medicines (name, classification, base_unit) values ('Y', 'ajaib', 'tablet')$$,
  'classification_valid', 'klasifikasi di luar daftar ditolak');
select t.throws($$insert into medicines (sku_code, name, classification, base_unit)
  values ('SKU-1', 'Z', 'free', 'tablet')$$,
  'medicines_sku_code_key', 'SKU ganda ditolak');
select t.throws($$insert into stock_movements (batch_id, medicine_id, delta, reason)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 0, 'receive')$$,
  'delta_nonzero', 'pergerakan stok bernilai 0 ditolak');
select t.throws($$insert into stock_movements (batch_id, medicine_id, delta, reason)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 1, 'hilang')$$,
  'reason_valid', 'alasan pergerakan di luar daftar ditolak');

rollback;
