import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    "/api/contracts/[id]/export/pdf": ["./public/fonts/**/*"],
    "/api/contracts/[id]/admin-sign": ["./public/fonts/**/*"],
    "/api/contracts/[id]/send-pdf": ["./public/fonts/**/*"],
    "/api/sign/[token]": ["./public/fonts/**/*"],
    "/api/invoices/[id]/export/pdf": ["./public/fonts/**/*"],
    "/api/invoices/[id]/send": ["./public/fonts/**/*"],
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
