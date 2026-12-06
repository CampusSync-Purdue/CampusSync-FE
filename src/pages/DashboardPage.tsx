import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { Badge } from "../components/ui/Badge"
import { Card, CardBody } from "../components/ui/Card"
import { ButtonLink } from "../components/ui/Button"
import { EmptyState, LoadingMessage, Skeleton } from "../components/ui/EmptyState"
import { PageHeader } from "../components/ui/PageHeader"
import { useAuth } from "../hooks/useAuth"
import { getMyReservations } from "../services/api"
import type { Reservation } from "../types/reservation"
import { formatCampusDate, formatCampusTimeRange } from "../utils/dateTime"
import { labelForStatus, toneForStatus } from "../utils/statusTone"

type Shortcut = {
  to: string
  title: string
  description: string
  icon: ReactNode
  adminOnly?: boolean
}

const SEARCH_ICON = (
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>
)

const CALENDAR_ICON = (
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 11h18" />
  </>
)

const PLUS_ICON = (
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M12 10v6M9 13h6" />
  </>
)

const ROOMS_ICON = (
  <>
    <path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16" />
    <path d="M3 21h18" />
  </>
)

const LIST_ICON = (
  <>
    <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
  </>
)

const SHORTCUTS: Shortcut[] = [
  {
    to: "/rooms/availability",
    title: "Find a room",
    description: "Search by date, time and what the room needs to have.",
    icon: SEARCH_ICON,
  },
  {
    to: "/my-bookings",
    title: "My bookings",
    description: "Everything you have reserved, upcoming and past.",
    icon: CALENDAR_ICON,
  },
  {
    to: "/rooms",
    title: "Browse rooms",
    description: "The full catalogue of bookable spaces on campus.",
    icon: ROOMS_ICON,
  },
  {
    to: "/admin/rooms/new",
    title: "Add a room",
    description: "Publish a new space with its capacity and opening hours.",
    icon: PLUS_ICON,
    adminOnly: true,
  },
  {
    to: "/admin/rooms",
    title: "Manage rooms",
    description: "Edit details or take a room out of service.",
    icon: ROOMS_ICON,
    adminOnly: true,
  },
  {
    to: "/admin/reservations",
    title: "All reservations",
    description: "Every booking across campus, with filters.",
    icon: LIST_ICON,
    adminOnly: true,
  },
]

function DashboardPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === "admin"

  const [upcoming, setUpcoming] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const data = await getMyReservations()

        if (!cancelled) {
          setUpcoming(data.upcoming.slice(0, 3))
        }
      } catch {
        // The dashboard still works without this panel, so a failure here is
        // shown as "nothing upcoming" rather than taking over the page.
        if (!cancelled) {
          setUpcoming([])
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [])

  const shortcuts = SHORTCUTS.filter((item) => !item.adminOnly || isAdmin)

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Dashboard"
        title={<span className="wrap-anywhere">{`Welcome${user?.name ? `, ${user.name}` : ""}.`}</span>}
        description="Reserve a study room, check what you have booked, and keep track of campus spaces."
        actions={
          <ButtonLink to="/rooms/availability">Find a room</ButtonLink>
        }
      />

      <section aria-labelledby="upcoming-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="upcoming-heading" className="text-base font-semibold text-ink">
            Your next bookings
          </h2>

          <Link
            to="/my-bookings"
            className="text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline"
          >
            View all
          </Link>
        </div>

        {loading ? (
          <>
            <LoadingMessage>Loading upcoming bookings...</LoadingMessage>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          </>
        ) : upcoming.length === 0 ? (
          <EmptyState
            title="Nothing booked yet"
            description="When you reserve a room it will show up here."
            action={
              <ButtonLink to="/rooms/availability" variant="secondary">
                Search for a room
              </ButtonLink>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((reservation) => (
              <Card key={reservation.id} as="li" className="min-w-0">
                <CardBody className="space-y-2 wrap-anywhere">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-semibold text-ink">
                      {reservation.room.name}
                    </p>
                    <Badge tone={toneForStatus(reservation.status)}>
                      {labelForStatus(reservation.status)}
                    </Badge>
                  </div>

                  <p className="text-sm text-ink-muted">
                    {reservation.room.location}
                  </p>

                  <p className="text-sm font-medium text-ink-soft">
                    {formatCampusDate(reservation.startTime)}
                  </p>

                  <p className="text-sm text-ink-muted">
                    {formatCampusTimeRange(
                      reservation.startTime,
                      reservation.endTime,
                    )}
                  </p>
                </CardBody>
              </Card>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="shortcuts-heading" className="space-y-3">
        <h2 id="shortcuts-heading" className="text-base font-semibold text-ink">
          {isAdmin ? "Everything you can do" : "Quick links"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map((item) => (
            <Link key={item.to} to={item.to} className="group block">
              <Card interactive className="h-full">
                <CardBody className="flex h-full flex-col gap-2">
                  <span
                    aria-hidden="true"
                    className="grid size-10 place-items-center rounded-control bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-5"
                    >
                      {item.icon}
                    </svg>
                  </span>

                  <p className="mt-1 font-semibold text-ink">{item.title}</p>

                  <p className="text-sm leading-6 text-ink-muted">
                    {item.description}
                  </p>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

export default DashboardPage
