import { describe, expect, it } from "vitest";
import { createStaffWith, deactivateStaffWith, type StaffStore } from "./create-staff";

/** Penyimpanan di memori yang meniru batasan Supabase: email auth unik, nomor HP profil unik. */
function memoryStore() {
  const authUsers = new Map<string, string>(); // email -> id
  const profiles = new Map<string, { id: string; name: string; phone_number: string; role: string; is_active: boolean }>();
  let n = 0;
  const store: StaffStore = {
    async createAuthUser(email) {
      if (authUsers.has(email)) return { error: "DUPLICATE" };
      const id = `user-${++n}`;
      authUsers.set(email, id);
      return { id };
    },
    async insertProfile(p) {
      if ([...profiles.values()].some((x) => x.phone_number === p.phone_number)) return { error: "DUPLICATE" };
      profiles.set(p.id, { ...p, is_active: true });
      return {};
    },
    async deleteAuthUser(id) {
      for (const [email, uid] of authUsers) if (uid === id) authUsers.delete(email);
    },
    async setActive(id, active) {
      const p = profiles.get(id);
      if (p) p.is_active = active;
    },
  };
  return { store, authUsers, profiles };
}

const input = { name: "Siti", phone: "0812-3456-7890", role: "cashier" as const, password: "kata-sandi-aman" };

describe("createStaffWith", () => {
  it("admin bisa membuat staf; nomor disimpan dalam format +62", async () => {
    const m = memoryStore();
    const r = await createStaffWith(m.store, "admin", input);
    expect(r.error).toBeUndefined();
    const p = [...m.profiles.values()][0];
    expect(p).toMatchObject({ name: "Siti", phone_number: "+6281234567890", role: "cashier" });
    expect([...m.authUsers.keys()]).toEqual(["6281234567890@pengguna.apotek.invalid"]);
  });

  it("nomor yang sama dengan format berbeda dianggap terdaftar", async () => {
    const m = memoryStore();
    await createStaffWith(m.store, "admin", input);
    const r = await createStaffWith(m.store, "admin", { ...input, phone: "+6281234567890", name: "Lain" });
    expect(r.code).toBe("NOMOR_HP_SUDAH_TERDAFTAR");
    expect(r.error).toBe("Nomor HP sudah terdaftar.");
    expect(m.profiles.size).toBe(1);
  });

  it("kata sandi kurang dari 10 karakter ditolak tanpa membuat akun", async () => {
    const m = memoryStore();
    const r = await createStaffWith(m.store, "admin", { ...input, password: "pendek123" });
    expect(r.code).toBe("KATA_SANDI_PENDEK");
    expect(m.authUsers.size).toBe(0);
  });

  it("peran patient ditolak", async () => {
    const m = memoryStore();
    const r = await createStaffWith(m.store, "admin", { ...input, role: "patient" as never });
    expect(r.code).toBe("PERAN_TIDAK_VALID");
    expect(m.authUsers.size).toBe(0);
  });

  it("selain admin mendapat FORBIDDEN dan tidak ada yang dibuat", async () => {
    const m = memoryStore();
    for (const actor of ["pharmacist", "cashier", "patient", null] as const) {
      const r = await createStaffWith(m.store, actor, input);
      expect(r.code).toBe("FORBIDDEN");
    }
    expect(m.authUsers.size).toBe(0);
  });

  it("nomor HP tidak valid ditolak", async () => {
    const m = memoryStore();
    const r = await createStaffWith(m.store, "admin", { ...input, phone: "abc" });
    expect(r.code).toBe("NOMOR_HP_TIDAK_VALID");
  });

  it("jika profil gagal disimpan, akun login dibatalkan (tidak ada akun yatim)", async () => {
    const m = memoryStore();
    m.store.insertProfile = async () => ({ error: "OTHER" });
    const r = await createStaffWith(m.store, "admin", input);
    expect(r.error).toBeDefined();
    expect(m.authUsers.size).toBe(0);
  });
});

describe("deactivateStaffWith", () => {
  it("admin menonaktifkan staf lain", async () => {
    const m = memoryStore();
    await createStaffWith(m.store, "admin", input);
    const id = [...m.profiles.keys()][0];
    const r = await deactivateStaffWith(m.store, "admin", "admin-1", id);
    expect(r.error).toBeUndefined();
    expect(m.profiles.get(id)?.is_active).toBe(false);
  });
  it("admin tidak bisa menonaktifkan dirinya sendiri", async () => {
    const m = memoryStore();
    const r = await deactivateStaffWith(m.store, "admin", "admin-1", "admin-1");
    expect(r.code).toBe("TIDAK_BISA_NONAKTIFKAN_DIRI");
  });
  it("selain admin ditolak", async () => {
    const m = memoryStore();
    const r = await deactivateStaffWith(m.store, "pharmacist", "p-1", "x");
    expect(r.code).toBe("FORBIDDEN");
  });
});
