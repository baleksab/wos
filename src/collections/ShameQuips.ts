import type { CollectionConfig } from "payload";

import { revalidateSite } from "@/lib/revalidate";
import { SIGNAL_KEYS, VERDICTS } from "@/lib/shame/types";

export const QUIP_TRIGGERS = [
  ...VERDICTS.map((verdict) => `verdict:${verdict}`),
  ...SIGNAL_KEYS.map((signal) => `exhibit:${signal}`),
] as const;

/** One-liners. The page picks one deterministically per player and trigger, so it stays cacheable. */
export const ShameQuips: CollectionConfig = {
  slug: "shame-quips",
  labels: {
    singular: { en: "Shame quip", "rs-latin": "Fora" },
    plural: { en: "Shame quips", "rs-latin": "Fore" },
  },
  admin: { useAsTitle: "text", defaultColumns: ["trigger", "text"] },
  access: { read: () => true },
  hooks: { afterChange: [() => revalidateSite()], afterDelete: [() => revalidateSite()] },
  fields: [
    {
      name: "trigger",
      type: "select",
      required: true,
      index: true,
      options: QUIP_TRIGGERS.map((value) => ({ label: value, value })),
      label: { en: "Trigger", "rs-latin": "Okidač" },
    },
    {
      name: "text",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Text", "rs-latin": "Tekst" },
    },
  ],
};
