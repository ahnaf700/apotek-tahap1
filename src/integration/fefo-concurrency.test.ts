// @integration — butuh DATABASE_URL ke database yang sudah memakai migrasi 0001-0002.
// Jalankan: python3 supabase/tests/run.py --serve  (terminal lain)  lalu  DATABASE_URL=... npm run test:integration
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { assertSafeTestDatabase } from "../lib/db-guard";

const url = process.env.DATABASE_URL;
if (url) assertSafeTestDatabase(url); // menolak database jarak jauh (buku besar kekal)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function connect(): Promise<Client> {
  const c = new Client({ connectionString: url });
  await c.connect();
  // Meniru panggilan dari server tepercaya (service_role).
  await c.query("select set_config('request.jwt.claim.role', 'service_role', false)");
  return c;
}

async function newMedicineWithStock(admin: Client, qty: number): Promise<string> {
  const id = crypto.randomUUID();
  await admin.query(
    "insert into medicines (id, name, classification, base_unit) values ($1, $2, 'free', 'tablet')",
    [id, `Uji konkurensi ${id}`],
  );
  await admin.query("select receive_stock($1, 'K1', current_date + 30, $2, 100)", [id, qty]);
  return id;
}

describe.skipIf(!url)("konkurensi consume_fefo", () => {
  let admin: Client;
  beforeAll(async () => { admin = await connect(); });
  afterAll(async () => { await admin.end(); });

  it("transaksi kedua menunggu kunci, lalu gagal karena unit terakhir sudah terjual", async () => {
    const med = await newMedicineWithStock(admin, 1);
    const a = await connect();
    const b = await connect();
    try {
      await a.query("begin");
      await a.query("select * from consume_fefo($1, 1, 'sale', null, null)", [med]);

      await b.query("begin");
      const second = b.query("select * from consume_fefo($1, 1, 'sale', null, null)", [med])
        .then(() => ({ ok: true as const }), (e: Error) => ({ ok: false as const, message: e.message }));

      await sleep(400); // beri waktu B sampai menunggu kunci baris
      const pending = await admin.query(
        "select count(*)::int as n from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()",
      );
      expect(pending.rows[0].n).toBeGreaterThanOrEqual(1);

      await a.query("commit");
      const result = await second;
      await b.query("rollback");

      expect(result).toEqual({ ok: false, message: "INSUFFICIENT_STOCK" });
      const stock = await admin.query("select stock_qty from medicine_batches where medicine_id = $1", [med]);
      expect(stock.rows[0].stock_qty).toBe(0);
    } finally {
      await a.end();
      await b.end();
    }
  });

  it("dua penjualan serentak untuk unit terakhir: tepat satu berhasil, stok akhir 0", async () => {
    const med = await newMedicineWithStock(admin, 1);
    const a = await connect();
    const b = await connect();
    try {
      const results = await Promise.allSettled([
        a.query("select * from consume_fefo($1, 1, 'sale', null, null)", [med]),
        b.query("select * from consume_fefo($1, 1, 'sale', null, null)", [med]),
      ]);
      const ok = results.filter((r) => r.status === "fulfilled");
      const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
      expect(ok).toHaveLength(1);
      expect(failed).toHaveLength(1);
      expect(failed[0].reason.message).toBe("INSUFFICIENT_STOCK");

      const stock = await admin.query("select stock_qty from medicine_batches where medicine_id = $1", [med]);
      expect(stock.rows[0].stock_qty).toBe(0);
      const sold = await admin.query(
        "select coalesce(sum(delta), 0)::int as d from stock_movements where medicine_id = $1 and reason = 'sale'", [med]);
      expect(sold.rows[0].d).toBe(-1);
    } finally {
      await a.end();
      await b.end();
    }
  });
});
