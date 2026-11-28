"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { locales } from "@/i18n/config";

const names: Record<(typeof locales)[number], string> = { en: "English", "sr-Latn": "Srpski" };

export function LocaleSwitcher() {
  const t = useTranslations("Navigation");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <ul className="flex gap-1" aria-label={useTranslations("Common")("language")}>
      {locales.map((locale) => (
        <li key={locale}>
          <Link
            href={pathname}
            locale={locale}
            hrefLang={locale}
            lang={locale}
            aria-current={locale === current ? "true" : undefined}
            aria-label={locale === current ? undefined : t("switchTo", { language: names[locale] })}
            className="border-border data-[current=true]:bg-foreground data-[current=true]:text-background hover:bg-accent inline-flex min-h-11 min-w-11 items-center justify-center border-2 px-2 font-mono text-xs font-bold uppercase"
            data-current={locale === current}
          >
            {locale === "en" ? "EN" : "SR"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
