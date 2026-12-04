const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const Schedule = require("../models/Schedule");
const UpcomingEvent = require("../models/UpcomingEvent");
const EventReminder = require("../models/EventReminder");
const Notification = require("../models/Notification");
const ScheduleRoutes = require("../routes/ScheduleRoutes");
const UpcomingEventRoutes = require("../routes/UpcomingEventRoutes");
const { processDueEventReminders, upcomingOccurrences } = require("../services/ScheduleReminderService");
const { validate: validateEvent } = require("../controllers/UpcomingEventController");
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "schedule-test-secret";
let mongo, server, baseUrl, first, second, firstToken, secondToken;
async function makeUser(email) {
  const user = await User.create({ email, passwordHash: "test-hash", emailVerifiedAt: new Date(), tokenVersion: 0 });
  return attachTestSession(user);
}
function token(user) { return createTestAccessToken(user); }
async function request(path, auth, options = {}) { const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(auth ? { authorization: `Bearer ${auth}` } : {}) } }); return { status: response.status, body: await response.json() }; }
const entry = (patch = {}) => ({ subject: "Physics", code: "PHY101", instructor: "Dr. Lee", startTime: "14:00", endTime: "15:00", days: ["Mon"], room: "204", building: "Science", reminderEnabled: false, reminder: 60, timezone: "Asia/Manila", ...patch });

before(async () => { mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } }); await mongoose.connect(mongo.getUri()); const app = express(); app.use(express.json()); app.use("/api/schedules", ScheduleRoutes); app.use("/api/events", UpcomingEventRoutes); server = app.listen(0, "127.0.0.1"); await once(server, "listening"); baseUrl = `http://127.0.0.1:${server.address().port}`; });
beforeEach(async () => { await Promise.all([clearTestSessions(), Schedule.deleteMany({}), UpcomingEvent.deleteMany({}), EventReminder.deleteMany({}), Notification.deleteMany({}), User.deleteMany({})]); first = await makeUser("one@example.test"); second = await makeUser("two@example.test"); firstToken = token(first); secondToken = token(second); });
after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test("schedule CRUD persists, is owner scoped, validates overlap, and deletes", async () => {
  assert.equal((await request("/api/schedules")).status, 401);
  const created = await request("/api/schedules", firstToken, { method: "POST", body: JSON.stringify(entry()) });
  assert.equal(created.status, 201); const id = created.body.schedule.id;
  assert.equal((await request("/api/schedules", secondToken)).body.schedules.length, 0);
  assert.equal((await request(`/api/schedules/${id}`, secondToken, { method: "PUT", body: JSON.stringify(entry({ subject: "Changed" })) })).status, 404);
  assert.equal((await request("/api/schedules", firstToken, { method: "POST", body: JSON.stringify(entry({ subject: "Overlap", startTime: "14:30", endTime: "15:30" })) })).status, 400);
  const updated = await request(`/api/schedules/${id}`, firstToken, { method: "PUT", body: JSON.stringify({ ...entry(), subject: "Updated" }) });
  assert.equal(updated.body.schedule.subject, "Updated");
  assert.equal((await request(`/api/schedules/${id}`, firstToken, { method: "DELETE" })).status, 200);
  assert.equal(await Schedule.countDocuments({ user: first._id }), 0);
});

test("schedule validation rejects invalid times, weekdays, and identifiers", async () => {
  assert.equal((await request("/api/schedules", firstToken, { method: "POST", body: JSON.stringify(entry({ endTime: "14:00" })) })).status, 400);
  assert.equal((await request("/api/schedules", firstToken, { method: "POST", body: JSON.stringify(entry({ days: [] })) })).status, 400);
  assert.equal((await request("/api/schedules/nope", firstToken, { method: "DELETE" })).status, 400);
});

test("reminder occurrence is one hour before Monday 2 PM in the saved timezone", () => {
  const schedule = { days: ["Mon"], startTime: "14:00", reminder: 60, timezone: "Asia/Manila" };
  const now = new Date("2026-11-30T05:00:00.000Z"); // Monday 1:00 PM in Manila
  const occurrences = upcomingOccurrences(schedule, now);
  assert.equal(occurrences.length, 1);
  assert.equal(occurrences[0].occurrence.toISOString(), "2026-11-30T06:00:00.000Z");
  assert.equal(occurrences[0].dueAt.toISOString(), "2026-11-30T05:00:00.000Z");
});

