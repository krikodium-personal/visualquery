import type { NextConfig } from "next";

// Everything now lives on one host: https://survey.excelcius.me (site, public surveys and builder).
// The former hosts redirect there, keeping the path (so shared /s/... links keep working).
const OLD_HOSTS = "^((www\\.|app\\.)?questella\\.net|measure\\.excelcius\\.me)$";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The root has no path to carry over, so it needs its own rule.
      { source: "/", has: [{ type: "host", value: OLD_HOSTS }], destination: "https://survey.excelcius.me/", permanent: true },
      {
        source: "/:path+",
        has: [{ type: "host", value: OLD_HOSTS }],
        destination: "https://survey.excelcius.me/:path*",
        permanent: true,
      },
    ];
  },
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
