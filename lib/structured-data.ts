import type { Lang } from "@/lib/i18n";
import type { Content } from "@/components/marketing/content";
import { PLANS } from "@/lib/plans";
import { EXCELCIUS_URL, SITE_URL, absoluteUrl, ogImagePath } from "@/lib/seo";

/**
 * Structured data for the home page: the Excelcius organization, the Questella site, the
 * app with its public prices, and the FAQ exactly as it is shown on the page.
 */
export function homeStructuredData(lang: Lang, t: Content): Record<string, unknown> {
  const organizationId = `${EXCELCIUS_URL}#organization`;
  const offers = PLANS.filter((plan) => plan.monthly !== null).map((plan) => ({
    "@type": "Offer",
    name: t.pricing.plans[plan.id].name,
    price: String(plan.monthly),
    priceCurrency: "USD",
    url: absoluteUrl("/precios"),
  }));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "Excelcius",
        url: EXCELCIUS_URL,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Questella",
        url: absoluteUrl("/"),
        inLanguage: lang,
        publisher: { "@id": organizationId },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#software`,
        name: "Questella",
        url: absoluteUrl("/"),
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: ["es", "en"],
        description: t.meta.homeDescription,
        image: absoluteUrl(ogImagePath(lang)),
        offers,
        publisher: { "@id": organizationId },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        inLanguage: lang,
        mainEntity: t.faq.items.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}
