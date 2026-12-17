import type { NextConfig } from "next";

const hostname = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: hostname,
        pathname: "/storage/v1/object/public/product-images/**",
      },
      {
        protocol: "https",
        hostname: hostname,
        pathname: "/storage/v1/object/public/user-profile/**",
      },
      {
        protocol: "https",
        hostname: hostname,
        pathname: "/storage/v1/object/public/inquiry-images/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
