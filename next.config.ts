import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    // Changes every deploy → new service worker bytes → "update available" prompt.
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()),
  },
  reactStrictMode: true,
  serverExternalPackages: ["mongoose", "@react-pdf/renderer", "bcryptjs"],
  // Bundle PDF fonts with the routes that render reports.
  outputFileTracingIncludes: {
    "/api/likes/pdf": ["./src/lib/pdf/fonts/**/*"],
    "/api/admin/modules/[id]/catalogue": ["./src/lib/pdf/fonts/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [{ pathname: "/uploads/**" }, { pathname: "/icons/**" }],
  },
  // Allow the dev server to be opened through VS Code / Microsoft dev tunnels.
  allowedDevOrigins: ["*.devtunnels.ms"],
  experimental: {
    // Keep visited screens in the client router cache so back/forward and tab switches are instant.
    staleTimes: { dynamic: 60, static: 300 },
    optimizePackageImports: ["lucide-react", "motion", "radix-ui"],
    serverActions: {
      bodySizeLimit: "4mb",
      // Server Actions reject requests whose Origin differs from the forwarded host (CSRF guard).
      // Trust the dev tunnel domain plus local ports, and any extra hosts from ALLOWED_ORIGINS.
      allowedOrigins: [
        "*.devtunnels.ms",
        "localhost:3000",
        "localhost:3001",
        ...(process.env.ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean) ?? []),
      ],
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/admin/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
