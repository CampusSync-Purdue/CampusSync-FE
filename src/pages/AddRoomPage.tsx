import { useState } from "react";
import { createRoom } from "../services/api";
import {
  toNewRoomRequest,
  validateAddRoomForm,
} from "../validation/roomValidation";
import { RoomFormFields } from "../components/rooms/RoomFormFields";
import { Alert } from "../components/ui/Alert";
import { useValidationFocus } from "../hooks/useValidationFocus";
import { PageHeader } from "../components/ui/PageHeader";
import {
  CreateRoomError,
  EMPTY_ADD_ROOM_FORM,
  type AddRoomFieldErrors,
  type AddRoomFormValues,
  type Weekday,
} from "../types/adminRoom";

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
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();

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
      focusValidationError();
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
        if (!Object.values(error.fieldErrors).includes(error.message)) {
          setFormError(error.message);
        }
      } else {
        setFormError("Unable to create the room. Please try again.");
      }
      focusValidationError();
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
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        aria-label="Add a room"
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
          {saving ? "Adding..." : "Add room"}
        </button>

        {successMessage ? (
          <p role="status" className="mt-4 text-sm font-medium text-positive">
            {successMessage}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export default AddRoomPage;
