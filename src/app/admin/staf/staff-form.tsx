"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createStaff } from "./actions";

export function StaffForm() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  return (
    <form
      action={async (fd) => {
        setError(undefined);
        setDone(false);
        const r = await createStaff({
          name: String(fd.get("name") ?? ""),
          phone: String(fd.get("phone") ?? ""),
          role: String(fd.get("role")) as "pharmacist" | "cashier" | "admin",
          password: String(fd.get("password") ?? ""),
        });
        if (r.error) return setError(r.error);
        setDone(true);
        router.refresh();
      }}
      style={{ display: "grid", gap: ".5rem", maxWidth: "24rem" }}
    >
      <label>Nama<input name="name" required /></label>
      <label>Nomor HP<input name="phone" type="tel" required /></label>
      <label>Peran
        <select name="role" defaultValue="cashier">
          <option value="cashier">Kasir</option>
          <option value="pharmacist">Apoteker</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <label>Kata sandi awal (min. 10 karakter)<input name="password" type="password" minLength={10} autoComplete="new-password" required /></label>
      <button type="submit">Buat akun</button>
      {error && <p role="alert" className="login-error">{error}</p>}
      {done && <p role="status">Akun dibuat.</p>}
    </form>
  );
}
