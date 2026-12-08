
import type { Room } from "../types/room";
import {
  CancelReservationError,
  type AdminReservation,
  type AdminReservationQuery,
  type CancelReservationSuccess,
  type GroupedReservations,
} from "../types/reservation";
import { authHeaders } from "./authToken";
import {
  CreateRoomError,
  RoomDeactivationConflictError,
  RoomManagementError,
  type AdminRoom,
  type CreateRoomSuccess,
  type NewRoomRequest,
  type RoomManagementSuccess,
} from "../types/adminRoom";
import {
  AvailabilitySearchError,
  type AvailabilityFormValues,
  type AvailabilityResult,
  type ReservationRules,
} from "../types/availability";

/**
 * The backend origin, without a path: every call appends its own `/api/...`
 * route. VITE_API_BASE_URL stays supported as an override so existing local
 * setups keep working, but VITE_CAMPUS_SYNC_BE_API_BASE_URL is the documented
 * name.
 *
 * There used to be two constants here with the same value but different
 * meanings, and sign-in read the one that had no `/api` prefix applied, so
 * every login request 404ed.
 */
export const API_BASE_URL =
  import.meta.env.VITE_CAMPUS_SYNC_BE_API_BASE_URL ??
  import.meta.env.VITE_API_BASE_URL;

export async function getRooms(): Promise<Room[]> {
  const response = await fetch(`${API_BASE_URL}/api/rooms`);

  if (!response.ok) {
    throw new Error("Failed to fetch rooms");
  }

  // The backend sends a room's hours as `availabilityHours`; the booking UI
  // reads `openingHours`. Without this mapping, picking a date crashes the page.
  const rooms: Array<Omit<Room, "openingHours"> & {
    openingHours?: Room["openingHours"];
    availabilityHours?: Room["openingHours"];
  }> = await response.json();

  return rooms.map(({ availabilityHours, openingHours, ...room }) => ({
    ...room,
    openingHours: openingHours ?? availabilityHours ?? {},
  }));
}

/**
 * Searches rooms a caller could book for a campus-local window (US-06).
 *
 * The date and times are campus-local wall-clock values, which is how a
 * person reads a room's operating hours; the backend converts them to
 * absolute instants.
 *
 * @throws AvailabilitySearchError carrying any per-field messages.
 */
export async function searchRoomAvailability(
  values: AvailabilityFormValues,
): Promise<AvailabilityResult> {
  const query = new URLSearchParams({
    date: values.date,
    startTime: values.startTime,
    endTime: values.endTime,
  });

  // Only include optional filters when they have values.
  const location = values.location.trim();
  const minCapacity = values.minCapacity.trim();

  if (location) {
    query.set("location", location);
  }

  if (minCapacity) {
    query.set("minCapacity", minCapacity);
  }

  if (values.amenities.length > 0) {
    query.set("amenities", values.amenities.join(","));
  }

  const response = await fetch(
    `${API_BASE_URL}/api/rooms/availability?${query}`,
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new AvailabilitySearchError(
      body?.message ?? "Unable to search room availability. Please try again.",
      body?.errors ?? {},
    );
  }

  return body as AvailabilityResult;
}

/**
 * Reads the booking rules, so the limit is shown from one source rather than
 * duplicated in the browser (US-10).
 */
export async function getReservationRules(): Promise<ReservationRules> {
  const response = await fetch(
    `${API_BASE_URL}/api/reservations/rules`,
  );

  if (!response.ok) {
    throw new Error("Failed to fetch reservation rules");
  }

  return response.json();
}

/**
 * Reads the signed-in user's reservations, split into upcoming and history
 * (US-11).
 *
 * The backend identifies the user from the token, so this never passes a user
 * id: a caller cannot ask for anyone else's bookings.
 */
export async function getMyReservations(): Promise<GroupedReservations> {
  const response = await fetch(
    `${API_BASE_URL}/api/reservations/me`,
    { headers: authHeaders() },
  );

  if (!response.ok) {
    throw new Error("Failed to fetch your bookings");
  }

  return response.json();
}

/**
 * Creates a room (US-13). Administrators only; the backend enforces that and
 * answers 403 for anyone else.
 *
 * @throws CreateRoomError carrying any per-field messages.
 */
