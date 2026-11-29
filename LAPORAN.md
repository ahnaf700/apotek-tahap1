# LAPORAN T2-PEMBELIAN

Tanggal: 2026-11-30 (Asia/Jakarta)
Cabang: `tugas/T2-PEMBELIAN`
Commit terakhir: `f58b9aa`

## 1. Versi dasar

`fa185bf docs: spesifikasi tugas paralel T2-IMP dan T2-PEMBELIAN, aturan penyerahan hasil`

## 2. Hasil

Dibuat migrasi `0007_purchasing.sql` untuk pemasok dan faktur penerimaan dengan RLS, hak baca khusus admin/apoteker, fungsi `save_supplier`, `set_supplier_active`, dan `receive_purchase`. Penerimaan memanggil `receive_stock` untuk setiap baris dalam transaksi yang sama; faktur dan item dilindungi dari perubahan, penghapusan, dan TRUNCATE. Dibuat validasi TypeScript, konversi jumlah/harga satuan jual ke satuan dasar, server action berbasis klien pengguna, serta halaman pemasok dan penerimaan.

Tes SQL dan TypeScript ditulis sebelum implementasi. Tes TypeScript mula-mula gagal karena modul belum ada; setelah implementasi, tes baru lulus. Tes SQL belum bisa dieksekusi di lingkungan ini.

Implementasi dan tes kode selesai, tetapi tugas belum dapat ditandai `selesai, menunggu tinjauan` karena semua gerbang belum terbukti lulus. Papan tugas tetap berstatus `dikerjakan` dengan catatan estafet. Agen peninjau kedua melakukan inspeksi baca-saja dan tidak menemukan masalah kritis/sedang; peninjau juga tidak dapat menjalankan tes SQL.

## 3. Gerbang (keluaran nyata)

- `npx tsc --noEmit`: tidak menghasilkan keluaran sebelum dihentikan setelah lebih dari 30 detik saat mencoba resolusi bin. Alternatif lokal `node node_modules/typescript/bin/tsc --noEmit` gagal type-check karena paket Next yang tersedia tidak memiliki deklarasi tipe (`next`, `next/link`, `next/cache`, `next/navigation`, `next/types.js`). Turut muncul galat turunan pada `requireRole` dan halaman obat lama ketika deklarasi `redirect` tidak tersedia. `npm ci` tidak berhasil melengkapi instalasi.
- `npm test`: **10 berkas tes lulus, 116 tes lulus**. Keluaran: `Test Files 10 passed (10)`; `Tests 116 passed (116)`.
- `python3 supabase/tests/run.py`: gagal sebelum runner dimulai. PowerShell melaporkan `python3.exe` WindowsApps tidak dapat dijalankan (`ResourceUnavailable: The file cannot be accessed by the system`). Python/pgserver tidak tersedia; tidak ada pemeriksaan SQL yang lulus atau gagal secara runtime.
- `npx next build`: bin `npx` tidak dapat diselesaikan dengan instalasi lokal yang tidak lengkap. CLI Next langsung dijalankan dengan tiga variabel dummy (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`): `Compiled successfully in 64s`, kemudian build gagal pada type-check karena deklarasi Next hilang. Kode migrasi tidak diterapkan.

## 4. Keputusan di luar spesifikasi

- Server memverifikasi faktor satuan yang dikirim browser dengan `medicine_units` sebelum menghitung nilai dasar; ini mencegah perubahan faktor di sisi klien mengubah stok atau harga.
- Tanggal penerimaan di masa depan dan batch yang sudah kedaluwarsa ditolak dengan tanggal berdasarkan `Asia/Jakarta`, untuk menghindari pencatatan penerimaan yang tidak konsisten.
- Pemasok dinonaktifkan melalui fungsi terpisah dan tetap disimpan, sesuai ketentuan nonaktifkan tanpa menghapus.

## 5. Keraguan dan hal yang belum diuji

- Migrasi dan `supabase/tests/purchasing.test.sql` belum dijalankan karena Python/pgserver tidak tersedia. Perlu jalankan gerbang SQL di lingkungan pengembangan lokal sebelum menyatakan selesai.
- TypeScript dan build perlu dijalankan ulang setelah `npm ci` berhasil memulihkan seluruh dependensi dari lockfile. Paket parsial menghalangi validasi tipe Next.
- Migrasi `0007_purchasing.sql` tidak diterapkan ke database asli; tidak ada tes integrasi atau penulisan ke database asli.
- Inspeksi agen peninjau bersifat baca-saja (DUGAAN), bukan bukti perilaku runtime.
