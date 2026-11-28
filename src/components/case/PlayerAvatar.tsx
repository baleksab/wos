import Image from "next/image";

import { getMedia } from "@/lib/cms";
import type { Player } from "@/payload-types";

interface PlayerAvatarProps {
  player: Player;
  size?: "md" | "lg";
}

/** The uploaded avatar, then the Steam avatar, then an initial. The tile is decorative, the nickname is next to it. */
export function PlayerAvatar({ player, size = "lg" }: PlayerAvatarProps) {
  const media = getMedia(player.avatar);
  const dimension = size === "lg" ? "size-24" : "size-[4.5rem]";
  const pixels = size === "lg" ? 96 : 72;
  const frame = `${dimension} border-border bg-muted shrink-0 border-4 shadow-md`;

  if (media?.url) {
    return (
      <Image
        src={media.url}
        alt={media.alt}
        width={pixels}
        height={pixels}
        className={`${frame} object-cover`}
      />
    );
  }

  if (player.steam?.avatarUrl) {
    return (
      <Image
        src={player.steam.avatarUrl}
        alt=""
        width={pixels}
        height={pixels}
        className={`${frame} object-cover`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${frame} font-head text-foreground inline-flex items-center justify-center text-4xl uppercase`}
    >
      {player.nickname.slice(0, 1)}
    </span>
  );
}
