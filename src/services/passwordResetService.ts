import { API_BASE_URL } from "./api";

const GENERIC_ERROR_MESSAGE =
  "Unable to complete your request. Please try again.";

const CONNECTION_ERROR_MESSAGE =
  "Unable to reach the server. Check your connection and try again.";

export const PASSWORD_RESET_REQUEST_MESSAGE =
  "If an account with that email address exists, you will receive password-reset instructions.";

export const INVALID_RESET_EMAIL_MESSAGE = "Enter a valid email address.";

export class PasswordResetRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PasswordResetRequestError";
    this.status = status;
  }
}

export type ResetPasswordRequest = {
  token: string;
  newPassword: string;
  confirmPassword: string;
};

type ErrorResponseBody = {
  message?: unknown;
};

/**
 * Sends a JSON request to a password-reset endpoint.
 *
 * Reset tokens are sent in the request body, never in
 * the API URL.
 */
async function postPasswordResetRequest(
  endpoint: string,
  payload: Record<string, string>,
): Promise<void> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/auth/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  if (!response.ok) {
    const body: ErrorResponseBody | null = await response
      .json()
      .catch(() => null);

    const message =
      typeof body?.message === "string" && body.message.length > 0
        ? body.message
        : response.status === 429
          ? "Too many password-reset requests. Please try again later."
          : GENERIC_ERROR_MESSAGE;

    throw new PasswordResetRequestError(message, response.status);
  }
}

/**
 * CSYNC-29: Requests a password-reset email.
 *
 * The backend gives the same successful response
 * whether or not the email belongs to an account.
 */
export async function requestPasswordReset(
  email: string,
): Promise<void> {
  await postPasswordResetRequest("forgot-password", {
    email: email.trim(),
  });
}

/**
 * CSYNC-29: Changes a password using a reset token.
 *
 * The backend validates the token, password rules,
 * expiration time, and single-use requirement.
 */
export async function resetPassword(
  request: ResetPasswordRequest,
): Promise<void> {
  await postPasswordResetRequest("reset-password", {
    token: request.token,
    newPassword: request.newPassword,
    confirmPassword: request.confirmPassword,
  });
}
