import type { CollectionConfig, Field, Where } from "payload";

import { revalidateSite } from "@/lib/revalidate";
import { PROVIDERS, VERDICTS } from "@/lib/shame/types";

import { reanalyseEndpoint } from "@/lib/sync/endpoint";

const STEAM_ID_PATTERN = /^\d{17}$/;

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Computed data can only be written by the sync (local API, access override), never by an editor. */
const computed = {
  access: { create: () => false, update: () => false },
  admin: { readOnly: true },
} as const;

const computedFields: Field[] = [
  {
    name: "verdict",
    type: "select",
    options: VERDICTS.map((value) => ({ label: value, value })),
    index: true,
    label: { en: "Verdict", "rs-latin": "Presuda" },
    ...computed,
  },
  {
    name: "shameIndex",
    type: "number",
    index: true,
    min: 0,
    max: 100,
    label: { en: "Shame index", "rs-latin": "Indeks sramote" },
    ...computed,
  },
  {
    name: "badges",
    type: "relationship",
    relationTo: "shame-badges",
    hasMany: true,
    label: { en: "Badges", "rs-latin": "Značke" },
    ...computed,
  },
  {
    name: "stats",
    type: "group",
    label: { en: "Stats", "rs-latin": "Statistika" },
    fields: [
      { name: "matchesAnalysed", type: "number", ...computed },
      { name: "exhibitCount", type: "number", ...computed },
      { name: "worstScore", type: "number", ...computed },
      { name: "trend", type: "number", ...computed },
      { name: "lastSyncedAt", type: "date", ...computed },
    ],
  },
  {
    name: "steam",
    type: "group",
    label: { en: "Steam identity", "rs-latin": "Steam identitet" },
    fields: [
      { name: "displayName", type: "text", ...computed },
      { name: "avatarUrl", type: "text", ...computed },
      { name: "profileUrl", type: "text", ...computed },
      { name: "vacBanned", type: "checkbox", ...computed },
      { name: "gameBanned", type: "checkbox", ...computed },
    ],
  },
  {
    name: "sources",
    type: "group",
    label: { en: "Sources", "rs-latin": "Izvori" },
    admin: {
      description: {
        en: "Why a profile is empty: the status of the last sync per provider.",
        "rs-latin": "Zašto je profil prazan: status poslednje sinhronizacije po provideru.",
      },
    },
    fields: PROVIDERS.map((provider) => ({
      name: provider,
      type: "group" as const,
      fields: [
        {
          name: "status",
          type: "select" as const,
          options: ["ok", "not-found", "private", "rate-limited", "error"],
          ...computed,
        },
        { name: "lastError", type: "text" as const, ...computed },
      ],
    })),
  },
];

