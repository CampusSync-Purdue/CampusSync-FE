import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "../../utils/cn";

type Tone = "positive" | "critical" | "caution" | "info";

const TONES: Record<Tone, string> = {
  positive: "border-positive/25 bg-positive-tint text-positive",
  critical: "border-critical/25 bg-critical-tint text-critical",
  caution: "border-caution/25 bg-caution-tint text-caution",
  info: "border-info/25 bg-info-tint text-info",
};

export function Alert({
  tone = "info",
  children,
  className,
  ref,
  tabIndex,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
} & Pick<ComponentPropsWithRef<"div">, "ref" | "tabIndex">) {
  // Errors are announced; confirmations and hints are not, so a screen reader
  // is not interrupted by something the user already expects.
  const assertive = tone === "critical";

  return (
    <div
      ref={ref}
      tabIndex={tabIndex}
      // A summary that receives focus is read through focus, without a second announcement.
      role={tabIndex === -1 ? undefined : assertive ? "alert" : "status"}
      className={cn(
        "rounded-control border px-4 py-3 text-sm font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}
