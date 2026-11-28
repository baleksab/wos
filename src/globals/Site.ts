import { createPageGlobal } from "./createPageGlobal";

export const Site = createPageGlobal({
  slug: "site",
  path: "/",
  label: { en: "Site", "rs-latin": "Sajt" },
  fields: [
    {
      name: "siteName",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Site name", "rs-latin": "Naziv sajta" },
    },
    {
      name: "tagline",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Tagline", "rs-latin": "Slogan" },
    },
    {
      name: "footerNote",
      type: "textarea",
      required: true,
      localized: true,
      label: { en: "Footer note", "rs-latin": "Napomena u footeru" },
      admin: {
        description: {
          en: "The fairness note: the roasts target gameplay only, never the person.",
          "rs-latin": "Napomena o fer igri: roast gađa samo igru, nikad osobu.",
        },
      },
    },
  ],
});
