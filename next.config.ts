import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  // ============ SEO METADATA ============
  htmlLimitedBots: /.*/,

  // ============ IMAGE OPTIMIZATION ============
  images: {
    // Optimized: Next resizes + converts remote photos to AVIF/WebP per device (needs `sharp`, bundled with Next).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
      {
        protocol: "https",
        hostname: "**.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "cdn.pixabay.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "www.tripplannersindia.com",
      },
    ],
    // WebP only: AVIF is much slower to encode on the server, which delays first loads on an empty cache.
    formats: ["image/webp"],
    // Photos never change: keep optimized copies for 30 days, so remote hosts are asked rarely.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Fewer widths = fewer cached variants and fewer fetches from remote hosts (Wikimedia rate-limits
    // bursts), and no 2048/3840px downloads on large screens.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [128, 256, 384],
  },

  // ============ COMPRESSION ============
  compress: true,

  // ============ HEADERS FOR SEO & SECURITY ============
  async headers() {
    return [
      {
        // Security headers for ALL routes
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
      {
        // Static assets ONLY — immutable long-term cache
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // HTML pages & API routes — short cache so Google gets fresh content
        source: "/((?!_next/static).*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },

  // ============ REDIRECTS ============
  async redirects() {
    return [
      // 301 Permanent Redirects for SEO clean-up
      {
        source: "/$",
        destination: "/",
        permanent: true,
      },
      {
        source: "/&",
        destination: "/",
        permanent: true,
      },
      // Festivals Redirects
      {
        source: "/festivals/mewar",
        destination: "/festivals/mewar-festival",
        permanent: true,
      },
      {
        source: "/festivals/teej",
        destination: "/festivals/teej-festival",
        permanent: true,
      },
      // Shopping Redirects
      {
        source: "/shopping/sardar-market",
        destination: "/shopping/sardar-market-clock-tower",
        permanent: true,
      },
      {
        source: "/shopping/hathi-pol",
        destination: "/shopping/hathi-pol-bazaar",
        permanent: true,
      },
      // Separate Hindi URLs are switched off (HINDI_PAGES_ENABLED in lib/i18n.ts): send every /hi URL
      // to its English page. Renamed slugs go straight to the final URL (no redirect chain).
      { source: "/hi/festivals/mewar", destination: "/festivals/mewar-festival", permanent: true },
      { source: "/hi/festivals/teej", destination: "/festivals/teej-festival", permanent: true },
      { source: "/hi/shopping/sardar-market", destination: "/shopping/sardar-market-clock-tower", permanent: true },
      { source: "/hi/shopping/hathi-pol", destination: "/shopping/hathi-pol-bazaar", permanent: true },
      { source: "/hi", destination: "/", permanent: true },
      { source: "/hi/:path*", destination: "/:path*", permanent: true },
      // Legacy redirects
      {
        source: "/hotels",
        destination: "/places",
        permanent: true,
      },
    ];
  },

  // ============ PERFORMANCE ============
  poweredByHeader: false, // Remove X-Powered-By header
  reactStrictMode: true,

  // ============ EXPERIMENTAL & OUTPUT ============
  outputFileTracingRoot: process.cwd(),

  experimental: {
    optimizeCss: true,
  },
};

export default nextConfig;