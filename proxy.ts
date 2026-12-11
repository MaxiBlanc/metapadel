/**
 * Protege todas las rutas /admin/* (RNF3): sin sesión válida → /admin/login.
 * (En Next.js 16 el antiguo "middleware" se llama "proxy".)
 */
import { type NextRequest, NextResponse } from "next/server";
import { decryptSession, SESSION_COOKIE } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const esLogin = pathname === "/admin/login";
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session && !esLogin) {
    return NextResponse.redirect(new URL("/admin/login", request.nextUrl));
  }
  if (session && esLogin) {
    return NextResponse.redirect(new URL("/admin", request.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
