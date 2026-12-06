import type { NextConfig } from "next";

/** Where the Express API listens. Server-side only: the browser never learns this address. */
const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:4000").replace(
  /\/$/,
  "",
);
const dev = process.env.NODE_ENV !== "production";

/**
 * One origin for the browser: pages and `/api/*` are both served from the web address, so Better Auth's cookies are
 * first-party and the API needs no CORS for browsers. (In production Nginx does the same job; see docs/setup.md.)
 */
const config: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  reactStrictMode: true,
  experimental: {
    // A Copilot answer from a local 3B model can take a while, and documents may be up to 25 MB.
    proxyTimeout: 180_000,
    proxyClientMaxBodySize: "30mb",
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }];
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      `connect-src 'self'${dev ? " ws: wss:" : ""}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default config;
