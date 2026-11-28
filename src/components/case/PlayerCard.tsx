import { getTranslations } from "next-intl/server";

import { Card, CardContent } from "@/components/retroui/card";
import { Link } from "@/i18n/navigation";
import type { Verdict } from "@/lib/shame/types";
import type { Player } from "@/payload-types";

import { PlayerAvatar } from "./PlayerAvatar";
import { VerdictStamp } from "./VerdictStamp";

interface PlayerCardProps {
  player: Player;
  verdictLabels: Record<Verdict, string>;
}

export async function PlayerCard({ player, verdictLabels }: PlayerCardProps) {
  const [t, status] = await Promise.all([getTranslations("Wall"), getTranslations("Status")]);
  const verdict = player.verdict ?? null;
  const topBadge = (player.badges ?? []).find((badge) => typeof badge === "object");

  return (
    <Card className="hover:bg-accent relative transition-colors focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-secondary">
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <PlayerAvatar player={player} size="md" />
          <div className="min-w-0">
            <h3 className="truncate text-2xl">
              <Link
                href={`/players/${player.slug}`}
                className="focus-visible:outline-none after:absolute after:inset-0 hover:underline"
              >
                {player.nickname}
              </Link>
            </h3>
            {verdict ? (
              <VerdictStamp verdict={verdict} label={verdictLabels[verdict]} className="mt-1" />
            ) : (
              <p className="text-muted-foreground font-mono text-xs">{status("none")}</p>
            )}
          </div>
        </div>

        {verdict && (
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="border-border border-2 p-2">
              <dt className="text-muted-foreground font-mono text-[0.7rem] uppercase">
                {t("shameIndex")}
              </dt>
              <dd className="font-head text-3xl">{player.shameIndex ?? 0}</dd>
            </div>
            <div className="border-border border-2 p-2">
              <dt className="text-muted-foreground font-mono text-[0.7rem] uppercase">
                {t("worstScore")}
              </dt>
              <dd className="font-head text-3xl">{player.stats?.worstScore ?? 0}</dd>
            </div>
            <div className="border-border border-2 p-2">
              <dt className="text-muted-foreground font-mono text-[0.7rem] uppercase">
                {t("exhibitCount")}
              </dt>
              <dd className="font-head text-3xl">{player.stats?.exhibitCount ?? 0}</dd>
            </div>
          </dl>
        )}

        {typeof topBadge === "object" && (
          <p className="text-sm">
            <span className="text-muted-foreground font-mono text-xs uppercase">
              {t("topBadge")}:{" "}
            </span>
            <span aria-hidden="true">{topBadge.emoji} </span>
            <strong>{topBadge.name}</strong>
          </p>
        )}
      </CardContent>
    </Card>
  );
}
