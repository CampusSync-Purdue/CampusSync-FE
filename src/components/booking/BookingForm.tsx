import { useEffect, useMemo, useRef, useState, type FormEvent, type Ref } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useValidationFocus } from "../../hooks/useValidationFocus";
import { getReservationRules } from "../../services/api";
import { describeMaxDuration } from "../../validation/availabilityValidation";
import {
  createReservation,
  getRoomAvailability,
} from "../../services/reservationService";
import type { Room } from "../../types/room";
import {
  ReservationError,
  type BookedInterval,
  type CreateReservationResponse,
  type ReservationFieldErrors,
} from "../../types/reservation";
import {
  BOOKING_MAX_MINUTES,
  bookingDateRange,
  EMPTY_BOOKING_FORM,
  endTimeOptions,
  hoursForDate,
  pruneSelection,
  startTimeOptions,
  timelineSlots,
  toReservationTimes,
  validateBookingForm,
  type BookingFormValues,
  type TimelineSlot,
} from "../../validation/bookingValidation";
import { campusTimeZoneName, formatTimeLabel, minutesToTime } from "../../utils/campusTime";
import AvailabilityTimeline from "./AvailabilityTimeline";
import { Alert } from "../ui/Alert";
import { Button } from "../ui/Button";
import { Card, CardBody } from "../ui/Card";
import { Field, SelectInput, TextInput } from "../ui/Field";

interface BookingFormProps {
  room: Room;
  onBooked: (result: CreateReservationResponse) => void;
  initialDate?: string;
  headingRef?: Ref<HTMLHeadingElement>;
}

type AvailabilityState = {
  date: string;
  status: "idle" | "loading" | "ready" | "error";
  booked: BookedInterval[];
  error: string;
};

const IDLE_AVAILABILITY: AvailabilityState = {
  date: "",
  status: "idle",
  booked: [],
  error: "",
};

