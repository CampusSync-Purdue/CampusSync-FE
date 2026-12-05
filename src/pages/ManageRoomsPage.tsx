import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState, Skeleton } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { deactivateRoom, getAdminRooms } from "../services/api";
import type { AdminRoom } from "../types/adminRoom";

function ManageRoomsPage() {
  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [confirmRoom, setConfirmRoom] = useState<AdminRoom | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
    if (!confirmRoom || deactivatingId) {
      return;
    }

    const room = confirmRoom;

    setDeactivatingId(room.id);
    setError("");
    setSuccess("");

    try {
      const result = await deactivateRoom(room.id);

      setRooms((current) =>
        current.map((existing) =>
          existing.id === room.id ? result.room : existing,
        ),
      );

      setSuccess(`${room.name} has been deactivated.`);
      setConfirmRoom(null);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to deactivate the room. Please try again.",
      );
    } finally {
      setDeactivatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Manage Rooms"
        description="Edit room information or deactivate rooms that should no longer accept new reservations."
        actions={<ButtonLink to="/admin/rooms/new">Add Room</ButtonLink>}
      />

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
          <table className="table-stack text-sm">
            <thead className="bg-canvas text-xs tracking-wide text-ink-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Room</th>
                <th scope="col" className="px-5 py-3 font-semibold">Location</th>
                <th scope="col" className="px-5 py-3 font-semibold">Capacity</th>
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
                    {room.name}
                  </td>

                  <td
                    data-label="Location"
                    className="text-ink-muted sm:px-5 sm:py-3.5"
                  >
                    {room.location}
                  </td>

                  <td
                    data-label="Capacity"
                    className="text-ink-muted sm:px-5 sm:py-3.5"
                  >
                    {room.capacity}
                  </td>

                  <td data-label="Status" className="sm:px-5 sm:py-3.5">
                    <Badge tone={room.isActive ? "positive" : "neutral"}>
                      {room.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>

                  <td className="sm:px-5 sm:py-3.5">
                    <div className="flex flex-wrap items-center gap-4 pt-1 sm:gap-3 sm:pt-0">
                      <Link
                        to={`/admin/rooms/${room.id}/edit`}
                        className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
                      >
                        Edit
                      </Link>

                      {room.isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmRoom(room);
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
        </Card>
      )}

      {confirmRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            aria-describedby="deactivate-description"
            className="w-full max-w-md rounded-card bg-surface p-6 shadow-raised"
          >
            <h2
              id="deactivate-title"
              className="mb-3 text-lg font-bold text-ink"
            >
              Deactivate room?
            </h2>

            <p
              id="deactivate-description"
              className="mb-6 text-sm leading-6 text-ink-muted"
            >
              Are you sure you want to deactivate{" "}
              <strong>{confirmRoom.name}</strong>? The room will no
              longer appear in new booking searches. Existing
              reservation records will be preserved.
            </p>

            <div className="flex justify-end gap-3">
              <Button
                variant="secondary"
                disabled={Boolean(deactivatingId)}
                onClick={() => setConfirmRoom(null)}
              >
                Cancel
              </Button>

              <Button
                variant="danger"
                disabled={Boolean(deactivatingId)}
                onClick={() => void handleDeactivate()}
              >
                {deactivatingId ? "Deactivating..." : "Deactivate room"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManageRoomsPage;
