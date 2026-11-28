import NextLink from "next/link";
import { getTranslations } from "next-intl/server";

export async function SiteFooter({ siteName, note }: { siteName: string; note: string }) {
  const t = await getTranslations("Footer");

  return (
    <footer
      aria-label={t("label")}
      className="border-border bg-foreground text-background border-t-4"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:px-6">
        <p className="font-head text-xl tracking-wide uppercase">{siteName}</p>
        <p className="max-w-2xl text-sm">{note}</p>
        <NextLink
          href="/admin"
          className="text-primary inline-flex min-h-11 w-fit items-center font-mono text-xs underline"
        >
          {t("adminLink")}
        </NextLink>
      </div>
    </footer>
  );
}
