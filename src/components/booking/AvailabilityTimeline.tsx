import type { SlotState, TimelineSlot } from "../../validation/bookingValidation";
import { formatTimeLabel } from "../../utils/campusTime";

interface AvailabilityTimelineProps {
  slots: TimelineSlot[];
  selectedStart: string;
  selectedEnd: string;
  disabled: boolean;
  onSelect: (slot: TimelineSlot) => void;
}

const STATE_LABELS: Record<SlotState, string> = {
  available: "available",
  booked: "booked",
  mine: "your booking",
  past: "past",
};

/*
 * Slot colours.
 *
 * Colour alone never carries the meaning: every block also has an aria-label
 * and a title saying what it is, and the legend repeats the mapping in words.
 */
const STATE_CLASSES: Record<SlotState, string> = {
  available: "bg-emerald-400 hover:bg-emerald-500 cursor-pointer",
  booked: "bg-rose-400 cursor-not-allowed",
  mine: "bg-violet-400 cursor-not-allowed",
  past: "bg-line cursor-not-allowed",
};

const LEGEND: Array<{ label: string; className: string }> = [
  { label: "Available", className: "bg-emerald-400" },
  { label: "Booked", className: "bg-rose-400" },
  { label: "Your booking", className: "bg-violet-400" },
  { label: "Your selection", className: "bg-brand-600" },
  { label: "Past", className: "bg-line" },
];

// Keep each half-hour column at least 2rem wide, with room for its gap.
const SLOT_COLUMN_REM = 2.125;

/** "08:00" → "8 AM"; "13:00" → "1 PM". */
function hourLabel(time: string): string {
  return formatTimeLabel(time).replace(":00", "");
}

/**
 * A horizontal day view of 30-minute blocks. Green blocks can be clicked:
 * the first click picks the start, a later click extends the end.
 */
function AvailabilityTimeline({
  slots,
  selectedStart,
  selectedEnd,
  disabled,
  onSelect,
}: AvailabilityTimelineProps) {
  function isSelected(slot: TimelineSlot) {
    return (
      Boolean(selectedStart && selectedEnd) &&
      slot.start >= selectedStart &&
      slot.end <= selectedEnd
    );
  }

  return (
    <div>
      <ul
        className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted"
        aria-label="Legend"
      >
        {LEGEND.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`inline-block size-2.5 rounded-full ${item.className}`}
            />
            {item.label}
          </li>
        ))}
      </ul>

      <div className="overflow-x-auto pb-1">
        <div style={{ minWidth: `max(36rem, ${slots.length * SLOT_COLUMN_REM}rem)` }}>
          <div role="group" aria-label="Availability by half hour" className="flex gap-0.5">
            {slots.map((slot) => {
              const selected = isSelected(slot) && slot.state === "available";
              const label = `${formatTimeLabel(slot.start)} to ${formatTimeLabel(slot.end)}, ${
                selected ? "selected" : STATE_LABELS[slot.state]
              }`;

              return (
                <button
                  key={slot.start}
                  type="button"
                  onClick={() => onSelect(slot)}
                  disabled={disabled || slot.state !== "available"}
                  aria-label={label}
                  aria-pressed={slot.state === "available" ? selected : undefined}
                  title={label}
                  className={`h-11 flex-1 rounded-[3px] transition focus-visible:outline-offset-[-3px] disabled:opacity-100 ${
                    selected
                      ? "bg-brand-600 hover:bg-brand-700 focus-visible:outline-white"
                      : STATE_CLASSES[slot.state]
                  } ${disabled && slot.state === "available" ? "cursor-wait opacity-60" : ""}`}
                />
              );
            })}
          </div>

          <div
            aria-hidden="true"
            className="mt-1.5 flex gap-0.5 text-[10px] font-medium text-ink-muted"
          >
            {slots.map((slot) => (
              <span key={slot.start} className="min-w-0 flex-1 whitespace-nowrap">
                {slot.start.endsWith(":00") ? hourLabel(slot.start) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AvailabilityTimeline;
