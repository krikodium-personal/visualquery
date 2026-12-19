import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

/** Public marketing pages. Draft legal pages (privacidad, seguridad) stay out while they're noindex. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/precios"), lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/cookies"), lastModified, changeFrequency: "yearly", priority: 0.2 },
  ];
}
