import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { user, userData } = useAuth();
  const location = useLocation();

  const hasSession = user || userData || Boolean(localStorage.getItem("user") || localStorage.getItem("token"));

  if (!hasSession) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
};

export default ProtectedRoute;