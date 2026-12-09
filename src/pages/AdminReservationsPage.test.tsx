import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminReservationsPage from "./AdminReservationsPage";
import {
  cancelReservation,
  getAllReservations,
  getAdminRooms,
} from "../services/api";
import type { AdminReservation } from "../types/reservation";

vi.mock("../services/api", () => ({
  getAllReservations: vi.fn(),
  cancelReservation: vi.fn(),
  getAdminRooms: vi.fn(),
}));

const listMock = vi.mocked(getAllReservations);
const cancelMock = vi.mocked(cancelReservation);
const roomsMock = vi.mocked(getAdminRooms);

const ROOM_ID = "11111111-2222-3333-4444-555555555555";

function reservation(
  overrides: Partial<AdminReservation> = {},
): AdminReservation {
  return {
    id: "res-1",
    userId: "user-1",
    startTime: "2090-01-01T18:00:00.000Z",
    endTime: "2090-01-01T20:00:00.000Z",
    status: "active",
    timeframe: "upcoming",
    createdAt: "2026-10-01T12:00:00.000Z",
    updatedAt: "2026-10-01T12:00:00.000Z",
    room: {
      id: ROOM_ID,
      name: "Study Room 101",
      location: "Library",
      capacity: 8,
    },
    user: { id: "user-1", name: "Ada Lovelace", email: "ada@purdue.edu" },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/reservations"]}>
      <AdminReservationsPage />
    </MemoryRouter>,
  );
}

function lastQuery() {
  return listMock.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  roomsMock.mockResolvedValue([
    {
      id: ROOM_ID,
      name: "Study Room 101",
      location: "Library",
      capacity: 8,
      description: "",
      amenities: [],
      availabilityHours: {},
      isActive: false,
      upcomingActiveReservationCount: 0,
    },
  ]);
});

