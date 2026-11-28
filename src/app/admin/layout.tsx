import Link from "next/link";
import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { signOut } from "@/app/masuk/actions";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("admin", "pharmacist");
  return (
    <>
      <nav className="admin-nav">
        <strong>Apotek</strong>
        <Link href="/admin/obat">Obat</Link>
        <Link href="/admin/stok/kedaluwarsa">Kedaluwarsa</Link>
        {session.role === "admin" && <Link href="/admin/staf">Staf</Link>}
        {session.role === "admin" && <Link href="/admin/audit">Audit</Link>}
        <span>{session.name}</span>
        <form action={signOut}><button type="submit">Keluar</button></form>
      </nav>
      {children}
    </>
  );
}
