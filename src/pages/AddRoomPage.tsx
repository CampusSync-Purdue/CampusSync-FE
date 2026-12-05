import { useState } from "react";
import { createRoom } from "../services/api";
import {
  toNewRoomRequest,
  validateAddRoomForm,
} from "../validation/roomValidation";
import TimeSelect from "../components/common/TimeSelect";
import { PageHeader } from "../components/ui/PageHeader";
import {
  CreateRoomError,
  EMPTY_ADD_ROOM_FORM,
  WEEKDAYS,
  type AddRoomFieldErrors,
  type AddRoomFormValues,
  type Weekday,
} from "../types/adminRoom";

const FIELD_CLASSES =
  "w-full rounded-control border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-muted";

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="mt-1.5 text-sm text-critical">
      {message}
    </p>
  );
}

function dayLabel(day: Weekday): string {
  return day.charAt(0).toUpperCase() + day.slice(1);
}

/**
 * Add a room (US-13).
 *
 * Administrators only; the route is guarded by role and the backend enforces
 * it again. Name, location, capacity, and operating hours are all required —
 * a room with no published hours would never be offered by the availability
 * search, so it could never be booked.
 */
function AddRoomPage() {
  const [values, setValues] = useState<AddRoomFormValues>(EMPTY_ADD_ROOM_FORM);
  const [fieldErrors, setFieldErrors] = useState<AddRoomFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField(
    field: Exclude<keyof AddRoomFormValues, "hours">,
    value: string,
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setSuccessMessage("");
  }

  function updateDay(day: Weekday, changes: Partial<AddRoomFormValues["hours"][Weekday]>) {
    setValues((current) => ({
      ...current,
      hours: { ...current.hours, [day]: { ...current.hours[day], ...changes } },
    }));
    setFieldErrors((current) => ({ ...current, availabilityHours: undefined }));
    setSuccessMessage("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateAddRoomForm(values);

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("");
      setSuccessMessage("");

      return;
    }

    setSaving(true);
    setFieldErrors({});
    setFormError("");

    try {
      const result = await createRoom(toNewRoomRequest(values));

      setSuccessMessage(`${result.room.name} has been added to the catalog.`);
      // Clear the form so the next room starts from a blank slate.
      setValues(EMPTY_ADD_ROOM_FORM);
    } catch (error) {
      setSuccessMessage("");

      if (error instanceof CreateRoomError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else {
        setFormError("Unable to create the room. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Add a Room"
        description="Publish a new space with its capacity, amenities and opening hours."
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label="Add a room"
        className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div className="mb-4">
          <label htmlFor="room-name" className="mb-1.5 block text-sm font-medium text-ink-soft">
            Name
          </label>

          <input
            id="room-name"
            name="name"
            type="text"
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            className={FIELD_CLASSES}
          />

          <FieldError message={fieldErrors.name} />
        </div>

        <div className="mb-4">
          <label
            htmlFor="room-location"
            className="mb-1.5 block text-sm font-medium text-ink-soft"
          >
            Location
          </label>

          <input
            id="room-location"
            name="location"
            type="text"
            value={values.location}
            onChange={(event) => updateField("location", event.target.value)}
            aria-invalid={Boolean(fieldErrors.location)}
            className={FIELD_CLASSES}
          />

          <FieldError message={fieldErrors.location} />
        </div>

        <div className="mb-4">
          <label
            htmlFor="room-capacity"
            className="mb-1.5 block text-sm font-medium text-ink-soft"
          >
            Capacity
          </label>

          <input
            id="room-capacity"
            name="capacity"
            type="number"
            min={1}
            value={values.capacity}
            onChange={(event) => updateField("capacity", event.target.value)}
            aria-invalid={Boolean(fieldErrors.capacity)}
            className={FIELD_CLASSES}
          />

          <FieldError message={fieldErrors.capacity} />
        </div>

        <div className="mb-4">
          <label
            htmlFor="room-description"
            className="mb-1.5 block text-sm font-medium text-ink-soft"
          >
            Description <span className="font-normal text-ink-muted">(optional)</span>
          </label>

          <textarea
            id="room-description"
            name="description"
            rows={3}
            value={values.description}
            onChange={(event) => updateField("description", event.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            className={FIELD_CLASSES}
          />

          <FieldError message={fieldErrors.description} />
        </div>

        <div className="mb-6">
          <label
            htmlFor="room-amenities"
            className="mb-1.5 block text-sm font-medium text-ink-soft"
          >
            Amenities <span className="font-normal text-ink-muted">(comma separated, optional)</span>
          </label>

          <input
            id="room-amenities"
            name="amenities"
            type="text"
            value={values.amenities}
            onChange={(event) => updateField("amenities", event.target.value)}
            placeholder="WiFi, Whiteboard"
            className={FIELD_CLASSES}
          />

          <FieldError message={fieldErrors.amenities} />
        </div>

        <fieldset className="mb-6">
          <legend className="mb-2 text-sm font-medium text-ink-soft">
            Operating hours
          </legend>

          <p className="mb-3 text-sm text-ink-muted">
            Choose the days this room opens. Times are campus local time.
          </p>

          <div className="space-y-2">
            {WEEKDAYS.map((day) => (
              <div key={day} className="flex flex-wrap items-center gap-3">
                <label className="flex w-36 items-center gap-2 text-sm text-ink-soft">
                  <input
                    type="checkbox"
                    checked={values.hours[day].enabled}
                    onChange={(event) =>
                      updateDay(day, { enabled: event.target.checked })
                    }
                    aria-label={`Open on ${dayLabel(day)}`}
                  />
                  {dayLabel(day)}
                </label>

                <label className="sr-only" htmlFor={`${day}-open`}>
                  {dayLabel(day)} opening time
                </label>

                <TimeSelect
                  id={`${day}-open`}
                  value={values.hours[day].open}
                  disabled={!values.hours[day].enabled}
                  onChange={(value) => updateDay(day, { open: value })}
                  className="rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-ink transition-colors focus:border-brand-500 focus:outline-none disabled:bg-canvas disabled:text-ink-muted"
                />

                <span className="font-normal text-ink-muted">to</span>

                <label className="sr-only" htmlFor={`${day}-close`}>
                  {dayLabel(day)} closing time
                </label>

                <TimeSelect
                  id={`${day}-close`}
                  value={values.hours[day].close}
                  disabled={!values.hours[day].enabled}
                  onChange={(value) => updateDay(day, { close: value })}
                  className="rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-ink transition-colors focus:border-brand-500 focus:outline-none disabled:bg-canvas disabled:text-ink-muted"
                />
              </div>
            ))}
          </div>

          <FieldError message={fieldErrors.availabilityHours} />
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-control bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {saving ? "Adding..." : "Add room"}
        </button>

        {successMessage ? (
          <p role="status" className="mt-4 text-sm font-medium text-positive">
            {successMessage}
          </p>
        ) : null}

        {formError ? (
          <p role="alert" className="mt-4 text-sm font-medium text-critical">
            {formError}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export default AddRoomPage;
