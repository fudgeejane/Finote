const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Module = require("node:module");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.CODE_PEPPER = "test-only-code-pepper";
process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret";

const verificationMessages = [];
const resetMessages = [];
const emailServicePath = require.resolve("../services/EmailService");
const emailServiceModule = new Module(emailServicePath, module);
emailServiceModule.filename = emailServicePath;
emailServiceModule.loaded = true;
emailServiceModule.exports = {
  sendVerificationEmail: async (email, code) => {
    verificationMessages.push({ email, code });
  },
  sendPasswordResetEmail: async (email, code) => {
    resetMessages.push({ email, code });
  },
};
require.cache[emailServicePath] = emailServiceModule;

const AuthController = require("../controllers/AuthController");
const { hashCode } = require("../emails/OneTimeCode");
const User = require("../models/User");
const Session = require("../models/Session");
const LoginHistory = require("../models/LoginHistory");
const AuthRoutes = require("../routes/AuthRoutes");
const LoginHistoryRoutes = require("../routes/LoginHistoryRoutes");

let mongo;
let server;
let baseUrl;

function makeRequest(body = {}, extras = {}) {
  return {
    body,
    cookies: {},
    get: (name) => (name === "user-agent" ? "auth-test-agent" : ""),
    ...extras,
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    cookies: {},
    clearedCookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies[name] = { value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookies.push({ name, options });
      return this;
    },
  };
}

async function call(handler, body, extras = {}) {
  const response = makeResponse();
  await handler(makeRequest(body, extras), response);
  return response;
}

