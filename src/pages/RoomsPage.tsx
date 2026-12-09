import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../components/ui/Alert";
import { ButtonLink } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { EmptyState, LoadingMessage, Skeleton } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { getRooms } from "../services/api";
import type { Room } from "../types/room";

function RoomCard({ room }: { room: Room }) {
  return (
    <Link to={`/rooms/${room.id}`} className="group block min-w-0">
      <Card interactive className="h-full">
        <CardBody className="flex h-full flex-col gap-3 wrap-anywhere">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 font-semibold text-ink transition-colors group-hover:text-brand-700">
              {room.name}
            </h2>

            <span className="shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-ink-muted ring-1 ring-line-strong ring-inset">
              Seats {room.capacity}
            </span>
          </div>

          <p className="flex items-center gap-1.5 text-sm text-ink-muted">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span className="min-w-0">{room.location}</span>
          </p>

          {room.amenities.length > 0 ? (
            <ul className="mt-auto flex flex-wrap gap-1.5 pt-1">
              {room.amenities.map((amenity) => (
                <li
                  key={amenity}
                  className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700"
                >
                  {amenity}
                </li>
              ))}
            </ul>
          ) : null}
        </CardBody>
      </Card>
    </Link>
  );
}

function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRooms() {
      try {
        const data = await getRooms();
        setRooms(data);
      } catch {
        setError("Unable to load rooms. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadRooms();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalogue"
        title="Available Rooms"
        description="Every space currently open for reservations. Pick one to see its availability."
        actions={
          <ButtonLink to="/rooms/availability" variant="secondary">
            Search by date and time
          </ButtonLink>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <LoadingMessage>Loading rooms...</LoadingMessage>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        </div>
      ) : error ? (
        <Alert tone="critical">{error}</Alert>
      ) : rooms.length === 0 ? (
        <EmptyState
          title="No rooms are currently available."
          description="Once an administrator publishes a room it will appear here."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}
    </div>
  );
}

export default RoomsPage;
