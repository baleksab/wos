import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

import { LocaleSwitcher } from "./LocaleSwitcher";

const linkClass =
  "hover:bg-accent inline-flex min-h-11 items-center px-3 font-head text-lg tracking-wide uppercase";

export async function SiteHeader({ siteName }: { siteName: string }) {
  const t = await getTranslations("Navigation");

  return (
    <header className="border-border bg-primary border-b-4">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="font-head hover:bg-accent inline-flex min-h-11 items-center px-2 text-2xl tracking-wide uppercase"
        >
          {siteName}
        </Link>

        <div className="flex items-center gap-2">
          <nav aria-label={t("mainLabel")}>
            <ul className="flex">
              <li>
                <Link href="/" className={linkClass}>
                  {t("home")}
                </Link>
              </li>
              <li>
                <Link href="/players" className={linkClass}>
                  {t("wall")}
                </Link>
              </li>
            </ul>
          </nav>
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}
