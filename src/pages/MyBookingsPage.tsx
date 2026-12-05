
import { useEffect, useState } from "react";
import { CancelReservationButton } from "../components/reservations/CancelReservationButton";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { EmptyState, Skeleton } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { toneForStatus } from "../utils/statusTone";
import { cancelMyReservation, getMyReservations } from "../services/api";
import {
  formatCampusDate,
  formatCampusTimeRange,
} from "../utils/dateTime";
import type {
  GroupedReservations,
  Reservation,
  ReservationStatus,
} from "../types/reservation";

const STATUS_LABELS: Record<ReservationStatus, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

function StatusBadge({ status }: { status: ReservationStatus }) {
  return <Badge tone={toneForStatus(status)}>{STATUS_LABELS[status]}</Badge>;
}

type BookingCardProps = {
  reservation: Reservation;
  now: number;
  onCancelled?: (reservation: Reservation) => void;
};

function BookingCard({
  reservation,
  now,
  onCancelled,
}: BookingCardProps) {
  const canCancel =
    reservation.status === "active" &&
    reservation.timeframe === "upcoming" &&
    new Date(reservation.startTime).getTime() > now;

  return (
    <Card as="li" className="flex h-full flex-col">
      <CardBody className="flex h-full flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-ink">{reservation.room.name}</h3>

          <StatusBadge status={reservation.status} />
        </div>

        <p className="text-sm text-ink-muted">
          Location: {reservation.room.location}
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

        {canCancel && onCancelled ? (
          <div className="mt-3 pt-1">
            <CancelReservationButton
              reservation={reservation}
              cancelAction={cancelMyReservation}
              onCancelled={onCancelled}
            />
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

type BookingSectionProps = {
  title: string;
  reservations: Reservation[];
  emptyMessage: string;
  now: number;
  onCancelled?: (reservation: Reservation) => void;
};

function BookingSection({
  title,
  reservations,
  emptyMessage,
  now,
  onCancelled,
}: BookingSectionProps) {
  return (
    <section aria-label={title} className="space-y-4">
      <h2 className="text-base font-semibold text-ink">{title}</h2>

      {reservations.length === 0 ? (
        <EmptyState
          title={emptyMessage}
          action={
            title === "Upcoming" ? (
              <ButtonLink to="/rooms/availability" variant="secondary">
                Find a room
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {reservations.map((reservation) => (
            <BookingCard
              key={reservation.id}
              reservation={reservation}
              now={now}
              onCancelled={onCancelled}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * My Bookings (US-11 / US-12).
 *
 * Displays the authenticated user's upcoming and past reservations.
 *
 * CSYNC-21 adds cancellation for upcoming active reservations.
 * After a successful cancellation, the booking is moved from Upcoming
 * to History and its status is updated to Cancelled.
 */
function MyBookingsPage() {
  const [reservations, setReservations] =
    useState<GroupedReservations | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Capture the current time without calling Date.now() during render.
  const [now, setNow] = useState(() => Date.now());

  // Refresh the current time every 30 seconds.
  // This prevents cancellation buttons from remaining visible
  // after the reservation has started.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    async function loadReservations() {
      try {
        setReservations(await getMyReservations());
      } catch {
        setError("Unable to load your bookings. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    void loadReservations();
  }, []);

  /**
   * Called only after the backend confirms that cancellation succeeded.
   *
   * Updates the displayed reservations immediately without requiring
   * the user to refresh the page.
   */
  function handleCancelled(cancelledReservation: Reservation) {
    setReservations((current) => {
      if (!current) {
        return current;
      }

      return {
        upcoming: current.upcoming.filter(
          (reservation) => reservation.id !== cancelledReservation.id,
        ),
        past: [
          cancelledReservation,
          ...current.past.filter(
            (reservation) => reservation.id !== cancelledReservation.id,
          ),
        ],
      };
    });

    setSuccessMessage(
      `Your reservation for ${cancelledReservation.room.name} has been cancelled.`,
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Reservations"
        title="My Bookings"
        description="Your upcoming reservations, and everything you have booked before."
        actions={<ButtonLink to="/rooms/availability">Find a room</ButtonLink>}
      />

      {loading ? (
        <div className="space-y-4">
          <p className="sr-only">Loading your bookings...</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        </div>
      ) : null}

      {error ? <Alert tone="critical">{error}</Alert> : null}

      {successMessage ? <Alert tone="positive">{successMessage}</Alert> : null}

      {reservations ? (
        <>
          <BookingSection
            title="Upcoming"
            reservations={reservations.upcoming}
            emptyMessage="You have no upcoming bookings."
            now={now}
            onCancelled={handleCancelled}
          />

          <BookingSection
            title="History"
            reservations={reservations.past}
            emptyMessage="You have no past bookings."
            now={now}
          />
        </>
      ) : null}
    </div>
  );
}

export default MyBookingsPage;
