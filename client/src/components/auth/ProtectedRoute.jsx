import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Spinner } from "../ui/States";

// Wraps pages that need a logged-in user. Logged-out visitors are sent to
// /login, and returned to the page they wanted after signing in.
// (This is for user experience only. The real protection is the backend's
// `protect` middleware: never trust the frontend for security.)
export default function ProtectedRoute() {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <Spinner label="Checking your session" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
