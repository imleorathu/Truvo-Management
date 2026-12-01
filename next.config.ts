import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const backendApiOrigin = process.env.BACKEND_API_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  output: process.env.DOCKER_BUILD === "true" ? "standalone" : undefined,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "motion", "date-fns"],
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  async rewrites() {
    if (!backendApiOrigin) {
      return [];
    }
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendApiOrigin}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
