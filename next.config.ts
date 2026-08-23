import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,

  /**
   * The sessions surface moved from `/dashboard/chat` to `/dashboard/plan`, because the
   * sidebar calls it "MVP Plan" and a route that disagrees with its own label is a small
   * lie that compounds.
   *
   * Permanent, and it carries the session id: a founder who bookmarked one conversation, or
   * pasted a link into Slack, lands on that same conversation rather than on a 404 or on the
   * index. Redirecting the parent alone would quietly lose which session they meant.
   */
  async redirects() {
    return [
      { source: "/dashboard/chat", destination: "/dashboard/plan", permanent: true },
      {
        source: "/dashboard/chat/:sessionId",
        destination: "/dashboard/plan/:sessionId",
        permanent: true,
      },
    ];
  },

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
