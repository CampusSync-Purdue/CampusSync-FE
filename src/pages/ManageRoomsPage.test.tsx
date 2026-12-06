import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ManageRoomsPage from "./ManageRoomsPage";
import { deactivateRoom, getAdminRooms } from "../services/api";
import type { AdminRoom } from "../types/adminRoom";

vi.mock("../services/api", () => ({
  getAdminRooms: vi.fn(),
  deactivateRoom: vi.fn(),
}));

const getRoomsMock = vi.mocked(getAdminRooms);
const deactivateMock = vi.mocked(deactivateRoom);

const activeRoom: AdminRoom = {
  id: "11111111-2222-3333-4444-555555555555",
  name: "Study Room 101",
  location: "Library",
  capacity: 8,
  description: "A quiet study room.",
  amenities: ["WiFi"],
  availabilityHours: {
    monday: { open: "08:00", close: "22:00" },
  },
  isActive: true,
  upcomingActiveReservationCount: 0,
};

const inactiveRoom: AdminRoom = {
  ...activeRoom,
  id: "22222222-3333-4444-5555-666666666666",
  name: "Study Room 202",
  isActive: false,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/rooms"]}>
      <ManageRoomsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  // jsdom does not implement the native dialog methods.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  getRoomsMock.mockResolvedValue([activeRoom, inactiveRoom]);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ManageRoomsPage", () => {
  it("displays active and inactive rooms", async () => {
    renderPage();

    expect(await screen.findByText("Study Room 101")).toBeTruthy();
    expect(screen.getByText("Study Room 202")).toBeTruthy();

    const activeRow = screen.getByText("Study Room 101").closest("tr");
    const inactiveRow = screen.getByText("Study Room 202").closest("tr");

    expect(
      within(activeRow!).getByText("Active"),
    ).toBeTruthy();

    expect(
      within(inactiveRow!).getByText("Inactive"),
    ).toBeTruthy();
  });

  it.each([1, 3])("shows %i upcoming reservations and blocks deactivation", async (count) => {
    getRoomsMock.mockResolvedValue([
      { ...activeRoom, upcomingActiveReservationCount: count },
      inactiveRoom,
    ]);
    const user = userEvent.setup();
    renderPage();

    const roomRow = await screen.findByRole("row", { name: /Study Room 101/ });
    expect(within(roomRow).getByRole("cell", { name: String(count) })).toBeTruthy();
    await user.click(within(roomRow).getByRole("button", { name: "Deactivate" }));

    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain(
      `Study Room 101 has ${count} upcoming active ${count === 1 ? "reservation." : "reservations."}`,
    );
    expect(dialog.textContent).toContain("Deactivation is blocked until those bookings are resolved.");
    const confirm = within(dialog).getByRole("button", { name: "Confirm deactivation" });
    expect(confirm).toHaveProperty("disabled", true);
    await user.click(confirm);
    expect(deactivateMock).not.toHaveBeenCalled();
  });

  it("provides editing links for both rooms", async () => {
    renderPage();

    await screen.findByText("Study Room 101");

    const roomRow = screen.getByRole("row", { name: /Study Room 101/ });
    expect(within(roomRow).getByRole("cell", { name: "0" })).toBeTruthy();

    const editLinks = screen.getAllByRole("link", { name: "Edit" });

    expect(editLinks).toHaveLength(2);

    expect(editLinks[0].getAttribute("href")).toBe(
      `/admin/rooms/${activeRoom.id}/edit`,
    );

    expect(editLinks[1].getAttribute("href")).toBe(
      `/admin/rooms/${inactiveRoom.id}/edit`,
    );
  });

  it("requires confirmation before deactivation", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Study Room 101");

    await user.click(
      screen.getByRole("button", { name: "Deactivate" }),
    );

    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.getByRole("alertdialog").textContent).toContain("0 upcoming active reservations.");
    expect(screen.getByRole("button", { name: "Confirm deactivation" })).toHaveProperty("disabled", false);
    expect(
      screen.getByText(/existing reservation records will be preserved/i),
    ).toBeTruthy();

    expect(deactivateMock).not.toHaveBeenCalled();
  });

  it("does not deactivate a room when confirmation is cancelled", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Study Room 101");

    const trigger = screen.getByRole("button", { name: "Deactivate" });
    trigger.focus();
    await user.keyboard("{Enter}");

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(deactivateMock).not.toHaveBeenCalled();
  });

  it("deactivates a room and updates its status", async () => {
    const user = userEvent.setup();

    deactivateMock.mockResolvedValue({
      message: "The room has been deactivated.",
      room: {
        id: activeRoom.id,
        name: activeRoom.name,
        location: activeRoom.location,
        capacity: activeRoom.capacity,
        description: activeRoom.description,
        amenities: activeRoom.amenities,
        availabilityHours: activeRoom.availabilityHours,
        isActive: false,
      },
    });

    renderPage();

    await screen.findByText("Study Room 101");

    await user.click(
      screen.getByRole("button", { name: "Deactivate" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    );

    await waitFor(() => {
      expect(deactivateMock).toHaveBeenCalledWith(activeRoom.id);
    });

    expect(
      await screen.findByText(/Study Room 101 has been deactivated/i),
    ).toBeTruthy();

    const roomRow = screen.getByText("Study Room 101").closest("tr");

    expect(within(roomRow!).getByText("Inactive")).toBeTruthy();
    expect(within(roomRow!).queryByRole("button")).toBeNull();
    expect(document.activeElement).toBe(within(roomRow!).getByRole("link", { name: "Edit" }));
  });

  it("dismisses the dialog when the browser sends an Escape cancellation", async () => {
    const user = userEvent.setup();
    renderPage();

    const trigger = await screen.findByRole("button", { name: "Deactivate" });
    await user.click(trigger);
    const dialog = screen.getByRole("alertdialog");
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(deactivateMock).not.toHaveBeenCalled();
  });

  it("dismisses the dialog on Escape and restores focus", async () => {
    const user = userEvent.setup();
    renderPage();

    const trigger = await screen.findByRole("button", { name: "Deactivate" });
    await user.click(trigger);
    const dialog = screen.getByRole("alertdialog");
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(deactivateMock).not.toHaveBeenCalled();
  });

  it("handles a 409, displays the latest count, and refreshes the room list", async () => {
    const user = userEvent.setup();
    const message = "This room has upcoming reservations.";
    const fetchMock = vi.fn().mockResolvedValue(Response.json(
      { message, upcomingActiveReservationCount: 2 },
      { status: 409 },
    ));
    vi.stubGlobal("fetch", fetchMock);
    const actualApi = await vi.importActual<typeof import("../services/api")>("../services/api");
    deactivateMock.mockImplementationOnce(actualApi.deactivateRoom);
    let finishRefresh!: (rooms: AdminRoom[]) => void;
    getRoomsMock.mockResolvedValueOnce([activeRoom, inactiveRoom]).mockImplementationOnce(
      () => new Promise((resolve) => { finishRefresh = resolve; }),
    );
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Deactivate" }));
    await user.click(screen.getByRole("button", { name: "Confirm deactivation" }));

    const alert = await within(screen.getByRole("alertdialog")).findByRole("alert");
    expect(alert.textContent).toBe(`${message} Upcoming active reservations: 2.`);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/api/rooms/${activeRoom.id}/deactivate`),
      expect.objectContaining({ method: "POST" }),
    );
    expect(getRoomsMock).toHaveBeenCalledTimes(2);
    finishRefresh([{ ...activeRoom, upcomingActiveReservationCount: 3 }, inactiveRoom]);

    const roomRow = screen.getByRole("row", { name: /Study Room 101/ });
    expect(await within(roomRow).findByRole("cell", { name: "3" })).toBeTruthy();
    expect(within(roomRow).getByText("Active")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm deactivation" })).toHaveProperty("disabled", true);
  });

  it("shows an error when rooms cannot be loaded", async () => {
    getRoomsMock.mockRejectedValue(
      new Error("Unable to load rooms."),
    );

    renderPage();

    expect(
      await screen.findByRole("alert"),
    ).toHaveProperty("textContent", "Unable to load rooms.");
  });

  it("shows an error when deactivation fails", async () => {
    const user = userEvent.setup();

    deactivateMock.mockRejectedValue(
      new Error("Unable to deactivate the room."),
    );

    renderPage();

    await screen.findByText("Study Room 101");

    await user.click(
      screen.getByRole("button", { name: "Deactivate" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    );

    expect(
      await screen.findByText("Unable to deactivate the room."),
    ).toBeTruthy();

    const roomRow = screen
      .getByRole("table")
      .querySelector<HTMLTableRowElement>("tbody tr");

    expect(roomRow).not.toBeNull();
    expect(within(roomRow!).getByText("Active")).toBeTruthy();
  });
});
