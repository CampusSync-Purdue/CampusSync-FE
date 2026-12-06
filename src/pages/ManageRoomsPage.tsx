import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState, Skeleton } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { deactivateRoom, getAdminRooms } from "../services/api";
import { RoomDeactivationConflictError, type AdminRoom } from "../types/adminRoom";

function ManageRoomsPage() {
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [confirmRoomId, setConfirmRoomId] = useState<string | null>(null);
  const [deactivationError, setDeactivationError] = useState<{
    message: string;
    conflict?: boolean;
    refreshFailed?: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const confirmRoom = rooms.find((room) => room.id === confirmRoomId);
  const dialogOpen = Boolean(confirmRoom);
  const count = confirmRoom?.upcomingActiveReservationCount;
  const canConfirm =
    confirmRoom?.isActive &&
    count === 0 &&
    !deactivatingId &&
    !deactivationError?.refreshFailed;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (dialogOpen) {
      dialog.showModal();
      dialog.querySelector("button")?.focus();
    } else if (dialog.open) {
      dialog.close();
      returnFocusRef.current?.focus();
    }
  }, [dialogOpen]);

  useEffect(() => {
    let active = true;

    async function loadRooms() {
      try {
        const result = await getAdminRooms();

        if (active) {
          setRooms(result);
        }
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to load rooms. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRooms();

    return () => {
      active = false;
    };
  }, []);

  async function handleDeactivate() {
    if (!confirmRoom || !canConfirm) {
      return;
    }

    const room = confirmRoom;

    setDeactivatingId(room.id);
    setDeactivationError(null);
    dialogRef.current?.querySelector("button")?.focus();
    setSuccess("");

    try {
      const result = await deactivateRoom(room.id);

      setRooms((current) =>
        current.map((existing) =>
          existing.id === room.id
            ? { ...existing, ...result.room, upcomingActiveReservationCount: 0 }
            : existing,
        ),
      );

      setSuccess(`${room.name} has been deactivated.`);
      returnFocusRef.current =
        document.getElementById(`edit-room-${room.id}`) ?? headerRef.current;
      setConfirmRoomId(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to deactivate the room. Please try again.";
      const conflict = error instanceof RoomDeactivationConflictError;
      setDeactivationError({ message, conflict });
      if (conflict) {
        const latestCount = error.upcomingActiveReservationCount;
        if (latestCount !== undefined) {
          setRooms((current) =>
            current.map((existing) =>
              existing.id === room.id
                ? { ...existing, upcomingActiveReservationCount: latestCount }
                : existing,
            ),
          );
        }
        try {
          const refreshed = await getAdminRooms();
          const refreshedRoom = refreshed.find((existing) => existing.id === room.id);
          if (!refreshedRoom) {
            setError(message);
            returnFocusRef.current = headerRef.current;
            setConfirmRoomId(null);
          } else if (!refreshedRoom.isActive) {
            returnFocusRef.current = document.getElementById(`edit-room-${room.id}`);
          }
          setRooms(refreshed);
        } catch {
          setDeactivationError({ message, conflict: true, refreshFailed: true });
        }
      }
    } finally {
      setDeactivatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div ref={headerRef} tabIndex={-1}>
        <PageHeader
          eyebrow="Administration"
          title="Manage Rooms"
          description="Edit room information or deactivate rooms that should no longer accept new reservations."
          actions={<ButtonLink to="/admin/rooms/new">Add Room</ButtonLink>}
        />
      </div>

      {success ? <Alert tone="positive">{success}</Alert> : null}

      {error ? <Alert tone="critical">{error}</Alert> : null}

      {loading ? (
        <>
          <p className="sr-only">Loading rooms...</p>
          <Skeleton className="h-48" />
        </>
      ) : rooms.length === 0 ? (
        <EmptyState
          title="No rooms have been added yet."
          description="Publish the first room so people can start reserving it."
          action={<ButtonLink to="/admin/rooms/new">Add Room</ButtonLink>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="manage-rooms-scroll">
            <table className="table-stack manage-rooms-table text-sm">
              <thead className="bg-canvas text-xs tracking-wide text-ink-muted uppercase">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Room</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Location</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Capacity</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Upcoming active reservations</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {rooms.map((room) => (
                  <tr key={room.id} className="transition-colors sm:hover:bg-canvas/70">
                    <td
                      data-label="Room"
                      className="font-medium text-ink sm:px-5 sm:py-3.5"
                    >
                      <span className="manage-rooms-cell-content">{room.name}</span>
                    </td>

                    <td
                      data-label="Location"
                      className="text-ink-muted sm:px-5 sm:py-3.5"
                    >
                      <span className="manage-rooms-cell-content">{room.location}</span>
                    </td>

                    <td
                      data-label="Capacity"
                      className="text-ink-muted sm:px-5 sm:py-3.5"
                    >
                      {room.capacity}
                    </td>

                    <td
                      data-label="Upcoming active reservations"
                      className="text-ink-muted sm:px-5 sm:py-3.5"
                    >
                      {room.upcomingActiveReservationCount}
                    </td>

                    <td data-label="Status" className="sm:px-5 sm:py-3.5">
                      <Badge tone={room.isActive ? "positive" : "neutral"}>
                        {room.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>

                    <td className="sm:px-5 sm:py-3.5">
                      <div className="flex flex-wrap items-center gap-4 pt-1 sm:gap-3 sm:pt-0">
                        <Link
                          id={`edit-room-${room.id}`}
                          to={`/admin/rooms/${room.id}/edit`}
                          className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
                        >
                          Edit
                        </Link>

                        {room.isActive && (
                          <button
                            type="button"
                            onClick={(event) => {
                              returnFocusRef.current = event.currentTarget;
                              setConfirmRoomId(room.id);
                              setDeactivationError(null);
                              setError("");
                              setSuccess("");
                            }}
                            className="font-semibold text-critical hover:underline"
                          >
                            Deactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <dialog
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="deactivate-title"
        aria-describedby="deactivate-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            if (!deactivatingId) {
              setConfirmRoomId(null);
            }
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          if (!deactivatingId) {
            setConfirmRoomId(null);
          }
        }}
        className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-card bg-surface p-6 shadow-raised backdrop:bg-ink/50 backdrop:backdrop-blur-sm"
      >
        {confirmRoom && (
          <>
            <h2
              id="deactivate-title"
              className="mb-3 text-lg font-bold text-ink"
            >
              Deactivate room?
            </h2>

            <p
              id="deactivate-description"
              className="mb-6 text-sm leading-6 text-ink-muted [overflow-wrap:anywhere]"
            >
              <strong>{confirmRoom.name}</strong> has {count} upcoming active{" "}
              {count === 1 ? "reservation" : "reservations"}.{" "}
              {!confirmRoom.isActive
                ? "This room is already inactive."
                : count !== 0
                  ? "Deactivation is blocked until those bookings are resolved."
                  : "Deactivation removes this room from new booking searches. Existing reservation records will be preserved."}
            </p>

            {deactivationError && (
              <Alert tone="critical" className="mb-4">
                {deactivationError.message}
                {deactivationError.conflict && ` Upcoming active reservations: ${count}.`}
                {deactivationError.refreshFailed && " The room list could not be refreshed."}
              </Alert>
            )}

            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                autoFocus
                aria-disabled={Boolean(deactivatingId)}
                onClick={() => {
                  if (!deactivatingId) {
                    setConfirmRoomId(null);
                  }
                }}
              >
                Cancel
              </Button>

              <Button
                variant="danger"
                disabled={!canConfirm}
                onClick={() => void handleDeactivate()}
              >
                {deactivatingId ? "Deactivating..." : "Confirm deactivation"}
              </Button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}

export default ManageRoomsPage;
