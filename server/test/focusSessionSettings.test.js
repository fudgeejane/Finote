const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const UserRoutes = require("../routes/UserRoutes");
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "focus-session-settings-test-secret";

let mongo;
let server;
let baseUrl;
let firstUser;
let secondUser;
let firstToken;
let secondToken;

async function createUser(email) {
  const user = await User.create({
    email,
    passwordHash: "test-password-hash",
    emailVerifiedAt: new Date(),
    tokenVersion: 0,
  });
  return attachTestSession(user);
}

function createToken(user) {
  return createTestAccessToken(user);
}

async function request(path, auth, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
    },
  });
  return { status: response.status, body: await response.json() };
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } });
  await mongoose.connect(mongo.getUri());

  const app = express();
  app.use(express.json());
  app.use("/api/users", UserRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await clearTestSessions();
  await User.deleteMany({});
  firstUser = await createUser("first-focus@example.test");
  secondUser = await createUser("second-focus@example.test");
  firstToken = createToken(firstUser);
  secondToken = createToken(secondUser);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("focus duration settings default per account and save only to the authenticated user", async () => {
  assert.equal((await request("/api/users/me")).status, 401);

  const firstProfile = await request("/api/users/me", firstToken);
  const secondProfile = await request("/api/users/me", secondToken);
  assert.deepEqual(firstProfile.body.user.focusSessionSettings, {
    studyMinutes: 25,
    breakMinutes: 5,
  });
  assert.deepEqual(secondProfile.body.user.focusSessionSettings, {
    studyMinutes: 25,
    breakMinutes: 5,
  });

  const saved = await request("/api/users/focus-session-settings", firstToken, {
    method: "PUT",
    body: JSON.stringify({ studyMinutes: 90, breakMinutes: 15 }),
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.settings, { studyMinutes: 90, breakMinutes: 15 });

  const updatedFirstProfile = await request("/api/users/me", firstToken);
  const unchangedSecondProfile = await request("/api/users/me", secondToken);
  assert.deepEqual(updatedFirstProfile.body.user.focusSessionSettings, {
    studyMinutes: 90,
    breakMinutes: 15,
  });
  assert.deepEqual(unchangedSecondProfile.body.user.focusSessionSettings, {
    studyMinutes: 25,
    breakMinutes: 5,
  });
});

test("focus duration settings reject invalid or incomplete values", async () => {
  const unauthenticated = await request("/api/users/focus-session-settings", null, {
    method: "PUT",
    body: JSON.stringify({ studyMinutes: 45, breakMinutes: 10 }),
  });
  assert.equal(unauthenticated.status, 401);

  for (const settings of [
    { studyMinutes: 0, breakMinutes: 5 },
    { studyMinutes: 25, breakMinutes: 241 },
    { studyMinutes: 25.5, breakMinutes: 5 },
    { studyMinutes: 25 },
  ]) {
    const response = await request("/api/users/focus-session-settings", firstToken, {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    assert.equal(response.status, 400);
  }

  const unchangedProfile = await request("/api/users/me", firstToken);
  assert.deepEqual(unchangedProfile.body.user.focusSessionSettings, {
    studyMinutes: 25,
    breakMinutes: 5,
  });
});
