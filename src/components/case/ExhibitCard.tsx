import { getTranslations } from "next-intl/server";

import { Badge } from "@/components/retroui/badge";
import { Card, CardContent, CardHeader } from "@/components/retroui/card";
import type { SignalKey } from "@/lib/shame/types";
import type { PlayerMatch } from "@/payload-types";

import { exhibitLetter, formatDate, formatKd } from "./format";

interface ExhibitCardProps {
  match: PlayerMatch;
  index: number;
  locale: string;
  quip?: string | null;
}

export async function ExhibitCard({ match, index, locale, quip }: ExhibitCardProps) {
  const [t, signalsT] = await Promise.all([getTranslations("Case"), getTranslations("Signals")]);
  const kd = formatKd(match.kills, match.deaths);
  const signals = [...(match.signals ?? [])].sort(
    (a, b) => b.value * b.weight - a.value * a.weight,
  );
  const result = match.result ?? "draw";

  const facts: [string, string | number | null | undefined][] = [
    [t("map"), match.map],
    [t("played"), match.dateKnown === false ? null : formatDate(match.playedAt, locale)],
    [
      t("result"),
      `${t(result)}${match.roundsFor != null ? ` ${match.roundsFor}:${match.roundsAgainst}` : ""}`,
    ],
    [t("kills"), match.kills],
    [t("deaths"), match.deaths],
    [t("kd"), kd],
    [t("adr"), match.adr],
  ];

  return (
    <li>
      <Card className="w-full">
        <CardHeader className="bg-foreground text-background flex flex-row items-center justify-between gap-3 px-4 py-2">
          <h3 className="text-xl">{t("exhibit", { letter: exhibitLetter(index) })}</h3>
          <p
            className="font-mono text-sm"
            aria-label={`${t("shameScore")}: ${match.shameScore ?? 0}`}
          >
            <span className="font-head text-primary text-3xl">{match.shameScore ?? 0}</span>
            <span aria-hidden="true">/100</span>
          </p>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {facts
              .filter(([, value]) => value != null && value !== "")
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground font-mono text-xs uppercase">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
          </dl>

          {signals.length > 0 && (
            <div>
              <h4 className="font-head mb-2 text-lg uppercase">{t("why")}</h4>
              <ul className="flex flex-wrap gap-2">
                {signals.map((signal) => (
                  <li key={signal.id ?? signal.key}>
                    <Badge variant="outline" className="h-auto py-1">
                      {signalsT(signal.key as SignalKey)}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {quip && <p className="border-border border-l-4 pl-3 italic">{quip}</p>}
        </CardContent>
      </Card>
    </li>
  );
}
