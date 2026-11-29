begin;

create function t.u(n int) returns uuid language sql immutable as
  $$ select ('aaaaaaaa-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.m(n int) returns uuid language sql immutable as
  $$ select ('bbbbbbbb-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.today() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Jakarta')::date $$;
create function t.bid(med uuid, bn text) returns uuid language sql stable security definer as
  $$ select id from medicine_batches where medicine_id = med and batch_number = bn $$;
create function t.stock(med uuid, bn text) returns int language sql stable security definer as
  $$ select stock_qty from medicine_batches where medicine_id = med and batch_number = bn $$;
grant execute on all functions in schema t to public;

create temp table r (batch_id uuid, qty int);
grant all on r to public;

insert into auth.users (id, email) select t.u(n), 'u' || n || '@x.invalid' from generate_series(1, 6) n;
insert into profiles (id, name, phone_number, role, is_active) values
  (t.u(1), 'Admin', '+628110000001', 'admin', true),
  (t.u(2), 'Apoteker', '+628110000002', 'pharmacist', true),
  (t.u(3), 'Kasir', '+628110000003', 'cashier', true),
  (t.u(4), 'Pasien', '+628110000004', 'patient', true),
  (t.u(5), 'Apoteker Nonaktif', '+628110000005', 'pharmacist', false);
-- t.u(6) sengaja tanpa profil.

insert into medicines (id, name, classification, base_unit, is_active) values
  (t.m(1), 'FEFO', 'free', 'tablet', true),
  (t.m(2), 'Kurang', 'free', 'tablet', true),
  (t.m(3), 'Kedaluwarsa', 'free', 'tablet', true),
  (t.m(4), 'Hari ini', 'free', 'tablet', true),
  (t.m(5), 'Ditahan', 'free', 'tablet', true),
  (t.m(6), 'Nonaktif', 'free', 'tablet', false),
  (t.m(7), 'Tanpa batch', 'free', 'tablet', true),
  (t.m(8), 'Seri', 'free', 'tablet', true),
  (t.m(9), 'Koreksi', 'free', 'tablet', true),
  (t.m(10), 'Peran', 'free', 'tablet', true);

-- Fixture lewat receive_stock supaya buku besar stok selalu lengkap.
select t.login_service();
select receive_stock(t.m(1), 'A', t.today() + 30, 10, 100);
select receive_stock(t.m(1), 'B', t.today() + 90, 10, 100);
select receive_stock(t.m(2), 'A', t.today() + 30, 10, 100);
select receive_stock(t.m(2), 'B', t.today() + 90, 10, 100);
select receive_stock(t.m(3), 'E', t.today() - 1, 5, 100);
select receive_stock(t.m(3), 'F', t.today() + 10, 5, 100);
select receive_stock(t.m(4), 'H', t.today(), 5, 100);
select receive_stock(t.m(5), 'R', t.today() + 30, 10, 100);
select receive_stock(t.m(6), 'N', t.today() + 30, 5, 100);
select receive_stock(t.m(8), 'X', t.today() + 30, 5, 100);
select receive_stock(t.m(8), 'Y', t.today() + 30, 5, 100);
select receive_stock(t.m(9), 'K', t.today() + 30, 10, 100);
select receive_stock(t.m(10), 'P', t.today() + 30, 50, 100);
select t.logout();
update medicine_batches set reserved_qty = 8 where medicine_id = t.m(5);
update medicine_batches set created_at = created_at - interval '1 hour'
  where medicine_id = t.m(8) and batch_number = 'Y';

----------------------------------------------------------------- kasir: consume_fefo
select t.login(t.u(3));

insert into r select * from consume_fefo(t.m(1), 15, 'sale', null, null);
select t.logout();
select t.eq((select count(*) from r)::int, 2, 'FEFO memakai dua batch untuk 15 unit');
select t.eq((select qty from r where batch_id = t.bid(t.m(1), 'A')), 10, 'batch terdekat kedaluwarsa habis lebih dulu');
select t.eq((select qty from r where batch_id = t.bid(t.m(1), 'B')), 5, 'sisanya diambil dari batch berikutnya');
select t.eq(t.stock(t.m(1), 'A'), 0, 'stok batch A menjadi 0');
select t.eq(t.stock(t.m(1), 'B'), 5, 'stok batch B menjadi 5');
select t.eq((select sum(delta) from stock_movements where medicine_id = t.m(1) and reason = 'sale')::int, -15, 'buku besar mencatat -15');
select t.eq((select actor_id from stock_movements where medicine_id = t.m(1) and reason = 'sale' limit 1), t.u(3), 'pelaku (kasir) tercatat');

select t.login(t.u(3));
select t.throws($$select consume_fefo(t.m(2), 21, 'sale', null, null)$$, 'INSUFFICIENT_STOCK', 'permintaan melebihi stok ditolak');
select t.logout();
select t.eq(t.stock(t.m(2), 'A'), 10, 'galat tidak mengubah stok batch A');
select t.eq(t.stock(t.m(2), 'B'), 10, 'galat tidak mengubah stok batch B');
select t.eq((select count(*) from stock_movements where medicine_id = t.m(2))::int, 2, 'galat tidak menambah buku besar');

select t.login(t.u(3));
select t.throws($$select consume_fefo(t.m(1), 0, 'sale', null, null)$$, 'INVALID_QTY', 'jumlah 0 ditolak');
select t.throws($$select consume_fefo(t.m(1), -3, 'sale', null, null)$$, 'INVALID_QTY', 'jumlah negatif ditolak');
select t.throws($$select consume_fefo(t.m(1), 1, 'receive', null, null)$$, 'INVALID_REASON', 'alasan selain sale ditolak');

select t.throws($$select consume_fefo(t.m(6), 1, 'sale', null, null)$$, 'MEDICINE_NOT_SELLABLE', 'obat nonaktif tidak bisa dijual');
select t.throws($$select consume_fefo(t.m(99), 1, 'sale', null, null)$$, 'MEDICINE_NOT_SELLABLE', 'obat yang tidak ada tidak bisa dijual');
select t.throws($$select consume_fefo(t.m(7), 1, 'sale', null, null)$$, 'INSUFFICIENT_STOCK', 'obat tanpa batch: stok tidak cukup');

delete from r;
insert into r select * from consume_fefo(t.m(3), 3, 'sale', null, null);
select t.logout();
select t.eq((select qty from r where batch_id = t.bid(t.m(3), 'F')), 3, 'batch kedaluwarsa kemarin dilewati, diambil dari F');
select t.eq(t.stock(t.m(3), 'E'), 5, 'stok batch kedaluwarsa tidak disentuh');
select t.login(t.u(3));
select t.throws($$select consume_fefo(t.m(3), 3, 'sale', null, null)$$, 'INSUFFICIENT_STOCK', 'sisa layak jual hanya 2; batch kedaluwarsa tidak dihitung');

delete from r;
insert into r select * from consume_fefo(t.m(4), 2, 'sale', null, null);
select t.logout();
select t.eq(t.stock(t.m(4), 'H'), 3, 'batch yang kedaluwarsa hari ini masih bisa dijual');

select t.login(t.u(3));
select t.throws($$select consume_fefo(t.m(5), 3, 'sale', null, null)$$, 'INSUFFICIENT_STOCK', 'stok yang ditahan tidak bisa dijual');
delete from r;
insert into r select * from consume_fefo(t.m(5), 2, 'sale', null, null);
select t.logout();
select t.eq(t.stock(t.m(5), 'R'), 8, 'menjual yang tersedia (2 dari 10-8) berhasil');
select t.eq((select reserved_qty from medicine_batches where medicine_id = t.m(5)), 8, 'stok yang ditahan tidak berubah');

select t.login(t.u(3));
delete from r;
insert into r select * from consume_fefo(t.m(8), 1, 'sale', null, null);
select t.logout();
select t.eq(t.stock(t.m(8), 'Y'), 4, 'kedaluwarsa sama: batch yang lebih dulu dibuat dipakai lebih dulu');
select t.eq(t.stock(t.m(8), 'X'), 5, 'batch yang lebih baru tidak disentuh');

----------------------------------------------------------------- apoteker: receive_stock, adjust_stock
select t.login(t.u(2));
create temp table rid (id uuid);
grant all on rid to public;
insert into rid select receive_stock(t.m(9), 'NEW', t.today() + 60, 7, 12.5);
select t.logout();
select t.eq(t.stock(t.m(9), 'NEW'), 7, 'batch baru dibuat dengan stok 7');
select t.eq((select id from rid), t.bid(t.m(9), 'NEW'), 'receive_stock mengembalikan id batch');
select t.eq((select cost_price_per_base from medicine_batches where id = t.bid(t.m(9), 'NEW')), 12.5, 'harga beli tersimpan');
select t.eq((select delta from stock_movements where batch_id = t.bid(t.m(9), 'NEW')), 7, 'buku besar mencatat +7');
select t.eq((select actor_id from stock_movements where batch_id = t.bid(t.m(9), 'NEW')), t.u(2), 'pelaku (apoteker) tercatat');

select t.login(t.u(2));
select receive_stock(t.m(9), 'NEW', t.today() + 60, 3, 12.5);
select t.logout();
select t.eq(t.stock(t.m(9), 'NEW'), 10, 'penerimaan kedua pada batch sama menambah stok');
select t.eq((select count(*) from medicine_batches where medicine_id = t.m(9) and batch_number = 'NEW')::int, 1, 'tidak ada batch ganda');

select t.login(t.u(2));
select t.throws($$select receive_stock(t.m(9), 'NEW', t.today() + 61, 3, 12.5)$$, 'EXPIRY_MISMATCH', 'tanggal kedaluwarsa berbeda pada batch sama ditolak');
select t.throws($$select receive_stock(t.m(9), 'ZERO', t.today() + 60, 0, 1)$$, 'INVALID_QTY', 'penerimaan 0 ditolak');
select t.throws($$select receive_stock(t.m(9), 'NEG', t.today() + 60, -1, 1)$$, 'INVALID_QTY', 'penerimaan negatif ditolak');

select adjust_stock(t.bid(t.m(9), 'K'), -3, 'adjustment', 'rusak');
select t.logout();
select t.eq(t.stock(t.m(9), 'K'), 7, 'koreksi -3 mengurangi stok');
select t.eq((select note from stock_movements where batch_id = t.bid(t.m(9), 'K') and reason = 'adjustment'), 'rusak', 'catatan koreksi tersimpan');

select t.login(t.u(2));
select adjust_stock(t.bid(t.m(9), 'K'), 2, 'adjustment', 'ketemu');
select t.logout();
select t.eq(t.stock(t.m(9), 'K'), 9, 'koreksi +2 menambah stok');

select t.login(t.u(2));
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), -1, 'adjustment', '   ')$$, 'NOTE_REQUIRED', 'catatan kosong ditolak');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), -1, 'adjustment', null)$$, 'NOTE_REQUIRED', 'catatan null ditolak');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), 0, 'adjustment', 'x')$$, 'INVALID_QTY', 'koreksi 0 ditolak');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), -1, 'sale', 'x')$$, 'INVALID_REASON', 'alasan koreksi selain adjustment/writeoff_expired ditolak');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), 1, 'writeoff_expired', 'x')$$, 'INVALID_QTY', 'penghapusan kedaluwarsa harus mengurangi stok');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), -999, 'adjustment', 'x')$$, 'BELOW_RESERVED', 'koreksi hingga di bawah 0 ditolak');
select t.throws($$select adjust_stock(t.bid(t.m(5), 'R'), -1, 'adjustment', 'x')$$, 'BELOW_RESERVED', 'koreksi di bawah stok yang ditahan ditolak');
select adjust_stock(t.bid(t.m(5), 'R'), 1, 'adjustment', 'tambah');
select adjust_stock(t.bid(t.m(3), 'E'), -5, 'writeoff_expired', 'dibuang');
select t.throws($$select adjust_stock(t.bid(t.m(9), 'K'), -1, 'writeoff_expired', 'dibuang')$$, 'BATCH_NOT_EXPIRED', 'buang kedaluwarsa pada batch yang belum kedaluwarsa ditolak (#8)');
select t.logout();
select t.eq(t.stock(t.m(5), 'R'), 9, 'koreksi di atas stok yang ditahan berhasil');
select t.eq(t.stock(t.m(3), 'E'), 0, 'batch kedaluwarsa bisa dihapus dari stok');
select t.eq(t.stock(t.m(9), 'K'), 9, 'koreksi yang ditolak tidak mengubah stok');

