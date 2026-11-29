# Tanggapan atas laporan peninjauan T1-3

Laporan: `docs/laporan/T1-3-peninjauan-independen.md` (peninjau tidak bisa menjalankan tes; semua temuan SQL berstatus DUGAAN).
Setiap temuan dinilai ulang. Yang bisa direproduksi dibuktikan dengan tes yang **gagal dulu** sebelum diperbaiki.
Perbaikan database ada di `supabase/migrations/0006_review_fixes.sql` (0001–0005 tidak diubah).

| # | Temuan | Penilaian | Tindakan | Bukti |
|---|---|---|---|---|
| 1 | Kasir bisa memanggil `consume_fefo` langsung | **Valid**, sengaja di Tahap 1 (belum ada tabel penjualan) | **Ditunda ke T2-0 sebagai syarat wajib**: fungsi `complete_sale` (FEFO + catatan penjualan satu transaksi); `consume_fefo` dicabut dari `authenticated`. Sementara: jangan buat akun kasir sebelum Tahap 2 | Terlihat juga di tes database asli (kasir menjual 15) |
| 2 | Audit staf tanpa pelaku | **Valid** | Diperbaiki: admin menulis profil atas namanya (kebijakan `profiles_insert`), adaptor memakai klien admin. Pembuatan akun login di Supabase Auth sendiri tidak ikut tercatat di audit kita; skrip `seed-admin` tetap "Sistem" | `security.test.sql`: "pembuatan profil oleh admin tercatat dengan pelaku admin" |
| 3 | Akun yatim saat pembuatan staf | **Valid sebagian** (dua sistem, tidak bisa atomik) | Hasil penghapusan diperiksa; bila gagal admin diberi pesan dengan email akun + langkah pembersihan di dashboard | `create-staff.test.ts` (AKUN_YATIM) |
| 4 | Tes integrasi bisa menulis ke DB asli | **Valid, TERBUKTI** | `assertSafeTestDatabase` menolak DB jarak jauh (gagal tertutup, tanpa membocorkan kata sandi); `DATABASE_URL` dihapus dari `.env.example` | `db-guard.test.ts`; dicoba terhadap URL Supabase asli → ditolak |
| 5 | `+62 0812…` menjadi akun berbeda | **Valid, TERBUKTI** | Diperbaiki di `normalizePhone` dan `CHECK phone_format` di database | `phone.test.ts` (4 kasus), `security.test.sql` |
| 6 | Klaim kekekalan terlalu luas (TRUNCATE) | **Valid** | Pemicu TRUNCATE ditambahkan. Koreksi klaim: pemilik database (akses SQL penuh) tetap bisa melepas pemicu; klaim di README dikoreksi | `security.test.sql` |
| 7 | Kasir membaca semua profil dan harga beli | **Valid** | Profil: diperbaiki (kasir hanya milik sendiri). **Harga beli: ditunda ke T2-0** (kasir akan membaca stok lewat view/fungsi tanpa harga beli) | `security.test.sql` |
| 8 | `writeoff_expired` tanpa cek kedaluwarsa | **Valid** | `BATCH_NOT_EXPIRED` | `fefo.test.sql` |
| 9 | Invarian satuan hanya di TypeScript | **Valid** (fungsi TERBUKTI) | Tulis langsung ke `medicines`/`medicine_units` dicabut; `save_medicine` dan `set_medicine_active` (security definer, cek peran sendiri, audit tetap atas nama pemanggil) menjaga satuan dasar berfaktor 1, satu default, dan mengunci faktor setelah ada batch. `formatStock` tidak lagi menyembunyikan sisa. Form mengunci faktor | `save_medicine.test.sql` (30), `security.test.sql`, `format.test.ts` |
| 10 | Batas harga beli melebihi kolom | **Valid, TERBUKTI** | Batas diturunkan ke 99.999.999 | `schema.test.ts` |
| 11 | Pengelolaan admin | **Sebagian ditolak**: "admin terakhir" tidak bisa terjadi lewat UI karena hanya admin aktif yang bisa bertindak dan ia tidak bisa menonaktifkan dirinya, jadi selalu tersisa satu | Reaktivasi ditambahkan; id yang tidak ada kini dilaporkan | `create-staff.test.ts` |
| 12 | Kebersihan | **Valid** | Header keamanan dasar (`next.config.ts`); `tsconfig.tsbuildinfo` dikeluarkan dari git. CSP belum (perlu diuji tersendiri). Cookie HttpOnly dan pembatasan percobaan login adalah perilaku `@supabase/ssr`/Supabase Auth: **tidak diverifikasi**, tinjau di dashboard | `next build` |
| 13 | Kelemahan tes | **Valid sebagian** | Tes yang memakai `current_date` diganti tanggal Jakarta. Kekhawatiran stub vs Supabase asli dijawab dengan 40 pemeriksaan perilaku di DB asli (2026-11-29); 0006 akan diverifikasi ulang setelah diterapkan | `security.test.sql`, `save_medicine.test.sql` |

## "Belum bisa diperiksa" di laporan
- Hak CREATE di `public` untuk `authenticated`: **diperiksa di DB asli: tidak ada** (anon, authenticated, service_role: false).
- Pendaftaran mandiri dimatikan: dilakukan pemilik; belum diverifikasi oleh agen.
- Kata sandi: pengguna yang masuk bisa mengganti kata sandinya lewat Supabase Auth dengan batas dari pengaturan Supabase (bukan 10 karakter kita). **Tindakan pemilik:** set panjang minimum kata sandi 10 di dashboard Authentication.
