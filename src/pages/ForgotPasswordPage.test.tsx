import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ForgotPasswordPage from "./ForgotPasswordPage";
import {
  requestPasswordReset,
  PASSWORD_RESET_REQUEST_MESSAGE,
} from "../services/passwordResetService";

vi.mock("../services/passwordResetService", () => ({
  requestPasswordReset: vi.fn(),
  PASSWORD_RESET_REQUEST_MESSAGE:
    "If an account with that email address exists, you will receive password-reset instructions.",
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

    await user.click(submitButton());

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();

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

  it("displays an error when the request fails", async () => {
    const user = userEvent.setup();

    requestMock.mockRejectedValueOnce(
      new Error("Unable to reach the server."),
    );

    renderPage();

    await user.type(
      screen.getByLabelText("Email address"),
      "student@example.com",
    );

    await user.click(submitButton());

    const error = await screen.findByRole("alert");

    expect(error.textContent).toContain(
      "Unable to reach the server.",
    );

    expect(
      screen.getByRole("heading", {
        name: /forgot your password/i,
      }),
    ).toBeTruthy();
  });
});