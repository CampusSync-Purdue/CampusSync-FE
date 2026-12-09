import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ForgotPasswordPage from "./ForgotPasswordPage";
import {
  requestPasswordReset,
  PASSWORD_RESET_REQUEST_MESSAGE,
  PasswordResetRequestError,
} from "../services/passwordResetService";

vi.mock("../services/passwordResetService", async (importOriginal) => ({
  ...await importOriginal<typeof import("../services/passwordResetService")>(),
  requestPasswordReset: vi.fn(),
}));

const requestMock = vi.mocked(requestPasswordReset);

function renderPage() {
  return render(
    <MemoryRouter>
      <ForgotPasswordPage />
    </MemoryRouter>,
  );
}

function submitButton() {
  return screen.getByRole("button", {
    name: /send reset instructions/i,
  });
}

beforeEach(() => {
  requestMock.mockReset();
  requestMock.mockResolvedValue(undefined);
});

describe("CSYNC-29 ForgotPasswordPage", () => {
  it("renders the email form", () => {
    renderPage();

    expect(
      screen.getByRole("heading", {
        name: /forgot your password/i,
      }),
    ).toBeTruthy();

    expect(screen.getByLabelText("Email address")).toBeTruthy();

    expect(submitButton()).toBeTruthy();
  });

  it("rejects an empty email address", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.click(submitButton());

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();

    expect(requestMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid email address", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.type(
      screen.getByLabelText("Email address"),
      "not-an-email",
    );

    await user.keyboard("{Enter}");

    const email = screen.getByRole("textbox", {
      name: "Email address",
      description: "Enter a valid email address.",
    });
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(email);

    expect(requestMock).not.toHaveBeenCalled();
  });

  it("submits a valid email address", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.type(
      screen.getByLabelText("Email address"),
      "student@example.com",
    );

    await user.click(submitButton());

    expect(requestMock).toHaveBeenCalledTimes(1);

    expect(requestMock).toHaveBeenCalledWith(
      "student@example.com",
    );
  });

  it("shows the privacy-safe confirmation message", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.type(
      screen.getByLabelText("Email address"),
      "unknown@example.com",
    );

    await user.click(submitButton());

    const confirmation = await screen.findByRole("status");

    expect(confirmation.textContent).toBe(
      PASSWORD_RESET_REQUEST_MESSAGE,
    );

    expect(
      screen.getByRole("heading", {
        name: /check your email/i,
      }),
    ).toBeTruthy();
  });

  it("focuses the email when the backend rejects its format", async () => {
    const user = userEvent.setup();
    requestMock.mockRejectedValueOnce(
      new PasswordResetRequestError("Enter a valid email address.", 400),
    );
    renderPage();
    await user.type(screen.getByLabelText("Email address"), "student@example.com{Enter}");

    const email = await screen.findByRole("textbox", {
      name: "Email address",
      description: "Enter a valid email address.",
    });
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(email);
  });

  it.each([
    new Error("Unable to reach the server."),
    new PasswordResetRequestError("Too many password-reset requests. Please try again later.", 429),
    new PasswordResetRequestError("Unable to complete your request. Please try again.", 500),
  ])("focuses the request failure without marking email invalid (%s)", async (failure) => {
    const user = userEvent.setup();
    requestMock.mockRejectedValueOnce(failure);
    renderPage();

    await user.type(
      screen.getByLabelText("Email address"),
      "student@example.com",
    );

    await user.click(submitButton());

    const error = await screen.findByText(failure.message);
    expect(document.activeElement).toBe(error);
    expect(screen.getByLabelText("Email address").hasAttribute("aria-invalid")).toBe(false);

    expect(
      screen.getByRole("heading", {
        name: /forgot your password/i,
      }),
    ).toBeTruthy();
  });
});
