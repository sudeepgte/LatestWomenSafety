import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://cdn.razorpay.com"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://cdn.razorpay.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self' ws: wss: https://api.razorpay.com https://lumberjack.razorpay.com",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const appOriginHost = (() => {
  try {
    return process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: Array.from(
    new Set(["localhost", "127.0.0.1", "192.168.0.9", ...(appOriginHost ? [appOriginHost] : [])]),
  ),
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/api/files/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; frame-ancestors 'self'; object-src 'self'",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/lawyers/register", destination: "/lawyer/register", permanent: false },
      { source: "/lawyers/login", destination: "/lawyer/login", permanent: false },
      { source: "/lawyers/dashboard", destination: "/lawyer/dashboard", permanent: false },
      { source: "/lawyers/profile-completion", destination: "/lawyer/profile-completion", permanent: false },
      { source: "/lawyer", destination: "/lawyers", permanent: false },
      { source: "/admin/loginAdmin", destination: "/admin/login", permanent: false },
      { source: "/admin/adminDashboard", destination: "/admin/dashboard", permanent: false },
      { source: "/women-events/organizer/edit-profile", destination: "/women-events/organizer/profile-completion", permanent: false },
      { source: "/women-events/host/dashboard", destination: "/women-events/organizer/dashboard", permanent: false },
      { source: "/centres/allacceptedcentres", destination: "/centres/allcentres", permanent: false },
      { source: "/centres", destination: "/centres/allcentres", permanent: false },
      { source: "/martial-arts", destination: "/centres/allcentres", permanent: false },
      { source: "/martial-arts/my-enrollments", destination: "/centres/my-enrollments", permanent: false },
      { source: "/martial-arts/my-enrollments/:id", destination: "/centres/my-enrollments", permanent: false },
      { source: "/martial-arts/centre/register", destination: "/centres/registerCentre", permanent: false },
      { source: "/martial-arts/centre/login", destination: "/centres/login", permanent: false },
      { source: "/martial-arts/centre/profile-completion", destination: "/centres/profile-completion", permanent: false },
      { source: "/martial-arts/centre/verification-status", destination: "/centres/verification-status", permanent: false },
      { source: "/martial-arts/centre/dashboard", destination: "/centres/dashboard", permanent: false },
      { source: "/martial-arts/centre/batches", destination: "/centres/batches", permanent: false },
      { source: "/martial-arts/centre/students", destination: "/centres/students", permanent: false },
      { source: "/martial-arts/centre/attendance", destination: "/centres/attendance", permanent: false },
      { source: "/martial-arts/centre/grading", destination: "/centres/grading", permanent: false },
      { source: "/martial-arts/centre/instructors", destination: "/centres/instructors", permanent: false },
      { source: "/martial-arts/centre/past-sessions", destination: "/centres/past-sessions", permanent: false },
      { source: "/martial-arts/centre/finance", destination: "/centres/finance", permanent: false },
      { source: "/martial-arts/centre/settings", destination: "/centres/settings", permanent: false },
      { source: "/martial-arts/centre/:id", destination: "/centres/details/:id", permanent: false },
      { source: "/fitness/bookings", destination: "/fitness/my-bookings", permanent: false },
      { source: "/index.html", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
