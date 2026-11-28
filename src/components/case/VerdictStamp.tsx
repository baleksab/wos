import { cn } from "@/lib/utils";
import type { Verdict } from "@/lib/shame/types";

const styles: Record<Verdict, string> = {
  innocent: "border-verdict-innocent text-verdict-innocent",
  probation: "border-verdict-probation text-verdict-probation",
  "wall-material": "border-verdict-wall text-verdict-wall",
  "hall-of-shame": "border-verdict-hall bg-verdict-hall text-primary",
};

const rotations: Record<Verdict, string> = {
  innocent: "[--stamp-rotation:-4deg]",
  probation: "[--stamp-rotation:3deg]",
  "wall-material": "[--stamp-rotation:-7deg]",
  "hall-of-shame": "[--stamp-rotation:-5deg]",
};

interface VerdictStampProps {
  verdict: Verdict;
  /** The verdict name from the CMS. It is the accessible text of the stamp. */
  label: string;
  size?: "sm" | "lg";
  animate?: boolean;
  className?: string;
}

/** A rotated rubber stamp. The text is real text, so it is read by screen readers. */
export function VerdictStamp({
  verdict,
  label,
  size = "sm",
  animate = false,
  className,
}: VerdictStampProps) {
  return (
    <span
      className={cn(
        "font-head inline-block -rotate-6 border-4 bg-clip-padding uppercase tracking-stamp select-none",
        "[transform:rotate(var(--stamp-rotation,-6deg))]",
        size === "lg" ? "px-5 py-2 text-4xl sm:text-5xl" : "px-3 py-1 text-xl",
        styles[verdict],
        rotations[verdict],
        animate && "motion-safe:animate-stamp",
        className,
      )}
    >
      {label}
    </span>
  );
}
