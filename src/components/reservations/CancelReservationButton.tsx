import { useState } from "react";
import { cancelReservation } from "../../services/api";
import {
  CancelReservationError,
  type Reservation,
} from "../../types/reservation";
import { Button } from "../ui/Button";

type CancelReservationButtonProps = {
  reservation: Reservation;

  /** Called after a successful cancellation. */
  onCancelled: (reservation: Reservation) => void;

  /**
   * Cancellation API function.
   * Defaults to the administrator endpoint for backward compatibility.
   */
  cancelAction?: typeof cancelReservation;
};

/**
 * Reusable reservation cancellation action.
 *
 * Administrators use cancelReservation (US-16).
 * Regular users can supply cancelMyReservation (US-12 / CSYNC-21).
 *
 * Cancellation requires confirmation before sending a request.
 * The backend enforces ownership and reservation eligibility.
 */
export function CancelReservationButton({
  reservation,
  onCancelled,
  cancelAction = cancelReservation,
}: CancelReservationButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  if (reservation.status !== "active") {
    return null;
  }

  async function handleCancel() {
    setCancelling(true);
    setError("");

    try {
      const result = await cancelAction(reservation.id);

      onCancelled(result.reservation);
    } catch (caught) {
      setError(
        caught instanceof CancelReservationError
          ? caught.message
          : "Unable to cancel the reservation. Please try again.",
      );

      setConfirming(false);
    } finally {
      setCancelling(false);
    }
  }

  if (!confirming) {
    return (
      <div>
        <Button
          variant="danger"
          size="sm"
          onClick={() => setConfirming(true)}
        >
          Cancel reservation
        </Button>

        {error ? (
          <p role="alert" className="mt-2 text-sm font-medium text-critical">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <p className="mb-2.5 text-sm text-ink-soft">
        Cancel this reservation for {reservation.room.name}? This cannot be
        undone.
      </p>

      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={handleCancel}
          disabled={cancelling}
          className="bg-critical hover:bg-critical/90"
        >
          {cancelling ? "Cancelling..." : "Yes, cancel it"}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setConfirming(false)}
          disabled={cancelling}
        >
          Keep it
        </Button>
      </div>
    </div>
  );
}