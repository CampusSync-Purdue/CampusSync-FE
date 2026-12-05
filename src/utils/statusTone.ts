import type { BadgeTone } from "../components/ui/Badge";

/**
 * Maps a reservation status to a badge tone, so every view labels a status the
 * same way. `completed` is derived at read time (CSYNC-33), never stored.
 */
export function toneForStatus(status: string): BadgeTone {
  switch (status) {
    case "active":
      return "positive";
    case "cancelled":
      return "critical";
    case "completed":
      return "info";
    default:
      return "neutral";
  }
}

/** Sentence-cased label for a status, e.g. `active` reads as "Active". */
export function labelForStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
