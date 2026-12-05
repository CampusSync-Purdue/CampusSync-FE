import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "./BrandMark";

/**
 * The frame for the signed-out pages: sign in, register and password
 * recovery. A two-column split on desktop — the pitch on the left, the form on
 * the right — collapsing to the form alone on a phone.
 */
export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-500/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-brand-900/50 blur-3xl"
        />

        <Link to="/login" className="relative">
          <span className="inline-flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[0.5rem] bg-white/15 text-white ring-1 ring-white/25">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-[18px]"
                aria-hidden="true"
              >
                <path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16" />
                <path d="M3 21h18" />
                <circle cx="12.5" cy="12" r="1" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span className="font-display text-base font-extrabold tracking-tight">
              CampusSync
            </span>
          </span>
        </Link>

        <div className="relative max-w-md">
          <h2 className="font-display text-3xl leading-tight font-extrabold">
            Every room on campus, bookable in a few clicks.
          </h2>
          <p className="mt-4 text-sm leading-6 text-brand-100">
            Search by the time you actually need, see what is genuinely free,
            and keep your reservations in one place.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-brand-50">
            {[
              "Live availability, half hour by half hour",
              "Double bookings refused at the database",
              "Cancel in one step and free the room",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mt-0.5 size-4 shrink-0 text-brand-200"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-brand-200">
          Times are shown in campus local time.
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>

          <h1 className="text-2xl font-bold text-ink">{title}</h1>

          {description ? (
            <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>
          ) : null}

          <div className="mt-7">{children}</div>

          {footer ? (
            <div className="mt-6 text-sm text-ink-muted">{footer}</div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
