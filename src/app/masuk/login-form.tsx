"use client";

import { useState } from "react";
import { signIn } from "./actions";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  return (
    <form
      action={async (formData) => {
        setPending(true);
        setError(undefined);
        const result = await signIn(formData); // berhasil = dialihkan oleh server
        if (result?.error) setError(result.error);
        setPending(false);
      }}
      className="login-form"
    >
      <label>
        Nomor HP
        <input name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="0812-3456-7890" required />
      </label>
      <label>
        Kata sandi
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert" className="login-error">{error}</p>}
      <button type="submit" disabled={pending}>{pending ? "Memproses…" : "Masuk"}</button>
    </form>
  );
}
