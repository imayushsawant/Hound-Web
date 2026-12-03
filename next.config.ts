import type { NextConfig } from "next";

const config: NextConfig = {
  async headers() {
    return [
      {
        source:
          "/:section(app|workspace|sign-in|sign-up|onboarding|api|__clerk)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default config;
