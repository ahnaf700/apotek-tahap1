import { describe, expect, it } from "vitest";
import { assertSafeTestDatabase } from "./db-guard";

describe("assertSafeTestDatabase (temuan peninjau #4)", () => {
  it.each([
    "postgresql://postgres:@/apotek_test?host=/tmp/apotek_pg",
    "postgresql://postgres:x@localhost:5432/apotek_test",
    "postgresql://postgres:x@127.0.0.1:5432/apotek_test",
    "postgresql://postgres:x@[::1]:5432/apotek_test",
  ])("mengizinkan database lokal: %s", (url) => {
    expect(() => assertSafeTestDatabase(url)).not.toThrow();
  });

  it.each([
    "postgresql://postgres:secret@db.rdlzdxdjoukhbpnnqdvi.supabase.co:5432/postgres",
    "postgresql://postgres.rdlz:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
    "postgresql://user:pw@10.0.0.5:5432/apotek",
  ])("menolak database jarak jauh: %s", (url) => {
    expect(() => assertSafeTestDatabase(url)).toThrow(/bukan database lokal/);
  });

  it("menolak URL kosong atau rusak", () => {
    expect(() => assertSafeTestDatabase(undefined)).toThrow();
    expect(() => assertSafeTestDatabase("bukan-url")).toThrow();
  });

  it("pesan galat tidak membocorkan kata sandi", () => {
    try {
      assertSafeTestDatabase("postgresql://postgres:RAHASIA123@db.x.supabase.co:5432/postgres");
    } catch (e) {
      expect(String((e as Error).message)).not.toContain("RAHASIA123");
    }
  });
});
