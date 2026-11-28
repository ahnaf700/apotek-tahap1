import { describe, expect, it } from "vitest";
import { canAccess, homePathFor } from "./access";

describe("canAccess", () => {
  it("kasir tidak boleh mengelola obat", () => {
    expect(canAccess("cashier", "/admin/obat")).toBe(false);
  });
  it("apoteker boleh membuka obat termasuk subhalamannya", () => {
    expect(canAccess("pharmacist", "/admin/obat/123")).toBe(true);
  });
  it("apoteker tidak boleh membuka staf", () => {
    expect(canAccess("pharmacist", "/admin/staf")).toBe(false);
  });
  it("tanpa peran tidak boleh ke /admin", () => {
    expect(canAccess(null, "/admin")).toBe(false);
  });
  it("pasien tidak boleh ke /kasir", () => {
    expect(canAccess("patient", "/kasir")).toBe(false);
  });
  it("admin boleh ke semuanya", () => {
    for (const p of ["/admin/staf", "/admin/audit", "/admin/obat", "/admin/stok/kedaluwarsa", "/kasir"]) {
      expect(canAccess("admin", p)).toBe(true);
    }
  });
  it("tidak tertipu awalan yang mirip", () => {
    expect(canAccess("pharmacist", "/admin/obatx")).toBe(false);
    expect(canAccess("pharmacist", "/admin/stafbaru")).toBe(false);
  });
  it("halaman /admin tanpa subpath hanya untuk staf yang punya akses admin area", () => {
    expect(canAccess("pharmacist", "/admin")).toBe(true);
    expect(canAccess("cashier", "/admin")).toBe(false);
  });
});

describe("homePathFor", () => {
  it("mengarahkan tiap peran ke halaman awalnya", () => {
    expect(homePathFor("admin")).toBe("/admin/obat");
    expect(homePathFor("pharmacist")).toBe("/admin/obat");
    expect(homePathFor("cashier")).toBe("/kasir");
    expect(homePathFor("patient")).toBe("/");
    expect(homePathFor(null)).toBe("/masuk");
  });
});
