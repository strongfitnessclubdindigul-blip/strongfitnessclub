import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // PGlite ships WebAssembly + data files; load it with Node instead of bundling
  serverExternalPackages: ["@electric-sql/pglite"],
  // Admin forms upload photos (member photo, signature, front/back of old paper forms).
  // Kept under Vercel's 4.5 MB request limit; photos are resized in the browser first.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    // Ready-made files instead of Vercel's metered optimiser (see src/lib/image-loader.ts)
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    imageSizes: [96, 384],
    deviceSizes: [640, 828, 1360],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
      // The front-desk QR scanner needs the camera; nothing else on the site does
      { source: "/admin/:path*", headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" }] },
      // Static photos only (never the /exercises/[slug] pages themselves)
      ...["/images/:file", "/images/r/:file", "/exercises/:slug/:file([01][.]webp)"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
