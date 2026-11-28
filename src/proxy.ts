import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canAccess, homePathFor, isRole, type Role } from "@/lib/auth/access";

// Lapis pertama: arahkan keluar sebelum halaman dirender. Halaman dan server action tetap
// memeriksa peran sendiri lewat requireRole (lapis kedua).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (items) => {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  let role: Role | null = null;
  try {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) {
      const { data: profile } = await supabase
        .from("profiles").select("role, is_active").eq("id", auth.user.id).maybeSingle();
      if (profile?.is_active && isRole(profile.role)) role = profile.role;
    }
  } catch {
    role = null; // gagal menghubungi Supabase = anggap belum masuk
  }

  if (!canAccess(role, request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL(homePathFor(role), request.url));
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/kasir/:path*"] };
