begin;

create function t.u(n int) returns uuid language sql immutable as
  $$ select ('aaaaaaaa-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email) select t.u(n), 'u' || n || '@x.invalid' from generate_series(1, 4) n;
insert into profiles (id, name, phone_number, role) values
  (t.u(1), 'Admin', '+628110000001', 'admin'),
  (t.u(2), 'Apoteker', '+628110000002', 'pharmacist'),
  (t.u(3), 'Kasir', '+628110000003', 'cashier'),
  (t.u(4), 'Pasien', '+628110000004', 'patient');

create temp table made (id uuid);
grant all on made to public;

----------------------------------------------------------------- buat obat baru
select t.login(t.u(2));
insert into made select save_medicine(null, 'SKU-9', 'Amoxicillin 500 mg', 'Amoxicillin', 'hard', 'kapsul', null,
  '[{"unit_name":"kapsul","factor_to_base":1,"price":2000,"is_default":true},
    {"unit_name":"strip","factor_to_base":10,"price":18000,"is_default":false}]'::jsonb);
select t.logout();
select t.eq((select count(*) from medicines where id = (select id from made))::int, 1, 'obat baru tersimpan');
select t.eq((select count(*) from medicine_units where medicine_id = (select id from made))::int, 2, 'dua satuan tersimpan');
select t.eq((select unit_name from medicine_units where medicine_id = (select id from made) and is_default), 'kapsul', 'satuan default benar');

----------------------------------------------------------------- ubah: harga, default pindah, satuan baru
select t.login(t.u(2));
select save_medicine((select id from made), 'SKU-9', 'Amoxicillin 500 mg (generik)', 'Amoxicillin', 'hard', 'kapsul', null,
  '[{"unit_name":"kapsul","factor_to_base":1,"price":2000,"is_default":false},
    {"unit_name":"strip","factor_to_base":10,"price":19000,"is_default":true},
    {"unit_name":"box","factor_to_base":100,"price":180000,"is_default":false}]'::jsonb);
select t.logout();
select t.eq((select name from medicines where id = (select id from made)), 'Amoxicillin 500 mg (generik)', 'nama diperbarui');
select t.eq((select count(*) from medicine_units where medicine_id = (select id from made))::int, 3, 'satuan baru ditambahkan, yang lama tetap');
select t.eq((select count(*) from medicine_units where medicine_id = (select id from made) and is_default)::int, 1, 'tetap tepat satu satuan default');
select t.eq((select unit_name from medicine_units where medicine_id = (select id from made) and is_default), 'strip', 'default berpindah ke strip');
select t.eq((select (before ->> 'price')::numeric || '>' || (after ->> 'price')::numeric from audit_logs
   where entity_type = 'medicine_units' and action = 'UPDATE'
     and entity_id = (select id from medicine_units where medicine_id = (select id from made) and unit_name = 'strip')),
  18000.00 || '>' || 19000.00, 'perubahan harga strip tercatat di audit');
select t.eq((select actor_id from audit_logs where entity_type = 'medicines' and action = 'UPDATE' and entity_id = (select id from made)),
  t.u(2), 'perubahan obat tercatat dengan pelaku');

----------------------------------------------------------------- validasi dan atomisitas
select t.login(t.u(2));
select t.throws($$select save_medicine(null, null, 'Tanpa Default', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":false}]'::jsonb)$$,
  'DEFAULT_UNIT_REQUIRED', 'tanpa satuan default ditolak');
select t.throws($$select save_medicine(null, null, 'Dua Default', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true},
    {"unit_name":"strip","factor_to_base":10,"price":9,"is_default":true}]'::jsonb)$$,
  'DEFAULT_UNIT_REQUIRED', 'dua satuan default ditolak');
select t.throws($$select save_medicine(null, null, 'Kosong', null, 'free', 'tablet', null, '[]'::jsonb)$$,
  'UNITS_REQUIRED', 'daftar satuan kosong ditolak');
select t.throws($$select save_medicine((gen_random_uuid()), null, 'Hantu', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true}]'::jsonb)$$,
  'MEDICINE_NOT_FOUND', 'id yang tidak ada ditolak');
