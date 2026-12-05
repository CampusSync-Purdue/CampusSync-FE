
import { Navigate, Route, Routes } from "react-router-dom";

import DashboardPage from "../pages/DashboardPage";
import LoginPage from "../pages/LoginPage";
import NotFoundPage from "../pages/NotFoundPage";
import RegisterPage from "../pages/RegisterPage";
import ForgotPasswordPage from "../pages/ForgotPasswordPage";
import ResetPasswordPage from "../pages/ResetPasswordPage";

import AddRoomPage from "../pages/AddRoomPage";
import AdminReservationsPage from "../pages/AdminReservationsPage";
import MyBookingsPage from "../pages/MyBookingsPage";
import RoomsPage from "../pages/RoomsPage";
import RoomAvailabilityPage from "../pages/RoomAvailabilityPage";
import RoomDetailsPage from "../pages/RoomDetailsPage";
import ManageRoomsPage from "../pages/ManageRoomsPage";
import EditRoomPage from "../pages/EditRoomPage";

import { AppShell } from "../components/layout/AppShell";
import { ProtectedRoute } from "./ProtectedRoute";

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Public routes */}
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* CSYNC-29: Public password-recovery routes */}
      <Route
        path="/forgot-password"
        element={<ForgotPasswordPage />}
      />
      <Route
        path="/reset-password"
        element={<ResetPasswordPage />}
      />

      {/*
        Signed-in routes. AppShell sits inside ProtectedRoute so the header and
        navigation render once, around every page, rather than being repeated
        (and mostly forgotten) page by page.
      */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route
            path="/rooms/availability"
            element={<RoomAvailabilityPage />}
          />
          <Route
            path="/rooms/:roomId"
            element={<RoomDetailsPage />}
          />
          <Route
            path="/my-bookings"
            element={<MyBookingsPage />}
          />
        </Route>
      </Route>

      {/* Administrator-only routes */}
      <Route element={<ProtectedRoute requiredRole="admin" />}>
        <Route element={<AppShell />}>
          <Route
            path="/admin/rooms"
            element={<ManageRoomsPage />}
          />
          <Route
            path="/admin/rooms/new"
            element={<AddRoomPage />}
          />
          <Route
            path="/admin/rooms/:roomId/edit"
            element={<EditRoomPage />}
          />
          <Route
            path="/admin/reservations"
            element={<AdminReservationsPage />}
          />
        </Route>
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default AppRoutes;
