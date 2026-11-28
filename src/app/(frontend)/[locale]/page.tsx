import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import React from "react";

import { PlayerCard } from "@/components/case/PlayerCard";
import { buttonVariants } from "@/components/retroui/button";
import { Card, CardContent, CardHeader } from "@/components/retroui/card";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getHomePage, getPlayers, getWallPage, isDraft, verdictLabels } from "@/lib/cms";
import { alternates, localizedUrl } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const home = await getHomePage(locale);
  const title = home.seo?.title || home.heading;
  const description = home.seo?.description || home.intro;

  return {
    title: { absolute: title },
    description,
    alternates: alternates(locale, "/"),
    openGraph: { title, description, url: localizedUrl(locale, "/") },
  };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const draft = await isDraft();
  const [home, wall, players, t] = await Promise.all([
    getHomePage(locale, draft),
    getWallPage(locale, draft),
    getPlayers(locale, draft),
    getTranslations("Wall"),
  ]);
  const labels = verdictLabels(wall);
  const hall = players
    .filter((player) => player.verdict && player.verdict !== "innocent")
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col items-start gap-5 py-6">
        <h1 className="text-5xl leading-none sm:text-7xl">{home.heading}</h1>
        <p className="max-w-2xl text-lg">{home.intro}</p>
        <Link href="/players" className={buttonVariants({ size: "lg" })}>
          {home.ctaLabel}
        </Link>
      </section>

      {hall.length > 0 && (
        <section aria-labelledby="hall-heading" className="flex flex-col gap-4">
          <h2 id="hall-heading" className="text-3xl">
            {wall.verdicts["hall-of-shame"].name}
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hall.map((player) => (
              <li key={player.id}>
                <PlayerCard player={player} verdictLabels={labels} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {hall.length === 0 && <p className="text-muted-foreground">{t("noPlayers")}</p>}

      <section aria-labelledby="steps-heading" className="flex flex-col gap-4">
        <h2 id="steps-heading" className="text-3xl">
          {home.stepsHeading}
        </h2>
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {(home.steps ?? []).map((step, index) => (
            <li key={step.id ?? index}>
              <Card className="h-full">
                <CardHeader>
                  <p className="font-head text-primary text-foreground bg-primary w-fit border-2 px-3 text-3xl">
                    {index + 1}
                  </p>
                  <h3 className="mt-2 text-xl">{step.title}</h3>
                </CardHeader>
                <CardContent>
                  <p>{step.text}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
