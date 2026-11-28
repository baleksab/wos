import { getTranslations } from "next-intl/server";

interface SparklineProps {
  scores: number[];
  trend: number;
}

const WIDTH = 320;
const HEIGHT = 80;
const PADDING = 6;

/** The graphic is described by a text summary, so it is not the only way to read the trend. */
export async function Sparkline({ scores, trend }: SparklineProps) {
  const t = await getTranslations("Case");

  let summary = t("trendFlat");

  if (trend > 0) {
    summary = t("trendRising", { value: trend });
  } else if (trend < 0) {
    summary = t("trendFalling", { value: Math.abs(trend) });
  }

  const step = scores.length > 1 ? (WIDTH - PADDING * 2) / (scores.length - 1) : 0;
  const points = scores.map((score, index) => {
    const x = PADDING + index * step;
    const y = HEIGHT - PADDING - (Math.min(100, score) / 100) * (HEIGHT - PADDING * 2);

    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="flex flex-col gap-3">
      {scores.length > 1 && (
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`${t("trendAlt", { count: scores.length })}: ${scores.join(", ")}`}
          className="border-border bg-card h-24 w-full max-w-md border-2"
        >
          <line
            x1="0"
            x2={WIDTH}
            y1={HEIGHT / 2}
            y2={HEIGHT / 2}
            className="stroke-muted"
            strokeDasharray="4 4"
          />
          <polyline
            points={points.join(" ")}
            fill="none"
            className="stroke-destructive"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {points.map((point, index) => (
            <circle
              key={index}
              cx={point.split(",")[0]}
              cy={point.split(",")[1]}
              r="3"
              className="fill-foreground"
            />
          ))}
        </svg>
      )}
      <p>{summary}</p>
    </div>
  );
}
