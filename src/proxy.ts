import { NextResponse, type NextRequest } from "next/server";

/**
 * Sends visitors without a session to /login. Only checks that the cookie exists; the app verifies
 * its signature (Proxy should not rely on shared server modules).
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("pruvia_session")) {
    const url = new URL("/login", req.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/leads/:path*", "/follow-ups/:path*", "/meetings/:path*", "/projects/:path*", "/settings/:path*", "/admin/:path*"],
};
