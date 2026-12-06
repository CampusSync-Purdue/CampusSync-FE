import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { LogoutButton } from "../common/LogoutButton";
import { useAuth } from "../../hooks/useAuth";
import { cn } from "../../utils/cn";
import { BrandMark } from "./BrandMark";

type NavItem = { to: string; label: string; end?: boolean };

const USER_LINKS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/rooms/availability", label: "Find a room" },
  { to: "/rooms", label: "Rooms", end: true },
  { to: "/my-bookings", label: "My bookings" },
];

const ADMIN_LINKS: NavItem[] = [
  { to: "/admin/rooms", label: "Manage rooms", end: true },
  { to: "/admin/reservations", label: "Reservations" },
];

function linkClasses({ isActive }: { isActive: boolean }) {
  return cn(
    "rounded-control px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "bg-brand-50 text-brand-700"
      : "text-ink-soft hover:bg-canvas hover:text-ink",
  );
}

function initialsOf(name: string | undefined) {
  if (!name) return "?";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * The frame every signed-in page sits in.
 *
 * Before this, each page rendered its own full-height background and only the
 * dashboard carried a header, so there was no way back from a room or an admin
 * table except the browser button.
 */
export function AppShell() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== "POP" && location.state?.fromMobileMenu) {
      mainRef.current?.focus();
    }
  }, [location, navigationType]);

  function handleMobileLink(event: MouseEvent<HTMLAnchorElement>) {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    ) {
      setMenuOpen(false);
    }
  }

  const links =
    user?.role === "admin" ? [...USER_LINKS, ...ADMIN_LINKS] : USER_LINKS;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:shadow-raised"
      >
        Skip to content
      </a>

      <header
        className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur"
        onKeyDown={(event) => {
          if (event.key === "Escape" && menuOpen && !event.defaultPrevented) {
            event.preventDefault();
            setMenuOpen(false);
            menuButtonRef.current?.focus();
          }
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:gap-2 xl:gap-4">
          <Link to="/dashboard" className="shrink-0">
            <BrandMark />
          </Link>

          <nav
            aria-label="Main"
            className="hidden min-w-max flex-1 items-center gap-1 lg:flex"
          >
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={(state) => cn(linkClasses(state), "whitespace-nowrap lg:px-2 xl:px-3")}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700"
              >
                {initialsOf(user?.name)}
              </span>
              <span className="min-w-0 max-w-36 text-sm leading-tight">
                <span className="block truncate font-medium text-ink" title={user?.name}>
                  {user?.name}
                </span>
                {user?.role === "admin" ? (
                  <span className="block truncate text-xs text-ink-muted">
                    Administrator
                  </span>
                ) : null}
              </span>
            </div>

            <LogoutButton />

            <button
              ref={menuButtonRef}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
              className="grid size-9 shrink-0 place-items-center rounded-control border border-line-strong text-ink-soft transition-colors hover:bg-canvas lg:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="size-5"
                aria-hidden="true"
              >
                {menuOpen ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        <nav
          id="mobile-nav"
          aria-label="Main"
          hidden={!menuOpen}
          className="border-t border-line bg-surface px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={linkClasses}
                state={{ fromMobileMenu: true }}
                onClick={handleMobileLink}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 scroll-mt-16 px-4 py-8 sm:px-6 sm:py-10"
      >
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>CampusSync — campus room reservations.</p>
          <p>All times shown in campus local time (America/Indianapolis).</p>
        </div>
      </footer>
    </div>
  );
}
