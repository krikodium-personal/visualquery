import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE } from "@/lib/i18n";

/**
 * Entry point for links from other sites (the Excelcius hub): /idioma?lang=en|es saves the
 * language for the public site and sends the visitor to the home page.
 */
export function GET(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  const res = NextResponse.redirect(new URL("/", request.url));
  if (lang === "es" || lang === "en") {
    res.cookies.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return res;
}