export const Players: CollectionConfig = {
  slug: "players",
  labels: {
    singular: { en: "Player", "rs-latin": "Igrač" },
    plural: { en: "Players", "rs-latin": "Igrači" },
  },
  admin: {
    useAsTitle: "nickname",
    defaultColumns: ["nickname", "verdict", "shameIndex", "featured", "_status"],
    livePreview: {
      url: ({ data, locale }) => {
        const prefix = locale?.code && locale.code !== "en" ? `/${locale.code}` : "";
        const path = `${prefix}/players/${data.slug ?? ""}`;
        const secret = process.env.PREVIEW_SECRET ?? "";

        return `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/api/draft?secret=${encodeURIComponent(secret)}&path=${encodeURIComponent(path)}`;
      },
    },
  },
  access: {
    // The public sees published players only. Editors see everything.
    read: ({ req }): boolean | Where => (req.user ? true : { _status: { equals: "published" } }),
  },
  versions: { drafts: { autosave: { interval: 400 } }, maxPerDoc: 20 },
  endpoints: [reanalyseEndpoint],
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req, operation }) => {
        const nickname = data?.nickname ?? originalDoc?.nickname;

        if (
          !data ||
          !nickname ||
          (originalDoc?.slug && operation === "update" && data.slug === undefined)
        ) {
          return data;
        }

        if (data.slug) {
          data.slug = slugify(data.slug);

          return data;
        }

        const base = slugify(nickname) || "player";
        let slug = base;

        for (let suffix = 2; suffix < 100; suffix += 1) {
          const taken = await req.payload.find({
            collection: "players",
            where: { slug: { equals: slug } },
            limit: 1,
            depth: 0,
            draft: true,
            pagination: false,
            req,
          });

          if (taken.docs.length === 0) {
            break;
          }

          slug = `${base}-${suffix}`;
        }

        data.slug = slug;

        return data;
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        revalidateSite();

        const profileChanged =
          operation === "create" ||
          doc.steamId64 !== previousDoc?.steamId64 ||
          doc.leetifyEnabled !== previousDoc?.leetifyEnabled ||
          doc.leetifyProfile !== previousDoc?.leetifyProfile ||
          doc.faceitNickname !== previousDoc?.faceitNickname ||
          doc._status !== previousDoc?._status;

        if (doc._status === "published" && profileChanged && doc.steamId64) {
          // Queued, never blocking the save. The job runner picks it up.
          await req.payload.jobs.queue({
            task: "sync-player",
            input: { playerId: String(doc.id) },
          });
        }

        return doc;
      },
    ],
    afterDelete: [() => revalidateSite()],
  },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "nickname",
          type: "text",
          required: true,
          label: { en: "Nickname", "rs-latin": "Nadimak" },
        },
        {
          name: "slug",
          type: "text",
          unique: true,
          index: true,
          label: { en: "Slug", "rs-latin": "Slug" },
          admin: {
            description: {
              en: "Generated from the nickname. Used in the URL.",
              "rs-latin": "Generiše se iz nadimka. Koristi se u URL-u.",
            },
          },
        },
      ],
    },
    {
      name: "avatar",
      type: "upload",
      relationTo: "media",
      label: { en: "Avatar", "rs-latin": "Avatar" },
      admin: {
        description: {
          en: "Optional override. Falls back to the Steam avatar.",
          "rs-latin": "Opciono. Ako nije postavljen, koristi se Steam avatar.",
        },
      },
    },
    {
      name: "steamId64",
      type: "text",
      required: true,
      label: { en: "Steam ID (64-bit)", "rs-latin": "Steam ID (64-bit)" },
      validate: (value: string | null | undefined) =>
        value && STEAM_ID_PATTERN.test(value.trim())
          ? true
          : "Steam ID must be exactly 17 digits / Steam ID mora imati tačno 17 cifara",
    },
    {
      type: "row",
      fields: [
        {
          name: "leetifyEnabled",
          type: "checkbox",
          defaultValue: true,
          label: { en: "Use Leetify", "rs-latin": "Koristi Leetify" },
        },
        {
          name: "leetifyProfile",
          type: "text",
          label: { en: "Leetify Steam ID override", "rs-latin": "Leetify Steam ID (izuzetak)" },
          admin: {
            description: {
              en: "Leave empty to use the Steam ID above.",
              "rs-latin": "Ostavi prazno da se koristi Steam ID odozgo.",
            },
          },
        },
      ],
    },
    {
      name: "faceitNickname",
      type: "text",
      label: { en: "FACEIT nickname", "rs-latin": "FACEIT nadimak" },
    },
    {
      name: "bio",
      type: "richText",
      localized: true,
      label: { en: "Charge sheet", "rs-latin": "Optužnica" },
      admin: {
        description: {
          en: "Gameplay jokes only, never the person.",
          "rs-latin": "Šale samo o igri, nikad o osobi.",
        },
      },
    },
    {
      name: "featured",
      type: "checkbox",
      defaultValue: false,
      label: { en: "Featured", "rs-latin": "Istaknut" },
      admin: { position: "sidebar" },
    },
    {
      type: "ui",
      name: "reanalyse",
      admin: {
        position: "sidebar",
        components: { Field: "/components/admin/ReanalyseButton#ReanalyseButton" },
      },
    },
    {
      type: "collapsible",
      label: {
        en: "Computed by the sync (read-only)",
        "rs-latin": "Računa sinhronizacija (samo za čitanje)",
      },
      admin: { initCollapsed: true },
      fields: computedFields,
    },
  ],
};
