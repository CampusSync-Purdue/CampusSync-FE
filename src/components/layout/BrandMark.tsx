/**
 * The CampusSync mark: a door-shaped glyph standing for a bookable room, with
 * the product name beside it. `compact` drops the wordmark for tight spaces.
 */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-[0.5rem] bg-brand-600 text-white shadow-sm"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[18px]"
        >
          <path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16" />
          <path d="M3 21h18" />
          <circle cx="12.5" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      </span>

      {compact ? null : (
        <span className="font-display text-[0.975rem] font-extrabold tracking-tight text-ink">
          CampusSync
        </span>
      )}
    </span>
  );
}
