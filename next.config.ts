import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */

  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**', // Allow all images
      },
    ],
  },
  serverExternalPackages: ['puppeteer', 'puppeteer-core', '@sparticuz/chromium', '@prisma/client', 'prisma'],
};

export default nextConfig;
