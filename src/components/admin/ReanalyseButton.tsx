"use client";

import { Button, toast, useDocumentInfo, useTranslation } from "@payloadcms/ui";
import { useState } from "react";

const texts = {
  en: {
    label: "Re-analyse",
    busy: "Analysing...",
    hint: "Fetches the latest matches and recomputes the verdict.",
    saveFirst: "Save and publish the player first.",
    done: "Analysis finished",
    noMatches: "No matches found",
    failed: "Analysis failed",
  },
  "rs-latin": {
    label: "Analiziraj ponovo",
    busy: "Analiziram...",
    hint: "Povlači poslednje mečeve i ponovo računa presudu.",
    saveFirst: "Prvo sačuvaj i objavi igrača.",
    done: "Analiza je gotova",
    noMatches: "Nije pronađen nijedan meč",
    failed: "Analiza nije uspela",
  },
} as const;

export function ReanalyseButton() {
  const { id } = useDocumentInfo();
  const { i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const t = i18n.language === "rs-latin" ? texts["rs-latin"] : texts.en;

  async function run() {
    setBusy(true);

    try {
      const response = await fetch(`/api/players/${id}/reanalyse`, {
        method: "POST",
        credentials: "include",
      });
      const body = (await response.json()) as {
        verdict?: string;
        message?: string;
        matchesAnalysed?: number;
        sources?: Record<string, { status: string; lastError?: string }>;
      };

      if (!response.ok) {
        throw new Error(body.message ?? t.failed);
      }

      if (body.matchesAnalysed === 0) {
        const details = Object.entries(body.sources ?? {})
          .map(([name, source]) => `${name}: ${source.lastError ?? source.status}`)
          .join(" | ");

        toast.error(`${t.noMatches}. ${details}`);
      } else {
        toast.success(`${t.done}: ${body.verdict}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field-type">
      <Button buttonStyle="secondary" disabled={!id || busy} onClick={run} type="button">
        {busy ? t.busy : t.label}
      </Button>
      <p style={{ opacity: 0.7 }}>{id ? t.hint : t.saveFirst}</p>
    </div>
  );
}
