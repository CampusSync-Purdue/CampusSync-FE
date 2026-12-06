import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TimeSelect from "../components/common/TimeSelect";
import {
  getReservationRules,
  getRooms,
  searchRoomAvailability,
} from "../services/api";
import {
  describeMaxDuration,
  durationMinutes,
  validateAvailabilityForm,
} from "../validation/availabilityValidation";
import { formatTimeLabel } from "../utils/timeOptions";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, TextInput } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { useValidationFocus } from "../hooks/useValidationFocus";
import {
  AvailabilitySearchError,
  EMPTY_AVAILABILITY_FORM,
  type AvailabilityFieldErrors,
  type AvailabilityFormValues,
  type AvailabilityResult,
} from "../types/availability";

/**
 * Room availability search (US-06).
 *
 * A caller picks a date and a start and end time, and sees only the rooms
 * they could actually book for that window. An empty result is a real answer
 * rather than a failure, so it gets its own message instead of an error.
 */
function RoomAvailabilityPage() {
  const [values, setValues] = useState<AvailabilityFormValues>(
    EMPTY_AVAILABILITY_FORM,
  );
  const [fieldErrors, setFieldErrors] = useState<AvailabilityFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState<AvailabilityResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [maxDurationMinutes, setMaxDurationMinutes] = useState<number | null>(
    null,
  );
  const [availableAmenities, setAvailableAmenities] = useState<string[]>([]);
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();

  useEffect(() => {
    // The limit is shown as guidance. If it cannot be read the form still
    // works, because the server enforces it on every search.
    getReservationRules()
      .then((rules) => setMaxDurationMinutes(rules.maxDurationMinutes))
      .catch(() => setMaxDurationMinutes(null));
  }, []);

  useEffect(() => {
    getRooms()
      .then((rooms) => {
        const amenities = Array.from(
          new Map(
            rooms
              .flatMap((room) => room.amenities)
              .map((amenity) => [amenity.toLowerCase(), amenity] as const),
          ).values(),
        ).sort((a, b) => a.localeCompare(b));

        setAvailableAmenities(amenities);
    })
      .catch(() => setAvailableAmenities([]));
  }, []);

  const selectedMinutes =
    values.startTime && values.endTime
      ? durationMinutes(values.startTime, values.endTime)
      : null;

  const exceedsLimit =
    maxDurationMinutes !== null &&
    selectedMinutes !== null &&
    selectedMinutes > maxDurationMinutes;

  type TextField = Exclude<keyof AvailabilityFormValues, "amenities">;

  function updateField(field: TextField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function toggleAmenity(amenity: string) {
    setValues((current) => ({
      ...current,
      amenities: current.amenities.includes(amenity)
        ? current.amenities.filter((item) => item !== amenity)
        : [...current.amenities, amenity],
    }));

    setFieldErrors((current) => ({ ...current, amenities: undefined }));
  }

  function clearFilters() {
    setValues((current) => ({
      ...current,
      location: "",
      minCapacity: "",
      amenities: [],
    }));

    setFieldErrors((current) => ({
      ...current,
      location: undefined,
      minCapacity: undefined,
      amenities: undefined,
    }));

    // Prevent previously displayed search results from appearing to reflect
    // the newly cleared filters.
    setResult(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateAvailabilityForm(values);

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("");
      setResult(null);
      focusValidationError();

      return;
    }

    setSearching(true);
    setFieldErrors({});
    setFormError("");

    try {
      setResult(await searchRoomAvailability(values));
    } catch (error) {
      setResult(null);

      if (error instanceof AvailabilitySearchError) {
        setFieldErrors(error.fieldErrors);
        if (!Object.values(error.fieldErrors).includes(error.message)) {
          setFormError(error.message);
        }
      } else {
        setFormError("Unable to search room availability. Please try again.");
      }
      focusValidationError();
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Find a room"
        title="Search Room Availability"
        description="Pick the window you actually need and see only the rooms you could book for it."
      />

      <Card>
        <CardBody>
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            aria-label="Search room availability"
          >
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Date" htmlFor="availability-date" error={fieldErrors.date}>
                <TextInput
                  id="availability-date"
                  name="date"
                  type="date"
                  value={values.date}
                  onChange={(event) => updateField("date", event.target.value)}
                  invalid={Boolean(fieldErrors.date)}
                  aria-describedby={fieldErrors.date ? "availability-date-error" : undefined}
                />
              </Field>

              <Field label="Start time" htmlFor="availability-start-time" error={fieldErrors.startTime}>
                <TimeSelect
                  id="availability-start-time"
                  name="startTime"
                  value={values.startTime}
                  onChange={(value) => updateField("startTime", value)}
                  invalid={Boolean(fieldErrors.startTime)}
                  aria-describedby={
                    fieldErrors.startTime
                      ? "availability-start-time-error availability-time-hint"
                      : "availability-time-hint"
                  }
                  placeholder="Select a start time"
                />
              </Field>

              <Field label="End time" htmlFor="availability-end-time" error={fieldErrors.endTime}>
                <TimeSelect
                  id="availability-end-time"
                  name="endTime"
                  value={values.endTime}
                  onChange={(value) => updateField("endTime", value)}
                  invalid={Boolean(fieldErrors.endTime)}
                  aria-describedby={
                    fieldErrors.endTime
                      ? "availability-end-time-error availability-time-hint"
                      : "availability-time-hint"
                  }
                  placeholder="Select an end time"
                />
              </Field>
            </div>

            <p id="availability-time-hint" className="mt-3 text-sm text-ink-muted">
              Times are campus local time.
              {maxDurationMinutes !== null
                ? ` Reservations may be up to ${describeMaxDuration(maxDurationMinutes)}.`
                : ""}
            </p>

            {/* CSYNC-16: Room filters */}
            <div className="mt-6 border-t border-line pt-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">
                Filter rooms by needs
              </h2>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Location" htmlFor="availability-location" error={fieldErrors.location}>
                  <TextInput
                    id="availability-location"
                    name="location"
                    type="text"
                    placeholder="e.g. Library"
                    value={values.location}
                    onChange={(event) =>
                      updateField("location", event.target.value)
                    }
                    invalid={Boolean(fieldErrors.location)}
                    aria-describedby={fieldErrors.location ? "availability-location-error" : undefined}
                  />
                </Field>

                <Field
                  label="Minimum capacity"
                  htmlFor="availability-min-capacity"
                  error={fieldErrors.minCapacity}
                >
                  <TextInput
                    id="availability-min-capacity"
                    name="minCapacity"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 8"
                    value={values.minCapacity}
                    onChange={(event) =>
                      updateField("minCapacity", event.target.value)
                    }
                    invalid={Boolean(fieldErrors.minCapacity)}
                    aria-describedby={fieldErrors.minCapacity ? "availability-min-capacity-error" : undefined}
                  />
                </Field>
              </div>

              <fieldset
                className="mt-5"
                tabIndex={fieldErrors.amenities ? -1 : undefined}
                aria-invalid={fieldErrors.amenities ? true : undefined}
                aria-describedby={fieldErrors.amenities ? "availability-amenities-error" : undefined}
              >
                <legend className="mb-2.5 text-sm font-medium text-ink-soft">
                  Amenities
                </legend>

                {availableAmenities.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {availableAmenities.map((amenity) => (
                      <label
                        key={amenity}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 has-checked:border-brand-500 has-checked:bg-brand-50 has-checked:text-brand-700"
                      >
                        <input
                          type="checkbox"
                          name="amenities"
                          value={amenity}
                          checked={values.amenities.includes(amenity)}
                          onChange={() => toggleAmenity(amenity)}
                          className="size-4 accent-brand-600"
                        />
                        {amenity}
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">
                    No amenity options are currently available.
                  </p>
                )}

                {fieldErrors.amenities && (
                  <p id="availability-amenities-error" className="mt-1.5 text-sm text-critical">
                    {fieldErrors.amenities}
                  </p>
                )}
              </fieldset>
            </div>

            {exceedsLimit && maxDurationMinutes !== null ? (
              <div className="mt-4">
                <Alert tone="caution">
                  The time you chose is longer than{" "}
                  {describeMaxDuration(maxDurationMinutes)}. Shorten it before
                  searching.
                </Alert>
              </div>
            ) : null}

            {formError ? (
              <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1} className="mt-4">
                {formError}
              </Alert>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="submit" disabled={searching}>
                {searching ? "Searching..." : "Search"}
              </Button>

              <Button
                variant="secondary"
                onClick={clearFilters}
                disabled={searching}
              >
                Clear filters
              </Button>
            </div>

          </form>
        </CardBody>
      </Card>

      {result ? (
        <section aria-label="Availability results" className="space-y-4">
          <h2 className="text-base font-semibold text-ink">
            Rooms available {result.date} from{" "}
            {formatTimeLabel(result.startTime)} to{" "}
            {formatTimeLabel(result.endTime)}
          </h2>

          {result.rooms.length === 0 ? (
            <EmptyState
              title="No rooms are available for the time you chose."
              description="Try a different date or time, or relax the filters."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {result.rooms.map((room) => (
                <Link key={room.id} to={`/rooms/${room.id}`} className="group block min-w-0">
                  <Card interactive className="h-full">
                    <CardBody className="flex h-full flex-col gap-3 wrap-anywhere">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="min-w-0 font-semibold text-ink transition-colors group-hover:text-brand-700">
                          {room.name}
                        </h3>

                        <span className="shrink-0 rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-ink-muted ring-1 ring-line-strong ring-inset">
                          Seats {room.capacity}
                        </span>
                      </div>

                      <p className="text-sm text-ink-muted">
                        Location: {room.location}
                      </p>

                      <p className="text-sm text-ink-muted">
                        Capacity: {room.capacity}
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
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

export default RoomAvailabilityPage;
