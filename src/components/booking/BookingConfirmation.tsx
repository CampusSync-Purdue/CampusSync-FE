import type { Ref } from "react";
import type { ReservationConfirmation } from "../../types/reservation";
import {
  campusTimeZoneName,
  formatCampusDate,
  formatCampusTime,
} from "../../utils/campusTime";
import { Badge } from "../ui/Badge";
import { MastodonCelebration } from "./MastodonCelebration";
import { Button, ButtonLink } from "../ui/Button";
import { Card, CardBody } from "../ui/Card";
import { toneForStatus } from "../../utils/statusTone";

interface BookingConfirmationProps {
  reservation: ReservationConfirmation;
  message: string;
  onBookAnother: () => void;
  headingRef?: Ref<HTMLHeadingElement>;
}

const STATUS_LABELS: Record<ReservationConfirmation["status"], string> = {
  active: "Active",
  cancelled: "Cancelled",
  completed: "Completed",
};

function BookingConfirmation({
  reservation,
  message,
  onBookAnother,
  headingRef,
}: BookingConfirmationProps) {
  const zone = campusTimeZoneName(new Date(reservation.startTime));

  return (
    <Card as="section" className="overflow-hidden">
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-positive to-brand-500"
      />

      <MastodonCelebration />

      <CardBody>
        <div
          aria-labelledby="booking-confirmation-heading"
          className="space-y-6 wrap-anywhere"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-positive-tint text-positive"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>

            <div className="min-w-0">
              <h2
                id="booking-confirmation-heading"
                ref={headingRef}
                tabIndex={-1}
                className="scroll-mt-20 text-xl font-bold text-ink"
              >
                Booking confirmed
              </h2>

              <p role="status" className="mt-1 text-sm text-positive">
                {message}
              </p>
            </div>
          </div>

          <dl className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Room
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {reservation.roomName}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Location
              </dt>
              <dd className="mt-1 text-sm text-ink">
                {reservation.roomLocation}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Date
              </dt>
              <dd className="mt-1 text-sm text-ink">
                {formatCampusDate(reservation.startTime)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Time
              </dt>
              <dd className="mt-1 text-sm text-ink">
                {formatCampusTime(reservation.startTime)} &ndash;{" "}
                {formatCampusTime(reservation.endTime)} {zone}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Status
              </dt>
              <dd className="mt-1">
                <Badge tone={toneForStatus(reservation.status)}>
                  {STATUS_LABELS[reservation.status]}
                </Badge>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3 border-t border-line pt-5">
            <Button onClick={onBookAnother}>Book another time</Button>

            <ButtonLink to="/my-bookings" variant="secondary">
              View my bookings
            </ButtonLink>

            <ButtonLink to="/rooms" variant="ghost">
              Back to rooms
            </ButtonLink>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

export default BookingConfirmation;
