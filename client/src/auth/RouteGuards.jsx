import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import StatusPage from "../components/pages/StatusPage";
import LoadingPage from "../components/pages/LoadingPage";
import useSeo from "../hooks/useSeo";

export function RequireUser() {
  useSeo({
    title: "Your Finote study workspace",
    description: "Your private Finote study workspace.",
    noIndex: true,
  });
  const { user, status, sessionErrorCode, retrySessionCheck } = useAuth();
  const location = useLocation();
  if (status === "loading") return <LoadingPage persistent />;
  if (status === "error") {
    return <StatusPage type="error" code={sessionErrorCode} title="Unable to check your session" description="Finote could not verify your saved session. The API or its database may be temporarily unavailable; retry when the service is back." action="Retry connection" onAction={retrySessionCheck} />;
  }
  if (!user) return <StatusPage type="unauthorized" description="Sign in to continue to this private page." />;
  if (user.profileComplete && location.pathname === "/complete-profile") return <Navigate to="/dashboard" replace />;
  if (!user.profileComplete && location.pathname !== "/complete-profile") return <Navigate to="/complete-profile" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== "admin") {
    return <StatusPage type="forbidden" />;
  }
  return <Outlet />;
}

export function PublicOnly() {
  const { user, status, sessionErrorCode, retrySessionCheck } = useAuth();
  if (status === "loading") return <LoadingPage persistent />;
  if (status === "error") {
    return <StatusPage type="error" code={sessionErrorCode} title="Unable to check your session" description="Finote could not verify your saved session. The API or its database may be temporarily unavailable; retry when the service is back." action="Retry connection" onAction={retrySessionCheck} />;
  }
  return user ? <Navigate to={user.profileComplete ? "/dashboard" : "/complete-profile"} replace /> : <Outlet />;
}
