import type { Metadata } from "next";

import { defaultLocale, locales } from "@/i18n/config";

import { getEnv } from "./env";

export function siteUrl(): string {
  return getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
}

/** Absolute URL of a page. English has no prefix, other locales do. */
export function localizedUrl(locale: string, path: string): string {
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  const suffix = path === "/" ? "" : path;

  return `${siteUrl()}${prefix}${suffix}` || siteUrl();
}

/** Canonical and hreflang alternates for a page. */
export function alternates(locale: string, path: string): Metadata["alternates"] {
  return {
    canonical: localizedUrl(locale, path),
    languages: {
      ...Object.fromEntries(locales.map((code) => [code, localizedUrl(code, path)])),
      "x-default": localizedUrl(defaultLocale, path),
    },
  };
}
