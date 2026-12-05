import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export type BadgeTone = "neutral" | "positive" | "caution" | "critical" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-canvas text-ink-muted ring-line-strong",
  positive: "bg-positive-tint text-positive ring-positive/20",
  caution: "bg-caution-tint text-caution ring-caution/20",
  critical: "bg-critical-tint text-critical ring-critical/20",
  info: "bg-info-tint text-info ring-info/20",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
