import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { resetPassword } from "../services/passwordResetService";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../validation/registerValidation";

type PasswordFieldErrors = {
  newPassword?: string;
  confirmPassword?: string;
};

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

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

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setRequestError("");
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
      setRequestError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to reset your password. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-6 py-12 text-slate-950">
      <section className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 sm:p-10">
        <p className="text-sm font-medium tracking-wide text-slate-500">
          CAMPUSSYNC
        </p>

        {isSuccessful ? (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Password reset successful
            </h1>

            <p role="status" className="mt-4 text-sm leading-6 text-slate-600">
              Your password has been reset successfully.
              You can now sign in with your new password.
            </p>

            <Link
              to="/login"
              className="mt-8 flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
            >
              Go to sign in
            </Link>
          </>
        ) : !hasValidTokenFormat ? (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Invalid reset link
            </h1>

            <p role="alert" className="mt-4 text-sm leading-6 text-slate-600">
              This password-reset link is invalid or missing.
              Please request a new link.
            </p>

            <Link
              to="/forgot-password"
              className="mt-8 flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
            >
              Request a new link
            </Link>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Reset your password
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Choose a new password for your CampusSync account.
            </p>

            <p className="mt-3 text-xs leading-5 text-slate-500">
              Use 8–128 characters, including uppercase and lowercase
              letters and at least one number.
            </p>

            <form
              className="mt-8 space-y-5"
              onSubmit={handleSubmit}
              noValidate
            >
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  New password
                </label>

                <input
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
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={
                    fieldErrors.newPassword
                      ? "new-password-error"
                      : undefined
                  }
                  className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  placeholder="Enter a new password"
                />

                {fieldErrors.newPassword && (
                  <p
                    id="new-password-error"
                    role="alert"
                    className="mt-2 text-sm text-amber-700"
                  >
                    {fieldErrors.newPassword}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Confirm new password
                </label>

                <input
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
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? "confirm-password-error"
                      : undefined
                  }
                  className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  placeholder="Confirm your new password"
                />

                {fieldErrors.confirmPassword && (
                  <p
                    id="confirm-password-error"
                    role="alert"
                    className="mt-2 text-sm text-amber-700"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              {requestError && (
                <p role="alert" className="text-sm leading-5 text-amber-700">
                  {requestError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isSubmitting ? "Resetting password..." : "Reset password"}
              </button>
            </form>

            <Link
              to="/login"
              className="mt-6 block text-center text-sm font-medium text-slate-700 hover:text-slate-950 hover:underline"
            >
              Back to sign in
            </Link>
          </>
        )}
      </section>
    </main>
  );
}

export default ResetPasswordPage;