import type { CollectionConfig, Field } from "payload";

import { PROVIDERS } from "@/lib/shame/types";

const readOnly = {
  access: { create: () => false, update: () => false },
  admin: { readOnly: true },
} as const;

const metric = (name: string): Field => ({ name, type: "number", ...readOnly });

/** Synced from the providers, one document per player per provider per match. Never edited by hand. */
export const PlayerMatches: CollectionConfig = {
  slug: "player-matches",
  labels: {
    singular: { en: "Player match", "rs-latin": "Meč igrača" },
    plural: { en: "Player matches", "rs-latin": "Mečevi igrača" },
  },
  admin: {
    useAsTitle: "externalId",
    defaultColumns: ["player", "provider", "map", "playedAt", "shameScore", "isExhibit"],
  },
  access: {
    read: ({ req }) => (req.user ? true : { isExhibit: { equals: true } }),
    create: () => false,
    update: () => false,
    delete: ({ req }) => Boolean(req.user),
  },
  indexes: [{ fields: ["player", "provider", "externalId"], unique: true }],
  fields: [
    {
      name: "player",
      type: "relationship",
      relationTo: "players",
      required: true,
      index: true,
      ...readOnly,
    },
    {
      name: "provider",
      type: "select",
      required: true,
      options: PROVIDERS.map((value) => ({ label: value, value })),
      ...readOnly,
    },
    { name: "externalId", type: "text", required: true, ...readOnly },
    { name: "playedAt", type: "date", required: true, index: true, ...readOnly },
    {
      name: "dateKnown",
      type: "checkbox",
      defaultValue: true,
      label: { en: "Date is known", "rs-latin": "Datum je poznat" },
      admin: {
        readOnly: true,
        description: {
          en: "Off when the provider hides the date, so only the order of the matches is known.",
          "rs-latin": "Isključeno kad provider krije datum, pa je poznat samo redosled mečeva.",
        },
      },
      access: { create: () => false, update: () => false },
    },
    { name: "map", type: "text", ...readOnly },
    { name: "result", type: "select", options: ["win", "loss", "draw"], ...readOnly },
    metric("roundsFor"),
    metric("roundsAgainst"),
    metric("roundsPlayed"),
    metric("halftimeLead"),
    metric("kills"),
    metric("deaths"),
    metric("assists"),
    metric("adr"),
    metric("headshotPct"),
    metric("kast"),
    metric("leetifyRating"),
    metric("utilityDamage"),
    metric("teamDamage"),
    metric("teammatesFlashed"),
    metric("enemiesFlashed"),
    metric("zeroDamageRounds"),
    metric("eloDelta"),
    metric("rankNorm"),
    metric("teamRank"),
    { name: "shameScore", type: "number", index: true, ...readOnly },
    {
      name: "signals",
      type: "array",
      ...readOnly,
      fields: [
        { name: "key", type: "text", required: true },
        { name: "value", type: "number", required: true },
        { name: "weight", type: "number", required: true },
      ],
    },
    { name: "isExhibit", type: "checkbox", index: true, defaultValue: false, ...readOnly },
    {
      name: "mergedInto",
      type: "relationship",
      relationTo: "player-matches",
      admin: {
        readOnly: true,
        description: {
          en: "Set when the same game was already counted from another provider.",
          "rs-latin": "Postavljeno kad je ista partija već uračunata sa drugog providera.",
        },
      },
      access: { create: () => false, update: () => false },
    },
  ],
};
