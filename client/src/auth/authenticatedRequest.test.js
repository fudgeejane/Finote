import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createRefreshCoordinator,
  isConfirmedAuthenticationFailure,
  requestWithAuthRefresh,
} from "./authenticatedRequest.js";

test("concurrent requests in one tab share a refresh result", async () => {
  let refreshCalls = 0;
  let resolveRefresh;
  const refreshSession = createRefreshCoordinator(() => {
    refreshCalls += 1;
    return new Promise((resolve) => {
      resolveRefresh = resolve;
    });
  }, null);

  const first = refreshSession();
  const second = refreshSession();
  await Promise.resolve();
  assert.equal(refreshCalls, 1);
  resolveRefresh({ accessToken: "new-token" });
  assert.deepEqual(await Promise.all([first, second]), [
    { accessToken: "new-token" },
    { accessToken: "new-token" },
  ]);
});

test("refresh locks serialize requests from separate tabs", async () => {
  let lockTail = Promise.resolve();
  let activeRefreshes = 0;
  let maximumActiveRefreshes = 0;
  let refreshCalls = 0;
  const locks = {
    request: async (_name, callback) => {
      const previous = lockTail;
      let release;
      lockTail = new Promise((resolve) => { release = resolve; });
      await previous;
      try {
        return await callback();
      } finally {
        release();
      }
    },
  };
  const makeTabCoordinator = () => createRefreshCoordinator(async () => {
    refreshCalls += 1;
    activeRefreshes += 1;
    maximumActiveRefreshes = Math.max(maximumActiveRefreshes, activeRefreshes);
    await new Promise((resolve) => setTimeout(resolve, 5));
    activeRefreshes -= 1;
    return { accessToken: `token-${refreshCalls}` };
  }, locks);

  const [first, second] = await Promise.all([
    makeTabCoordinator()(),
    makeTabCoordinator()(),
  ]);
  assert.equal(refreshCalls, 2);
  assert.equal(maximumActiveRefreshes, 1);
  assert.notEqual(first.accessToken, second.accessToken);
});

test("a request retries once and transient refresh failures do not sign the user out", async () => {
  let requestCalls = 0;
  let unauthorizedCalls = 0;
  const temporaryError = new Error("API temporarily unavailable.");
  temporaryError.status = 503;

  await assert.rejects(requestWithAuthRefresh({
    path: "/api/private",
    options: {},
    request: async () => {
      requestCalls += 1;
      const error = new Error("Invalid or expired access token.");
      error.status = 401;
      throw error;
    },
    refreshSession: async () => { throw temporaryError; },
    getAccessToken: () => "expired-token",
    setAccessToken: () => {},
    onUnauthorized: () => { unauthorizedCalls += 1; },
  }), temporaryError);

  assert.equal(requestCalls, 1);
  assert.equal(unauthorizedCalls, 0);
  assert.equal(isConfirmedAuthenticationFailure(temporaryError), false);
  assert.equal(isConfirmedAuthenticationFailure(new TypeError("Network unavailable.")), false);
  assert.equal(isConfirmedAuthenticationFailure({ status: 401 }), true);
});

test("a retried protected request is not retried a second time", async () => {
  let token = "expired-token";
  let requestCalls = 0;
  let refreshCalls = 0;

  await assert.rejects(requestWithAuthRefresh({
    path: "/api/private",
    options: {},
    request: async () => {
      requestCalls += 1;
      const error = new Error("Invalid or expired access token.");
      error.status = 401;
      throw error;
    },
    refreshSession: async () => {
      refreshCalls += 1;
      return { accessToken: "new-token" };
    },
    getAccessToken: () => token,
    setAccessToken: (nextToken) => { token = nextToken; },
    onUnauthorized: () => {},
  }), { status: 401 });

  assert.equal(requestCalls, 2);
  assert.equal(refreshCalls, 1);
});
