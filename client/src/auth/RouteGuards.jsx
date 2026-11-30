import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import StatusPage from "../components/pages/StatusPage";
import LoadingPage from "../components/pages/LoadingPage";

export function RequireUser() {
  const { user, status, retrySessionCheck } = useAuth();
  const location = useLocation();
  if (status === "loading") return <LoadingPage persistent />;
  if (status === "error") {
    return <StatusPage type="error" title="Unable to check your session" description="Finote could not reach the API. Check your connection and try again." action="Retry connection" onAction={retrySessionCheck} />;
  }
  if (!user) return <StatusPage type="unauthorized" description="Sign in to continue to this private page." />;
  if (user.profileComplete && location.pathname === "/complete-profile") return <Navigate to="/dashboard" replace />;
  if (!user.profileComplete && location.pathname !== "/complete-profile") return <Navigate to="/complete-profile" replace />;
  return <Outlet />;
}

export function PublicOnly() {
  const { user, status, retrySessionCheck } = useAuth();
  if (status === "loading") return <LoadingPage persistent />;
  if (status === "error") {
    return <StatusPage type="error" title="Unable to check your session" description="Finote could not reach the API. Check your connection and try again." action="Retry connection" onAction={retrySessionCheck} />;
  }
  return user ? <Navigate to={user.profileComplete ? "/dashboard" : "/complete-profile"} replace /> : <Outlet />;
}
