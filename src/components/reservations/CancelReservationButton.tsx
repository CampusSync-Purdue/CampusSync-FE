import { useId, useLayoutEffect, useRef, useState } from "react";
import { cancelReservation } from "../../services/api";
import {
  CancelReservationError,
  type Reservation,
} from "../../types/reservation";
import { Button } from "../ui/Button";

type CancelReservationButtonProps = {
  reservation: Reservation;

  /** The caller can move focus to a stable target if this action had focus. */
  onCancelled: (reservation: Reservation, hadFocus: boolean) => void;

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
  const confirmationId = useId();
  const errorId = useId();
  const confirmationRef = useRef<HTMLDivElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useLayoutEffect(() => {
    if (confirming) {
      keepRef.current?.focus();
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      cancelRef.current?.focus();
    }
  }, [confirming]);

  if (reservation.status !== "active") {
    return null;
  }

  function confirmationHasFocus() {
    return confirmationRef.current?.contains(document.activeElement) ?? false;
  }

  function dismissConfirmation() {
    if (!cancelling) {
      restoreFocus.current = true;
      setConfirming(false);
    }
  }

  async function handleCancel() {
    if (cancelling) return;

    setCancelling(true);
    setError("");

    try {
      const result = await cancelAction(reservation.id);

      onCancelled(result.reservation, confirmationHasFocus());
    } catch (caught) {
      setError(
        caught instanceof CancelReservationError
          ? caught.message
          : "Unable to cancel the reservation. Please try again.",
      );

      restoreFocus.current = confirmationHasFocus();
      setConfirming(false);
    } finally {
      setCancelling(false);
    }
  }

  if (!confirming) {
    return (
      <div>
        <Button
          ref={cancelRef}
          variant="danger"
          size="sm"
          aria-describedby={error ? errorId : undefined}
          onClick={() => {
            setError("");
            setConfirming(true);
          }}
        >
          Cancel reservation
        </Button>

        {error ? (
          <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-critical">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={confirmationRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !cancelling) {
          event.preventDefault();
          event.stopPropagation();
          dismissConfirmation();
        }
      }}
    >
      <p id={confirmationId} className="mb-2.5 text-sm text-ink-soft wrap-anywhere">
        Cancel this reservation for {reservation.room.name}? This cannot be
        undone.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          ref={keepRef}
          variant="secondary"
          size="sm"
          onClick={dismissConfirmation}
          aria-describedby={confirmationId}
          aria-disabled={cancelling}
          className="aria-disabled:opacity-55"
        >
          Keep it
        </Button>

        <Button
          size="sm"
          onClick={handleCancel}
          aria-describedby={confirmationId}
          aria-disabled={cancelling}
          className="bg-critical hover:bg-critical/90 aria-disabled:opacity-55"
        >
          {cancelling ? "Cancelling..." : "Yes, cancel it"}
        </Button>
      </div>
      <span role="status" className="sr-only">
        {cancelling ? "Cancelling reservation..." : ""}
      </span>
    </div>
  );
}
