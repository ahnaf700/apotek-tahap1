import { describe, expect, it } from "vitest";
import { normalizePhone, phoneToAuthEmail } from "./phone";

describe("normalizePhone", () => {
  it.each(["0812-3456-7890", "+62 812 3456 7890", "6281234567890"])("menormalkan %s", (v) => {
    expect(normalizePhone(v)).toBe("+6281234567890");
  });

  it("menolak nomor pendek dan huruf", () => {
    expect(() => normalizePhone("0812")).toThrow("NOMOR_HP_TIDAK_VALID");
    expect(() => normalizePhone("abc")).toThrow("NOMOR_HP_TIDAK_VALID");
  });
});

describe("phoneToAuthEmail", () => {
  it("membuat email login dari nomor", () => {
    expect(phoneToAuthEmail("+6281234567890")).toBe("6281234567890@pengguna.apotek.invalid");
  });
});

describe("normalizePhone: angka 0 setelah kode negara (temuan peninjau #5)", () => {
  it.each(["+62 0812-3456-7890", "+62 (0)812 3456 7890", "62 0812 3456 7890", "620812 3456 7890"])(
    "%s menjadi akun yang sama dengan 0812…",
    (v) => expect(normalizePhone(v)).toBe("+6281234567890"),
  );
});
