import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getAdminRoomById, updateRoom } from "../services/api";
import {
  toEditRoomFormValues,
  toNewRoomRequest,
  validateAddRoomForm,
} from "../validation/roomValidation";
import TimeSelect from "../components/common/TimeSelect";
import { PageHeader } from "../components/ui/PageHeader";
import {
  EMPTY_ADD_ROOM_FORM,
  RoomManagementError,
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

/** Edit an existing room (CSYNC-23 / US-14). Administrators only. */
function EditRoomPage() {
  const { roomId } = useParams<{ roomId: string }>();

  const [values, setValues] = useState<AddRoomFormValues>(EMPTY_ADD_ROOM_FORM);
  const [fieldErrors, setFieldErrors] = useState<AddRoomFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadRoom() {
      setLoading(true);
      setLoadFailed(false);
      setFormError("");
      setSuccessMessage("");
      setFieldErrors({});

      if (!roomId) {
        setFormError("No room was selected.");
        setLoadFailed(true);
        setLoading(false);
        return;
      }

      try {
        const room = await getAdminRoomById(roomId);

        if (active) {
          setValues(toEditRoomFormValues(room));
        }
      } catch (error) {
        if (active) {
          setLoadFailed(true);
          setFormError(
            error instanceof Error
              ? error.message
              : "Unable to load the room. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRoom();

    return () => {
      active = false;
    };
  }, [roomId]);

  function updateField(
    field: Exclude<keyof AddRoomFormValues, "hours">,
    value: string,
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
    setSuccessMessage("");
  }

  function updateDay(
    day: Weekday,
    changes: Partial<AddRoomFormValues["hours"][Weekday]>,
  ) {
    setValues((current) => ({
      ...current,
      hours: {
        ...current.hours,
        [day]: { ...current.hours[day], ...changes },
      },
    }));
    setFieldErrors((current) => ({
      ...current,
      availabilityHours: undefined,
    }));
    setFormError("");
    setSuccessMessage("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!roomId || loading || loadFailed || saving) {
      return;
    }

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
    setSuccessMessage("");

    try {
      const result = await updateRoom(roomId, toNewRoomRequest(values));

      setValues(toEditRoomFormValues(result.room));
      setSuccessMessage(`${result.room.name} has been updated.`);
    } catch (error) {
      if (error instanceof RoomManagementError) {
        setFieldErrors(error.fieldErrors);
        setFormError(error.message);
      } else {
        setFormError("Unable to update the room. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/admin/rooms"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline"
        >
          <span aria-hidden="true">&larr;</span> Back to Manage Rooms
        </Link>

        <PageHeader
          eyebrow="Administration"
          title="Edit Room"
          description="Update this room's details, or take it out of service."
        />
      </div>

      {loading ? (
        <p role="status" className="text-sm text-ink-muted">
          Loading room information...
        </p>
      ) : loadFailed ? (
        <p role="alert" className="text-sm font-medium text-critical">
          {formError}
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label="Edit a room"
          aria-busy={saving}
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
            <label htmlFor="room-location" className="mb-1.5 block text-sm font-medium text-ink-soft">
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
            <label htmlFor="room-capacity" className="mb-1.5 block text-sm font-medium text-ink-soft">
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
            <label htmlFor="room-description" className="mb-1.5 block text-sm font-medium text-ink-soft">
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
            <label htmlFor="room-amenities" className="mb-1.5 block text-sm font-medium text-ink-soft">
              Amenities <span className="font-normal text-ink-muted">(comma separated, optional)</span>
            </label>
            <input
              id="room-amenities"
              name="amenities"
              type="text"
              value={values.amenities}
              onChange={(event) => updateField("amenities", event.target.value)}
              placeholder="WiFi, Whiteboard"
              aria-invalid={Boolean(fieldErrors.amenities)}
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
            {saving ? "Saving..." : "Save Changes"}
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
      )}
    </div>
  );
}

export default EditRoomPage;
