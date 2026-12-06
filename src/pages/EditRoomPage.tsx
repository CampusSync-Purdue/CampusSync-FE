import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getAdminRoomById, updateRoom } from "../services/api";
import {
  toEditRoomFormValues,
  toNewRoomRequest,
  validateAddRoomForm,
} from "../validation/roomValidation";
import { RoomFormFields } from "../components/rooms/RoomFormFields";
import { Alert } from "../components/ui/Alert";
import { useValidationFocus } from "../hooks/useValidationFocus";
import { PageHeader } from "../components/ui/PageHeader";
import {
  EMPTY_ADD_ROOM_FORM,
  RoomManagementError,
  type AddRoomFieldErrors,
  type AddRoomFormValues,
  type Weekday,
} from "../types/adminRoom";

/** Edit an existing room (CSYNC-23 / US-14). Administrators only. */
function EditRoomPage() {
  const { roomId } = useParams<{ roomId: string }>();

  const [values, setValues] = useState<AddRoomFormValues>(EMPTY_ADD_ROOM_FORM);
  const [fieldErrors, setFieldErrors] = useState<AddRoomFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();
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
      focusValidationError();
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
        if (!Object.values(error.fieldErrors).includes(error.message)) {
          setFormError(error.message);
        }
      } else {
        setFormError("Unable to update the room. Please try again.");
      }
      focusValidationError();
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
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          aria-label="Edit a room"
          aria-busy={saving}
          className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6"
        >
          <RoomFormFields
            values={values}
            errors={fieldErrors}
            onFieldChange={updateField}
            onDayChange={updateDay}
          />

          {formError && (
            <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1} className="mb-4">
              {formError}
            </Alert>
          )}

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
        </form>
      )}
    </div>
  );
}

export default EditRoomPage;
