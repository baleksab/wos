import type { Field } from "payload";

import { VERDICTS } from "@/lib/shame/types";

import { createPageGlobal } from "./createPageGlobal";

const verdictLabels: Record<(typeof VERDICTS)[number], { en: string; "rs-latin": string }> = {
  innocent: { en: "Innocent", "rs-latin": "Nevin" },
  probation: { en: "Probation", "rs-latin": "Uslovna kazna" },
  "wall-material": { en: "Wall material", "rs-latin": "Materijal za zid" },
  "hall-of-shame": { en: "Hall of shame", "rs-latin": "Kuća slavnih sramote" },
};

const verdictFields: Field[] = VERDICTS.map((verdict) => ({
  name: verdict,
  type: "group",
  label: verdictLabels[verdict],
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Name", "rs-latin": "Naziv" },
    },
    {
      name: "description",
      type: "textarea",
      required: true,
      localized: true,
      label: { en: "Description", "rs-latin": "Opis" },
    },
  ],
}));

const text = (
  name: string,
  label: { en: string; "rs-latin": string },
  type: "text" | "textarea" = "text",
): Field =>
  type === "text"
    ? { name, type, required: true, localized: true, label }
    : { name, type, required: true, localized: true, label };

export const WallPage = createPageGlobal({
  slug: "wall-page",
  path: "/players",
  label: { en: "Wall and case file", "rs-latin": "Zid i dosije" },
  fields: [
    text("heading", { en: "Wall heading", "rs-latin": "Naslov zida" }),
    text("intro", { en: "Wall intro", "rs-latin": "Uvod zida" }, "textarea"),
    text("emptyState", { en: "Empty wall text", "rs-latin": "Tekst praznog zida" }, "textarea"),
    text("acquittedHeading", { en: "Acquitted heading", "rs-latin": "Naslov oslobođenih" }),
    text("acquittedIntro", { en: "Acquitted intro", "rs-latin": "Uvod oslobođenih" }, "textarea"),
    text("privateHeading", {
      en: "Private profile heading",
      "rs-latin": "Naslov privatnog profila",
    }),
    text(
      "privateText",
      { en: "Private profile text", "rs-latin": "Tekst privatnog profila" },
      "textarea",
    ),
    text("noExhibitsText", { en: "No exhibits text", "rs-latin": "Tekst bez dokaza" }, "textarea"),
    {
      name: "verdicts",
      type: "group",
      label: { en: "Verdicts", "rs-latin": "Presude" },
      fields: verdictFields,
    },
  ],
});
