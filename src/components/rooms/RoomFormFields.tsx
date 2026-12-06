import {
  WEEKDAYS,
  type AddRoomFieldErrors,
  type AddRoomFormValues,
  type DayHoursInput,
  type Weekday,
} from "../../types/adminRoom";
import TimeSelect from "../common/TimeSelect";
import { Field, TextArea, TextInput } from "../ui/Field";

type RoomFormFieldsProps = {
  values: AddRoomFormValues;
  errors: AddRoomFieldErrors;
  onFieldChange: (field: Exclude<keyof AddRoomFormValues, "hours">, value: string) => void;
  onDayChange: (day: Weekday, changes: Partial<DayHoursInput>) => void;
};

const BASIC_FIELDS = [
  { name: "name", label: "Name", type: "text" },
  { name: "location", label: "Location", type: "text" },
  { name: "capacity", label: "Capacity", type: "number", min: 1 },
] as const;

export function RoomFormFields({ values, errors, onFieldChange, onDayChange }: RoomFormFieldsProps) {
  const hoursError = errors.availabilityHours;

  return (
    <>
      {BASIC_FIELDS.map(({ name, label, ...inputProps }) => {
        const id = `room-${name}`;
        return (
          <Field key={name} label={label} htmlFor={id} error={errors[name]} className="mb-4">
            <TextInput
              {...inputProps}
              id={id}
              name={name}
              value={values[name]}
              onChange={(event) => onFieldChange(name, event.target.value)}
              invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `${id}-error` : undefined}
            />
          </Field>
        );
      })}

      <Field
        label={<>Description <span className="font-normal text-ink-muted">(optional)</span></>}
        htmlFor="room-description"
        error={errors.description}
        className="mb-4"
      >
        <TextArea
          id="room-description"
          name="description"
          rows={3}
          value={values.description}
          onChange={(event) => onFieldChange("description", event.target.value)}
          invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "room-description-error" : undefined}
        />
      </Field>

      <Field
        label={<>Amenities <span className="font-normal text-ink-muted">(comma separated, optional)</span></>}
        htmlFor="room-amenities"
        error={errors.amenities}
        className="mb-6"
      >
        <TextInput
          id="room-amenities"
          name="amenities"
          value={values.amenities}
          onChange={(event) => onFieldChange("amenities", event.target.value)}
          placeholder="WiFi, Whiteboard"
          invalid={Boolean(errors.amenities)}
          aria-describedby={errors.amenities ? "room-amenities-error" : undefined}
        />
      </Field>

      <fieldset
        className="mb-6 min-w-0 scroll-mt-20"
        tabIndex={hoursError ? -1 : undefined}
        aria-invalid={hoursError ? true : undefined}
        aria-describedby={hoursError ? "room-hours-error room-hours-hint" : "room-hours-hint"}
      >
        <legend className="mb-2 text-sm font-medium text-ink-soft">
          Operating hours
        </legend>
        <p id="room-hours-hint" className="mb-3 text-sm text-ink-muted">
          Choose the days this room opens. Times are campus local time.
        </p>
        {hoursError && (
          <p id="room-hours-error" className="mb-3 text-sm text-critical">
            {hoursError}
          </p>
        )}

        <div className="space-y-3">
          {WEEKDAYS.map((day) => {
            const label = day.charAt(0).toUpperCase() + day.slice(1);
            const hours = values.hours[day];
            return (
              <div key={day} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] items-end gap-x-3 gap-y-2 sm:grid-cols-[9rem_repeat(2,minmax(0,8rem))]">
                <label className="col-span-full flex min-h-8 items-center gap-2 text-sm text-ink-soft sm:col-span-1 sm:self-center">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={hours.enabled}
                    onChange={(event) => onDayChange(day, { enabled: event.target.checked })}
                  />
                  <span className="sr-only">Open on </span>{label}
                </label>

                <Field label={<><span className="sr-only">{label} </span>Opening time</>} htmlFor={`${day}-open`}>
                  <TimeSelect
                    id={`${day}-open`}
                    value={hours.open}
                    disabled={!hours.enabled}
                    onChange={(open) => onDayChange(day, { open })}
                  />
                </Field>

                <Field label={<><span className="sr-only">{label} </span>Closing time</>} htmlFor={`${day}-close`}>
                  <TimeSelect
                    id={`${day}-close`}
                    value={hours.close}
                    disabled={!hours.enabled}
                    onChange={(close) => onDayChange(day, { close })}
                  />
                </Field>
              </div>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
