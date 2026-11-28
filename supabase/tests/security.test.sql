begin;

create function t.u(n int) returns uuid language sql immutable as
  $$ select ('aaaaaaaa-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.m(n int) returns uuid language sql immutable as
  $$ select ('bbbbbbbb-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) select t.u(n), 'u' || n || '@x.invalid' from generate_series(1, 6) n;
insert into profiles (id, name, phone_number, role, is_active) values
  (t.u(1), 'Admin', '+628110000001', 'admin', true),
  (t.u(2), 'Apoteker', '+628110000002', 'pharmacist', true),
  (t.u(3), 'Kasir', '+628110000003', 'cashier', true),
  (t.u(4), 'Pasien', '+628110000004', 'patient', true),
  (t.u(5), 'Apoteker Nonaktif', '+628110000005', 'pharmacist', false);
-- t.u(6) sengaja tanpa profil.

insert into medicines (id, name, classification, base_unit) values (t.m(1), 'Obat Uji', 'free', 'tablet');
insert into medicine_units (medicine_id, unit_name, factor_to_base, price, is_default)
  values (t.m(1), 'tablet', 1, 1000, true), (t.m(1), 'strip', 10, 9000, false);
select t.login_service();
select receive_stock(t.m(1), 'A', current_date + 30, 10, 100);
select t.logout();

----------------------------------------------------------------- RLS aktif di semua tabel
select t.ok(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'semua tabel public memakai RLS');

----------------------------------------------------------------- app_role()
select t.login(t.u(2));
select t.eq(app_role(), 'pharmacist', 'app_role: apoteker');
select t.login(t.u(5));
select t.ok(app_role() is null, 'app_role: staf nonaktif tidak punya peran');
select t.login(t.u(6));
select t.ok(app_role() is null, 'app_role: pengguna tanpa profil tidak punya peran');
select t.logout();

----------------------------------------------------------------- anon: tidak ada akses sama sekali
select t.login_anon();
select t.throws('select * from profiles', 'permission denied', 'anon tidak bisa membaca profiles');
select t.throws('select * from medicines', 'permission denied', 'anon tidak bisa membaca medicines');
select t.throws('select * from medicine_units', 'permission denied', 'anon tidak bisa membaca medicine_units');
select t.throws('select * from medicine_batches', 'permission denied', 'anon tidak bisa membaca medicine_batches');
select t.throws('select * from stock_movements', 'permission denied', 'anon tidak bisa membaca stock_movements');
select t.throws('select * from audit_logs', 'permission denied', 'anon tidak bisa membaca audit_logs');
select t.logout();

----------------------------------------------------------------- pasien
select t.login(t.u(4));
select t.eq((select count(*) from medicine_batches)::int, 0, 'pasien tidak melihat batch');
select t.eq((select count(*) from stock_movements)::int, 0, 'pasien tidak melihat pergerakan stok');
select t.eq((select count(*) from medicines)::int, 0, 'pasien tidak membaca tabel medicines langsung');
select t.eq((select count(*) from profiles)::int, 1, 'pasien hanya melihat profilnya sendiri');
update profiles set role = 'admin' where id = t.u(4);
select t.logout();
select t.eq((select role from profiles where id = t.u(4)), 'patient', 'pasien tidak bisa menaikkan perannya sendiri');

----------------------------------------------------------------- kasir
select t.login(t.u(3));
select t.eq((select count(*) from medicines)::int, 1, 'kasir bisa membaca medicines');
select t.eq((select count(*) from medicine_batches)::int, 1, 'kasir bisa membaca batch');
select t.eq((select count(*) from profiles)::int, 5, 'staf bisa membaca semua profil');
select t.throws($$insert into medicines (name, classification, base_unit) values ('Gelap', 'free', 'tablet')$$,
  'row-level security', 'kasir tidak bisa menambah obat');
select t.throws($$insert into medicine_batches (medicine_id, batch_number, expiry_date, stock_qty)
  values (t.m(1), 'Z', current_date + 5, 99)$$, 'permission denied', 'kasir tidak bisa menulis batch langsung');
select t.throws($$insert into stock_movements (batch_id, medicine_id, delta, reason)
  select id, medicine_id, 5, 'receive' from medicine_batches limit 1$$, 'permission denied', 'kasir tidak bisa menulis buku besar langsung');
select t.eq((select count(*) from audit_logs)::int, 0, 'kasir tidak membaca audit');
select t.logout();

----------------------------------------------------------------- apoteker
select t.login(t.u(2));
update medicine_units set price = 1500 where medicine_id = t.m(1) and unit_name = 'strip';
insert into medicines (id, name, classification, base_unit) values (t.m(2), 'Obat Baru', 'free', 'botol');
update profiles set role = 'admin' where id = t.u(2);
select t.eq((select count(*) from audit_logs)::int, 0, 'apoteker tidak membaca audit');
select t.logout();
select t.eq((select price from medicine_units where medicine_id = t.m(1) and unit_name = 'strip'), 1500.00, 'apoteker bisa mengubah harga');
select t.eq((select role from profiles where id = t.u(2)), 'pharmacist', 'apoteker tidak bisa mengubah peran (dirinya sendiri)');

----------------------------------------------------------------- admin
select t.login(t.u(1));
update profiles set role = 'pharmacist' where id = t.u(3);
select t.logout();
select t.eq((select role from profiles where id = t.u(3)), 'pharmacist', 'admin bisa mengubah peran');

----------------------------------------------------------------- audit
select t.eq((select count(*) from audit_logs where entity_type = 'medicine_units' and action = 'UPDATE'
   and entity_id = (select id from medicine_units where medicine_id = t.m(1) and unit_name = 'strip'))::int, 1,
  'ubah harga menghasilkan satu catatan audit');
select t.eq((select (before ->> 'price')::numeric from audit_logs where entity_type = 'medicine_units' and action = 'UPDATE'), 9000.00, 'audit menyimpan harga lama');
select t.eq((select (after ->> 'price')::numeric from audit_logs where entity_type = 'medicine_units' and action = 'UPDATE'), 1500.00, 'audit menyimpan harga baru');
select t.eq((select actor_id from audit_logs where entity_type = 'medicine_units' and action = 'UPDATE'), t.u(2), 'audit mencatat pelaku (apoteker)');
select t.eq((select count(*) from audit_logs where entity_type = 'medicines' and action = 'INSERT' and entity_id = t.m(2))::int, 1, 'obat baru tercatat di audit');
select t.eq((select actor_id from audit_logs where entity_type = 'profiles' and action = 'UPDATE' and entity_id = t.u(3)), t.u(1), 'perubahan peran dicatat dengan pelaku admin');
select t.eq((select (before ->> 'role') || '>' || (after ->> 'role') from audit_logs where entity_type = 'profiles' and entity_id = t.u(3) and action = 'UPDATE'), 'cashier>pharmacist', 'audit peran menyimpan nilai lama dan baru');

select t.login(t.u(1));
select t.ok((select count(*) from audit_logs) > 0, 'admin bisa membaca audit');
select t.throws('update audit_logs set action = ''X''', 'permission denied', 'admin tidak bisa mengubah audit');
select t.throws('delete from audit_logs', 'permission denied', 'admin tidak bisa menghapus audit');
select t.throws($$insert into audit_logs (action, entity_type) values ('INSERT', 'palsu')$$, 'permission denied', 'admin tidak bisa menulis audit langsung');
select t.login_service();
select t.throws('update audit_logs set action = ''X''', 'IMMUTABLE', 'service_role pun tidak bisa mengubah audit');
select t.throws('delete from stock_movements', 'IMMUTABLE', 'service_role tidak bisa menghapus buku besar');
select t.throws('update stock_movements set delta = 99', 'IMMUTABLE', 'service_role tidak bisa mengubah buku besar');
select t.logout();
select t.throws('delete from audit_logs', 'IMMUTABLE', 'pemilik tabel pun tidak bisa menghapus audit');

rollback;
