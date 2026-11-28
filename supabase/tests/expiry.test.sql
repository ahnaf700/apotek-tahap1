begin;

create function t.u(n int) returns uuid language sql immutable as
  $$ select ('aaaaaaaa-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.m(n int) returns uuid language sql immutable as
  $$ select ('bbbbbbbb-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.today() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Jakarta')::date $$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) select t.u(n), 'u' || n || '@x.invalid' from generate_series(1, 3) n;
insert into profiles (id, name, phone_number, role) values
  (t.u(1), 'Apoteker', '+628110000001', 'pharmacist'),
  (t.u(2), 'Kasir', '+628110000002', 'cashier'),
  (t.u(3), 'Pasien', '+628110000003', 'patient');
insert into medicines (id, name, classification, base_unit) values
  (t.m(1), 'Obat A', 'free', 'tablet'), (t.m(2), 'Obat B', 'free', 'tablet');

select t.login_service();
select receive_stock(t.m(1), 'HARI-INI', t.today(), 5, 1);
select receive_stock(t.m(1), 'KEMARIN', t.today() - 1, 4, 1);
select receive_stock(t.m(1), 'H30', t.today() + 30, 3, 1);
select receive_stock(t.m(1), 'H31', t.today() + 31, 2, 1);
select receive_stock(t.m(2), 'H60', t.today() + 60, 6, 1);
select receive_stock(t.m(2), 'H91', t.today() + 91, 7, 1);
select receive_stock(t.m(2), 'HABIS', t.today() + 10, 1, 1);
select receive_stock(t.m(2), 'KOSONG-LAMA', t.today() - 5, 2, 1);
select adjust_stock((select id from medicine_batches where batch_number = 'HABIS'), -1, 'adjustment', 'habis');
select adjust_stock((select id from medicine_batches where batch_number = 'KOSONG-LAMA'), -2, 'writeoff_expired', 'dibuang');
select t.logout();

create temp table e (batch_number text, days_left int, stock_qty int, medicine_name text);
grant all on e to public;

select t.login(t.u(1));
insert into e select batch_number, days_left, stock_qty, medicine_name from batches_expiring(30);
select t.logout();
select t.ok(exists (select 1 from e where batch_number = 'HARI-INI' and days_left = 0 and stock_qty = 5), 'batch yang kedaluwarsa hari ini masuk daftar 30 hari dengan sisa 0 hari');
select t.ok(exists (select 1 from e where batch_number = 'H30' and days_left = 30), 'batch hari ke-30 masuk daftar 30 hari');
select t.ok(not exists (select 1 from e where batch_number = 'H31'), 'batch hari ke-31 tidak masuk daftar 30 hari');
select t.ok(not exists (select 1 from e where batch_number = 'KEMARIN'), 'batch kemarin bukan "akan kedaluwarsa"');
select t.ok(not exists (select 1 from e where batch_number = 'HABIS'), 'batch dengan stok 0 tidak muncul');
select t.eq((select medicine_name from e where batch_number = 'H30'), 'Obat A', 'nama obat ikut ditampilkan');

delete from e;
select t.login(t.u(1));
insert into e select batch_number, days_left, stock_qty, medicine_name from batches_expiring(60);
select t.logout();
select t.ok(exists (select 1 from e where batch_number = 'H31'), 'batch hari ke-31 muncul di daftar 60 hari');
select t.ok(exists (select 1 from e where batch_number = 'H60'), 'batch hari ke-60 muncul di daftar 60 hari');
select t.ok(not exists (select 1 from e where batch_number = 'H91'), 'batch hari ke-91 tidak muncul di daftar 60 hari');

delete from e;
select t.login(t.u(1));
insert into e select batch_number, days_left, stock_qty, medicine_name from batches_expiring(90);
select t.logout();
select t.ok(not exists (select 1 from e where batch_number = 'H91'), 'batch hari ke-91 tidak muncul di daftar 90 hari');
select t.eq((select array_agg(batch_number order by days_left, batch_number) from e), array['HARI-INI', 'H30', 'H31', 'H60'], 'daftar terurut dari yang paling dekat kedaluwarsa');

delete from e;
select t.login(t.u(1));
insert into e select batch_number, days_left, stock_qty, medicine_name from batches_expired();
select t.logout();
select t.eq((select array_agg(batch_number) from e), array['KEMARIN'], 'sudah kedaluwarsa: hanya batch kemarin yang masih bersisa stok');
select t.eq((select days_left from e), -1, 'sisa hari negatif untuk batch yang sudah lewat');

select t.login(t.u(1));
select t.throws('select * from batches_expiring(-1)', 'INVALID_DAYS', 'jumlah hari negatif ditolak');
select t.throws('select * from batches_expiring(null)', 'INVALID_DAYS', 'jumlah hari kosong ditolak');
select t.login(t.u(2));
select t.ok((select count(*) from batches_expiring(90)) = 4, 'kasir bisa melihat daftar');
select t.login(t.u(3));
select t.ok((select count(*) from batches_expiring(90)) = 0, 'pasien tidak melihat apa pun');
select t.ok((select count(*) from batches_expired()) = 0, 'pasien tidak melihat daftar kedaluwarsa');
select t.login_anon();
select t.throws('select * from batches_expiring(30)', 'permission denied', 'tamu tidak punya hak eksekusi');
select t.logout();

rollback;