function BookingForm({ room, onBooked, initialDate = "", headingRef }: BookingFormProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState<BookingFormValues>({
    ...EMPTY_BOOKING_FORM,
    date: initialDate,
  });

  const [fieldErrors, setFieldErrors] = useState<ReservationFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();
  const [availability, setAvailability] = useState<AvailabilityState>(IDLE_AVAILABILITY);
  // State updates are async, so a fast double-click could submit twice before
  // `submitting` re-renders. The ref blocks the second call synchronously.
  const inFlight = useRef(false);
  // Ignores availability responses for a date the user has since changed.
  const availabilityRequest = useRef(0);
  // The backend publishes the duration limit. Until it loads, or if it fails,
  // the form uses the default; the server enforces the real limit on submit.
  const [maxMinutes, setMaxMinutes] = useState(BOOKING_MAX_MINUTES);
  // CSYNC-18: Reload availability when reopening after a successful booking.
  useEffect(() => {
    if (!initialDate) {
      return;
   }

    const controller = new AbortController();

    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void loadAvailability(initialDate);
      }
    });

    return () => {
      controller.abort();
      availabilityRequest.current += 1;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDate]);

  useEffect(() => {
    let cancelled = false;

    getReservationRules()
      .then((rules) => {
        if (
          !cancelled &&
          Number.isInteger(rules.maxDurationMinutes) &&
          rules.maxDurationMinutes > 0
        ) {
          setMaxMinutes(rules.maxDurationMinutes);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const { min, max } = bookingDateRange();
  // Booked ranges only apply to the date they were loaded for.
  const booked = useMemo(
    () => (availability.date === values.date ? availability.booked : []),
    [availability, values.date],
  );
  const loadingAvailability =
    availability.status === "loading" && availability.date === values.date;
  const startOptions = useMemo(
    () => startTimeOptions(room.openingHours, values.date, new Date(), booked),
    [room.openingHours, values.date, booked],
  );
  const endOptions = useMemo(
    () => endTimeOptions(room.openingHours, values.date, values.startTime, booked, maxMinutes),
    [room.openingHours, values.date, values.startTime, booked, maxMinutes],
  );
  const slots = useMemo(
    () => timelineSlots(room.openingHours, values.date, booked),
    [room.openingHours, values.date, booked],
  );
  const dayHours = hoursForDate(room.openingHours, values.date);

  async function handleExpiredSession() {
    // Session expired or invalid: sign out locally and come back here after login.
    await logout().catch(() => undefined);
    navigate("/login", { replace: true, state: { from: location } });
  }

  async function loadAvailability(date: string, { prune = true } = {}) {
    const requestId = ++availabilityRequest.current;

    if (!hoursForDate(room.openingHours, date)) {
      setAvailability({ ...IDLE_AVAILABILITY, date });
      return;
    }

    setAvailability({ date, status: "loading", booked: [], error: "" });

    try {
      const result = await getRoomAvailability(room.id, date);

      if (requestId !== availabilityRequest.current) {
        return;
      }

      setAvailability({ date, status: "ready", booked: result.booked, error: "" });

      if (prune) {
        setValues((current) =>
          current.date === date
            ? pruneSelection(current, room.openingHours, result.booked, new Date(), maxMinutes)
            : current,
        );
      }
    } catch (error) {
      if (requestId !== availabilityRequest.current) {
        return;
      }

      if (error instanceof ReservationError && error.status === 401) {
        await handleExpiredSession();
        return;
      }

      setAvailability({
        date,
        status: "error",
        booked: [],
        error:
          error instanceof ReservationError
            ? error.message
            : "Unable to load this room's availability.",
      });
    }
  }

  function clearErrors(...fields: Array<keyof ReservationFieldErrors>) {
    setFieldErrors((current) => {
      if (!fields.some((field) => current[field])) {
        return current;
      }

      const next = { ...current };
      fields.forEach((field) => delete next[field]);

      return next;
    });
    setFormError("");
  }

  function updateDate(date: string) {
    setValues((current) => {
      // Keep the chosen times only if they are still offered on the new date.
      const starts = startTimeOptions(room.openingHours, date);
      const startTime = starts.includes(current.startTime) ? current.startTime : "";
      const ends = endTimeOptions(room.openingHours, date, startTime, [], maxMinutes);
      const endTime = ends.includes(current.endTime) ? current.endTime : "";

      return { date, startTime, endTime };
    });
    clearErrors("date");
    void loadAvailability(date);
  }

  function updateStartTime(startTime: string) {
    setValues((current) => {
      const ends = endTimeOptions(room.openingHours, current.date, startTime, booked, maxMinutes);
      const endTime = ends.includes(current.endTime) ? current.endTime : "";

      return { ...current, startTime, endTime };
    });
    clearErrors("startTime");
  }

  function updateEndTime(endTime: string) {
    setValues((current) => ({ ...current, endTime }));
    clearErrors("endTime");
  }

  /** First click picks the start; a later click on the same run extends the end. */
  function selectSlot(slot: TimelineSlot) {
    setValues((current) => {
      if (current.startTime && current.endTime && slot.start >= current.startTime) {
        const ends = endTimeOptions(
          room.openingHours,
          current.date,
          current.startTime,
          booked,
          maxMinutes,
        );

        if (ends.includes(slot.end)) {
          return { ...current, endTime: slot.end };
        }
      }

      return { ...current, startTime: slot.start, endTime: slot.end };
    });
    clearErrors("startTime", "endTime");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (inFlight.current || loadingAvailability) {
      return;
    }

    const errors = validateBookingForm(values, room.openingHours, new Date(), booked, maxMinutes);

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Please correct the highlighted fields.");
      focusValidationError();
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setFormError("");

    try {
      const result = await createReservation({
        roomId: room.id,
        ...toReservationTimes(values),
      });

      onBooked(result);
    } catch (error) {
      if (error instanceof ReservationError && error.status === 401) {
        await handleExpiredSession();
        return;
      }

      if (error instanceof ReservationError) {
        // Keep the form values so the user can adjust the time and retry.
        setFieldErrors(error.fieldErrors);
        const userConflict = error.status === 409 && error.conflict === "user";
        const roomConflict = error.status === 409 && !userConflict;

        setFormError(
          userConflict
            ? "You already have another booking during that time. Choose a different time, or cancel the other booking in My bookings."
            : roomConflict
              ? "That time is no longer available. Choose a different time."
              : error.message,
        );

        if (roomConflict) {
          // Someone else just booked it: show the new red blocks, keep the selection.
          // A clash with the user's own booking in another room leaves this
          // room free, so there is nothing new to show.
          void loadAvailability(values.date, { prune: false });
        }
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      focusValidationError();
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const zone = campusTimeZoneName();
  const noTimesLeft =
    availability.status === "ready" &&
    availability.date === values.date &&
    Boolean(dayHours) &&
    startOptions.length === 0;

  return (
    <Card as="section">
      <CardBody>
        <div aria-labelledby="booking-form-heading">
      <h2
        id="booking-form-heading"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-20 text-xl font-bold text-ink"
      >
        Book this room
      </h2>

      <p className="mt-1.5 mb-6 text-sm text-ink-muted">
        Bookings are 30 minutes to {describeMaxDuration(maxMinutes)}, up to 30 days ahead. Times are campus
        time ({zone}).
      </p>

      {formError && (
        <div className="mb-5">
          <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1}>
            <p>{formError}</p>
            {fieldErrors.roomId && (
              <>
                {fieldErrors.roomId !== formError && <p className="mt-2">{fieldErrors.roomId}</p>}
                <Link to="/rooms" className="mt-2 inline-block underline">Back to rooms</Link>
              </>
            )}
            {noTimesLeft && !fieldErrors.date && (
              <p className="mt-2">No times left on this day. Choose another date.</p>
            )}
          </Alert>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <div className="mb-5">
          <Field
            label="Date"
            htmlFor="booking-date"
            error={fieldErrors.date}
            hint={
              dayHours
                ? `Open ${formatTimeLabel(minutesToTime(dayHours.open))} – ${formatTimeLabel(minutesToTime(dayHours.close))}`
                : values.date
                  ? "This room is closed on that day."
                  : "Choose a date to see available times."
            }
          >
            <TextInput
              id="booking-date"
              name="date"
              type="date"
              min={min}
              max={max}
              value={values.date}
              onChange={(event) => updateDate(event.target.value)}
              disabled={submitting}
              invalid={Boolean(fieldErrors.date)}
              aria-describedby={fieldErrors.date ? "booking-date-error" : "booking-date-hint"}
            />
          </Field>
        </div>

        {dayHours && (
          <div className="mb-5">
            <p className="mb-2.5 text-sm font-medium text-ink-soft">Availability</p>

            {loadingAvailability && (
              <p role="status" className="text-sm text-ink-muted">
                Loading availability…
              </p>
            )}

            {availability.status === "error" && availability.date === values.date && (
              <Alert tone="caution">
                <span className="flex flex-wrap items-center gap-3">
                  <span role="alert">{availability.error}</span>
                  <button
                    type="button"
                    onClick={() => void loadAvailability(values.date)}
                    className="font-semibold underline"
                  >
                    Try again
                  </button>
                </span>
              </Alert>
            )}

            {availability.status === "ready" && availability.date === values.date && (
              <>
                <AvailabilityTimeline
                  slots={slots}
                  selectedStart={values.startTime}
                  selectedEnd={values.endTime}
                  disabled={submitting}
                  onSelect={selectSlot}
                />
                <p className="mt-2.5 text-sm text-ink-muted">
                  {noTimesLeft
                    ? "No times left on this day. Choose another date."
                    : "Click a green block to start, then a later block to extend your booking."}
                </p>
              </>
            )}
          </div>
        )}

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <Field
            label="Start time"
            htmlFor="booking-start"
            error={fieldErrors.startTime}
          >
            <SelectInput
              id="booking-start"
              name="startTime"
              value={values.startTime}
              onChange={(event) => updateStartTime(event.target.value)}
              disabled={submitting || loadingAvailability || startOptions.length === 0}
              invalid={Boolean(fieldErrors.startTime)}
              aria-describedby={fieldErrors.startTime ? "booking-start-error" : undefined}
            >
              <option value="">Select</option>
              {startOptions.map((time) => (
                <option key={time} value={time}>
                  {formatTimeLabel(time)}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field
            label="End time"
            htmlFor="booking-end"
            error={fieldErrors.endTime}
          >
            <SelectInput
              id="booking-end"
              name="endTime"
              value={values.endTime}
              onChange={(event) => updateEndTime(event.target.value)}
              disabled={submitting || loadingAvailability || endOptions.length === 0}
              invalid={Boolean(fieldErrors.endTime)}
              aria-describedby={fieldErrors.endTime ? "booking-end-error" : undefined}
            >
              <option value="">Select</option>
              {endOptions.map((time) => (
                <option key={time} value={time}>
                  {formatTimeLabel(time)}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>

        <Button
          type="submit"
          disabled={submitting || loadingAvailability}
          className="w-full"
        >
          {submitting && (
            <span
              aria-hidden="true"
              className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}
          {submitting ? "Booking…" : "Book room"}
        </Button>
      </form>
        </div>
      </CardBody>
    </Card>
  );
}

export default BookingForm;
