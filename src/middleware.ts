import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight edge gate: portal pages require the session cookie to be present.
 * Real authorization (signature/DB session, role and ownership checks) always
 * happens server-side in layouts, pages, actions and route handlers.
 */
export function middleware(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get("zuv_session")?.value);
  if (!hasSession) {
    const url = request.nextUrl.clone();
    const next = url.pathname + url.search;
    url.pathname = "/auth/login";
    url.search = `?next=${encodeURIComponent(next)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/teacher/:path*", "/student/:path*"],
};