select t.throws($$select save_medicine(null, null, 'Harga Buruk', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":-5,"is_default":true}]'::jsonb)$$,
  'price_nonneg', 'harga negatif ditolak database');
select t.logout();
select t.eq((select count(*) from medicines where name in ('Tanpa Default', 'Dua Default', 'Kosong', 'Hantu', 'Harga Buruk'))::int, 0,
  'penyimpanan yang gagal tidak meninggalkan obat setengah jadi');

----------------------------------------------------------------- satuan dasar terkunci setelah ada batch
select t.login_service();
select receive_stock((select id from made), 'B1', (now() at time zone 'Asia/Jakarta')::date + 90, 20, 100);
select t.login(t.u(2));
select t.throws($$select save_medicine((select id from made), 'SKU-9', 'Amoxicillin', 'Amoxicillin', 'hard', 'strip', null,
  '[{"unit_name":"strip","factor_to_base":1,"price":19000,"is_default":true}]'::jsonb)$$,
  'BASE_UNIT_LOCKED', 'satuan dasar tidak bisa diganti setelah ada batch');
select t.logout();
select t.eq((select base_unit from medicines where id = (select id from made)), 'kapsul', 'satuan dasar tidak berubah');

----------------------------------------------------------------- temuan peninjau #9: invarian satuan di database
select t.login(t.u(2));
select t.throws($$select save_medicine(null, null, 'Tanpa Dasar', null, 'free', 'tablet', null,
  '[{"unit_name":"strip","factor_to_base":10,"price":9,"is_default":true}]'::jsonb)$$,
  'BASE_UNIT_REQUIRED', 'satuan dasar harus ada dengan faktor 1');
select t.throws($$select save_medicine(null, null, 'Dasar Salah', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":2,"price":9,"is_default":true}]'::jsonb)$$,
  'BASE_UNIT_REQUIRED', 'satuan dasar berfaktor selain 1 ditolak');
-- faktor satuan yang sudah dipakai stok terkunci
select t.throws($$select save_medicine((select id from made), 'SKU-9', 'Amoxicillin', 'Amoxicillin', 'hard', 'kapsul', null,
  '[{"unit_name":"kapsul","factor_to_base":1,"price":2000,"is_default":false},
    {"unit_name":"strip","factor_to_base":12,"price":19000,"is_default":true}]'::jsonb)$$,
  'UNIT_FACTOR_LOCKED', 'faktor satuan terkunci setelah ada batch');
select t.logout();
select t.eq((select factor_to_base from medicine_units where medicine_id = (select id from made) and unit_name = 'strip'), 10, 'faktor strip tetap 10');

-- tanpa batch, faktor masih boleh dikoreksi (salah ketik saat membuat obat)
select t.login(t.u(2));
create temp table fresh (id uuid);
grant all on fresh to public;
insert into fresh select save_medicine(null, null, 'Obat Salah Ketik', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true},{"unit_name":"strip","factor_to_base":100,"price":9,"is_default":false}]'::jsonb);
select save_medicine((select id from fresh), null, 'Obat Salah Ketik', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true},{"unit_name":"strip","factor_to_base":10,"price":9,"is_default":false}]'::jsonb);
select t.logout();
select t.eq((select factor_to_base from medicine_units where medicine_id = (select id from fresh) and unit_name = 'strip'), 10, 'faktor bisa dikoreksi selama belum ada batch');

----------------------------------------------------------------- set_medicine_active
select t.login(t.u(2));
select set_medicine_active((select id from fresh), false);
select t.logout();
select t.eq((select is_active from medicines where id = (select id from fresh)), false, 'apoteker bisa menonaktifkan obat');
select t.eq((select count(*) from audit_logs where entity_type = 'medicines' and action = 'UPDATE' and entity_id = (select id from fresh) and actor_id = t.u(2))::int, 1, 'penonaktifan tercatat di audit');
select t.login(t.u(2));
select t.throws($$select set_medicine_active(gen_random_uuid(), false)$$, 'MEDICINE_NOT_FOUND', 'id obat yang tidak ada dilaporkan');
select t.login(t.u(3));
select t.throws($$select set_medicine_active((select id from fresh), true)$$, 'FORBIDDEN', 'kasir tidak boleh menonaktifkan/mengaktifkan obat');
select t.login_anon();
select t.throws($$select set_medicine_active((select id from fresh), true)$$, 'permission denied', 'tamu tidak punya hak eksekusi');
select t.logout();

----------------------------------------------------------------- peran
select t.login(t.u(3));
select t.throws($$select save_medicine(null, null, 'Dari Kasir', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true}]'::jsonb)$$, 'FORBIDDEN', 'kasir tidak boleh menyimpan obat');
select t.login(t.u(4));
select t.throws($$select save_medicine(null, null, 'Dari Pasien', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true}]'::jsonb)$$, 'FORBIDDEN', 'pasien tidak boleh menyimpan obat');
select t.login_anon();
select t.throws($$select save_medicine(null, null, 'Dari Tamu', null, 'free', 'tablet', null,
  '[{"unit_name":"tablet","factor_to_base":1,"price":1,"is_default":true}]'::jsonb)$$, 'permission denied', 'tamu tidak punya hak eksekusi');
select t.logout();

rollback;
