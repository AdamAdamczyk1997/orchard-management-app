import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Allow multipart overhead above the separately enforced 5 MiB workbook limit.
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
