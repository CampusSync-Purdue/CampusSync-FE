import { useEffect, useState } from "react";
import { getAdminRooms, getAllReservations } from "../services/api";
import { CancelReservationButton } from "../components/reservations/CancelReservationButton";
import { formatCampusDate, formatCampusTimeRange } from "../utils/dateTime";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState, Skeleton } from "../components/ui/EmptyState";
import { Field, SelectInput, TextInput } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { toneForStatus } from "../utils/statusTone";
import type {
  AdminReservation,
  AdminReservationSortField,
  Reservation,
  ReservationStatus,
  SortOrder,
} from "../types/reservation";
import type { AdminRoom } from "../types/adminRoom";

const STATUS_LABELS: Record<ReservationStatus, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** The direction a column sorts in when it is first chosen. */
const INITIAL_ORDER: Record<AdminReservationSortField, SortOrder> = {
  date: "desc",
  room: "asc",
  status: "asc",
};

type LoadResult =
  | { key: string; reservations: AdminReservation[] }
  | { key: string; error: string };

/**
 * Administrator reservation management (CSYNC-24 / US-15, with the US-16
 * cancellation action).
 *
 * Filtering and sorting are done by the backend, so the table stays correct
 * however many reservations exist. Each result is tagged with the query that
 * produced it; a response for an older query is ignored, and the page is
 * "loading" whenever the latest result does not match the current query.
 */
