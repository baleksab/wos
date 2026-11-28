import type { NormalizedMatch } from "../shame/types";

export interface PlayerRef {
  steamId64: string;
  leetifyEnabled: boolean;
  /** Steam ID used for Leetify lookups, differs from steamId64 only when an editor set an override. */
  leetifyId: string;
  faceitNickname?: string | null;
}

export type ProviderStatus = "ok" | "not-found" | "private" | "rate-limited" | "error";

/** Expected cases are values, not exceptions. */
export type ProviderResult<T> =
  | { status: "ok"; data: T }
  | { status: "not-found" }
  | { status: "private" }
  | { status: "rate-limited"; retryAfterMs?: number }
  | { status: "error"; message: string };

export interface ProviderProfile {
  displayName: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  vacBanned?: boolean;
  gameBanned?: boolean;
}

export interface MatchProvider {
  fetchProfile(player: PlayerRef): Promise<ProviderResult<ProviderProfile>>;
  fetchRecentMatches(player: PlayerRef, limit: number): Promise<ProviderResult<NormalizedMatch[]>>;
}
