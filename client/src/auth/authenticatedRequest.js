export function createRefreshCoordinator(refresh, locks = globalThis.navigator?.locks) {
  let inFlight;

  return () => {
    if (!inFlight) {
      const refreshWithLock = () => (
        locks
          ? locks.request("finote-auth-refresh", refresh)
          : refresh()
      );
      inFlight = Promise.resolve()
        .then(refreshWithLock)
        .finally(() => {
          inFlight = undefined;
        });
    }

    return inFlight;
  };
}

export function isConfirmedAuthenticationFailure(error) {
  return error?.status === 401;
}

export async function requestWithAuthRefresh({
  path,
  options,
  request,
  refreshSession,
  getAccessToken,
  setAccessToken,
  onUnauthorized,
}) {
  const send = (token) => request(path, {
    ...options,
    headers: { ...options?.headers, authorization: `Bearer ${token}` },
  });

  const refreshAccessToken = async () => {
    const session = await refreshSession();
    if (!session?.accessToken) {
      const error = new Error("Authentication required.");
      error.status = 401;
      throw error;
    }
    setAccessToken(session.accessToken);
    return session.accessToken;
  };

  let token = getAccessToken();
  if (!token) {
    try {
      token = await refreshAccessToken();
    } catch (error) {
      if (isConfirmedAuthenticationFailure(error)) onUnauthorized();
      throw error;
    }
  }

  try {
    return await send(token);
  } catch (error) {
    if (!isConfirmedAuthenticationFailure(error)) throw error;
  }

  const latestToken = getAccessToken();
  if (latestToken && latestToken !== token) return send(latestToken);

  try {
    token = await refreshAccessToken();
  } catch (error) {
    if (isConfirmedAuthenticationFailure(error)) onUnauthorized();
    throw error;
  }

  return send(token);
}
