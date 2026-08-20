import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,

  experimental: {
    /**
     * Avatar uploads travel through a server action as FormData, and the default cap is 1MB —
     * small enough that most photos straight off a phone would fail before the action ran, with
     * an opaque error. 5MB matches the backend's own limit, so there is exactly ONE size rule
     * and the user gets the backend's wording when they exceed it.
     */
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
