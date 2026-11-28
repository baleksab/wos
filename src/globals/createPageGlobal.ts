import type { Field, GlobalConfig } from "payload";

import { getEnv } from "@/lib/env";
import { revalidateSite } from "@/lib/revalidate";

interface PageGlobalOptions {
  slug: string;
  label: { en: string; "rs-latin": string };
  /** Public path of the page without the locale prefix, used by the live preview. */
  path: string;
  fields: Field[];
}

const seoFields: Field = {
  name: "seo",
  type: "group",
  label: { en: "SEO", "rs-latin": "SEO" },
  fields: [
    {
      name: "title",
      type: "text",
      localized: true,
      label: { en: "Meta title", "rs-latin": "Meta naslov" },
      admin: {
        description: {
          en: "Shown in search results and browser tabs.",
          "rs-latin": "Prikazuje se u pretrazi i u tabu browsera.",
        },
      },
    },
    {
      name: "description",
      type: "textarea",
      localized: true,
      label: { en: "Meta description", "rs-latin": "Meta opis" },
      maxLength: 200,
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      label: { en: "Share image", "rs-latin": "Slika za deljenje" },
    },
  ],
};

/**
 * Every page of the site with editable content is a global with fixed fields.
 * It gets drafts with autosave, the live preview and revalidation on every change.
 */
export function createPageGlobal({ slug, label, path, fields }: PageGlobalOptions): GlobalConfig {
  return {
    slug,
    label,
    access: { read: () => true },
    admin: {
      livePreview: {
        url: ({ locale }) => {
          const { NEXT_PUBLIC_SITE_URL, PREVIEW_SECRET } = getEnv();
          const prefix = locale?.code && locale.code !== "en" ? `/${locale.code}` : "";
          const target = `${prefix}${path}`;

          return `${NEXT_PUBLIC_SITE_URL}/api/draft?secret=${encodeURIComponent(PREVIEW_SECRET ?? "")}&path=${encodeURIComponent(target)}`;
        },
      },
    },
    versions: { drafts: { autosave: { interval: 400 } }, max: 20 },
    hooks: {
      afterChange: [
        ({ doc }) => {
          revalidateSite();

          return doc;
        },
      ],
    },
    fields: [...fields, seoFields],
  };
}
