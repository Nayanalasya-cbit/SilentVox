import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

// Returns a function that sends logged-out users to the login page
// (and back here afterwards). Returns true if the user is logged in.
export default function useRequireLogin() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (isAuthenticated) return true;
    navigate("/login", { state: { from: location.pathname } });
    return false;
  };
}
