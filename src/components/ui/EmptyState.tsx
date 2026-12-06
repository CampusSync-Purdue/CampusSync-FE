import type { ReactNode } from "react";

export function LoadingMessage({ children }: { children: ReactNode }) {
  return <p role="status" className="text-sm text-ink-muted">{children}</p>;
}

/**
 * Shown where a list has nothing in it. An empty list is a normal state, not
 * an error, so it gets a calm panel and, where there is one, the action that
 * would fill it.
 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center">
      <p className="text-sm font-semibold text-ink">{title}</p>

      {description ? (
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-muted">
          {description}
        </p>
      ) : null}

      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** A neutral placeholder block for content that is still loading. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-control bg-line ${className ?? ""}`}
    />
  );
}
