import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** App sections live behind a login (app.questella.net); only the marketing site is crawled. */
const PRIVATE_PATHS = [
  "/dashboard",
  "/login",
  "/signup",
  "/account",
  "/surveys",
  "/automations",
  "/contacts",
  "/library",
  "/integrations",
  "/changelog",
  "/idioma",
  "/api/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
