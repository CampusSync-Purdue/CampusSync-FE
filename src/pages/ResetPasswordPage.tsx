import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PasswordResetRequestError, resetPassword } from "../services/passwordResetService";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../validation/registerValidation";
import { AuthLayout } from "../components/layout/AuthLayout";
import { Alert } from "../components/ui/Alert";
import { Button, ButtonLink } from "../components/ui/Button";
import { Field, TextInput } from "../components/ui/Field";
import { useValidationFocus } from "../hooks/useValidationFocus";

type PasswordFieldErrors = {
  newPassword?: string;
  confirmPassword?: string;
};

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const EXPIRED_LINK_MESSAGE = "This password-reset link is invalid or has expired.";

function validatePassword(
  newPassword: string,
  confirmPassword: string,
): PasswordFieldErrors {
  const errors: PasswordFieldErrors = {};

  if (!newPassword) {
    errors.newPassword = "Password is required.";
  } else if (newPassword.length < PASSWORD_MIN_LENGTH) {
    errors.newPassword =
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  } else if (newPassword.length > PASSWORD_MAX_LENGTH) {
    errors.newPassword =
      `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  } else if (!/[a-z]/.test(newPassword)) {
    errors.newPassword = "Password must include a lowercase letter.";
  } else if (!/[A-Z]/.test(newPassword)) {
    errors.newPassword = "Password must include an uppercase letter.";
  } else if (!/[0-9]/.test(newPassword)) {
    errors.newPassword = "Password must include a number.";
  }

  if (!confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Capture the token before removing it from the address bar.
  const [token] = useState(() => searchParams.get("token") ?? "");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [fieldErrors, setFieldErrors] =
    useState<PasswordFieldErrors>({});

  const [requestError, setRequestError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccessful, setIsSuccessful] = useState(false);
  const { formRef, errorSummaryRef, focusValidationError } = useValidationFocus();

  const hasValidTokenFormat = TOKEN_PATTERN.test(token);

  // Remove the sensitive token from the browser's address bar.
  // Keep it in component state for the reset request.
  useEffect(() => {
    if (token) {
      navigate("/reset-password", { replace: true });
    }
  }, [navigate, token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!hasValidTokenFormat || isSubmitting) {
      return;
    }

    const errors = validatePassword(newPassword, confirmPassword);
    setRequestError("");

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusValidationError();
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await resetPassword({
        token,
        newPassword,
        confirmPassword,
      });

      // Clear password fields after a successful reset.
      setNewPassword("");
      setConfirmPassword("");
      setIsSuccessful(true);
    } catch (caughtError: unknown) {
      const message = caughtError instanceof Error
        ? caughtError.message
        : "Unable to reset your password. Please try again.";

      if (caughtError instanceof PasswordResetRequestError && caughtError.status === 400) {
        if (message === "The password and confirmation do not match.") {
          setFieldErrors({ confirmPassword: message });
        } else if (message === "Password is required." || message.startsWith("Password must ")) {
          setFieldErrors({ newPassword: message });
        } else {
          setRequestError(message);
        }
      } else {
        setRequestError(message);
      }
      focusValidationError();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={
        isSuccessful
          ? "Password reset successful"
          : !hasValidTokenFormat
            ? "Invalid reset link"
            : "Reset your password"
      }
      description={
        isSuccessful || !hasValidTokenFormat
          ? undefined
          : "Choose a new password for your CampusSync account."
      }
      footer={
        isSuccessful || !hasValidTokenFormat ? undefined : (
          <Link
            to="/login"
            className="font-semibold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Back to sign in
          </Link>
        )
      }
    >
      {isSuccessful ? (
        <div className="space-y-5">
          <p role="status" className="text-sm leading-6 text-ink-muted">
            Your password has been reset successfully. You can now sign in with
            your new password.
          </p>

          <ButtonLink to="/login" className="w-full">
            Go to sign in
          </ButtonLink>
        </div>
      ) : !hasValidTokenFormat ? (
        <div className="space-y-5">
          <p role="alert" className="text-sm leading-6 text-ink-muted">
            This password-reset link is invalid or missing. Please request a new
            link.
          </p>

          <ButtonLink to="/forgot-password" className="w-full">
            Request a new link
          </ButtonLink>
        </div>
      ) : (
        <>
          <p id="new-password-hint" className="-mt-3 mb-6 text-xs leading-5 text-ink-muted">
            Use {PASSWORD_MIN_LENGTH}\u2013{PASSWORD_MAX_LENGTH} characters,
            including uppercase and lowercase letters and at least one number.
          </p>

          <form ref={formRef} className="space-y-5" onSubmit={handleSubmit} noValidate>
            <Field
              label="New password"
              htmlFor="new-password"
              error={fieldErrors.newPassword}
            >
              <TextInput
                id="new-password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    newPassword: undefined,
                  }));
                  setRequestError("");
                }}
                disabled={isSubmitting}
                invalid={Boolean(fieldErrors.newPassword)}
                aria-describedby={
                  fieldErrors.newPassword
                    ? "new-password-error new-password-hint"
                    : "new-password-hint"
                }
                placeholder="Enter a new password"
              />
            </Field>

            <Field
              label="Confirm new password"
              htmlFor="confirm-password"
              error={fieldErrors.confirmPassword}
            >
              <TextInput
                id="confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    confirmPassword: undefined,
                  }));
                  setRequestError("");
                }}
                disabled={isSubmitting}
                invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? "confirm-password-error"
                    : undefined
                }
                placeholder="Confirm your new password"
              />
            </Field>

            {requestError && (
              <Alert tone="critical" ref={errorSummaryRef} tabIndex={-1}>
                <p>{requestError}</p>
                {requestError === EXPIRED_LINK_MESSAGE && (
                  <Link to="/forgot-password" className="mt-2 inline-block underline">
                    Request a new link
                  </Link>
                )}
              </Alert>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? "Resetting password..." : "Reset password"}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}

export default ResetPasswordPage;
