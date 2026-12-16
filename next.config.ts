import type { NextConfig } from "next";

const hostname = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname;

const nextConfig: NextConfig = {
  // 임시로 꺼둠 — use cache 작업 중간 확인용 (아직 "use cache" 선언 없음)
  cacheComponents: false,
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
