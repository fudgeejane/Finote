const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const LearningActivity = require("../models/LearningActivity");
const Schedule = require("../models/Schedule");
const ScheduleReminder = require("../models/ScheduleReminder");
const UpcomingEvent = require("../models/UpcomingEvent");
const EventReminder = require("../models/EventReminder");
const RecallRushProgress = require("../models/RecallRushProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const NotebookMatchingBatch = require("../models/NotebookMatchingBatch");
const Conversation = require("../models/Conversation");
const Notification = require("../models/Notification");
const Suggestion = require("../models/Suggestion");
const LoginHistory = require("../models/LoginHistory");
const UserRoutes = require("../routes/UserRoutes");
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "test-only-data-export-jwt-secret";

let mongo;
let server;
let baseUrl;
let user;
let otherUser;
let token;
let notebook;
let note;
let schedule;
let upcomingEvent;

function tokenFor(value) {
  return createTestAccessToken(value);
}

async function request(path, auth, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
    },
  });
  return {
    status: response.status,
    body: await response.json(),
    contentDisposition: response.headers.get("content-disposition"),
    cacheControl: response.headers.get("cache-control"),
  };
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 30_000 },
  });
  await mongoose.connect(mongo.getUri());
  await Promise.all([
    clearTestSessions(),
    User.init(),
    Notebook.init(),
    Note.init(),
    StudyMaterial.init(),
    StudyProgress.init(),
    LearningActivity.init(),
    Schedule.init(),
    ScheduleReminder.init(),
    UpcomingEvent.init(),
    EventReminder.init(),
    RecallRushProgress.init(),
    NotebookMatchingProgress.init(),
    NotebookMatchingBatch.init(),
    Conversation.init(),
    Notification.init(),
    Suggestion.init(),
    LoginHistory.init(),
  ]);
  const app = express();
  app.use(express.json());
  app.use("/api/users", UserRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await Promise.all([
    StudyProgress.deleteMany({}),
    LearningActivity.deleteMany({}),
    RecallRushProgress.deleteMany({}),
    NotebookMatchingProgress.deleteMany({}),
    NotebookMatchingBatch.deleteMany({}),
    StudyMaterial.deleteMany({}),
    Note.deleteMany({}),
    Notebook.deleteMany({}),
    Schedule.deleteMany({}),
    ScheduleReminder.deleteMany({}),
    UpcomingEvent.deleteMany({}),
    EventReminder.deleteMany({}),
    Conversation.deleteMany({}),
    Notification.deleteMany({}),
    Suggestion.deleteMany({}),
    LoginHistory.deleteMany({}),
    User.deleteMany({}),
  ]);

  user = await User.create({
    email: "export@example.test",
    passwordHash: await bcrypt.hash("valid-password", 4),
    firstName: "Ada",
    lastName: "Lovelace",
    emailVerifiedAt: new Date(),
    tokenVersion: 0,
  });
  await attachTestSession(user);
  await LoginHistory.create({
    userId: user._id,
    sessionId: user.testSessionId,
    fullName: "Ada Lovelace",
    email: user.email,
    browser: "Chrome",
    sessionExpiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
  });
  otherUser = await User.create({
    email: "other-export@example.test",
    passwordHash: "other-secret",
    emailVerifiedAt: new Date(),
    tokenVersion: 0,
  });
  await attachTestSession(otherUser);
  token = tokenFor(user);
  notebook = await Notebook.create({ user: user._id, name: "My notebook" });
  note = await Note.create({
    user: user._id,
    notebook: notebook._id,
    title: "My note",
    content: "Private study content",
  });
  const flashcards = await StudyMaterial.create({
    user: user._id,
    type: "flashcards",
    title: "My flashcards",
    sourceNotebook: notebook._id,
    cards: [{ question: "Question", answer: "Answer" }],
  });
  await StudyMaterial.create({
    user: user._id,
    type: "mock-exams",
    title: "My mock exam",
    sourceNotebook: notebook._id,
    questions: [{ id: "q1", type: "short", prompt: "Question", answer: "Answer" }],
  });
  await StudyProgress.create({
    user: user._id,
    material: flashcards._id,
    state: { completed: true },
  });
  await LearningActivity.create({
    user: user._id,
    eventId: "note-created",
    type: "note-created",
    reference: note._id,
    timezone: "UTC",
  });
  schedule = await Schedule.create({
    user: user._id,
    subject: "Math",
    startTime: "09:00",
    endTime: "10:00",
    days: ["Mon"],
    timezone: "UTC",
  });
  await ScheduleReminder.create({
    key: "schedule-reminder",
    schedule: schedule._id,
    occurrence: new Date(),
  });
  upcomingEvent = await UpcomingEvent.create({
    user: user._id,
    title: "My event",
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 60_000),
    timezone: "UTC",
  });
  await EventReminder.create({
    key: "event-reminder",
    event: upcomingEvent._id,
  });
  await RecallRushProgress.create({ user: user._id, note: note._id });
  await NotebookMatchingProgress.create({
    user: user._id,
    notebook: notebook._id,
  });
  await NotebookMatchingBatch.create({
    user: user._id,
    notebook: notebook._id,
    note: note._id,
    noteUpdatedAt: new Date(),
    batchIndex: 0,
    entries: [{ term: "Term", definition: "Definition" }],
  });
  await Conversation.create({ user: user._id, title: "My conversation" });

  const foreignNotebook = await Notebook.create({
    user: otherUser._id,
    name: "Other notebook",
  });
  await Note.create({
    user: otherUser._id,
    notebook: foreignNotebook._id,
    title: "Other user's note",
  });
  await StudyMaterial.create({
    user: otherUser._id,
    type: "flashcards",
    title: "Other user's cards",
    sourceNotebook: foreignNotebook._id,
    cards: [{ question: "Foreign question", answer: "Foreign answer" }],
  });
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("export requires authentication", async () => {
  assert.equal((await request("/api/users/export")).status, 401);
});

