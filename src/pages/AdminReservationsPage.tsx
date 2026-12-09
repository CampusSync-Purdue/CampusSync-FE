import { useEffect, useLayoutEffect, useRef, useState } from "react";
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

const SORT_LABELS = {
  date: "Date",
  room: "Room",
  status: "Status",
} satisfies Record<AdminReservationSortField, string>;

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
  const tableRef = useRef<HTMLTableElement>(null);
  const loadingStatusRef = useRef<HTMLParagraphElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const emptyResultsRef = useRef<HTMLDivElement>(null);

  const queryKey = JSON.stringify({ date, roomId, status, sort, order, attempt });
  const loading = result?.key !== queryKey;
  const hasFilters = Boolean(date || roomId || status);
  const reservations =
    !loading && result && "reservations" in result ? result.reservations : null;
  const error = !loading && result && "error" in result ? result.error : "";

  useLayoutEffect(() => {
    // Leave focus alone if the administrator navigated away during the retry.
    if (loading || document.activeElement !== loadingStatusRef.current) return;

    const target = error
      ? retryButtonRef.current
      : reservations?.length
        ? tableRef.current
        : emptyResultsRef.current;
    target?.focus();
  }, [loading, error, reservations]);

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

  function changeSortField(field: AdminReservationSortField) {
    setSort(field);
    setOrder(INITIAL_ORDER[field]);
  }

  function handleSort(field: AdminReservationSortField) {
    if (field === sort) {
      setOrder(order === "asc" ? "desc" : "asc");
    } else {
      changeSortField(field);
    }
  }

  function clearFilters() {
    setDate("");
    setRoomId("");
    setStatus("");
  }

  function retryReservations() {
    if (document.activeElement === retryButtonRef.current) {
      loadingStatusRef.current?.focus();
    }
    setAttempt((count) => count + 1);
  }

  /** Updates the cancelled row in place, keeping its user details. */
  function handleCancelled(cancelled: Reservation, hadFocus: boolean) {
    if (hadFocus) tableRef.current?.focus();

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
  function renderSortHeader(field: AdminReservationSortField) {
    const arrow = field === sort ? (order === "asc" ? "▲" : "▼") : "";

    return (
      <th scope="col" aria-sort={ariaSort(field)} className="px-2 py-3 md:px-5">
        <span className="sm:hidden">{SORT_LABELS[field]}</span>
        <button
          type="button"
          onClick={() => handleSort(field)}
          className="hidden min-h-7 min-w-7 items-center gap-1 text-xs font-semibold tracking-wide text-ink-muted uppercase transition-colors hover:text-ink sm:flex"
        >
          {SORT_LABELS[field]}
          <span aria-hidden="true" className="text-xs">
            {arrow}
          </span>
        </button>
      </th>
    );
  }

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
                className="min-w-0"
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
        <section
          aria-label="Sorting"
          className="grid gap-4 border-t border-line p-5 sm:hidden"
        >
          <Field label="Sort by" htmlFor="reservation-sort">
            <SelectInput
              id="reservation-sort"
              value={sort}
              onChange={(event) =>
                changeSortField(event.target.value as AdminReservationSortField)
              }
            >
              {Object.entries(SORT_LABELS).map(([field, label]) => (
                <option key={field} value={field}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Sort order" htmlFor="reservation-sort-order">
            <SelectInput
              id="reservation-sort-order"
              value={order}
              onChange={(event) => setOrder(event.target.value as SortOrder)}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </SelectInput>
          </Field>
        </section>
      </Card>

      <Card
        className={`overflow-x-auto ${reservations?.length ? "" : "hidden sm:block"}`}
      >
        <table
          ref={tableRef}
          tabIndex={-1}
          className="table-stack scroll-mt-20 text-sm focus-visible:outline-offset-[-2px]"
          aria-busy={loading}
        >
          <caption className="sr-only">All reservations</caption>
          <thead className="border-b border-line bg-canvas">
            <tr>
              <th
                scope="col"
                className="px-2 py-3 text-xs font-semibold tracking-wide text-ink-muted uppercase md:px-5"
              >
                Reserved by
              </th>
              {renderSortHeader("room")}
              {renderSortHeader("date")}
              <th
                scope="col"
                className="px-2 py-3 text-xs font-semibold tracking-wide text-ink-muted uppercase md:px-5"
              >
                Time
              </th>
              {renderSortHeader("status")}
              <th scope="col" className="px-2 py-3 md:px-5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {reservations?.map((reservation) => (
              <tr
                key={reservation.id}
                className="align-top transition-colors sm:hover:bg-canvas/70"
              >
                <td data-label="Reserved by" className="sm:px-2 sm:py-3.5 md:px-5">
                  <span className="min-w-0 text-right wrap-anywhere sm:text-left">
                    <span className="block font-medium text-ink">
                      {reservation.user.name}
                    </span>
                    <span className="block text-ink-muted">
                      {reservation.user.email}
                    </span>
                  </span>
                </td>
                <td data-label="Room" className="sm:px-2 sm:py-3.5 md:px-5">
                  <span className="min-w-0 text-right wrap-anywhere sm:text-left">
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
                  className="text-ink-soft sm:px-2 sm:py-3.5 md:px-5 md:whitespace-nowrap"
                >
                  {formatCampusDate(reservation.startTime)}
                </td>
                <td
                  data-label="Time"
                  className="text-ink-soft sm:px-2 sm:py-3.5 md:px-5 md:whitespace-nowrap"
                >
                  {formatCampusTimeRange(
                    reservation.startTime,
                    reservation.endTime,
                  )}
                </td>
                <td data-label="Status" className="sm:px-2 sm:py-3.5 md:px-5">
                  <Badge tone={toneForStatus(reservation.status)}>
                    {STATUS_LABELS[reservation.status]}
                  </Badge>
                </td>
                <td className="pt-2 sm:px-2 sm:py-3.5 md:px-5 sm:pt-3.5">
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

      <p
        ref={loadingStatusRef}
        tabIndex={-1}
        role="status"
        className={loading ? "mb-2 scroll-mt-20 text-sm text-ink-muted" : "sr-only"}
      >
        {loading ? "Loading reservations..." : ""}
      </p>
      {loading && <Skeleton className="h-56" />}

      {error ? (
        <Alert tone="critical" className="wrap-anywhere">
          <p className="mb-3">{error}</p>
          <Button
            ref={retryButtonRef}
            variant="secondary"
            size="sm"
            onClick={retryReservations}
          >
            Try again
          </Button>
        </Alert>
      ) : null}

      {reservations && reservations.length === 0 ? (
        <div ref={emptyResultsRef} tabIndex={-1} className="scroll-mt-20">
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
        </div>
      ) : null}
    </div>
  );
}

export default AdminReservationsPage;
