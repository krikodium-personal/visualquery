import type { Metadata } from "next";
import type { Lang } from "@/lib/i18n";

/**
 * Public origin of the marketing site, used for canonical URLs, Open Graph images, the
 * sitemap and structured data. Set SITE_URL (for example in wrangler vars) if the landing
 * moves to another domain, such as questella.net or excelcius.me/es/questella. robots.txt and the sitemap
 * are built at deploy time, so they read it during the build.
 */
export const SITE_URL = (process.env.SITE_URL || "https://survey.excelcius.me").replace(/\/+$/, "");

/** The Excelcius suite that Questella belongs to (publisher in structured data). */
export const EXCELCIUS_URL = "https://excelcius.me/";

const OG_LOCALE: Record<Lang, string> = { es: "es_LA", en: "en_US" };

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function ogImagePath(lang: Lang): string {
  return `/og/questella-${lang}.png`;
}

type PageMeta = {
  lang: Lang;
  /** Path of the page on the marketing site, e.g. "/" or "/precios". */
  path: string;
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
};

/**
 * Title, description, canonical, Open Graph and Twitter Card for a public page.
 * Both languages are served on the same URL (chosen by cookie or browser language), so
 * there are no hreflang alternates yet: they need one URL per language (/es/, /en/).
 */
export function pageMetadata({ lang, path, title, description, ogTitle, ogDescription }: PageMeta): Metadata {
  const image = {
    url: ogImagePath(lang),
    width: 1200,
    height: 630,
    alt: ogTitle ?? title,
  };
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: path },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: "website",
      siteName: "Questella",
      locale: OG_LOCALE[lang],
      alternateLocale: [OG_LOCALE[lang === "es" ? "en" : "es"]],
      url: path,
      title: ogTitle ?? title,
      description: ogDescription ?? description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle ?? title,
      description: ogDescription ?? description,
      images: [image.url],
    },
  };
}
