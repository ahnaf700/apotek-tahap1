# Sistem Apotek — Tahap 1: Fondasi

Database, login berperan, manajemen obat dan batch dengan stok FEFO, peringatan kedaluwarsa, staf, dan audit.
Rencana dan desain lengkap: `docs/superpowers/plans/2026-11-28-tahap-1-fondasi.md`.

## Bekerja dengan lebih dari satu agen

Baca `AGENTS.md` dan `docs/PAPAN-TUGAS.md`. Keadaan proyek tersimpan di repo, jadi agen mana pun bisa melanjutkan.

## Isi

| Bagian | Lokasi |
|---|---|
| Migrasi database (jalankan berurutan) | `supabase/migrations/0001` sampai `0004` |
| Tes database | `supabase/tests/*.test.sql` (dijalankan `supabase/tests/run.py`) |
| Aplikasi (Next.js) | `src/app`, `src/lib` |
| Admin pertama | `scripts/seed-admin.ts` |

Halaman: `/masuk`, `/admin/obat`, `/admin/obat/[id]` (batch, stok masuk, koreksi), `/admin/stok/kedaluwarsa`, `/admin/staf`, `/admin/audit`, `/kasir` (placeholder Tahap 2).

## Menjalankan tes (tanpa Docker)

```bash
npm install
pip install pgserver          # Postgres 16 tertanam, hanya untuk tes
npm test                      # tes TypeScript (108)
python3 supabase/tests/run.py # tes database (180 pemeriksaan)
# tes konkurensi (butuh database yang berjalan):
python3 supabase/tests/run.py --serve &   # mencetak DATABASE_URL
DATABASE_URL=... npm run test:integration
```

## Status proyek Supabase apotek

- Proyek: `apotek`, ID `rdlzdxdjoukhbpnnqdvi`, wilayah Singapura, paket Free.
- URL: `https://rdlzdxdjoukhbpnnqdvi.supabase.co`
- Migrasi `0001`–`0005` sudah diterapkan dan diperiksa di database asli; `0006` (perbaikan hasil peninjauan) menunggu persetujuan pemilik (lihat `docs/SERAH-TERIMA.md`).
- Kunci publik (`sb_publishable_…`) boleh dipakai di browser; **kunci service tidak pernah** dibagikan atau ditaruh di repo.

## Memasang di produksi

1. **Buat proyek Supabase baru khusus apotek** (wilayah Singapura `ap-southeast-1`). Jangan pakai proyek aplikasi lain.
2. **Terapkan migrasi** `0001` → `0006` berurutan (SQL Editor Supabase atau `supabase db push`).
3. **Auth → Providers → Email:** matikan pendaftaran mandiri (*Allow new users to sign up* = off) dan matikan konfirmasi email.
4. **Variabel lingkungan di Vercel:**
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`.
   Kunci service **hanya** di sisi server; jangan pernah memberinya awalan `NEXT_PUBLIC_`.
5. **Buat admin pertama** dari komputer Anda:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
   npx tsx scripts/seed-admin.ts "Nama Admin" 0812xxxxxxx "kata-sandi-min-10-karakter"
   ```
6. Masuk di `/masuk`, buat akun apoteker dan kasir di **Staf**.

## Cadangan dan pemulihan

Pastikan paket Supabase yang dipakai menyertakan cadangan harian (periksa di Dashboard → Database → Backups). Jika tidak:

```bash
# harian, simpan di tempat terpisah dari Supabase
pg_dump "$DATABASE_URL" --format=custom --file=apotek-$(date +%F).dump
# pemulihan ke database kosong
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL_BARU" apotek-2026-11-28.dump
```

Uji pemulihan sekali sebelum dipakai sungguhan.

## Daftar periksa setelah pemasangan (uji ujung ke ujung)

- [ ] Masuk sebagai admin; buka `/admin/staf` berhasil.
- [ ] Buat apoteker dan kasir. Masuk sebagai apoteker: `/admin/staf` dialihkan keluar. Masuk sebagai kasir: `/admin/obat` dialihkan ke `/kasir`.
- [ ] Tambah dua obat (satu dengan dua satuan, misalnya tablet dan strip). Ubah harga; periksa `/admin/audit` mencatatnya.
- [ ] Tambah dua batch untuk satu obat dengan tanggal kedaluwarsa berbeda; stok tampil dalam satuan jual (mis. "2 strip 5 tablet").
- [ ] Koreksi satu batch dengan catatan; coba tanpa catatan (harus ditolak).
- [ ] `/admin/stok/kedaluwarsa`: batch muncul di tab yang benar.
- [ ] Nomor HP dengan format berbeda (`0812…`, `+62 812…`) untuk akun yang sama dianggap duplikat.
- [ ] **Jangan** jalankan tes `@integration` terhadap database produksi: tes itu menulis obat dan pergerakan stok uji, dan buku besar sengaja tidak bisa dihapus, jadi data ujinya akan menetap. Jalankan hanya terhadap database lokal (`python3 supabase/tests/run.py --serve`) atau proyek Supabase khusus uji.

## Batasan Tahap 1 yang perlu diketahui

- Satuan jual yang sudah disimpan tidak bisa dihapus atau diganti namanya; satuan dasar terkunci setelah obat punya batch.
- Penjualan lewat kasir (memanggil `consume_fefo`) baru ada di Tahap 2; fungsinya sudah teruji.
- Buku besar stok dan audit tidak bisa diubah, dihapus, atau di-TRUNCATE lewat aplikasi atau API (dijaga pemicu database). Orang dengan akses SQL penuh ke database tetap bisa melepas pemicu itu.
- Penerimaan dari supplier, retur, stok opname, impor Excel, website pasien, resep, dan mode offline belum ada.
