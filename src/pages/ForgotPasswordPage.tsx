import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  PASSWORD_RESET_REQUEST_MESSAGE,
  requestPasswordReset,
} from "../services/passwordResetService";
import { EMAIL_MAX_LENGTH } from "../validation/registerValidation";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedEmail = email.trim();

    if (
      !normalizedEmail ||
      normalizedEmail.length > EMAIL_MAX_LENGTH ||
      !EMAIL_PATTERN.test(normalizedEmail)
    ) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);

    try {
      await requestPasswordReset(normalizedEmail);
      setIsSubmitted(true);
    } catch (caughtError: unknown) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to request a password reset. Please try again.",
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

        {isSubmitted ? (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Check your email
            </h1>

            <p
              role="status"
              className="mt-4 text-sm leading-6 text-slate-600"
            >
              {PASSWORD_RESET_REQUEST_MESSAGE}
            </p>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              If you receive a reset email, follow the link within
              30 minutes to choose a new password.
            </p>

            <Link
              to="/login"
              className="mt-8 flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-2xl font-semibold tracking-tight">
              Forgot your password?
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Enter your email address and we will send you instructions
              to reset your password.
            </p>

            <form
              className="mt-8 space-y-5"
              onSubmit={handleSubmit}
              noValidate
            >
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>

                <input
                  id="reset-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  disabled={isSubmitting}
                  maxLength={EMAIL_MAX_LENGTH}
                  placeholder="you@school.edu"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "reset-email-error" : undefined}
                  className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                />
              </div>

              {error && (
                <p
                  id="reset-email-error"
                  role="alert"
                  className="text-sm leading-5 text-amber-700"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isSubmitting
                  ? "Sending instructions..."
                  : "Send reset instructions"}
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

export default ForgotPasswordPage;