describe("AdminReservationsPage", () => {
  it("shows a loading state until reservations arrive", async () => {
    listMock.mockResolvedValue([reservation()]);
    renderPage();

    expect(screen.getByRole("status").textContent).toMatch(/loading/i);
    await screen.findByText("Ada Lovelace");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("lists the reserving user, room, date, time, and status", async () => {
    listMock.mockResolvedValue([reservation()]);
    renderPage();

    await screen.findByText("Ada Lovelace");
    const table = screen.getByRole("table");
    const row = within(table).getAllByRole("row")[1];

    expect(within(row).getByText("Ada Lovelace")).toBeTruthy();
    expect(within(row).getByText("ada@purdue.edu")).toBeTruthy();
    expect(within(row).getByText("Study Room 101")).toBeTruthy();
    expect(within(row).getByText(/Jan 1, 2090/)).toBeTruthy();
    expect(within(row).getByText(/1:00 PM – 3:00 PM EST/)).toBeTruthy();
    expect(within(row).getByText("Active")).toBeTruthy();
  });

  it("requests newest first by default", async () => {
    listMock.mockResolvedValue([]);
    renderPage();

    await screen.findByText(/no reservations yet/i);
    expect(lastQuery()).toEqual({
      date: "",
      roomId: "",
      status: "",
      sort: "date",
      order: "desc",
    });
  });

  it("filters by date, room, and status", async () => {
    listMock.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(/no reservations yet/i);

    await user.type(screen.getByLabelText("Date"), "2090-01-01");
    await screen.findByRole("option", { name: "Study Room 101" });
    await user.selectOptions(screen.getByLabelText("Room"), ROOM_ID);
    await user.selectOptions(screen.getByLabelText("Status"), "cancelled");

    expect(lastQuery()).toMatchObject({
      date: "2090-01-01",
      roomId: ROOM_ID,
      status: "cancelled",
    });
    expect(
      await screen.findByText(/no reservations match these filters/i),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(lastQuery()).toMatchObject({ date: "", roomId: "", status: "" });
  });

  it("sorts by a column and toggles its direction", async () => {
    listMock.mockResolvedValue([reservation()]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Ada Lovelace");

    const roomButton = within(screen.getByRole("table")).getByRole("button", {
      name: "Room",
    });
    await user.click(roomButton);
    expect(lastQuery()).toMatchObject({ sort: "room", order: "asc" });
    expect(document.activeElement).toBe(roomButton);

    const sortedHeader = roomButton.closest("th");
    expect(sortedHeader?.getAttribute("aria-sort")).toBe("ascending");

    await user.keyboard("{Enter}");
    expect(lastQuery()).toMatchObject({ sort: "room", order: "desc" });

    await user.click(
      within(screen.getByRole("table")).getByRole("button", { name: "Status" }),
    );
    expect(lastQuery()).toMatchObject({ sort: "status", order: "asc" });
  });

  it("reaches mobile sorting by keyboard and preserves filters and focus during sorting", async () => {
    listMock.mockResolvedValue([reservation()]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Ada Lovelace");

    const status = screen.getByRole("combobox", { name: "Status" });
    status.focus();
    await user.tab();
    const sort = screen.getByRole("combobox", { name: "Sort by" });
    expect(document.activeElement).toBe(sort);
    await user.tab();
    const order = screen.getByRole("combobox", { name: "Sort order" });
    expect(document.activeElement).toBe(order);

    await user.selectOptions(status, "active");
    await user.selectOptions(sort, "room");
    expect(lastQuery()).toEqual({
      date: "",
      roomId: "",
      status: "active",
      sort: "room",
      order: "asc",
    });
    expect(document.activeElement).toBe(sort);

    listMock.mockRejectedValueOnce(new Error("Unable to load reservations."));
    await user.selectOptions(order, "desc");
    expect(lastQuery()).toMatchObject({ sort: "room", order: "desc" });
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Unable to load reservations.",
    );
    expect(document.activeElement).toBe(order);
  });

  it("keeps history for an inactive room visible and filterable", async () => {
    listMock.mockResolvedValue([reservation({ status: "completed", timeframe: "past" })]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Completed", { selector: "td span" });
    await screen.findByRole("option", { name: "Study Room 101" });
    await user.selectOptions(screen.getByLabelText("Room"), ROOM_ID);

    expect(lastQuery()).toMatchObject({ roomId: ROOM_ID });
    expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
  });

  it("updates a cancelled row in place and keeps its user", async () => {
    listMock.mockResolvedValue([reservation()]);
    cancelMock.mockResolvedValue({
      message: "The reservation has been cancelled.",
      reservation: reservation({ status: "cancelled", timeframe: "past" }),
    });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("table");

    await user.click(screen.getByRole("button", { name: /cancel reservation/i }));
    await user.click(screen.getByRole("button", { name: /yes, cancel it/i }));

    const row = screen.getAllByRole("row")[1];
    expect(await within(row).findByText("Cancelled")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("table"));
    expect(within(row).getByText("Ada Lovelace")).toBeTruthy();
    expect(
      within(row).queryByRole("button", { name: /cancel reservation/i }),
    ).toBeNull();
  });

  it("offers no cancellation for a completed reservation", async () => {
    listMock.mockResolvedValue([
      reservation({ status: "completed", timeframe: "past" }),
    ]);
    renderPage();
    await screen.findByRole("table");

    expect(
      screen.queryByRole("button", { name: /cancel reservation/i }),
    ).toBeNull();
  });

  it("shows an error and retries", async () => {
    listMock.mockRejectedValueOnce(new Error("Please correct the reservation filters."));
    listMock.mockResolvedValueOnce([reservation()]);
    const user = userEvent.setup();
    renderPage();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/please correct the reservation filters/i);

    within(alert).getByRole("button", { name: /try again/i }).focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("table"));
  });

  it("keeps keyboard focus on loading feedback and returns it to retry after another failure", async () => {
    let rejectRetry!: (error: Error) => void;
    listMock.mockRejectedValueOnce(new Error("Request failed."));
    listMock.mockImplementationOnce(() => new Promise((_, reject) => {
      rejectRetry = reject;
    }));
    const user = userEvent.setup();
    renderPage();

    (await screen.findByRole("button", { name: "Try again" })).focus();
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByText("Loading reservations..."));

    rejectRetry(new Error("Still unavailable."));
    await screen.findByText("Still unavailable.");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Try again" }));
  });

  it("leaves focus where the user moved it during a retry", async () => {
    let resolveRetry!: (rows: AdminReservation[]) => void;
    listMock.mockRejectedValueOnce(new Error("Request failed."));
    listMock.mockImplementationOnce(() => new Promise((resolve) => {
      resolveRetry = resolve;
    }));
    const user = userEvent.setup();
    renderPage();

    (await screen.findByRole("button", { name: "Try again" })).focus();
    await user.keyboard("{Enter}");
    const roomFilter = screen.getByRole("combobox", { name: "Room" });
    await user.click(roomFilter);

    resolveRetry([reservation()]);
    await screen.findByText("Ada Lovelace");
    expect(document.activeElement).toBe(roomFilter);
  });

  it("focuses the empty results when a retry succeeds without reservations", async () => {
    listMock.mockRejectedValueOnce(new Error("Request failed."));
    listMock.mockResolvedValueOnce([]);
    const user = userEvent.setup();
    renderPage();

    (await screen.findByRole("button", { name: "Try again" })).focus();
    await user.keyboard("{Enter}");
    const message = await screen.findByText("There are no reservations yet.");
    expect(document.activeElement?.contains(message)).toBe(true);
    expect(document.activeElement?.getAttribute("tabindex")).toBe("-1");
  });

  it("still lists reservations when rooms cannot be loaded", async () => {
    roomsMock.mockRejectedValue(new Error("down"));
    listMock.mockResolvedValue([reservation()]);
    renderPage();

    expect(await screen.findByText("Ada Lovelace")).toBeTruthy();
    expect(
      within(screen.getByLabelText("Room")).getAllByRole("option"),
    ).toHaveLength(1);
  });
});
