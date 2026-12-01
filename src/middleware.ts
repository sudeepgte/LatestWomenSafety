import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Exact public route allowlist
const PUBLIC_EXACT_ROUTES = new Set([
  "/",
  "/about",
  "/contact",
  "/faq",
  "/terms",
  "/privacy",
  "/login",
  "/register",
  "/users/register",
  "/forgot-password",
  "/reset-password",
  "/verify-otp",
  "/partner",
  "/doctors/login",
  "/doctors/register",
  "/lawyer/login",
  "/lawyer/register",
  "/fitness/trainer/login",
  "/fitness/trainer/register",
  "/fitness/trainer/forgot-password",
  "/fitness/trainer/reset-password",
  "/fitness/trainer/verify-otp",
  "/salons/login",
  "/salons/register",
  "/centres/login",
  "/centres/registerCentre",
  "/martial-arts/centre/login",
  "/martial-arts/centre/register",
  "/women-events/host/login",
  "/women-events/host/register",
  "/entrepreneur/login",
  "/entrepreneur/register",
  "/investor/login",
  "/investor/register",
  "/admin/login",
]);

// Public route prefixes
const PUBLIC_PREFIXES = [
  "/api/auth/",
  "/api/health",
  "/api/ready",
  "/api/locations/",
  "/api/contact",
  "/api/payments/razorpay/webhook",
  "/_next/",
  "/favicon.ico",
  "/static/",
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Check exact public routes
  if (PUBLIC_EXACT_ROUTES.has(pathname)) {
    return NextResponse.next();
  }

  // 2. Check public prefix routes
  for (const prefix of PUBLIC_PREFIXES) {
    if (pathname.startsWith(prefix)) {
      return NextResponse.next();
    }
  }

  // 3. Static assets & media files
  if (
    pathname.startsWith("/images/") ||
    pathname.startsWith("/icons/") ||
    pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|map)$/i)
  ) {
    return NextResponse.next();
  }

  // 4. Check session cookie
  const sessionToken = request.cookies.get("fdf_session")?.value;

  // Unauthenticated access
  if (!sessionToken) {
    // If it's an API request, return 401 JSON
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication required to access this service.", code: "UNAUTHENTICATED" },
        { status: 401 }
      );
    }

    // For web page routes: redirect to /login with returnTo query param
    const returnTo = `${pathname}${search || ""}`;
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("returnTo", returnTo);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for Next.js internal files:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
