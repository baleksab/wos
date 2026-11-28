import { createPageGlobal } from "./createPageGlobal";

export const HomePage = createPageGlobal({
  slug: "home-page",
  path: "/",
  label: { en: "Home page", "rs-latin": "Početna strana" },
  fields: [
    {
      name: "heading",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Heading", "rs-latin": "Naslov" },
    },
    {
      name: "intro",
      type: "textarea",
      required: true,
      localized: true,
      label: { en: "Intro", "rs-latin": "Uvod" },
    },
    {
      name: "ctaLabel",
      type: "text",
      required: true,
      localized: true,
      label: { en: "Button label", "rs-latin": "Tekst dugmeta" },
    },
    {
      name: "stepsHeading",
      type: "text",
      required: true,
      localized: true,
      label: { en: "How it works heading", "rs-latin": "Naslov sekcije kako radi" },
    },
    {
      name: "steps",
      type: "array",
      minRows: 1,
      maxRows: 4,
      label: { en: "How it works steps", "rs-latin": "Koraci" },
      fields: [
        {
          name: "title",
          type: "text",
          required: true,
          localized: true,
          label: { en: "Title", "rs-latin": "Naslov" },
        },
        {
          name: "text",
          type: "textarea",
          required: true,
          localized: true,
          label: { en: "Text", "rs-latin": "Tekst" },
        },
      ],
    },
  ],
});
