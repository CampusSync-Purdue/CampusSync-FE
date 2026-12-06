
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BookingConfirmation from "../components/booking/BookingConfirmation";
import BookingForm from "../components/booking/BookingForm";
import { getRooms } from "../services/api";
import type { CreateReservationResponse } from "../types/reservation";
import type { Room } from "../types/room";
import { toZonedDateTime } from "../utils/campusTime";
import { Alert } from "../components/ui/Alert";
import { Card, CardBody } from "../components/ui/Card";
import { LoadingMessage, Skeleton } from "../components/ui/EmptyState";

function RoomDetailsPage() {
  const { roomId } = useParams();

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<CreateReservationResponse | null>(null);
  const [lastBookingDate, setLastBookingDate] = useState("");
  const bookingHeadingRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (booking || lastBookingDate) bookingHeadingRef.current?.focus();
  }, [booking, lastBookingDate]);

  useEffect(() => {
    async function loadRoom() {
      try {
        const rooms = await getRooms();
        const selectedRoom = rooms.find((item) => item.id === roomId);

        if (!selectedRoom) {
          setError("Room not found.");
          return;
        }

        setRoom(selectedRoom);
      } catch {
        setError("Unable to load room details.");
      } finally {
        setLoading(false);
      }
    }

    void loadRoom();
  }, [roomId]);

  function handleBooked(result: CreateReservationResponse) {
    const bookedDate = toZonedDateTime(
      new Date(result.reservation.startTime),
    ).date;

    setLastBookingDate(bookedDate);
    setBooking(result);
  }

  function handleBookAnother() {
    setBooking(null);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <LoadingMessage>Loading room details...</LoadingMessage>
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline"
        >
          <span aria-hidden="true">&larr;</span> Back to rooms
        </Link>

        <h1 className="text-2xl font-bold text-ink">Room Not Found</h1>

        <Alert tone="critical">
          {error || "This room is not available."}
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/rooms"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline"
      >
        <span aria-hidden="true">&larr;</span> Back to rooms
      </Link>

      <Card>
        <CardBody className="space-y-5 wrap-anywhere">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-2xl font-bold text-ink">{room.name}</h1>

            <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink-muted ring-1 ring-line-strong ring-inset">
              Seats {room.capacity}
            </span>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Location
              </dt>
              <dd className="mt-1 text-sm text-ink">{room.location}</dd>
            </div>

            <div>
              <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                Capacity
              </dt>
              <dd className="mt-1 text-sm text-ink">{room.capacity}</dd>
            </div>
          </dl>

          <div>
            <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Amenities
            </h2>

            {room.amenities.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {room.amenities.map((amenity) => (
                  <li
                    key={amenity}
                    className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
                  >
                    {amenity}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">
                None listed for this room.
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      <div>
        {booking ? (
          <BookingConfirmation
            reservation={booking.reservation}
            message={booking.message}
            onBookAnother={handleBookAnother}
            headingRef={bookingHeadingRef}
          />
        ) : (
          <BookingForm
            room={room}
            onBooked={handleBooked}
            initialDate={lastBookingDate}
            headingRef={bookingHeadingRef}
          />
        )}
      </div>
    </div>
  );
}

export default RoomDetailsPage;
