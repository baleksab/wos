import { faceitProvider } from "./faceit";
import { leetifyProvider } from "./leetify";
import { steamProvider } from "./steam";
import type { MatchProvider } from "./types";

export const providers = {
  steam: steamProvider,
  leetify: leetifyProvider,
  faceit: faceitProvider,
} satisfies Record<string, MatchProvider>;

export * from "./types";
