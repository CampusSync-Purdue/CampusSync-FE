import type { ReactNode } from "react";

/**
 * The heading block every page opens with: an optional eyebrow, the page
 * title, a short description, and room for one or two actions on the right.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-[0.12em] text-brand-600 uppercase">
            {eyebrow}
          </p>
        ) : null}

        <h1 className="mt-1.5 text-2xl font-bold text-ink sm:text-[1.75rem]">
          {title}
        </h1>

        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex shrink-0 flex-wrap gap-2.5">{actions}</div>
      ) : null}
    </div>
  );
}
