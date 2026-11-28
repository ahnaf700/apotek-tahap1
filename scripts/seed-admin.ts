// Membuat admin pertama. Jalankan SEKALI per lingkungan, dari komputer Anda (bukan dari browser):
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//   npx tsx scripts/seed-admin.ts "Nama Admin" 0812xxxxxxx "kata-sandi-min-10-karakter"
import { createClient } from "@supabase/supabase-js";
import { createStaffWith } from "../src/lib/staff/create-staff";
import { supabaseStaffStore } from "../src/lib/staff/supabase-store";

const [name, phone, password] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!name || !phone || !password || !url || !key) {
  console.error('Pemakaian: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/seed-admin.ts "Nama" 0812xxxx "kata sandi"');
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const result = await createStaffWith(supabaseStaffStore(admin), "admin", { name, phone, role: "admin", password });
if (result.error) {
  console.error("Gagal:", result.error);
  process.exit(1);
}
console.log("Admin dibuat. Silakan masuk di /masuk dengan nomor HP tersebut.");
