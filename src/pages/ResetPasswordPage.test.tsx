import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ResetPasswordPage from "./ResetPasswordPage";
import { PasswordResetRequestError, resetPassword } from "../services/passwordResetService";

vi.mock("../services/passwordResetService", async (importOriginal) => ({
  ...await importOriginal<typeof import("../services/passwordResetService")>(),
  resetPassword: vi.fn(),
}));

const resetMock = vi.mocked(resetPassword);
const testToken = "a".repeat(64);

function LocationIndicator() {
  const location = useLocation();

  return (
    <span data-testid="current-search">
      {location.search}
    </span>
  );
}

function renderPage(path = `/reset-password?token=${testToken}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/reset-password"
          element={
            <>
              <ResetPasswordPage />
              <LocationIndicator />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function submitButton() {
  return screen.getByRole("button", {
    name: /reset password/i,
  });
}

async function fillPasswordForm(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  confirmation: string,
) {
  await user.type(
    screen.getByLabelText("New password"),
    password,
  );

  await user.type(
    screen.getByLabelText("Confirm new password"),
    confirmation,
  );
}

beforeEach(() => {
  resetMock.mockReset();
  resetMock.mockResolvedValue(undefined);
});

describe("CSYNC-29 ResetPasswordPage", () => {
  it("shows an invalid-link message when the token is missing", () => {
    renderPage("/reset-password");

    expect(
      screen.getByRole("heading", {
        name: /invalid reset link/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole("link", {
        name: /request a new link/i,
      }),
    ).toBeTruthy();

    expect(resetMock).not.toHaveBeenCalled();
  });

  it("rejects a malformed reset token", () => {
    renderPage("/reset-password?token=invalid");

    expect(
      screen.getByRole("heading", {
        name: /invalid reset link/i,
      }),
    ).toBeTruthy();

    expect(resetMock).not.toHaveBeenCalled();
  });

  it("renders the password fields for a correctly formatted token", () => {
    renderPage();

    expect(
      screen.getByRole("heading", {
        name: /reset your password/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByLabelText("New password"),
    ).toBeTruthy();

    expect(
      screen.getByLabelText("Confirm new password"),
    ).toBeTruthy();

    expect(submitButton()).toBeTruthy();
  });

  it("removes the token from the route URL", async () => {
    renderPage();

    await waitFor(() => {
      expect(
        screen.getByTestId("current-search").textContent,
      ).toBe("");
    });
  });

  it("rejects a weak password without calling the API", async () => {
    const user = userEvent.setup();

    renderPage();

    await fillPasswordForm(user, "abc", "abc");
    await user.click(submitButton());

    expect(
      await screen.findByText(
        "Password must be at least 8 characters.",
      ),
    ).toBeTruthy();

    expect(resetMock).not.toHaveBeenCalled();
  });

  it("rejects mismatched passwords without calling the API", async () => {
    const user = userEvent.setup();

    renderPage();

    await fillPasswordForm(user, "Password1", "Password2");
    await user.click(submitButton());

    expect(
      await screen.findByText("Passwords do not match."),
    ).toBeTruthy();

    const confirm = screen.getByLabelText("Confirm new password");
    expect(confirm.getAttribute("aria-invalid")).toBe("true");
    expect(confirm.getAttribute("aria-describedby")).toBe("confirm-password-error");
    expect(document.activeElement).toBe(confirm);
    expect(resetMock).not.toHaveBeenCalled();
  });

  it("submits valid passwords and shows the success screen", async () => {
    const user = userEvent.setup();

    renderPage();

    await fillPasswordForm(
      user,
      "NewPassword1",
      "NewPassword1",
    );

    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(resetMock).toHaveBeenCalledTimes(1);
    });

    expect(resetMock).toHaveBeenCalledWith({
      token: testToken,
      newPassword: "NewPassword1",
      confirmPassword: "NewPassword1",
    });

    expect(
      await screen.findByRole("heading", {
        name: /password reset successful/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole("link", {
        name: /go to sign in/i,
      }),
    ).toBeTruthy();
  });

  it("displays the backend error for an expired token", async () => {
    const user = userEvent.setup();

    resetMock.mockRejectedValueOnce(
      new Error(
        "This password-reset link is invalid or has expired.",
      ),
    );

    renderPage();

    await fillPasswordForm(
      user,
      "NewPassword1",
      "NewPassword1",
    );

    await user.click(submitButton());

    const error = await screen.findByText("This password-reset link is invalid or has expired.");
    expect(document.activeElement).toBe(error.parentElement);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Request a new link" }));
    expect(screen.getByLabelText("New password", { exact: true }).hasAttribute("aria-invalid")).toBe(false);
  });

  it("focuses a new password rejected by the backend and keeps its guidance", async () => {
    const user = userEvent.setup();
    resetMock.mockRejectedValueOnce(
      new PasswordResetRequestError("Password must be at least 16 characters.", 400),
    );
    renderPage();
    await fillPasswordForm(user, "NewPassword1", "NewPassword1");
    await user.click(submitButton());

    await screen.findByText("Password must be at least 16 characters.");
    const password = screen.getByLabelText("New password", { exact: true });
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(password.getAttribute("aria-describedby")).toBe("new-password-error new-password-hint");
    expect(document.activeElement).toBe(password);
  });
});