test("one-time events allow class overlaps and keep multiple reminders owner-scoped", async () => {
  const date = new Date(Date.now() + 14 * 24 * 60 * 60_000);
  while (date.getDay() !== 4) date.setDate(date.getDate() + 1);
  const eventDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const lastDate = new Date(date);
  lastDate.setDate(lastDate.getDate() + 2);
  const eventEndDate = `${lastDate.getFullYear()}-${String(lastDate.getMonth() + 1).padStart(2, "0")}-${String(lastDate.getDate()).padStart(2, "0")}`;
  const classResult = await request("/api/schedules", firstToken, {
    method: "POST",
    body: JSON.stringify(entry({ days: ["Thu"], startTime: "14:00", endTime: "15:00" })),
  });
  assert.equal(classResult.status, 201);

  const created = await request("/api/events", firstToken, {
    method: "POST",
    body: JSON.stringify({
      title: "Thesis review",
      description: "Review draft",
      location: "Room 301",
      startDate: eventDate,
      endDate: eventEndDate,
      startTime: "14:30",
      endTime: "15:30",
      timezone: "Asia/Manila",
      reminders: [{ amount: 1, unit: "days" }, { amount: 1, unit: "hours" }],
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.event.reminders.length, 2);
  assert.equal(created.body.event.startDate, eventDate);
  assert.equal(created.body.event.endDate, eventEndDate);
  assert.equal(created.body.event.location, "Room 301");
  assert.equal((await request("/api/schedules", firstToken)).body.schedules[0].startTime, "14:00");
  assert.equal((await request("/api/events", secondToken)).body.events.length, 0);

  const id = created.body.event.id;
  assert.equal((await request(`/api/events/${id}`, secondToken, { method: "PUT", body: JSON.stringify(created.body.event) })).status, 404);
  const updated = await request(`/api/events/${id}`, firstToken, {
    method: "PUT",
    body: JSON.stringify({ ...created.body.event, title: "Updated review" }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.event.title, "Updated review");
  assert.equal((await request(`/api/events/${id}`, secondToken, { method: "DELETE" })).status, 404);
  assert.equal((await request(`/api/events/${id}`, firstToken, { method: "DELETE" })).status, 200);
});

test("all-day event date ranges include the final calendar day", async () => {
  const created = await request("/api/events", firstToken, {
    method: "POST",
    body: JSON.stringify({
      title: "Conference",
      startDate: "2026-12-03",
      endDate: "2026-12-05",
      allDay: true,
      timezone: "Asia/Manila",
      reminders: [],
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.event.allDay, true);
  assert.equal(created.body.event.startDate, "2026-12-03");
  assert.equal(created.body.event.endDate, "2026-12-05");
  assert.equal(new Date(created.body.event.endsAt).toISOString(), "2026-12-05T16:00:00.000Z");
});

test("event reminders create deduplicated in-app and email notifications", async () => {
  const now = new Date();
  const startsAt = new Date(now.getTime() + 30 * 60_000);
  const event = await UpcomingEvent.create({
    user: first._id,
    title: "Project presentation",
    description: "",
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * 60_000),
    timezone: "UTC",
    reminders: [{ amount: 1, unit: "days" }, { amount: 1, unit: "hours" }],
  });

  await processDueEventReminders(now);
  await processDueEventReminders(now);
  const notifications = await Notification.find({ user: first._id }).lean();
  assert.equal(notifications.length, 2);
  assert.ok(notifications.every((item) => item.type === "event-reminder" && item.inAppEnabled));
  assert.ok(notifications.every((item) => item.email.status === "pending"));
  assert.equal(new Set(notifications.map((item) => item.dedupeKey)).size, 2);
  assert.equal(await EventReminder.countDocuments({ event: event._id, status: "sent" }), 2);

  await UpcomingEvent.updateOne({ _id: event._id }, { $set: { startsAt: new Date(now.getTime() - 60_000) } });
  await processDueEventReminders(now);
  assert.equal(await Notification.countDocuments({ user: first._id }), 2);
});

test("event validation rejects invalid dates, time ranges, and duplicate reminders", async () => {
  const invalidEvent = {
    title: "Study session",
    description: "",
    date: "2026-02-30",
    startTime: "09:00",
    endTime: "10:00",
    timezone: "UTC",
    reminders: [],
  };
  assert.equal((await request("/api/events", firstToken, { method: "POST", body: JSON.stringify(invalidEvent) })).status, 400);
  assert.equal((await request("/api/events", firstToken, { method: "POST", body: JSON.stringify({ ...invalidEvent, date: "2026-12-03", endTime: "09:00" }) })).status, 400);
  assert.equal((await request("/api/events", firstToken, {
    method: "POST",
    body: JSON.stringify({ ...invalidEvent, date: "2026-12-03", reminders: [{ amount: 60, unit: "minutes" }, { amount: 1, unit: "hours" }] }),
  })).status, 400);
});

test("event local times preserve timezone offsets and reject daylight-saving gaps", () => {
  const valid = validateEvent({
    title: "Morning meeting",
    date: "2026-03-08",
    startTime: "03:30",
    endTime: "04:30",
    timezone: "America/New_York",
    reminders: [],
  });
  assert.equal(valid.startsAt.toISOString(), "2026-03-08T07:30:00.000Z");
  assert.throws(
    () => validateEvent({
      title: "Invalid local time",
      date: "2026-03-08",
      startTime: "02:30",
      endTime: "03:30",
      timezone: "America/New_York",
      reminders: [],
    }),
    /does not exist in this timezone/,
  );
});
