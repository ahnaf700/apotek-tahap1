import { describe, expect, it } from "vitest";
import { summarizeChange } from "./summary";

describe("summarizeChange", () => {
  it("UPDATE menampilkan hanya kolom yang berubah", () => {
    expect(summarizeChange("UPDATE", { price: 9000, name: "A", id: "1" }, { price: 1500, name: "A", id: "1" })).toBe("price: 9000 → 1500");
  });
  it("UPDATE dengan beberapa kolom", () => {
    expect(summarizeChange("UPDATE", { role: "cashier", is_active: true }, { role: "pharmacist", is_active: false }))
      .toBe("role: cashier → pharmacist; is_active: true → false");
  });
  it("INSERT menampilkan nama bila ada", () => {
    expect(summarizeChange("INSERT", null, { id: "1", name: "Obat Baru" })).toBe("dibuat: Obat Baru");
  });
  it("DELETE menampilkan nama bila ada", () => {
    expect(summarizeChange("DELETE", { id: "1", name: "Obat Lama" }, null)).toBe("dihapus: Obat Lama");
  });
  it("tanpa nama memakai id", () => {
    expect(summarizeChange("INSERT", null, { id: "abc" })).toBe("dibuat: abc");
  });
  it("tidak menampilkan nilai kolom sensitif yang tidak relevan (created_at)", () => {
    expect(summarizeChange("UPDATE", { created_at: "a", x: 1 }, { created_at: "b", x: 2 })).toBe("x: 1 → 2");
  });
});
