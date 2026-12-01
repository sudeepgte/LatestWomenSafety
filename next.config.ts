import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com",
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

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
      { source: "/fitness/bookings", destination: "/fitness/my-bookings", permanent: false },
      { source: "/index.html", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
