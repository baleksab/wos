import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  PAYLOAD_SECRET: z.string().min(1),
  /** Public URL of the site, used for canonical URLs, the sitemap and Open Graph. */
  NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.url().default("http://localhost:3000")),
  /** Needed for the avatar, the profile visibility and the ban info. Without it Steam is reported as an error. */
  STEAM_API_KEY: optionalString,
  /** Optional, Leetify works without a key but with stricter rate limits. */
  LEETIFY_API_KEY: optionalString,
  /** Needed for FACEIT. Without it FACEIT is reported as an error. */
  FACEIT_API_KEY: optionalString,
  /** Enables draft preview from the admin live preview. Without it preview is disabled. */
  PREVIEW_SECRET: optionalString,
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** The single place where environment variables are read and validated. */
export function getEnv(): Env {
  cached ??= schema.parse(process.env);

  return cached;
}
