import type { CollectionConfig } from "payload";

import { revalidateSite } from "@/lib/revalidate";
import { BADGE_KEYS } from "@/lib/shame/types";

/** Rules (thresholds) live in code, the texts live here. A rule without an entry is skipped and logged. */
export const ShameBadges: CollectionConfig = {
  slug: "shame-badges",
  labels: {
    singular: { en: "Shame badge", "rs-latin": "Značka sramote" },
    plural: { en: "Shame badges", "rs-latin": "Značke sramote" },
  },
  admin: { useAsTitle: "name", defaultColumns: ["name", "key"] },
  access: { read: () => true },
  hooks: { afterChange: [() => revalidateSite()], afterDelete: [() => revalidateSite()] },
  fields: [
    {
      name: "key",
      type: "select",
      required: true,
      unique: true,
      options: BADGE_KEYS.map((value) => ({ label: value, value })),
      label: { en: "Rule", "rs-latin": "Pravilo" },
    },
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
    {
      name: "roast",
      type: "textarea",
      required: true,
      localized: true,
      label: { en: "Roast", "rs-latin": "Roast" },
    },
    {
      name: "emoji",
      type: "text",
      maxLength: 8,
      label: { en: "Emoji", "rs-latin": "Emoji" },
      admin: {
        description: {
          en: "Shown when there is no icon.",
          "rs-latin": "Prikazuje se kad nema ikonice.",
        },
      },
    },
    {
      name: "icon",
      type: "upload",
      relationTo: "media",
      label: { en: "Icon", "rs-latin": "Ikonica" },
    },
  ],
};
