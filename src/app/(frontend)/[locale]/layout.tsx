import type { Metadata } from "next";
import { Anton, Space_Grotesk, Space_Mono } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import React from "react";

import { LivePreview } from "@/components/site/LivePreview";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { routing } from "@/i18n/routing";
import { getSite } from "@/lib/cms";
import { alternates, siteUrl } from "@/lib/seo";
import "./globals.css";

// Self-hosted by next/font at build time, with font-display: swap.
const anton = Anton({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  variable: "--font-anton",
  display: "swap",
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  variable: "--font-space-grotesk",
  display: "swap",
});
const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-space-mono",
  display: "swap",
});

// Pages read live data from the database, so they are rendered per request.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const site = await getSite(locale);

  return {
    metadataBase: new URL(siteUrl()),
    title: { default: site.seo?.title || site.siteName, template: `%s | ${site.siteName}` },
    description: site.seo?.description || site.tagline,
    alternates: alternates(locale, "/"),
    openGraph: { siteName: site.siteName, locale, type: "website" },
  };
}

export default async function RootLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { children, params } = props;
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const [t, site, draft] = await Promise.all([
    getTranslations("Common"),
    getSite(locale),
    draftMode(),
  ]);

  return (
    <html
      lang={locale}
      className={`${anton.variable} ${spaceGrotesk.variable} ${spaceMono.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <NextIntlClientProvider>
          <a
            className="focus:bg-primary focus:text-primary-foreground focus:border-border sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:border-2 focus:p-4 focus:shadow-md"
            href="#main-content"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader siteName={site.siteName} />
          <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
          <SiteFooter siteName={site.siteName} note={site.footerNote} />
          {draft.isEnabled && <LivePreview />}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
