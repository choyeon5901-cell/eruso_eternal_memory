import { Navigate, useLocation } from "react-router-dom";
import { getCurrentUser, isAdmin } from "../auth";

function ProtectedAdminRoute({ children }) {
  const location = useLocation();
  const user = getCurrentUser();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname, reason: "login_required" }} />;
  }

  if (!isAdmin(user)) {
    return <Navigate to="/login" replace state={{ from: location.pathname, reason: "admin_required" }} />;
  }

  return children;
}

export default ProtectedAdminRoute;
