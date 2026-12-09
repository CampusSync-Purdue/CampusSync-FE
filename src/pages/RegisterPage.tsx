import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../services/authService";
import { RegistrationError, type RegisterFieldErrors } from "../types/auth";
import {
  EMPTY_REGISTER_FORM,
  hasValidationErrors,
  PASSWORD_MIN_LENGTH,
  validateRegisterForm,
  type RegisterFormValues,
} from "../validation/registerValidation";
import { AuthLayout } from "../components/layout/AuthLayout";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Field, TextInput } from "../components/ui/Field";
import { useValidationFocus } from "../hooks/useValidationFocus";

const SUCCESS_REDIRECT_DELAY_MS = 1200;

function RegisterPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState<RegisterFormValues>(
    EMPTY_REGISTER_FORM,
  );
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();

  // Briefly show the confirmation, then move on to the signed-in screen.
  // The timer is cleared on unmount so it cannot navigate a dead component.
  useEffect(() => {
    if (!successMessage) {
      return;
    }

    const timer = window.setTimeout(() => {
      navigate("/dashboard", { replace: true });
    }, SUCCESS_REDIRECT_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [successMessage, navigate]);

  function updateField(field: keyof RegisterFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));

    // Clear this field's error as soon as the user edits it.
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];

      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validateRegisterForm(values);

    if (hasValidationErrors(validationErrors)) {
      setFieldErrors(validationErrors);
      setFormError("Please correct the highlighted fields.");
      focusValidationError();

      return;
    }

    setFieldErrors({});
    setFormError("");
    setSubmitting(true);

    try {
      const result = await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });

      // Clear the form so the passwords are not left in component state.
      setValues(EMPTY_REGISTER_FORM);
      setSuccessMessage(result.message || "Your account has been created.");
    } catch (error) {
      if (error instanceof RegistrationError) {
        setFieldErrors(error.fieldErrors);
        if (!Object.values(error.fieldErrors).includes(error.message)) {
          setFormError(error.message);
        }
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      focusValidationError();
    } finally {
      setSubmitting(false);
    }
  }

  if (successMessage) {
    return (
      <AuthLayout
        title="Account Created"
        description="Taking you to your dashboard..."
      >
        <div className="space-y-5">
          <Alert tone="positive">{successMessage}</Alert>

          <Link
            to="/dashboard"
            className="inline-flex font-semibold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Continue now
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      description="Register to reserve and manage campus rooms."
      footer={
        <p>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && (
          <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1}>
            {formError}
          </Alert>
        )}

        <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
          <TextInput
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            disabled={submitting}
            invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
          />
        </Field>

        <Field label="Email address" htmlFor="email" error={fieldErrors.email}>
          <TextInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            disabled={submitting}
            invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={fieldErrors.password}
        >
          <TextInput
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={values.password}
            onChange={(event) => updateField("password", event.target.value)}
            disabled={submitting}
            invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error password-hint" : "password-hint"
            }
          />
          <p id="password-hint" className="text-sm text-ink-muted">
            At least {PASSWORD_MIN_LENGTH} characters, with an uppercase letter,
            a lowercase letter, and a number.
          </p>
        </Field>

        <Field
          label="Confirm password"
          htmlFor="confirmPassword"
          error={fieldErrors.confirmPassword}
        >
          <TextInput
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(event) =>
              updateField("confirmPassword", event.target.value)
            }
            disabled={submitting}
            invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword ? "confirmPassword-error" : undefined
            }
          />
        </Field>

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Creating account..." : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-sm">
        <Link
          to="/rooms"
          className="font-medium text-ink-muted hover:text-ink hover:underline"
        >
          Browse rooms without an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export default RegisterPage;
