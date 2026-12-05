import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  createRefreshCoordinator,
  isConfirmedAuthenticationFailure,
  requestWithAuthRefresh,
} from "./authenticatedRequest";

const AuthContext = createContext(null);
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

function parsePayload(responseText) {
  try {
    const payload = responseText ? JSON.parse(responseText) : {};
    return payload && typeof payload === "object" ? payload : {};
  } catch (error) {
    if (error instanceof SyntaxError) return {};
    throw error;
  }
}

async function request(path, options = {}) {
  const headers = {
    ...(options.body instanceof FormData ? {} : { "content-type": "application/json" }),
    ...options.headers,
  };
  const response = await fetch(`${API_BASE}/api${path}`, {
    credentials: "include",
    ...options,
    headers,
  });
  const responseText = await response.text();
  const payload = parsePayload(responseText);
  if (!response.ok) {
    const statusMessage = `The API returned HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}.`;
    const error = new Error(payload.error || statusMessage);
    error.status = response.status;
    if (response.status >= 500 && import.meta.env.DEV) {
      console.error(`API request failed: ${path}`, response.status, error.message);
    }
    const retryAfter = Number(response.headers.get("retry-after"));
    const rateLimitHeader = response.headers.get("ratelimit") || "";
    const resetMatch = rateLimitHeader.match(/reset=(\d+)/i);
    error.retryAfterSeconds = Number(payload.retryAfterSeconds) || retryAfter || Number(resetMatch?.[1]) || 0;
    throw error;
  }
  return payload;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  const [sessionErrorCode, setSessionErrorCode] = useState(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const accessTokenRef = useRef("");
  const refreshSession = useMemo(
    () => createRefreshCoordinator(
      () => request("/auth/refresh", { method: "POST", body: "{}" })
    ),
    []
  );

  const updateAccessToken = useCallback((token) => {
    accessTokenRef.current = token;
  }, []);

  const clearAuthentication = useCallback(() => {
    updateAccessToken("");
    setUser(null);
    setSessionErrorCode(null);
    setStatus("ready");
  }, [updateAccessToken]);

  const applySession = useCallback(async (session) => {
    updateAccessToken(session.accessToken);
    const profile = await request("/users/me", { headers: { authorization: `Bearer ${session.accessToken}` } });
    setUser(profile.user);
    setSessionErrorCode(null);
    setStatus("ready");
    return profile.user;
  }, [updateAccessToken]);

  const signIn = useCallback(async (email, password, rememberMe) => {
    const session = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, password, rememberMe }) });
    return applySession(session);
  }, [applySession]);

  const signOut = useCallback(async () => {
    try { await request("/auth/logout", { method: "POST", body: "{}" }); }
    finally { clearAuthentication(); }
  }, [clearAuthentication]);

  const apiRequest = useCallback((path, options = {}) => requestWithAuthRefresh({
    path,
    options,
    request,
    refreshSession,
    getAccessToken: () => accessTokenRef.current,
    setAccessToken: updateAccessToken,
    onUnauthorized: clearAuthentication,
  }), [clearAuthentication, refreshSession, updateAccessToken]);

  const retrySessionCheck = useCallback(() => {
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      setStatus("loading");
      setSessionErrorCode(null);
      try {
        const session = await refreshSession();
        if (!session.accessToken) {
          if (active) clearAuthentication();
          return;
        }
        if (!active) return;
        const profile = await request("/users/me", { headers: { authorization: `Bearer ${session.accessToken}` } });
        if (active) {
          updateAccessToken(session.accessToken);
          setUser(profile.user);
          setSessionErrorCode(null);
          setStatus("ready");
        }
      } catch (error) {
        if (!active) return;
        if (isConfirmedAuthenticationFailure(error)) clearAuthentication();
        else {
          setSessionErrorCode(Number.isInteger(error?.status) ? error.status : 503);
          setStatus("error");
        }
      }
    };
    restoreSession();
    return () => { active = false; };
  }, [clearAuthentication, restoreAttempt, refreshSession, updateAccessToken]);

  const value = useMemo(() => ({
    user,
    status,
    isAuthenticated: Boolean(user),
    signIn,
    signOut,
    apiRequest,
    setUser,
    sessionErrorCode,
    retrySessionCheck,
  }), [user, status, signIn, signOut, apiRequest, sessionErrorCode, retrySessionCheck]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export async function authRequest(path, options = {}) { return request(`/auth${path}`, options); }