async function createAccessSession(user, metadata = {}) {
  const sessionId = crypto.randomUUID();
  const session = await Session.create({
    user: user._id,
    refreshTokenHash: crypto.randomBytes(32).toString("hex"),
    sessionId,
    familyId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
    ...metadata,
  });
  const accessToken = jwt.sign(
    {
      sub: user._id.toString(),
      typ: "access",
      tokenVersion: user.tokenVersion,
      sid: sessionId,
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" }
  );
  return { session, accessToken };
}

function authFetch(path, { accessToken, method = "GET", body, ip } = {}) {
  return fetch(`${baseUrl}/api/auth${path}`, {
    method,
    headers: {
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...(ip ? { "x-forwarded-for": ip } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function loginHistoryFetch(path, { accessToken, query = "" } = {}) {
  return fetch(`${baseUrl}/api/login-history${path}${query}`, {
    headers: accessToken ? { authorization: `Bearer ${accessToken}` } : {},
  });
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 30_000 },
  });
  await mongoose.connect(mongo.getUri());

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  app.use("/api/auth", AuthRoutes);
  app.use("/api/login-history", LoginHistoryRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await User.deleteMany({});
  await Session.deleteMany({});
  await LoginHistory.deleteMany({});
  verificationMessages.length = 0;
  resetMessages.length = 0;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("registration, verification, login, refresh, and logout persist correctly", async () => {
  const email = "auth-flow@example.test";
  const registration = await call(AuthController.register, {
    email,
    password: "Test-password-123",
  });
  assert.equal(registration.statusCode, 201);
  assert.equal(verificationMessages.length, 1);

  const code = verificationMessages[0].code;
  const verified = await call(AuthController.verifyEmail, { email, code });
  assert.equal(verified.statusCode, 200);

  const alreadyVerified = await call(AuthController.verifyEmail, { email, code });
  assert.equal(alreadyVerified.statusCode, 200);

  const login = await call(AuthController.login, {
    email,
    password: "Test-password-123",
    rememberMe: false,
  }, {
    ip: "203.0.113.1",
    get: (name) =>
      name === "user-agent"
        ? "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36"
        : "",
  });
  assert.equal(login.statusCode, 200);
  assert.ok(login.body.accessToken);
  const loginSession = await Session.findOne({ user: login.body.user.id });
  assert.equal(jwt.decode(login.body.accessToken).sid, loginSession.sessionId);
  assert.equal(loginSession.ipAddress, "203.0.113.1");
  assert.equal(loginSession.browser, "Chrome");
  assert.equal(loginSession.os, "Windows");
  assert.equal(loginSession.deviceType, "Desktop");
  const historyRecord = await LoginHistory.findOne({ sessionId: loginSession.sessionId });
  assert.equal(historyRecord.userId.toString(), String(login.body.user.id));
  assert.equal(historyRecord.email, email);
  assert.equal(historyRecord.browser, "Chrome");
  assert.equal(historyRecord.browserVersion, "120.0");
  assert.equal(historyRecord.status, "Active");
  assert.equal(historyRecord.ipAddress, "203.0.113.1");
  assert.ok(loginSession.sessionExpiresAt);
  assert.ok(loginSession.expiresAt > loginSession.sessionExpiresAt);

  const cookieName = process.env.COOKIE_NAME || "finote_refresh";
  const oldRefreshToken = login.cookies[cookieName].value;
  const refreshed = await call(
    AuthController.refresh,
    {},
    { cookies: { [cookieName]: oldRefreshToken } }
  );
  assert.equal(refreshed.statusCode, 200);
  assert.ok(refreshed.body.accessToken);

  const newRefreshToken = refreshed.cookies[cookieName].value;
  assert.notEqual(newRefreshToken, oldRefreshToken);
  assert.equal(await Session.countDocuments({}), 1);

  const oldTokenReuse = await call(
    AuthController.refresh,
    {},
    { cookies: { [cookieName]: oldRefreshToken } }
  );
  assert.equal(oldTokenReuse.statusCode, 401);

  const replayedSession = await Session.findOne({});
  assert.equal(replayedSession.revokeReason, "reuse");
  assert.ok(replayedSession.revokedAt);

  const secondLogin = await call(AuthController.login, {
    email,
    password: "Test-password-123",
    rememberMe: false,
  });
  assert.equal(secondLogin.statusCode, 200);

  const logout = await call(
    AuthController.logout,
    {},
    { cookies: { [cookieName]: secondLogin.cookies[cookieName].value } }
  );
  assert.equal(logout.statusCode, 200);

  const session = await Session.findOne({}).sort({ createdAt: -1 });
  assert.ok(session.revokedAt);
  assert.equal(session.revokeReason, "logout");
  const history = await LoginHistory.findOne({ sessionId: session.sessionId });
  assert.equal(history.status, "Logged Out");
  assert.ok(history.logoutDate);
});

test("login history is private to its owner and administrators can filter all records", async () => {
  const owner = await User.create({
    email: "history-owner@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
    firstName: "History",
    lastName: "Owner",
  });
  const recordSessionId = crypto.randomUUID();
  await LoginHistory.create({
    userId: owner._id,
    sessionId: recordSessionId,
    fullName: "History Owner",
    email: owner.email,
    browser: "Firefox",
    browserVersion: "125.0",
    operatingSystem: "Linux",
    device: "Desktop",
    sessionExpiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
  });
  const ownerSession = await createAccessSession(owner);

  const ownHistory = await loginHistoryFetch("/", {
    accessToken: ownerSession.accessToken,
  });
  assert.equal(ownHistory.status, 200);
  const ownerHistory = await ownHistory.json();
  assert.equal(ownerHistory.history.length, 2);
  const legacySessionHistory = ownerHistory.history.find(
    (record) => record.sessionId === ownerSession.session.sessionId
  );
  assert.ok(legacySessionHistory.lastActiveAt);
  assert.equal(legacySessionHistory.isCurrentDevice, true);

  const otherUserId = new mongoose.Types.ObjectId().toString();
  const forbiddenHistory = await loginHistoryFetch(`/${otherUserId}`, {
    accessToken: ownerSession.accessToken,
  });
  assert.equal(forbiddenHistory.status, 403);

  const admin = await User.create({
    email: "history-admin@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
    role: "admin",
  });
  const adminSession = await createAccessSession(admin);
  const allHistory = await loginHistoryFetch("/admin", {
    accessToken: adminSession.accessToken,
    query: "?browser=Firefox&page=1&limit=5",
  });
  assert.equal(allHistory.status, 200);
  const result = await allHistory.json();
  assert.equal(result.history.length, 1);
  assert.equal(result.history[0].sessionId, recordSessionId);
  assert.equal(result.pagination.total, 1);
});

test("registration requires a password with letters, numbers, and symbols", async () => {
  const invalidPasswords = [
    { password: "letters-only", message: /letters, numbers, and symbols/i },
    { password: "12345678!", message: /letters, numbers, and symbols/i },
    { password: "Letters1234", message: /letters, numbers, and symbols/i },
    { password: "A1!", message: /between 8 and 72 characters/i },
  ];

  for (const [index, testCase] of invalidPasswords.entries()) {
    const response = await call(AuthController.register, {
      email: `weak-password-${index}@example.test`,
      password: testCase.password,
    });
    assert.equal(response.statusCode, 400);
    assert.match(response.body.error, testCase.message);
  }
});

test("refresh returns a retryable service error without clearing the cookie when MongoDB is disconnected", async () => {
  const cookieName = process.env.COOKIE_NAME || "finote_refresh";
  const readyState = mongoose.connection.readyState;
  mongoose.connection.readyState = 0;
  try {
    const response = await call(
      AuthController.refresh,
      {},
      { cookies: { [cookieName]: "existing-refresh-cookie" } }
    );
    assert.equal(response.statusCode, 503);
    assert.match(response.body.error, /temporarily unavailable/i);
    assert.deepEqual(response.clearedCookies, []);
    assert.deepEqual(response.cookies, {});
  } finally {
    mongoose.connection.readyState = readyState;
  }
});

test("login sends users with required contact details but unfinished setup to profile setup", async () => {
  const password = "Test-password-123";
  await User.create({
    email: "profile-setup@example.test",
    passwordHash: await bcrypt.hash(password, 12),
    emailVerifiedAt: new Date(),
    firstName: "Anne",
    lastName: "Smith",
    contactNumber: "+639171234567",
  });

  const login = await call(AuthController.login, {
    email: "profile-setup@example.test",
    password,
  });

  assert.equal(login.statusCode, 200);
  assert.equal(login.body.user.profileComplete, false);
});

test("login session durations and access-token expiration respect the absolute session lifetime", async () => {
  const savedRefreshDays = process.env.REFRESH_TOKEN_DAYS;
  const savedRememberDays = process.env.REMEMBER_ME_DAYS;
  delete process.env.REFRESH_TOKEN_DAYS;
  delete process.env.REMEMBER_ME_DAYS;

  try {
    const password = "Test-password-123";
    const user = await User.create({
      email: "session-duration@example.test",
      passwordHash: await bcrypt.hash(password, 4),
      emailVerifiedAt: new Date(),
    });

    const normalStart = Date.now();
    const normalLogin = await call(AuthController.login, {
      email: user.email,
      password,
      rememberMe: false,
    });
    const rememberStart = Date.now();
    const rememberLogin = await call(AuthController.login, {
      email: user.email,
      password,
      rememberMe: true,
    });

    assert.equal(normalLogin.statusCode, 200);
    assert.equal(rememberLogin.statusCode, 200);
    const sessions = await Session.find({ user: user._id }).sort({ createdAt: 1 });
    assert.equal(sessions.length, 2);

    const normalDuration = sessions[0].sessionExpiresAt.getTime() - normalStart;
    const rememberDuration = sessions[1].sessionExpiresAt.getTime() - rememberStart;
    assert.ok(Math.abs(normalDuration - 15 * 24 * 60 * 60 * 1000) < 1000);
    assert.ok(Math.abs(rememberDuration - 30 * 24 * 60 * 60 * 1000) < 1000);

    for (const [login, session] of [
      [normalLogin, sessions[0]],
      [rememberLogin, sessions[1]],
    ]) {
      const payload = jwt.decode(login.body.accessToken);
      assert.ok(payload.exp <= Math.floor(session.sessionExpiresAt.getTime() / 1000));
      assert.ok(payload.exp - payload.iat <= 15 * 24 * 60 * 60);
    }

    const nearExpiry = new Date(Date.now() + 60_000);
    const refreshToken = crypto.randomBytes(64).toString("base64url");
    const refreshTokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    await Session.create({
      user: user._id,
      refreshTokenHash,
      sessionId: crypto.randomUUID(),
      familyId: crypto.randomUUID(),
      expiresAt: nearExpiry,
    });
    const cookieName = process.env.COOKIE_NAME || "finote_refresh";
    const refreshed = await call(
      AuthController.refresh,
      {},
      { cookies: { [cookieName]: refreshToken } }
    );
    assert.equal(refreshed.statusCode, 200);
    const refreshedPayload = jwt.decode(refreshed.body.accessToken);
    assert.ok(refreshedPayload.exp <= Math.floor(nearExpiry.getTime() / 1000));
  } finally {
    if (savedRefreshDays === undefined) delete process.env.REFRESH_TOKEN_DAYS;
    else process.env.REFRESH_TOKEN_DAYS = savedRefreshDays;
    if (savedRememberDays === undefined) delete process.env.REMEMBER_ME_DAYS;
    else process.env.REMEMBER_ME_DAYS = savedRememberDays;
  }
});

test("simultaneous expired API requests share one refresh and preserve the session", async () => {
  const { createRefreshCoordinator, requestWithAuthRefresh } = await import(
    "../../client/src/auth/authenticatedRequest.js"
  );
  const user = await User.create({
    email: "parallel-refresh@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const cookieName = process.env.COOKIE_NAME || "finote_refresh";
  const refreshToken = crypto.randomBytes(64).toString("base64url");
  const refreshTokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
  const session = await Session.create({
    user: user._id,
    refreshTokenHash,
    sessionId: crypto.randomUUID(),
    familyId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
  });

  let refreshCalls = 0;
  let currentAccessToken = "expired-access-token";
  const refreshSession = createRefreshCoordinator(async () => {
    refreshCalls += 1;
    const response = await call(
      AuthController.refresh,
      {},
      { cookies: { [cookieName]: refreshToken } }
    );
    assert.equal(response.statusCode, 200);
    return response.body;
  });
  const sendRequest = async (path, options) => {
    if (options.headers.authorization === `Bearer ${currentAccessToken}` &&
      currentAccessToken !== "expired-access-token") {
      return { path, authenticated: true };
    }
    const error = new Error("Invalid or expired access token.");
    error.status = 401;
    throw error;
  };
  const makeApiRequest = (path) => requestWithAuthRefresh({
    path,
    options: {},
    request: sendRequest,
    refreshSession,
    getAccessToken: () => currentAccessToken,
    setAccessToken: (token) => { currentAccessToken = token; },
    onUnauthorized: () => assert.fail("A valid session was marked unauthenticated."),
  });

  const responses = await Promise.all([
    makeApiRequest("/api/first"),
    makeApiRequest("/api/second"),
  ]);
  assert.equal(refreshCalls, 1);
  assert.equal(responses.length, 2);
  assert.ok(responses.every((response) => response.authenticated));

  const activeSession = await Session.findById(session._id);
  assert.equal(activeSession.revokedAt, null);
  assert.equal(activeSession.revokeReason, null);
});

test("password reset verifies the code, changes the password, and revokes sessions", async () => {
  const email = "reset-flow@example.test";
  const user = await User.create({
    email,
    passwordHash: await bcrypt.hash("Old-password-123", 4),
    emailVerifiedAt: new Date(),
  });

  await Session.create({
    user: user._id,
    refreshTokenHash: crypto.randomBytes(32).toString("hex"),
    sessionId: crypto.randomUUID(),
    familyId: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  });

  const request = await call(AuthController.forgotPassword, { email });
  assert.equal(request.statusCode, 200);
  assert.equal(resetMessages.length, 1);

  const code = resetMessages[0].code;
  const verification = await call(AuthController.verifyResetCode, { email, code });
  assert.equal(verification.statusCode, 200);

  const reset = await call(AuthController.resetPassword, {
    email,
    code,
    newPassword: "New-password-456",
  });
  assert.equal(reset.statusCode, 200);

  const savedUser = await User.findById(user._id).select("+passwordHash");
  assert.equal(
    await bcrypt.compare("New-password-456", savedUser.passwordHash),
    true
  );

  const session = await Session.findOne({});
  assert.equal(session.revokeReason, "password-reset");
  assert.ok(session.revokedAt);

  const reusedCode = await call(AuthController.resetPassword, {
    email,
    code,
    newPassword: "Another-password-789",
  });
  assert.equal(reusedCode.statusCode, 400);
});

test("expired password reset codes cannot be verified or used", async () => {
  const email = "expired-reset@example.test";
  const user = await User.create({
    email,
    passwordHash: await bcrypt.hash("Old-password-123", 4),
    emailVerifiedAt: new Date(),
    passwordResetCodeHash: hashCode("123456"),
    passwordResetExpiresAt: new Date(Date.now() - 1000),
  });

  const verification = await call(AuthController.verifyResetCode, {
    email,
    code: "123456",
  });
  assert.equal(verification.statusCode, 400);
  const reset = await call(AuthController.resetPassword, {
    email,
    code: "123456",
    newPassword: "New-password-456",
  });
  assert.equal(reset.statusCode, 400);
  const savedUser = await User.findById(user._id).select("+passwordHash");
  assert.equal(await bcrypt.compare("Old-password-123", savedUser.passwordHash), true);
});

test("three incorrect reset codes lock verification and new code requests for one hour", async () => {
  const email = "reset-code-lockout@example.test";
  const user = await User.create({
    email,
    passwordHash: await bcrypt.hash("Old-password-123", 4),
    emailVerifiedAt: new Date(),
  });

  const requested = await call(AuthController.forgotPassword, { email });
  assert.equal(requested.statusCode, 200);
  const correctCode = resetMessages[0].code;
  const incorrectCode = correctCode === "000000" ? "000001" : "000000";

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const invalid = await call(AuthController.verifyResetCode, {
      email,
      code: incorrectCode,
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalid.body.attemptsRemaining, 3 - attempt);
  }

  const locked = await call(AuthController.verifyResetCode, {
    email,
    code: incorrectCode,
  });
  assert.equal(locked.statusCode, 429);
  assert.equal(locked.body.retryAfterSeconds, 3600);

  const correctWhileLocked = await call(AuthController.verifyResetCode, {
    email,
    code: correctCode,
  });
  assert.equal(correctWhileLocked.statusCode, 429);

  const requestWhileLocked = await call(AuthController.forgotPassword, { email });
  assert.equal(requestWhileLocked.statusCode, 429);
  assert.equal(resetMessages.length, 1);

  const savedUser = await User.findById(user._id).select(
    "+passwordResetFailedAttempts +passwordResetLockedUntil",
  );
  savedUser.passwordResetLockedUntil = new Date(Date.now() - 1000);
  await savedUser.save();

  const requestAfterLockout = await call(AuthController.forgotPassword, { email });
  assert.equal(requestAfterLockout.statusCode, 200);
  assert.equal(resetMessages.length, 2);

  const unlockedUser = await User.findById(user._id).select(
    "+passwordResetFailedAttempts +passwordResetLockedUntil",
  );
  assert.equal(unlockedUser.passwordResetFailedAttempts, 0);
  assert.equal(unlockedUser.passwordResetLockedUntil, undefined);
});

test("verification limits failed attempts by email and IP", async () => {
  const email = "verification-limit@example.test";
  await User.create({
    email,
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerificationCodeHash: hashCode("123456"),
    emailVerificationExpiresAt: new Date(Date.now() + 60_000),
  });

  const submitVerification = (requestEmail) =>
    fetch(`${baseUrl}/api/auth/verify-email`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: requestEmail, code: "000000" }),
    });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await submitVerification(email);
    assert.equal(response.status, 400);
  }

  const emailLimited = await submitVerification(email);
  assert.equal(emailLimited.status, 429);

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const response = await submitVerification(`ip-limit-${attempt}@example.test`);
    assert.equal(response.status, 400);
  }

  const ipLimited = await submitVerification("ip-limit-final@example.test");
  assert.equal(ipLimited.status, 429);
});

test("forgot-password is registered only once", () => {
  const registrations = AuthRoutes.stack.filter(
    ({ route }) => route?.path === "/forgot-password"
  );
  assert.equal(registrations.length, 1);
});

test("forgot-password requests are rate limited per email", async () => {
  const email = "forgot-password-rate-limit@example.test";
  await User.create({
    email,
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await authFetch("/forgot-password", {
      method: "POST",
      body: { email },
    });
    assert.equal(response.status, 200);
  }

  const limited = await authFetch("/forgot-password", {
    method: "POST",
    body: { email },
  });
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).retryAfterSeconds, 3600);
  assert.equal(resetMessages.length, 3);
});

test("reset-code attempts are rate limited per email across IP addresses", async () => {
  const email = "reset-attempt-rate-limit@example.test";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await authFetch("/verify-reset-code", {
      method: "POST",
      body: { email, code: "000000" },
      ip: `198.51.100.${attempt + 1}`,
    });
    assert.equal(response.status, 400);
  }

  const limited = await authFetch("/verify-reset-code", {
    method: "POST",
    body: { email, code: "000000" },
    ip: "198.51.100.4",
  });
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).retryAfterSeconds, 3600);
});

