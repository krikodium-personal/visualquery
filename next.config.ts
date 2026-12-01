import type { NextConfig } from "next";

const MAIN_HOST = "^(www\\.)?questella\\.net$";
const APP_HOST = "^app\\.questella\\.net$";
const APP_SECTIONS = "dashboard|login|signup|account|surveys|automations|contacts|library|integrations|changelog";

const nextConfig: NextConfig = {
  // The survey builder lives on app.questella.net; the marketing site and public surveys on questella.net.
  async redirects() {
    return [
      {
        source: `/:section(${APP_SECTIONS})/:rest*`,
        has: [{ type: "host", value: MAIN_HOST }],
        destination: "https://app.questella.net/:section/:rest*",
        permanent: false,
      },
      { source: "/", has: [{ type: "host", value: APP_HOST }], destination: "/dashboard", permanent: false },
      {
        source: "/precios",
        has: [{ type: "host", value: APP_HOST }],
        destination: "https://questella.net/precios",
        permanent: false,
      },
      {
        source: "/s/:rest*",
        has: [{ type: "host", value: APP_HOST }],
        destination: "https://questella.net/s/:rest*",
        permanent: false,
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
