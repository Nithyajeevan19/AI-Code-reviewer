import { Navigate } from "react-router-dom";

const isTokenValid = (token) => {
  if (!token) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      localStorage.removeItem("token");
      return false;
    }
    return true;
  } catch {
    localStorage.removeItem("token");
    return false;
  }
};

export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  return isTokenValid(token) ? children : <Navigate to="/login" replace />;
}