function AdminReservationsPage() {
  const [date, setDate] = useState("");
  const [roomId, setRoomId] = useState("");
  const [status, setStatus] = useState<ReservationStatus | "">("");
  const [sort, setSort] = useState<AdminReservationSortField>("date");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [rooms, setRooms] = useState<AdminRoom[]>([]);

  const queryKey = JSON.stringify({ date, roomId, status, sort, order, attempt });
  const loading = result?.key !== queryKey;
  const hasFilters = Boolean(date || roomId || status);

  useEffect(() => {
    let ignore = false;

    getAllReservations({ date, roomId, status, sort, order })
      .then((reservations) => {
        if (!ignore) {
          setResult({ key: queryKey, reservations });
        }
      })
      .catch((caught: unknown) => {
        if (!ignore) {
          setResult({
            key: queryKey,
            error:
              caught instanceof Error && caught.message
                ? caught.message
                : "Unable to load reservations. Please try again.",
          });
        }
      });

    return () => {
      ignore = true;
    };
    // queryKey is derived from every other dependency listed here.
  }, [queryKey, date, roomId, status, sort, order]);

  useEffect(() => {
    // The room filter is a convenience: if rooms cannot be loaded, the list
    // still works and the filter offers only "All rooms".
    getAdminRooms()
      .then((loaded) =>
        setRooms([...loaded].sort((a, b) => a.name.localeCompare(b.name))),
      )
      .catch(() => setRooms([]));
  }, []);

  function handleSort(field: AdminReservationSortField) {
    if (field === sort) {
      setOrder(order === "asc" ? "desc" : "asc");
      return;
    }

    setSort(field);
    setOrder(INITIAL_ORDER[field]);
  }

  function clearFilters() {
    setDate("");
    setRoomId("");
    setStatus("");
  }

  /** Updates the cancelled row in place, keeping its user details. */
  function handleCancelled(cancelled: Reservation) {
    setResult((current) => {
      if (!current || !("reservations" in current)) {
        return current;
      }

      return {
        ...current,
        reservations: current.reservations.map((reservation) =>
          reservation.id === cancelled.id
            ? {
                ...reservation,
                status: cancelled.status,
                timeframe: cancelled.timeframe,
                updatedAt: cancelled.updatedAt,
              }
            : reservation,
        ),
      };
    });
  }

  function ariaSort(field: AdminReservationSortField) {
    if (field !== sort) {
      return "none" as const;
    }

    return order === "asc" ? ("ascending" as const) : ("descending" as const);
  }

  /** A sortable column header. A plain function, not a component, so it is not remounted on every render. */
  function renderSortHeader(field: AdminReservationSortField, label: string) {
    const arrow = field === sort ? (order === "asc" ? "▲" : "▼") : "";

    return (
      <th scope="col" aria-sort={ariaSort(field)} className="px-5 py-3">
        <button
          type="button"
          onClick={() => handleSort(field)}
          className="flex items-center gap-1 text-xs font-semibold tracking-wide text-ink-muted uppercase transition-colors hover:text-ink"
        >
          {label}
          <span aria-hidden="true" className="text-xs">
            {arrow}
          </span>
        </button>
      </th>
    );
  }

  const reservations =
    !loading && result && "reservations" in result ? result.reservations : null;
  const error = !loading && result && "error" in result ? result.error : "";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Manage Reservations"
        description="Every booking across campus. Filter by date, room or status, and cancel where needed."
      />

      <Card>
        <section aria-label="Filters" className="p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Date" htmlFor="filter-date">
              <TextInput
                id="filter-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>

            <Field label="Room" htmlFor="filter-room">
              <SelectInput
                id="filter-room"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
              >
                <option value="">All rooms</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Status" htmlFor="filter-status">
              <SelectInput
                id="filter-status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ReservationStatus | "")
                }
              >
                <option value="">All statuses</option>
                {(Object.keys(STATUS_LABELS) as ReservationStatus[]).map(
                  (value) => (
                    <option key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </option>
                  ),
                )}
              </SelectInput>
            </Field>

            <div className="flex items-end">
              <Button
                variant="secondary"
                onClick={clearFilters}
                disabled={!hasFilters}
              >
                Clear filters
              </Button>
            </div>
          </div>
        </section>
      </Card>

      {loading ? (
        <>
          <p role="status" className="sr-only">
            Loading reservations...
          </p>
          <Skeleton className="h-56" />
        </>
      ) : null}

      {error ? (
        <Alert tone="critical">
          <p className="mb-3">{error}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAttempt((count) => count + 1)}
          >
            Try again
          </Button>
        </Alert>
      ) : null}

      {reservations && reservations.length === 0 ? (
        <EmptyState
          title={
            hasFilters
              ? "No reservations match these filters."
              : "There are no reservations yet."
          }
          description={
            hasFilters ? "Try widening the date, room or status." : undefined
          }
        />
      ) : null}

      {reservations && reservations.length > 0 ? (
        <Card className="overflow-hidden">
          <table className="table-stack text-sm">
            <caption className="sr-only">All reservations</caption>
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold tracking-wide text-ink-muted uppercase"
                >
                  Reserved by
                </th>
                {renderSortHeader("room", "Room")}
                {renderSortHeader("date", "Date")}
                <th
                  scope="col"
                  className="px-5 py-3 text-xs font-semibold tracking-wide text-ink-muted uppercase"
                >
                  Time
                </th>
                {renderSortHeader("status", "Status")}
                <th scope="col" className="px-5 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {reservations.map((reservation) => (
                <tr
                  key={reservation.id}
                  className="align-top transition-colors sm:hover:bg-canvas/70"
                >
                  <td data-label="Reserved by" className="sm:px-5 sm:py-3.5">
                    <span className="text-right sm:text-left">
                      <span className="block font-medium text-ink">
                        {reservation.user.name}
                      </span>
                      <span className="block text-ink-muted">
                        {reservation.user.email}
                      </span>
                    </span>
                  </td>
                  <td data-label="Room" className="sm:px-5 sm:py-3.5">
                    <span className="text-right sm:text-left">
                      <span className="block font-medium text-ink">
                        {reservation.room.name}
                      </span>
                      <span className="block text-ink-muted">
                        {reservation.room.location}
                      </span>
                    </span>
                  </td>
                  <td
                    data-label="Date"
                    className="whitespace-nowrap text-ink-soft sm:px-5 sm:py-3.5"
                  >
                    {formatCampusDate(reservation.startTime)}
                  </td>
                  <td
                    data-label="Time"
                    className="whitespace-nowrap text-ink-soft sm:px-5 sm:py-3.5"
                  >
                    {formatCampusTimeRange(
                      reservation.startTime,
                      reservation.endTime,
                    )}
                  </td>
                  <td data-label="Status" className="sm:px-5 sm:py-3.5">
                    <Badge tone={toneForStatus(reservation.status)}>
                      {STATUS_LABELS[reservation.status]}
                    </Badge>
                  </td>
                  <td className="pt-2 sm:px-5 sm:py-3.5 sm:pt-3.5">
                    <CancelReservationButton
                      reservation={reservation}
                      onCancelled={handleCancelled}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
    </div>
  );
}

export default AdminReservationsPage;
