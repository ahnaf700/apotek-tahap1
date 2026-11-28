export type Role = "admin" | "pharmacist" | "cashier" | "patient";

const ROLES: readonly string[] = ["admin", "pharmacist", "cashier", "patient"];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && ROLES.includes(value);
}

// Aturan paling spesifik. Cocok hanya pada batas segmen: "/admin/obat" cocok dengan
// "/admin/obat/123" tetapi tidak dengan "/admin/obatx".
const RULES: ReadonlyArray<readonly [prefix: string, roles: readonly Role[]]> = [
  ["/admin/staf", ["admin"]],
  ["/admin/audit", ["admin"]],
  ["/admin/obat", ["admin", "pharmacist"]],
  ["/admin/stok", ["admin", "pharmacist"]],
  ["/kasir", ["cashier", "pharmacist", "admin"]],
];

const within = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** Apakah peran ini boleh membuka path ini. Path publik selalu boleh. */
export function canAccess(role: Role | null, pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  for (const [prefix, roles] of RULES) {
    if (within(path, prefix)) return role !== null && roles.includes(role);
  }
  if (path === "/admin") return role === "admin" || role === "pharmacist";
  // Halaman admin lain yang belum terdaftar: tolak, kecuali admin.
  if (within(path, "/admin")) return role === "admin";
  return true;
}

export function homePathFor(role: Role | null): string {
  switch (role) {
    case "admin":
    case "pharmacist":
      return "/admin/obat";
    case "cashier":
      return "/kasir";
    case "patient":
      return "/";
    default:
      return "/masuk";
  }
}