test("email change requests are rate limited per account", async () => {
  const currentEmail = "email-change-rate-limit@example.test";
  const user = await User.create({
    email: currentEmail,
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const current = await createAccessSession(user);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await authFetch("/change-email", {
      accessToken: current.accessToken,
      method: "POST",
      body: {
        currentEmail,
        newEmail: `email-change-rate-limit-${attempt}@example.test`,
        currentPassword: "Test-password-123",
      },
    });
    assert.equal(response.status, 200);
  }

  const limited = await authFetch("/change-email", {
    accessToken: current.accessToken,
    method: "POST",
    body: {
      currentEmail,
      newEmail: "email-change-rate-limit-final@example.test",
      currentPassword: "Test-password-123",
    },
  });
  assert.equal(limited.status, 429);
  assert.equal(verificationMessages.length, 3);
});

test("login activity is owner-scoped and remote logout invalidates that device's access token", async () => {
  const firstUser = await User.create({
    email: "login-activity@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const otherUser = await User.create({
    email: "other-login-activity@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const current = await createAccessSession(firstUser, {
    browser: "Chrome",
    os: "Windows",
    deviceType: "Desktop",
    ipAddress: "203.0.113.1",
    location: { city: "Sample City", region: "Sample Region", country: "Philippines" },
    lastUsedAt: new Date(Date.now() - 120_000),
  });
  const remote = await createAccessSession(firstUser, {
    browser: "Safari",
    os: "iOS",
    deviceType: "Mobile",
  });
  const previous = await createAccessSession(firstUser, {
    sessionExpiresAt: new Date(Date.now() - 60_000),
    browser: "Firefox",
    os: "Windows",
    deviceType: "Desktop",
  });
  const foreign = await createAccessSession(otherUser);

  const unauthenticated = await authFetch("/sessions");
  assert.equal(unauthenticated.status, 401);

  const listed = await authFetch("/sessions", { accessToken: current.accessToken });
  assert.equal(listed.status, 200);
  const { sessions } = await listed.json();
  assert.equal(sessions.length, 3);
  assert.equal(sessions.find(({ isCurrentDevice }) => isCurrentDevice).sessionId, current.session.sessionId);
  assert.equal(sessions.find(({ sessionId }) => sessionId === current.session.sessionId).approximateLocation, "Sample City, Sample Region, Philippines");
  assert.equal(sessions.find(({ sessionId }) => sessionId === previous.session.sessionId).status, "Logged Out");
  assert.equal(sessions.filter(({ status }) => status === "Active").length, 2);
  assert.ok((await Session.findById(current.session._id)).lastUsedAt > current.session.lastUsedAt);

  const foreignLogout = await authFetch(`/sessions/${foreign.session.sessionId}`, {
    accessToken: current.accessToken,
    method: "DELETE",
  });
  assert.equal(foreignLogout.status, 404);
  assert.equal((await Session.findById(foreign.session._id)).revokedAt, null);

  const remoteLogout = await authFetch(`/sessions/${remote.session.sessionId}`, {
    accessToken: current.accessToken,
    method: "DELETE",
  });
  assert.equal(remoteLogout.status, 200);
  const revokedAccess = await authFetch("/sessions", { accessToken: remote.accessToken });
  assert.equal(revokedAccess.status, 401);
  assert.equal((await Session.findById(remote.session._id)).revokeReason, "logout");
});

test("logout all revokes every session and invalidates all access tokens", async () => {
  const user = await User.create({
    email: "logout-all@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const otherUser = await User.create({
    email: "logout-all-other@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const current = await createAccessSession(user);
  const other = await createAccessSession(user);
  await LoginHistory.create([
    {
      userId: user._id,
      sessionId: current.session.sessionId,
      email: user.email,
      sessionExpiresAt: current.session.expiresAt,
    },
    {
      userId: user._id,
      sessionId: other.session.sessionId,
      email: user.email,
      sessionExpiresAt: other.session.expiresAt,
    },
    {
      userId: user._id,
      sessionId: crypto.randomUUID(),
      email: user.email,
      sessionExpiresAt: new Date(Date.now() + 60_000),
    },
    {
      userId: otherUser._id,
      sessionId: crypto.randomUUID(),
      email: otherUser.email,
      sessionExpiresAt: new Date(Date.now() + 60_000),
    },
  ]);

  const logout = await authFetch("/sessions/logout-all", {
    accessToken: current.accessToken,
    method: "POST",
    body: {},
  });
  assert.equal(logout.status, 200);
  assert.equal((await Session.countDocuments({ user: user._id, revokedAt: null })), 0);
  assert.equal((await Session.countDocuments({ user: user._id, revokeReason: "logout-all" })), 2);
  const updatedUser = await User.findById(user._id);
  assert.equal(updatedUser.tokenVersion, user.tokenVersion + 1);
  assert.ok(updatedUser.loginHistoryClearedAt);
  assert.equal(await LoginHistory.countDocuments({ userId: user._id }), 0);
  assert.equal(await LoginHistory.countDocuments({ userId: otherUser._id }), 1);
  assert.equal((await authFetch("/sessions", { accessToken: current.accessToken })).status, 401);
  assert.equal((await authFetch("/sessions", { accessToken: other.accessToken })).status, 401);
});

test("email change keeps the current address until verified, then revokes all sessions", async () => {
  const currentEmail = "email-change-current@example.test";
  const newEmail = "email-change-new@example.test";
  const user = await User.create({
    email: currentEmail,
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const current = await createAccessSession(user);

  const existingUser = await User.create({
    email: "email-change-already-used@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const existingEmail = await call(
    AuthController.requestEmailChange,
    {
      currentEmail,
      newEmail: existingUser.email,
      currentPassword: "Test-password-123",
    },
    { user }
  );
  assert.equal(existingEmail.statusCode, 409);

  const wrongPassword = await authFetch("/change-email", {
    accessToken: current.accessToken,
    method: "POST",
    body: {
      currentEmail,
      newEmail,
      currentPassword: "wrong-password",
    },
  });
  assert.equal(wrongPassword.status, 401);

  const request = await authFetch("/change-email", {
    accessToken: current.accessToken,
    method: "POST",
    body: {
      currentEmail,
      newEmail,
      currentPassword: "Test-password-123",
    },
  });
  assert.equal(request.status, 200);
  assert.equal(verificationMessages[0].email, newEmail);

  const pendingUser = await User.findById(user._id).select(
    "+pendingEmail +emailChangeCodeHash +emailChangeExpiresAt"
  );
  assert.equal(pendingUser.email, currentEmail);
  assert.equal(pendingUser.pendingEmail, newEmail);
  assert.notEqual(pendingUser.emailChangeCodeHash, verificationMessages[0].code);
  assert.ok(pendingUser.emailChangeExpiresAt > new Date());

  const invalidCode = await authFetch("/verify-email-change", {
    accessToken: current.accessToken,
    method: "POST",
    body: {
      code: verificationMessages[0].code === "000000" ? "999999" : "000000",
    },
  });
  assert.equal(invalidCode.status, 400);
  const verify = await authFetch("/verify-email-change", {
    accessToken: current.accessToken,
    method: "POST",
    body: { code: verificationMessages[0].code },
  });
  assert.equal(verify.status, 200);
  assert.match((await verify.json()).message, /Sign in again/);

  const savedUser = await User.findById(user._id).select(
    "+pendingEmail +emailChangeCodeHash"
  );
  assert.equal(savedUser.email, newEmail);
  assert.equal(savedUser.pendingEmail, undefined);
  assert.equal(savedUser.emailChangeCodeHash, undefined);
  assert.equal((await Session.findById(current.session._id)).revokeReason, "email-change");
  assert.equal((await authFetch("/sessions", { accessToken: current.accessToken })).status, 401);
});

test("email change rejects expired codes and limits incorrect verification attempts", async () => {
  const user = await User.create({
    email: "email-change-expired@example.test",
    passwordHash: await bcrypt.hash("Test-password-123", 4),
    emailVerifiedAt: new Date(),
  });
  const request = await call(
    AuthController.requestEmailChange,
    {
      currentEmail: user.email,
      newEmail: "email-change-expired-new@example.test",
      currentPassword: "Test-password-123",
    },
    { user }
  );
  assert.equal(request.statusCode, 200);

  const storedUser = await User.findById(user._id).select(
    "+pendingEmail +emailChangeCodeHash +emailChangeExpiresAt"
  );
  storedUser.emailChangeExpiresAt = new Date(Date.now() - 1000);
  await storedUser.save();
  const expired = await call(
    AuthController.verifyEmailChange,
    { code: verificationMessages[0].code },
    { user }
  );
  assert.equal(expired.statusCode, 400);
  assert.equal((await User.findById(user._id)).email, user.email);

  const refreshedRequest = await call(
    AuthController.requestEmailChange,
    {
      currentEmail: user.email,
      newEmail: "email-change-attempts-new@example.test",
      currentPassword: "Test-password-123",
    },
    { user }
  );
  assert.equal(refreshedRequest.statusCode, 200);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const invalid = await call(
      AuthController.verifyEmailChange,
      {
        code:
          verificationMessages[1].code === "000000" ? "999999" : "000000",
      },
      { user }
    );
    assert.equal(invalid.statusCode, 400);
  }
  const limited = await call(
    AuthController.verifyEmailChange,
    { code: verificationMessages[1].code },
    { user }
  );
  assert.equal(limited.statusCode, 429);
  assert.equal((await User.findById(user._id)).email, user.email);
});
