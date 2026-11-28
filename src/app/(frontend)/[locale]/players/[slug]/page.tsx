import { RichText } from "@payloadcms/richtext-lexical/react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import React from "react";

import { ExhibitCard } from "@/components/case/ExhibitCard";
import { formatDate } from "@/components/case/format";
import { JsonLd } from "@/components/case/JsonLd";
import { PlayerAvatar } from "@/components/case/PlayerAvatar";
import { Sparkline } from "@/components/case/Sparkline";
import { VerdictStamp } from "@/components/case/VerdictStamp";
import { Badge } from "@/components/retroui/badge";
import { Card, CardContent } from "@/components/retroui/card";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  badgesOf,
  getExhibits,
  getMedia,
  getPlayerBySlug,
  getQuip,
  getRecentScores,
  getWallPage,
  isDraft,
  verdictLabels,
} from "@/lib/cms";
import { alternates, localizedUrl } from "@/lib/seo";
import { PROVIDERS } from "@/lib/shame/types";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const [player, wall] = await Promise.all([
    getPlayerBySlug(slug, locale, await isDraft()),
    getWallPage(locale),
  ]);

  if (!player) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "Case" });
  const label = player.verdict ? verdictLabels(wall)[player.verdict] : null;
  const title = label ? `${player.nickname}: ${label}` : player.nickname;
  const description = label
    ? `${t("caseFile")} ${player.nickname}. ${t("shameIndex")}: ${player.shameIndex ?? 0}/100. ${wall.verdicts[player.verdict!].description}`
    : `${t("caseFile")} ${player.nickname}`;
  const url = localizedUrl(locale, `/players/${player.slug}`);

  return {
    title,
    description,
    alternates: alternates(locale, `/players/${player.slug}`),
    // The image comes from opengraph-image.tsx next to this page.
    openGraph: { title, description, url, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CaseFilePage({ params }: Props) {
  const { locale, slug } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const draft = await isDraft();
  const player = await getPlayerBySlug(slug, locale, draft);

  if (!player) {
    notFound();
  }

  const [t, common, status, wall, exhibits, scores] = await Promise.all([
    getTranslations("Case"),
    getTranslations("Common"),
    getTranslations("Status"),
    getWallPage(locale, draft),
    getExhibits(player.id),
    getRecentScores(player.id),
  ]);
  const labels = verdictLabels(wall);
  const verdict = player.verdict ?? null;
  const badges = badgesOf(player);
  const verdictQuip = verdict
    ? await getQuip(`verdict:${verdict}`, String(player.id), locale)
    : null;
  const exhibitQuips = await Promise.all(
    exhibits.map((match) => {
      const top = [...(match.signals ?? [])].sort(
        (a, b) => b.value * b.weight - a.value * a.weight,
      )[0];

      return top ? getQuip(`exhibit:${top.key}`, `${player.id}:${match.id}`, locale) : null;
    }),
  );

  const sources = PROVIDERS.map((provider) => ({
    provider,
    status: player.sources?.[provider]?.status ?? null,
  }));
  const hasPrivateSource = sources.some((source) => source.status === "private");

  const steamUrl =
    player.steam?.profileUrl ?? `https://steamcommunity.com/profiles/${player.steamId64}`;
  const leetifyUrl =
    player.leetifyEnabled === false
      ? null
      : `https://leetify.com/app/profile/${player.leetifyProfile || player.steamId64}`;
  const faceitUrl = player.faceitNickname
    ? `https://www.faceit.com/en/players/${encodeURIComponent(player.faceitNickname)}`
    : null;
  const profileLinks = [
    { key: "steam", label: t("steam"), href: steamUrl },
    leetifyUrl && { key: "leetify", label: t("leetify"), href: leetifyUrl },
    faceitUrl && { key: "faceit", label: t("faceit"), href: faceitUrl },
  ].filter((link): link is { key: string; label: string; href: string } => Boolean(link));

  const avatar = getMedia(player.avatar)?.url ?? player.steam?.avatarUrl ?? undefined;

  return (
    <article className="flex flex-col gap-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          url: localizedUrl(locale, `/players/${player.slug}`),
          dateModified: player.updatedAt,
          mainEntity: {
            "@type": "Person",
            name: player.nickname,
            image: avatar,
            sameAs: profileLinks.map((link) => link.href),
          },
        }}
      />

      <header className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <PlayerAvatar player={player} size="lg" />
        <div className="flex flex-1 flex-col gap-3">
          <p className="text-muted-foreground font-mono text-sm uppercase">{t("caseFile")}</p>
          <h1 className="text-5xl leading-none sm:text-7xl">{player.nickname}</h1>
          {verdictQuip && <p className="italic">{verdictQuip}</p>}
        </div>
        {verdict && (
          <div className="flex flex-col items-start gap-4 sm:items-end">
            <VerdictStamp verdict={verdict} label={labels[verdict]} size="lg" animate />
            <p className="font-mono text-sm">
              {t("shameIndex")}:{" "}
              <span className="font-head text-4xl">{player.shameIndex ?? 0}</span> {t("outOf")}
            </p>
          </div>
        )}
      </header>

      {verdict && <p className="max-w-3xl text-lg">{wall.verdicts[verdict].description}</p>}

      {hasPrivateSource && (
        <Card className="bg-accent">
          <CardContent>
            <h2 className="text-2xl">{wall.privateHeading}</h2>
            <p>{wall.privateText}</p>
          </CardContent>
        </Card>
      )}

      {player.bio && (
        <section aria-labelledby="bio-heading" className="flex flex-col gap-3">
          <h2 id="bio-heading" className="text-3xl">
            {t("chargeSheet")}
          </h2>
          <div className="max-w-3xl space-y-3">
            <RichText data={player.bio} />
          </div>
        </section>
      )}

      {badges.length > 0 && (
        <section aria-labelledby="badges-heading" className="flex flex-col gap-4">
          <h2 id="badges-heading" className="text-3xl">
            {t("badges")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {badges.map((badge) => {
              const icon = getMedia(badge.icon);

              return (
                <li key={badge.id}>
                  <Card className="h-full">
                    <CardContent className="flex gap-4">
                      {icon?.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={icon.url}
                          alt={icon.alt}
                          width={48}
                          height={48}
                          className="size-12 shrink-0"
                        />
                      ) : (
                        <span aria-hidden="true" className="text-4xl">
                          {badge.emoji}
                        </span>
                      )}
                      <div>
                        <h3 className="text-xl">{badge.name}</h3>
                        <p className="text-muted-foreground text-sm">{badge.description}</p>
                        <p className="mt-2 italic">{badge.roast}</p>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="exhibits-heading" className="flex flex-col gap-4">
        <h2 id="exhibits-heading" className="text-3xl">
          {t("exhibits")}
        </h2>
        {exhibits.length > 0 ? (
          <ol className="flex flex-col gap-6">
            {exhibits.map((match, index) => (
              <ExhibitCard
                key={match.id}
                match={match}
                index={index}
                locale={locale}
                quip={exhibitQuips[index]}
              />
            ))}
          </ol>
        ) : (
          <p>{wall.noExhibitsText}</p>
        )}
      </section>

      {scores.length > 1 && (
        <section aria-labelledby="trend-heading" className="flex flex-col gap-4">
          <h2 id="trend-heading" className="text-3xl">
            {t("trend")}
          </h2>
          <Sparkline scores={scores} trend={player.stats?.trend ?? 0} />
        </section>
      )}

      <section aria-labelledby="profiles-heading" className="flex flex-col gap-4">
        <h2 id="profiles-heading" className="text-3xl">
          {t("profiles")}
        </h2>
        <ul className="flex flex-wrap gap-3">
          {profileLinks.map((link) => (
            <li key={link.key}>
              <a
                href={link.href}
                rel="noopener noreferrer"
                target="_blank"
                className="border-border bg-card hover:bg-accent inline-flex min-h-11 items-center border-2 px-4 font-head text-lg uppercase shadow-sm"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <dl className="grid max-w-xl grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground font-mono uppercase">{t("lastSynced")}</dt>
          <dd>
            {player.stats?.lastSyncedAt
              ? formatDate(player.stats.lastSyncedAt, locale)
              : t("never")}
          </dd>
          <dt className="text-muted-foreground font-mono uppercase">{t("matchesAnalysed")}</dt>
          <dd>{player.stats?.matchesAnalysed ?? 0}</dd>
          <dt className="text-muted-foreground font-mono uppercase">{t("bans")}</dt>
          <dd>
            {player.steam?.vacBanned || player.steam?.gameBanned ? (
              <span className="flex gap-2">
                {player.steam?.vacBanned && <Badge variant="destructive">{t("vacBan")}</Badge>}
                {player.steam?.gameBanned && <Badge variant="destructive">{t("gameBan")}</Badge>}
              </span>
            ) : (
              t("noBans")
            )}
          </dd>
          <dt className="text-muted-foreground font-mono uppercase">{t("sources")}</dt>
          <dd>
            <ul>
              {sources.map((source) => (
                <li key={source.provider}>
                  {t("sourceStatus", {
                    provider: t(source.provider),
                    status: source.status ? status(source.status) : status("none"),
                  })}
                </li>
              ))}
            </ul>
          </dd>
        </dl>
      </section>

      <p>
        <Link href="/players" className="font-head text-xl underline uppercase">
          {common("backToWall")}
        </Link>
      </p>
    </article>
  );
}
