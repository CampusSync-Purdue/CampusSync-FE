import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { name: "Test Admin", role: "admin" } }),
}));

function renderShell() {
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/dashboard" element={<AppShell />}>
          <Route index element={<h1>Dashboard</h1>} />
        </Route>
        <Route path="/admin" element={<AppShell />}>
          <Route path="reservations" element={<h1>Manage Reservations</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("AppShell mobile navigation", () => {
  it("keeps its controlled navigation in the DOM and closes it with Escape", async () => {
    const user = userEvent.setup();
    renderShell();
    const menu = screen.getByRole("button", { name: "Open menu" });
    const nav = document.getElementById(menu.getAttribute("aria-controls")!);
    expect(nav?.hidden).toBe(true);
    expect(menu.getAttribute("aria-expanded")).toBe("false");

    menu.focus();
    await user.keyboard("{Enter}");
    expect(menu.getAttribute("aria-expanded")).toBe("true");
    expect(nav?.hidden).toBe(false);

    await user.tab();
    expect(document.activeElement).toBe(within(nav!).getByRole("link", { name: "Dashboard" }));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(menu);
    await user.tab();
    await user.keyboard("{Escape}");
    expect(document.activeElement).toBe(menu);
    expect(menu.getAttribute("aria-expanded")).toBe("false");
    expect(nav?.hidden).toBe(true);
  });

  it("closes the menu and focuses the destination main across shell routes", async () => {
    const user = userEvent.setup();
    renderShell();
    const menu = screen.getByRole("button", { name: "Open menu" });
    menu.focus();
    await user.keyboard("{Enter}");
    const nav = document.getElementById(menu.getAttribute("aria-controls")!)!;
    const reservations = within(nav).getByRole("link", { name: "Reservations" });
    for (let step = 0; step < 6; step++) await user.tab();
    expect(document.activeElement).toBe(reservations);
    await user.keyboard("{Enter}");

    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { name: "Manage Reservations" })).toBeTruthy();
    expect(document.activeElement).toBe(main);
    expect(screen.getByRole("button", { name: "Open menu" }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#main");
  });
});
