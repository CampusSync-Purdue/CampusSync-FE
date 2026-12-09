import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  INVALID_RESET_EMAIL_MESSAGE,
  PASSWORD_RESET_REQUEST_MESSAGE,
  PasswordResetRequestError,
  requestPasswordReset,
} from "../services/passwordResetService";
import { EMAIL_MAX_LENGTH } from "../validation/registerValidation";
import { AuthLayout } from "../components/layout/AuthLayout";
import { Alert } from "../components/ui/Alert";
import { Button, ButtonLink } from "../components/ui/Button";
import { Field, TextInput } from "../components/ui/Field";
import { useValidationFocus } from "../hooks/useValidationFocus";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedEmail = email.trim();
    setRequestError("");

    if (
      !normalizedEmail ||
      normalizedEmail.length > EMAIL_MAX_LENGTH ||
      !EMAIL_PATTERN.test(normalizedEmail)
    ) {
      setEmailError(INVALID_RESET_EMAIL_MESSAGE);
      focusValidationError();
      return;
    }

    setEmailError("");
    setIsSubmitting(true);

    try {
      await requestPasswordReset(normalizedEmail);
      setIsSubmitted(true);
    } catch (caughtError: unknown) {
      if (
        caughtError instanceof PasswordResetRequestError &&
        caughtError.status === 400 &&
        caughtError.message === INVALID_RESET_EMAIL_MESSAGE
      ) {
        setEmailError(caughtError.message);
      } else {
        setRequestError(
          caughtError instanceof Error
            ? caughtError.message
            : "Unable to request a password reset. Please try again.",
        );
      }
      focusValidationError();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={isSubmitted ? "Check your email" : "Forgot your password?"}
      description={
        isSubmitted
          ? undefined
          : "Enter your email address and we will send you instructions to reset your password."
      }
      footer={
        isSubmitted ? undefined : (
          <Link
            to="/login"
            className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Back to sign in
          </Link>
        )
      }
    >
      {isSubmitted ? (
        <div className="space-y-5">
          <p role="status" className="text-sm leading-6 text-ink-muted">
            {PASSWORD_RESET_REQUEST_MESSAGE}
          </p>

          <p className="text-sm leading-6 text-ink-muted">
            If you receive a reset email, follow the link within 30 minutes to
            choose a new password.
          </p>

          <ButtonLink to="/login" className="w-full">
            Back to sign in
          </ButtonLink>
        </div>
      ) : (
        <form ref={formRef} className="space-y-5" onSubmit={handleSubmit} noValidate>
          <Field label="Email address" htmlFor="reset-email" error={emailError}>
            <TextInput
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError("");
                setRequestError("");
              }}
              disabled={isSubmitting}
              maxLength={EMAIL_MAX_LENGTH}
              placeholder="you@school.edu"
              invalid={Boolean(emailError)}
              aria-describedby={emailError ? "reset-email-error" : undefined}
            />
          </Field>

          {requestError && (
            <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1}>
              {requestError}
            </Alert>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting
              ? "Sending instructions..."
              : "Send reset instructions"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