export async function createRoom(
  room: NewRoomRequest,
): Promise<CreateRoomSuccess> {
  const response = await fetch(`${API_BASE_URL}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(room),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new CreateRoomError(
      body?.message ?? "Unable to create the room. Please try again.",
      body?.errors ?? {},
    );
  }

  return body as CreateRoomSuccess;
}

/**
 * Reads reservations for administrators (CSYNC-24 / US-15), filtered and
 * sorted by the backend. Empty filters are left out of the query.
 *
 * @throws Error carrying the backend's message when there is one.
 */
export async function getAllReservations(
  query: AdminReservationQuery,
): Promise<AdminReservation[]> {
  const params = new URLSearchParams({
    sort: query.sort,
    order: query.order,
  });

  if (query.date) {
    params.set("date", query.date);
  }

  if (query.roomId) {
    params.set("roomId", query.roomId);
  }

  if (query.status) {
    params.set("status", query.status);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/reservations?${params}`,
    { headers: authHeaders() },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      typeof body?.message === "string" && body.message
        ? body.message
        : "Unable to load reservations. Please try again.",
    );
  }

  return (body as { reservations: AdminReservation[] }).reservations;
}

/**
 * Cancels a reservation as an administrator (US-16).
 * The record is kept and its status becomes cancelled.
 *
 * @throws CancelReservationError with the backend's message.
 */
export async function cancelReservation(
  reservationId: string,
): Promise<CancelReservationSuccess> {
  const response = await fetch(
    `${API_BASE_URL}/api/reservations/${reservationId}/cancel`,
    {
      method: "POST",
      headers: authHeaders(),
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new CancelReservationError(
      body?.message ?? "Unable to cancel the reservation. Please try again.",
    );
  }

  return body as CancelReservationSuccess;
}

/**
 * CSYNC-21 — Cancel my reservation (US-12).
 *
 * Cancels the authenticated user's own upcoming active reservation.
 *
 * The backend verifies that:
 * - The reservation belongs to the authenticated user.
 * - The reservation is active.
 * - The reservation has not started.
 *
 * The record is preserved with status 'cancelled', and its time slot
 * becomes available for another reservation.
 *
 * @throws CancelReservationError with the backend's error message.
 */
export async function cancelMyReservation(
  reservationId: string,
): Promise<CancelReservationSuccess> {
  const response = await fetch(
    `${API_BASE_URL}/api/reservations/me/${encodeURIComponent(reservationId)}/cancel`,
    {
      method: "POST",
      headers: authHeaders(),
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new CancelReservationError(
      body?.message ?? "Unable to cancel your reservation. Please try again.",
    );
  }

  return body as CancelReservationSuccess;
}

/**
 * CSYNC-23: Returns all rooms for administrator management,
 * including inactive rooms.
 */
export async function getAdminRooms(): Promise<AdminRoom[]> {
  const response = await fetch(`${API_BASE_URL}/api/rooms/admin`, {
    headers: authHeaders(),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new RoomManagementError(
      body?.message ?? "Unable to load rooms. Please try again.",
    );
  }

  return body as AdminRoom[];
}

/**
 * CSYNC-23: Retrieves one room for administrator editing.
 */
export async function getAdminRoomById(
  roomId: string,
): Promise<AdminRoom> {
  const response = await fetch(
    `${API_BASE_URL}/api/rooms/admin/${encodeURIComponent(roomId)}`,
    {
      headers: authHeaders(),
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new RoomManagementError(
      body?.message ?? "Unable to load the room. Please try again.",
    );
  }

  return body as AdminRoom;
}

/**
 * CSYNC-23: Updates a room without changing its active status.
 */
export async function updateRoom(
  roomId: string,
  room: NewRoomRequest,
): Promise<RoomManagementSuccess> {
  const response = await fetch(
    `${API_BASE_URL}/api/rooms/${encodeURIComponent(roomId)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(room),
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new RoomManagementError(
      body?.message ?? "Unable to update the room. Please try again.",
      body?.errors ?? {},
    );
  }

  return body as RoomManagementSuccess;
}

/**
 * CSYNC-23: Deactivates a room without deleting reservation history.
 */
export async function deactivateRoom(
  roomId: string,
): Promise<RoomManagementSuccess> {
  const response = await fetch(
    `${API_BASE_URL}/api/rooms/${encodeURIComponent(roomId)}/deactivate`,
    {
      method: "POST",
      headers: authHeaders(),
    },
  );

  const body = await response.json().catch(() => null);

  if (response.status === 409) {
    throw new RoomDeactivationConflictError(
      typeof body?.message === "string" && body.message
        ? body.message
        : "Deactivation is blocked. Check the room’s upcoming reservations.",
      typeof body?.upcomingActiveReservationCount === "number"
        ? body.upcomingActiveReservationCount
        : undefined,
    );
  }

  if (!response.ok) {
    throw new RoomManagementError(
      body?.message ?? "Unable to deactivate the room. Please try again.",
    );
  }

  return body as RoomManagementSuccess;
}
