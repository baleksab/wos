import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import React from "react";

import { PlayerCard } from "@/components/case/PlayerCard";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getPlayers, getWallPage, isDraft, verdictLabels } from "@/lib/cms";
import { VERDICTS, type Verdict } from "@/lib/shame/types";
import { alternates, localizedUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verdict?: string }>;
};

const WALL: Verdict[] = ["hall-of-shame", "wall-material", "probation"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const wall = await getWallPage(locale);
  const title = wall.seo?.title || wall.heading;
  const description = wall.seo?.description || wall.intro;

  return {
    title,
    description,
    alternates: alternates(locale, "/players"),
    openGraph: { title, description, url: localizedUrl(locale, "/players") },
  };
}

export default async function WallPageRoute({ params, searchParams }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const { verdict: requested } = await searchParams;
  const filter = VERDICTS.find((verdict) => verdict === requested) ?? null;
  const draft = await isDraft();
  const [wall, players, t] = await Promise.all([
    getWallPage(locale, draft),
    getPlayers(locale, draft),
    getTranslations("Wall"),
  ]);
  const labels = verdictLabels(wall);

  const onWall = players.filter(
    (player) =>
      player.verdict && WALL.includes(player.verdict) && (!filter || player.verdict === filter),
  );
  const acquitted = players.filter((player) => !player.verdict || player.verdict === "innocent");
  const showAcquitted = !filter || filter === "innocent";

  const filters: { key: Verdict | null; label: string }[] = [
    { key: null, label: t("filterAll") },
    ...VERDICTS.slice()
      .reverse()
      .map((verdict) => ({ key: verdict, label: labels[verdict] })),
  ];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-5xl leading-none sm:text-6xl">{wall.heading}</h1>
        <p className="max-w-2xl text-lg">{wall.intro}</p>
      </header>

      <nav aria-label={t("filterLabel")}>
        <ul className="flex flex-wrap gap-2">
          {filters.map(({ key, label }) => (
            <li key={key ?? "all"}>
              <Link
                href={key ? { pathname: "/players", query: { verdict: key } } : "/players"}
                aria-current={filter === key ? "true" : undefined}
                className={cn(
                  "border-border inline-flex min-h-11 items-center border-2 px-4 font-head text-lg uppercase shadow-sm",
                  filter === key ? "bg-foreground text-background" : "bg-card hover:bg-accent",
                )}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {filter !== "innocent" && (
        <section aria-label={wall.heading}>
          {onWall.length > 0 ? (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {onWall.map((player) => (
                <li key={player.id}>
                  <PlayerCard player={player} verdictLabels={labels} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">{wall.emptyState}</p>
          )}
        </section>
      )}

      {showAcquitted && acquitted.length > 0 && (
        <section aria-labelledby="acquitted-heading" className="flex flex-col gap-4">
          <h2 id="acquitted-heading" className="text-3xl">
            {wall.acquittedHeading}
          </h2>
          <p>{wall.acquittedIntro}</p>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {acquitted.map((player) => (
              <li key={player.id}>
                <PlayerCard player={player} verdictLabels={labels} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
