import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "../../utils/cn";

const CONTROL =
  "w-full rounded-control border bg-surface px-3 py-2.5 text-sm text-ink " +
  "placeholder:text-ink-muted/70 transition-colors " +
  "focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 focus:outline-none " +
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-muted";

function toneFor(invalid?: boolean) {
  return invalid
    ? "border-critical focus:border-critical focus:ring-critical/15"
    : "border-line-strong";
}

/**
 * Label, control and message as one unit, so every form in the product spaces
 * and announces its fields identically.
 */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-ink-soft"
      >
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-0.5 text-critical">
            *
          </span>
        ) : null}
      </label>

      {children}

      {/*
        No `role="alert"` here. The control points at this message with
        `aria-describedby`, so a screen reader reads it on focus; making every
        field its own live region would announce the same text twice whenever a
        form-level alert is shown as well.
      */}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-critical">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({
  invalid,
  className,
  ...rest
}: { invalid?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(CONTROL, toneFor(invalid), className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function SelectInput({
  invalid,
  className,
  children,
  ...rest
}: { invalid?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(CONTROL, toneFor(invalid), "pr-9", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  );
}

export function TextArea({
  invalid,
  className,
  ...rest
}: { invalid?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(CONTROL, toneFor(invalid), "min-h-24 resize-y", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}
