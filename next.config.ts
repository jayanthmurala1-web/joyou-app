import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the Docker build (see Dockerfile) makes a self-contained server; Vercel builds as before.
  output: process.env.DOCKER_BUILD ? "standalone" : undefined,
  // playwright-core reads this file at load; Vercel's file tracing misses it.
  outputFileTracingIncludes: { "/**": ["./node_modules/playwright-core/browsers.json"] },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        // Nobody may frame Joyou (stops clickjacking the OAuth "Allow" button).
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;
