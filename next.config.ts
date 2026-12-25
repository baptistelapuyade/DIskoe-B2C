import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Profile image uploads go through a Server Action (limit is 5 MB plus form overhead).
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    // Sent with every page. The CSP only covers embedding, base URL and plug-ins:
    // a script policy needs nonces and is a step of its own.
    // A future embeddable widget needs its own route with an exception here.
    const security = [
      {
        key: "Content-Security-Policy",
        value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
      },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
    ];
    const noStore = [{ key: "Cache-Control", value: "no-store" }];

    return [
      { source: "/:path*", headers: security },
      { source: "/organizer", headers: noStore },
      { source: "/organizer/:path*", headers: noStore },
      { source: "/internal/:path*", headers: noStore },
      { source: "/login", headers: noStore },
      { source: "/auth/:path*", headers: noStore },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  silent: true,
  telemetry: false,
  sourcemaps: {
    disable: true,
  },
});