test("export includes available user data and excludes other users and credentials", async () => {
  const result = await request("/api/users/export", token);
  assert.equal(result.status, 200);
  assert.equal(result.contentDisposition, null);
  assert.equal(result.cacheControl, "no-store");
  assert.equal(result.body.profile.email, user.email);
  assert.equal(result.body.profile.firstName, "Ada");
  assert.equal("passwordHash" in result.body.profile, false);
  assert.deepEqual(Object.keys(result.body).sort(), [
    "exportedAt",
    "loginHistory",
    "notebooks",
    "notes",
    "profile",
  ]);
  assert.deepEqual(result.body.notes.map(({ title }) => title), ["My note"]);
  assert.deepEqual(result.body.notebooks.map(({ name }) => name), ["My notebook"]);
  assert.equal(result.body.loginHistory.length, 1);
  assert.equal(result.body.loginHistory[0].email, user.email);
  assert.equal(
    JSON.stringify(result.body).includes("Other user's"),
    false,
  );
});

test("account deletion removes owned exported data and reminder records only", async () => {
  const result = await request("/api/users/account", token, {
    method: "DELETE",
    body: JSON.stringify({ password: "valid-password" }),
  });

  assert.equal(result.status, 200);
  assert.equal(await User.exists({ _id: user._id }), null);
  assert.equal(await Note.exists({ user: user._id }), null);
  assert.equal(await StudyMaterial.exists({ user: user._id }), null);
  assert.equal(await StudyProgress.exists({ user: user._id }), null);
  assert.equal(await LearningActivity.exists({ user: user._id }), null);
  assert.equal(await LoginHistory.exists({ userId: user._id }), null);
  assert.equal(await RecallRushProgress.exists({ user: user._id }), null);
  assert.equal(await NotebookMatchingProgress.exists({ user: user._id }), null);
  assert.equal(await NotebookMatchingBatch.exists({ user: user._id }), null);
  assert.equal(await Conversation.exists({ user: user._id }), null);
  assert.equal(await UpcomingEvent.exists({ user: user._id }), null);
  assert.equal(await ScheduleReminder.exists({ schedule: schedule._id }), null);
  assert.equal(await EventReminder.exists({ event: upcomingEvent._id }), null);
  assert.ok(await User.exists({ _id: otherUser._id }));
  assert.ok(await Note.exists({ title: "Other user's note" }));
});