----------------------------------------------------------------- peran
select t.login(t.u(2));
select consume_fefo(t.m(10), 5, 'sale', null, null);
select t.login(t.u(1));
select consume_fefo(t.m(10), 5, 'sale', null, null);
select t.login_service();
select consume_fefo(t.m(10), 5, 'sale', null, null);
select t.logout();
select t.eq(t.stock(t.m(10), 'P'), 35, 'apoteker, admin, dan service_role boleh menjual');
select t.eq((select count(*) from stock_movements where medicine_id = t.m(10) and reason = 'sale' and actor_id is null)::int, 1, 'service_role tercatat tanpa pelaku');

select t.login(t.u(4));
select t.throws($$select consume_fefo(t.m(10), 1, 'sale', null, null)$$, 'FORBIDDEN', 'pasien tidak boleh menjual');
select t.throws($$select receive_stock(t.m(10), 'Q', t.today() + 5, 1, 1)$$, 'FORBIDDEN', 'pasien tidak boleh menerima stok');
select t.throws($$select adjust_stock(t.bid(t.m(10), 'P'), -1, 'adjustment', 'x')$$, 'FORBIDDEN', 'pasien tidak boleh mengoreksi');
select t.login(t.u(3));
select t.throws($$select receive_stock(t.m(10), 'Q', t.today() + 5, 1, 1)$$, 'FORBIDDEN', 'kasir tidak boleh menerima stok');
select t.throws($$select adjust_stock(t.bid(t.m(10), 'P'), -1, 'adjustment', 'x')$$, 'FORBIDDEN', 'kasir tidak boleh mengoreksi');
select t.login(t.u(5));
select t.throws($$select consume_fefo(t.m(10), 1, 'sale', null, null)$$, 'FORBIDDEN', 'staf nonaktif ditolak');
select t.login(t.u(6));
select t.throws($$select consume_fefo(t.m(10), 1, 'sale', null, null)$$, 'FORBIDDEN', 'pengguna tanpa profil ditolak');
select t.login_anon();
select t.throws($$select consume_fefo(t.m(10), 1, 'sale', null, null)$$, 'permission denied', 'anon tidak punya hak eksekusi');
select t.logout();
select t.eq(t.stock(t.m(10), 'P'), 35, 'panggilan yang ditolak tidak mengubah stok');

----------------------------------------------------------------- invarian
select t.ok(not exists (
  select 1 from medicine_batches b
  where b.stock_qty <> coalesce((select sum(m.delta) from stock_movements m where m.batch_id = b.id), 0)),
  'stok setiap batch sama dengan jumlah pergerakannya (buku besar)');

rollback;
