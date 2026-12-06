import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "./LoginPage";

const { login } = vi.hoisted(() => ({ login: vi.fn() }));

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: false, login }),
}));

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<h1>Dashboard</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  login.mockReset();
  login.mockResolvedValue(undefined);
});

describe("LoginPage validation", () => {
  it("labels missing fields and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const email = screen.getByRole("textbox", {
      name: "Email",
      description: "Enter your email address.",
    });
    const password = screen.getByLabelText("Password");
    expect(document.activeElement).toBe(email);
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(password.getAttribute("aria-describedby")).toBe("password-error");
    expect(login).not.toHaveBeenCalled();
  });

  it("validates a malformed email on Enter and submits the corrected form", async () => {
    const user = userEvent.setup();
    renderPage();
    const email = screen.getByRole("textbox", { name: "Email" });
    const password = screen.getByLabelText("Password");
    await user.type(email, "invalid");
    await user.type(password, "Password1{Enter}");

    expect(screen.getByRole("textbox", {
      name: "Email",
      description: "Enter a valid email address.",
    })).toBe(email);
    expect(document.activeElement).toBe(email);
    expect(password.hasAttribute("aria-invalid")).toBe(false);
    expect(login).not.toHaveBeenCalled();

    await user.clear(email);
    await user.type(email, "student@example.com{Enter}");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeTruthy();
    expect(login).toHaveBeenCalledWith({ email: "student@example.com", password: "Password1" });
  });

  it("focuses a sign-in rejection without marking either input invalid", async () => {
    login.mockRejectedValueOnce(new Error("Invalid email or password"));
    const user = userEvent.setup();
    renderPage();
    const email = screen.getByRole("textbox", { name: "Email" });
    const password = screen.getByLabelText("Password");
    await user.type(email, "student@example.com");
    await user.type(password, "Password1{Enter}");

    expect(document.activeElement).toBe(await screen.findByText("Invalid email or password"));
    expect(email.hasAttribute("aria-invalid")).toBe(false);
    expect(password.hasAttribute("aria-invalid")).toBe(false);
  });
});
