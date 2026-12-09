import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ALL_SESSION_COOKIES,
  inferPortalFromPathname,
  LEGACY_SESSION_COOKIE,
  parsePortalHeader,
  PORTAL_COOKIE_MAP,
  portalLoginPath,
} from "@/lib/portal-auth";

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
  "/doctors/forgot-password",
  "/doctors/reset-password",
  "/lawyer/login",
  "/lawyer/register",
  "/lawyer/forgot-password",
  "/lawyer/reset-password",
  "/fitness/trainer/login",
  "/fitness/trainer/register",
  "/fitness/trainer/forgot-password",
  "/fitness/trainer/reset-password",
  "/fitness/trainer/verify-otp",
  "/salons/login",
  "/salons/register",
  "/salons/forgot-password",
  "/salons/reset-password",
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
  "/api/files/",
  "/api/contact",
  "/api/payments/razorpay/webhook",
  "/api/media/",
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

  // 4. Check role-isolated portal session cookie
  const isApi = pathname.startsWith("/api/");
  const explicitPortal = parsePortalHeader(request.headers.get("x-fdf-portal"));
  const portal = explicitPortal ?? inferPortalFromPathname(pathname);

  let hasSession = false;
  if (isApi) {
    if (portal && request.cookies.get(PORTAL_COOKIE_MAP[portal])?.value) {
      hasSession = true;
    } else {
      hasSession = ALL_SESSION_COOKIES.some((name) => Boolean(request.cookies.get(name)?.value));
    }
  } else if (portal) {
    hasSession = Boolean(
      request.cookies.get(PORTAL_COOKIE_MAP[portal])?.value ||
        request.cookies.get(LEGACY_SESSION_COOKIE)?.value,
    );
  } else {
    hasSession = ALL_SESSION_COOKIES.some((name) => Boolean(request.cookies.get(name)?.value));
  }

  // The mobile app authenticates with a bearer token, which the route handler
  // checks. The cookie gate below is for the website. Public catalogs stay
  // public inside the mobile handler.
  if (
    isApi &&
    (request.headers.get("x-fdf-client") || "").toLowerCase() === "mobile" &&
    (request.headers.get("x-fdf-requested-with") || "").toLowerCase() === "fdf"
  ) {
    return NextResponse.next();
  }

  // Unauthenticated access
  if (!hasSession) {
    if (isApi) {
      return NextResponse.json(
        { error: "Authentication required to access this service.", code: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    const returnTo = `${pathname}${search || ""}`;
    const loginUrl = new URL(portalLoginPath(portal), request.url);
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
