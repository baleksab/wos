import { mongooseAdapter } from "@payloadcms/db-mongodb";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { en } from "@payloadcms/translations/languages/en";
import { rsLatin } from "@payloadcms/translations/languages/rsLatin";
import path from "path";
import { buildConfig } from "payload";
import { fileURLToPath } from "url";
import sharp from "sharp";

import { Media } from "./collections/Media";
import { PlayerMatches } from "./collections/PlayerMatches";
import { Players } from "./collections/Players";
import { ShameBadges } from "./collections/ShameBadges";
import { ShameQuips } from "./collections/ShameQuips";
import { Users } from "./collections/Users";
import { HomePage } from "./globals/HomePage";
import { Site } from "./globals/Site";
import { WallPage } from "./globals/WallPage";
import { syncAllPlayersTask, syncPlayerTask } from "./lib/sync/jobs";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, Players, PlayerMatches, ShameBadges, ShameQuips],
  globals: [Site, HomePage, WallPage],
  jobs: {
    tasks: [syncPlayerTask, syncAllPlayersTask],
    // Runs the queue (scheduled and on-demand syncs) inside the Next.js server process.
    autoRun: [{ cron: "0 * * * * *", queue: "default", limit: 5 }],
  },
  localization: {
    locales: [
      { code: "en", label: "English" },
      { code: "sr-Latn", label: "Srpski (latinica)" },
    ],
    defaultLocale: "en",
    fallback: true,
  },
  editor: lexicalEditor(),
  i18n: {
    fallbackLanguage: "en",
    supportedLanguages: { en, "rs-latin": rsLatin },
  },
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URL || "",
  }),
  sharp,
  plugins: [],
});
