import { defineRouting } from "next-intl/routing";

import { defaultLocale, locales } from "./config";

// English is the main language and has no prefix, other locales get one (for example /sr-Latn).
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
});
