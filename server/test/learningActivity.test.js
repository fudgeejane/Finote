const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const LearningActivity = require("../models/LearningActivity");
const RecallRushProgress = require("../models/RecallRushProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const { calculateStreak } = require("../controllers/LearningActivityController");
const LearningActivityRoutes = require("../routes/LearningActivityRoutes");
const NoteRoutes = require("../routes/NoteRoutes");
const StudyMaterialRoutes = require("../routes/StudyMaterialRoutes");

process.env.JWT_ACCESS_SECRET = "test-only-learning-activity-jwt-secret";
let mongo; let server; let baseUrl; let user; let otherUser; let token; let otherToken; let note; let flashcards; let exam; let notebook;
const tokenFor = (value) => jwt.sign({ sub: String(value._id), typ: "access", tokenVersion: value.tokenVersion }, process.env.JWT_ACCESS_SECRET, { expiresIn: "5m" });
async function createUser(email) { return User.create({ email, passwordHash: "test-password-hash", emailVerifiedAt: new Date(), tokenVersion: 0 }); }
async function request(path, auth, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(auth ? { authorization: `Bearer ${auth}` } : {}) } });
  return { status: response.status, body: await response.json() };
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Note.init(), StudyMaterial.init(), StudyProgress.init(), LearningActivity.init(), RecallRushProgress.init(), NotebookMatchingProgress.init()]);
  const app = express(); app.use(express.json()); app.use("/api/learning-activity", LearningActivityRoutes); app.use("/api/notes", NoteRoutes); app.use("/api/study-materials", StudyMaterialRoutes);
  server = app.listen(0, "127.0.0.1"); await once(server, "listening"); baseUrl = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(async () => {
  await Promise.all([LearningActivity.deleteMany({}), StudyProgress.deleteMany({}), RecallRushProgress.deleteMany({}), NotebookMatchingProgress.deleteMany({}), StudyMaterial.deleteMany({}), Note.deleteMany({}), Notebook.deleteMany({}), User.deleteMany({})]);
  user = await createUser("activity@example.test"); otherUser = await createUser("other-activity@example.test"); token = tokenFor(user); otherToken = tokenFor(otherUser);
  notebook = await Notebook.create({ user: user._id, name: "Notes" });
  note = await Note.create({ user: user._id, notebook: notebook._id, title: "Saved" });
  flashcards = await StudyMaterial.create({ user: user._id, sourceNotebook: notebook._id, type: "flashcards", title: "Cards", cards: [{ question: "Q", answer: "A" }] });
  exam = await StudyMaterial.create({ user: user._id, sourceNotebook: notebook._id, type: "mock-exams", title: "Exam", questions: [{ id: "Q", type: "Identification", prompt: "Q", answer: "A" }] });
});
after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test("activity writes cannot be forged by clients", async () => {
  assert.equal((await request("/api/learning-activity", null)).status, 401);
  const foreign = await request("/api/learning-activity", otherToken, { method: "POST", body: JSON.stringify({ type: "note-created", referenceId: note.id, eventId: `note:${note.id}`, timezone: "UTC" }) });
  assert.equal(foreign.status, 410);
  const badZone = await request("/api/learning-activity", token, { method: "POST", body: JSON.stringify({ type: "note-created", referenceId: note.id, eventId: `note:${note.id}`, timezone: "Mars/Olympus" }) });
  assert.equal(badZone.status, 410);
  const body = JSON.stringify({ type: "note-created", referenceId: note.id, eventId: `note:${note.id}`, timezone: "Pacific/Kiritimati" });
  assert.equal((await request("/api/learning-activity", token, { method: "POST", body })).status, 410);
  assert.equal(await LearningActivity.countDocuments({ user: user._id }), 0);
});

test("client completion events are rejected even when source records exist", async () => {
  const flashEvent = { type: "flashcards-completed", referenceId: String(flashcards._id), eventId: `flashcards:${flashcards._id}:round`, timezone: "UTC" };
  assert.equal((await request("/api/learning-activity", token, { method: "POST", body: JSON.stringify(flashEvent) })).status, 410);
  await StudyProgress.create({ user: user._id, material: flashcards._id, state: { complete: true } });
  assert.equal((await request("/api/learning-activity", token, { method: "POST", body: JSON.stringify(flashEvent) })).status, 410);
  const examEvent = { type: "mock-exam-submitted", referenceId: String(exam._id), eventId: "exam:submission-1", timezone: "UTC" };
  assert.equal((await request("/api/learning-activity", token, { method: "POST", body: JSON.stringify(examEvent) })).status, 410);
  await StudyProgress.create({ user: user._id, material: exam._id, attempts: [{ submissionId: "submission-1", answers: {}, completedAt: new Date() }] });
  assert.equal((await request("/api/learning-activity", token, { method: "POST", body: JSON.stringify(examEvent) })).status, 410);
});

test("summary deduplicates activity days and calculates the streak in the requested timezone", async () => {
  const now = new Date();
  await LearningActivity.create([
    { user: user._id, eventId: "first", type: "note-created", reference: note._id, timezone: "UTC", occurredAt: now },
    { user: user._id, eventId: `flashcards:${flashcards._id}:saved-round`, type: "flashcards-completed", reference: flashcards._id, session: "saved-round", cardsReviewed: 1, gotIt: 1, reviewAgain: 0, timezone: "UTC", occurredAt: now },
  ]);
  const result = await request("/api/learning-activity?timezone=Pacific%2FKiritimati", token);
  assert.equal(result.status, 200);
  assert.equal(result.body.streak, 1);
  assert.equal(result.body.days.length, 7);
  assert.equal(result.body.days[0].weekday, "Monday");
  assert.equal(result.body.days.at(-1).weekday, "Sunday");
  assert.equal(result.body.days[0].date, result.body.week.start);
  assert.equal(result.body.days.at(-1).date, result.body.week.end);
  assert.equal(result.body.days.some((day) => day.active), true);
  assert.equal(result.body.timezone, "Pacific/Kiritimati");
});

test("streak follows calendar days instead of a 24-hour activity timer", async () => {
  const occurredAt = new Date(Date.now() - 23 * 60 * 60 * 1000);
  await LearningActivity.create({ user: user._id, eventId: `flashcards:${flashcards._id}:recent`, type: "flashcards-completed", reference: flashcards._id, session: "recent", cardsReviewed: 1, gotIt: 0, reviewAgain: 1, timezone: "UTC", occurredAt });
  const active = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal(active.body.streak, 1);
  assert.ok(new Date(active.body.streakExpiresAt).getTime() > Date.now());

  await LearningActivity.deleteMany({ user: user._id });
  await LearningActivity.create({ user: user._id, eventId: "expired", type: "note-created", reference: note._id, timezone: "UTC", occurredAt: new Date(Date.now() - 49 * 60 * 60 * 1000) });
  const expired = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal(expired.body.streak, 0);
  assert.equal(expired.body.streakExpiresAt, null);
});

test("streak counts one active day and stays active through an unstudied day", () => {
  const now = new Date("2026-01-08T12:00:00.000Z");
  const yesterday = { occurredAt: new Date("2026-01-07T08:00:00.000Z") };
  const result = calculateStreak([yesterday, { occurredAt: new Date("2026-01-07T20:00:00.000Z") }], "UTC", now);
  assert.equal(result.streak, 1);
  assert.equal(result.streakExpiresAt.toISOString(), "2026-01-09T00:00:00.000Z");

  const missed = calculateStreak([{ occurredAt: new Date("2026-01-06T08:00:00.000Z") }], "UTC", now);
  assert.equal(missed.streak, 0);
  assert.equal(missed.streakExpiresAt, null);
});

test("streak reset time uses local midnight in the requested timezone", () => {
  const result = calculateStreak([{ occurredAt: new Date("2026-01-07T18:00:00.000Z") }], "America/New_York", new Date("2026-01-08T16:00:00.000Z"));
  assert.equal(result.streak, 1);
  assert.equal(result.streakExpiresAt.toISOString(), "2026-01-09T05:00:00.000Z");
});

test("note creation and exam submission record server-authoritative progress", async () => {
  const created = await request("/api/notes", token, { method: "POST", body: JSON.stringify({ notebookId: String(notebook._id), title: "Fresh note", timezone: "UTC" }) });
  assert.equal(created.status, 201);
  assert.equal(await LearningActivity.countDocuments({ user: user._id, type: "note-created", reference: created.body.note.id }), 1);
  const attempt = { submissionId: "stable-submission-1", answers: { Q: " A " }, score: 0, timezone: "UTC" };
  const first = await request(`/api/study-materials/${exam._id}/attempts`, token, { method: "POST", body: JSON.stringify(attempt) });
  const retry = await request(`/api/study-materials/${exam._id}/attempts`, token, { method: "POST", body: JSON.stringify(attempt) });
  assert.equal(first.status, 201);
  assert.equal(retry.status, 201);
  assert.equal(first.body.attempts.length, 1);
  assert.equal(first.body.attempts[0].score, 100);
  assert.equal(String(first.body.attempts[0].notebookId), String(notebook._id));
  assert.equal(String((await LearningActivity.findOne({ user: user._id, type: "mock-exam-submitted" })).notebookId), String(notebook._id));
  assert.equal(await LearningActivity.countDocuments({ user: user._id, type: "mock-exam-submitted" }), 1);
  const manualExam = await StudyMaterial.create({
    user: user._id,
    sourceNotebook: notebook._id,
    type: "mock-exams",
    title: "Manual review",
    questions: [{ id: "ENUM", type: "Enumeration", prompt: "List items", answer: "A, B", options: ["A", "B"] }],
  });
  const manualResult = await request(`/api/study-materials/${manualExam._id}/attempts`, token, {
    method: "POST",
    body: JSON.stringify({ submissionId: "manual-review-1", answers: { ENUM: "A, B" }, timezone: "UTC" }),
  });
  assert.equal(manualResult.status, 201);
  assert.equal(manualResult.body.attempts[0].score, null);
  const summary = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal(summary.status, 200);
  assert.equal(summary.body.recentActivity.some((item) => item.type === "note-created"), false);
  assert.ok(summary.body.recentActivity.some((item) => item.type === "mockExams" && item.href === `/mock-exams/${exam._id}`));
  assert.equal(summary.body.recentActivity.some((item) => "answers" in item), false);
});

test("progress summary uses saved four-tool data, de-duplicates records, and excludes focus and notes", async () => {
  const completedAt = new Date();
  await StudyProgress.create([
    {
      user: user._id,
      material: flashcards._id,
      flashcardSessions: [{ sessionId: "round-a", completedAt, cardsReviewed: 4, gotIt: 2, reviewAgain: 2 }],
      matchingAttempts: [{ attemptId: "matching-legacy", completedAt, attempts: 4, matchedPairs: [{ cardIndex: 0 }, { cardIndex: 1 }] }],
    },
    {
      user: user._id,
      material: exam._id,
      attempts: [{ submissionId: "exam-a", completedAt, score: 80 }],
    },
  ]);
  await LearningActivity.create([
    { user: user._id, eventId: `flashcards:${flashcards._id}:round-a`, type: "flashcards-completed", reference: flashcards._id, session: "round-a", cardsReviewed: 4, gotIt: 2, reviewAgain: 2, timezone: "UTC", occurredAt: completedAt },
    { user: user._id, eventId: `exam:${exam._id}:exam-a`, type: "mock-exam-submitted", reference: exam._id, score: 80, timezone: "UTC", occurredAt: completedAt },
    { user: user._id, eventId: `exam:${exam._id}:exam-ungraded`, type: "mock-exam-submitted", reference: exam._id, score: null, timezone: "UTC", occurredAt: completedAt },
    { user: user._id, eventId: "note-only", type: "note-created", reference: note._id, timezone: "UTC", occurredAt: completedAt },
    { user: user._id, eventId: "focus-only", type: "pomodoro-completed", reference: note._id, timezone: "UTC", occurredAt: completedAt },
  ]);
  await RecallRushProgress.create({
    user: user._id,
    note: note._id,
    attempts: [
      { sessionId: "recall-a", completedAt, status: "completed", answers: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: true }, { isCorrect: false }] },
      { sessionId: "recall-b", completedAt, status: "out-of-lives", answers: [{ isCorrect: true }, { isCorrect: true }, { isCorrect: false }, { isCorrect: false }, { isCorrect: false }] },
      { sessionId: "recall-abandoned", completedAt, status: "abandoned", answers: [{ isCorrect: true }] },
    ],
  });
  await NotebookMatchingProgress.create({
    user: user._id,
    notebook: notebook._id,
    attempts: [{ attemptId: "matching-a", noteId: String(note._id), completedAt, attempts: 3, matchedPairs: [{ cardIndex: 0 }, { cardIndex: 1 }] }],
  });
  await LearningActivity.create({
    user: otherUser._id,
    eventId: `flashcards:${flashcards._id}:foreign`,
    type: "flashcards-completed",
    reference: flashcards._id,
    session: "foreign",
    cardsReviewed: 100,
    gotIt: 100,
    reviewAgain: 0,
    timezone: "UTC",
    occurredAt: completedAt,
  });

  const result = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal(result.status, 200);
  assert.equal(result.body.tools.flashcards.sessions, 1);
  assert.deepEqual(result.body.tools.flashcards.gotItRate, { value: 50, numerator: 2, denominator: 4 });
  assert.equal(result.body.tools.mockExams.total, 2);
  assert.equal(result.body.tools.mockExams.scored, 1);
  assert.equal(result.body.tools.mockExams.awaitingReview, 1);
  assert.equal(result.body.tools.mockExams.average.value, 80);
  assert.equal(result.body.tools.recallRush.attempts, 2);
  assert.equal(result.body.tools.recallRush.averageAccuracy.value, 58);
  assert.equal(result.body.tools.recallRush.passRate.value, 50);
  assert.equal(result.body.tools.matchingType.attempts, 2);
  assert.equal(result.body.tools.matchingType.averageAccuracy.value, 59);
  assert.equal(result.body.notebooks.length, 1);
  assert.equal(result.body.notebooks[0].notebookId, String(notebook._id));
  assert.equal(result.body.notebooks[0].progressPercentage, 61);
  assert.equal(result.body.notebooks[0].doingBest.tool, "Mock Exams");
  assert.equal(result.body.notebooks[0].doingBest.score, 80);
  assert.equal(result.body.notebooks[0].needsImprovement.tool, "Flashcards");
  assert.equal(result.body.notebooks[0].needsImprovement.score, 50);
  assert.equal(result.body.notebooks[0].scoredSessionCount, 6);
  assert.equal(result.body.activeDays, 1);
  assert.equal(result.body.streak, 1);
  assert.equal(result.body.recentActivity.some((item) => item.type === "pomodoro-completed" || item.type === "note-created"), false);
  assert.ok(result.body.recentActivity.filter((item) => item.notebookId).every((item) => item.notebookName === notebook.name));
  assert.equal(result.body.recentActivity.some((item) => item.title === "foreign"), false);
});

test("insights endpoint is authenticated and returns no invented insight without completed study data", async () => {
  const progress = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal("overallIndex" in progress.body, false);
  assert.equal(progress.body.notebooks[0].progressPercentage, null);
  assert.equal(progress.body.notebooks[0].scoredSessionCount, 0);
  assert.equal(progress.body.tools.flashcards.status, "not-started");
  assert.equal(progress.body.tools.flashcards.gotItRate.value, null);
  assert.equal((await request("/api/learning-activity/insights", null, { method: "POST", body: JSON.stringify({}) })).status, 401);
  const result = await request("/api/learning-activity/insights", token, { method: "POST", body: JSON.stringify({}) });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.insights, { notebooks: [] });
  assert.equal(result.body.reason, "not-enough-data");
});

test("progress without eligible content has no notebook score", async () => {
  await Promise.all([
    StudyMaterial.deleteMany({ user: user._id }),
    Note.deleteMany({ user: user._id }),
  ]);
  const result = await request("/api/learning-activity?timezone=UTC", token);
  assert.equal(result.status, 200);
  assert.equal(result.body.notebooks[0].progressPercentage, null);
  assert.equal(result.body.tools.flashcards.status, "n/a");
  assert.equal(result.body.tools.mockExams.status, "n/a");
  assert.equal(result.body.activeDays, 0);
});

test("notebook scores stay isolated, slightly weight recent sessions, and clamp percentages", async () => {
  const secondNotebook = await Notebook.create({ user: user._id, name: "Other subject" });
  const secondDeck = await StudyMaterial.create({
    user: user._id,
    sourceNotebook: secondNotebook._id,
    type: "flashcards",
    title: "Other cards",
    cards: [{ question: "Q", answer: "A" }],
  });
  await StudyProgress.create([
    {
      user: user._id,
      material: flashcards._id,
      flashcardSessions: [
        { sessionId: "old-a", completedAt: new Date("2025-01-01T00:00:00Z"), cardsReviewed: 1, gotIt: 0 },
        { sessionId: "old-b", completedAt: new Date("2025-01-02T00:00:00Z"), cardsReviewed: 1, gotIt: 0 },
        { sessionId: "new", completedAt: new Date("2025-01-03T00:00:00Z"), cardsReviewed: 1, gotIt: 1 },
      ],
    },
    {
      user: user._id,
      material: secondDeck._id,
      flashcardSessions: [
        { sessionId: "other-a", completedAt: new Date("2025-01-01T00:00:00Z"), cardsReviewed: 1, gotIt: 1 },
        { sessionId: "other-b", completedAt: new Date("2025-01-02T00:00:00Z"), cardsReviewed: 1, gotIt: 1 },
        { sessionId: "other-new", completedAt: new Date("2025-01-03T00:00:00Z"), cardsReviewed: 1, gotIt: 4 },
      ],
    },
  ]);
  const result = await request("/api/learning-activity?timezone=UTC", token);
  const first = result.body.notebooks.find((item) => item.notebookId === String(notebook._id));
  const second = result.body.notebooks.find((item) => item.notebookId === String(secondNotebook._id));
  assert.equal(first.progressPercentage, 36);
  assert.equal(first.toolScores[0].score, 36);
  assert.equal(second.progressPercentage, 100, JSON.stringify(second));
  assert.equal(second.toolScores[0].score, 100);
  assert.ok(result.body.notebooks.every((item) => item.progressPercentage == null || (item.progressPercentage >= 0 && item.progressPercentage <= 100)));
  assert.equal(result.body.tools.flashcards.gotItRate.value, 100);
});

test("AI notebook insights use isolated saved aggregates without sending note content", async () => {
  const completedAt = new Date();
  await StudyProgress.create([
    {
      user: user._id,
      material: flashcards._id,
      flashcardSessions: [
        { sessionId: "insight-round-a", completedAt, cardsReviewed: 4, gotIt: 4, reviewAgain: 0 },
        { sessionId: "insight-round-b", completedAt, cardsReviewed: 4, gotIt: 4, reviewAgain: 0 },
        { sessionId: "insight-round-c", completedAt, cardsReviewed: 4, gotIt: 4, reviewAgain: 0 },
      ],
    },
    {
      user: user._id,
      material: exam._id,
      attempts: [{ submissionId: "insight-exam", completedAt, score: 40 }],
    },
  ]);
  await Note.updateOne({ _id: note._id }, { $set: { content: "private note contents must not be sent to AI" } });
  const originalFetch = global.fetch;
  const originalApiKey = process.env.GROQ_API_KEY;
  const originalModel = process.env.GROQ_MODEL;
  let promptBody = "";
  process.env.GROQ_API_KEY = "test-only-key";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (input, options) => {
    if (String(input).startsWith("https://api.groq.com/")) {
      promptBody = options.body;
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
            notebooks: [{
              notebookId: String(notebook._id),
              recommendations: ["Take another Mock Exam for this subject, then review missed questions."],
            }],
        }) } }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return originalFetch(input, options);
  };
  try {
    const result = await request("/api/learning-activity/insights", token, { method: "POST", body: JSON.stringify({ timezone: "UTC", notebookId: String(notebook._id) }) });
    assert.equal(result.status, 200);
    assert.equal(result.body.insights.notebooks.length, 1);
    assert.equal(result.body.insights.notebooks[0].notebookId, String(notebook._id));
    assert.equal(result.body.insights.notebooks[0].basedOn, "Based on 4 completed activities");
    assert.equal(result.body.insights.notebooks[0].recommendations.length, 1);
    assert.equal(typeof result.body.insights.notebooks[0].recommendations[0].text, "string");
    assert.deepEqual(result.body.insights.notebooks[0].recommendations[0].action, {
      label: "Practice Mock Exams",
      href: "/mock-exams",
    });
    assert.equal(promptBody.includes(String(notebook._id)), true);
    assert.equal(promptBody.includes("private note contents must not be sent to AI"), false);
  } finally {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
  }
});

test("progress endpoint validates filters, uses local calendar dates, and pages sanitized history", async () => {
  const secondNotebook = await Notebook.create({ user: user._id, name: "Other subject" });
  const dates = [
    new Date("2025-01-01T07:30:00.000Z"),
    new Date("2025-01-01T08:30:00.000Z"),
    new Date("2025-01-02T08:30:00.000Z"),
  ];
  await LearningActivity.create(dates.map((occurredAt, index) => ({
    user: user._id,
    eventId: `progress-event-${index}`,
    type: "flashcards-completed",
    reference: flashcards._id,
    notebookId: notebook._id,
    title: "Cards",
    session: `progress-${index}`,
    cardsReviewed: 1,
    gotIt: 1,
    reviewAgain: 0,
    timezone: "UTC",
    occurredAt,
  })));
  await LearningActivity.create({
    user: otherUser._id,
    eventId: "foreign-progress-event",
    type: "flashcards-completed",
    reference: flashcards._id,
    notebookId: notebook._id,
    cardsReviewed: 1,
    gotIt: 1,
    reviewAgain: 0,
    timezone: "UTC",
    occurredAt: dates[2],
  });

  const invalidZone = await request("/api/learning-activity/progress?notebookId=all", token);
  assert.equal(invalidZone.status, 400);
  const invalidRange = await request("/api/learning-activity/progress?timezone=UTC&range=year", token);
  assert.equal(invalidRange.status, 400);
  const foreignNotebook = await request(`/api/learning-activity/progress?timezone=UTC&notebookId=${secondNotebook._id}`, otherToken);
  assert.equal(foreignNotebook.status, 404);

  const firstPage = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&year=2025&range=all&tool=flashcards&historyLimit=2&timezone=America%2FLos_Angeles`,
    token
  );
  assert.equal(firstPage.status, 200);
  assert.equal(firstPage.body.completedCount, 3);
  assert.equal(firstPage.body.longestStreak, 3);
  assert.equal(firstPage.body.insights.basedOn, "Based on 3 completed activities");
  assert.equal(firstPage.body.heatmapDays.find((day) => day.date === "2025-01-01").count, 1);
  assert.equal(firstPage.body.heatmapDays.find((day) => day.date === "2025-01-02").count, 1);
  assert.equal(firstPage.body.history.items.length, 2);
  assert.equal(firstPage.body.history.items.some((item) => "answers" in item), false);
  assert.ok(firstPage.body.history.nextCursor);

  const secondPage = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&year=2025&range=all&tool=flashcards&historyLimit=2&historyCursor=${encodeURIComponent(firstPage.body.history.nextCursor)}&timezone=America%2FLos_Angeles`,
    token
  );
  assert.equal(secondPage.status, 200);
  assert.equal(secondPage.body.history.items.length, 1);
  assert.equal(secondPage.body.history.nextCursor, null);
});

test("flashcard completion requires a full valid set of learner ratings and is idempotent", async () => {
  const material = await StudyMaterial.findById(flashcards._id);
  material.cards.push({ question: "Q2", answer: "A2" });
  await material.save();
  const route = `/api/study-materials/${material._id}/sessions`;
  const partial = await request(route, token, { method: "POST", body: JSON.stringify({ sessionId: "session-1", indices: [0, 1], ratings: { 0: "got-it" }, timezone: "UTC" }) });
  assert.equal(partial.status, 400);
  const payload = { sessionId: "session-1", indices: [1, 0], ratings: { 0: "review-again", 1: "got-it" }, timezone: "UTC" };
  const completed = await request(route, token, { method: "POST", body: JSON.stringify(payload) });
  assert.equal(completed.status, 201);
  assert.equal(String(completed.body.session.notebookId), String(notebook._id));
  assert.equal((await request(route, token, { method: "POST", body: JSON.stringify(payload) })).status, 201);
  assert.equal(await LearningActivity.countDocuments({ user: user._id, type: "flashcards-completed" }), 1);
  assert.equal(String((await LearningActivity.findOne({ user: user._id, type: "flashcards-completed" })).notebookId), String(notebook._id));
  const stored = await StudyProgress.findOne({ user: user._id, material: flashcards._id }).lean();
  assert.equal(String(stored.flashcardSessions[0].notebookId), String(notebook._id));
  assert.deepEqual(stored.flashcardSessions[0].cardResults, [
    { cardIndex: 1, rating: "got-it" },
    { cardIndex: 0, rating: "review-again" },
  ]);
  const activity = await LearningActivity.findOne({ user: user._id, type: "flashcards-completed" }).lean();
  assert.deepEqual(activity.cardResults, stored.flashcardSessions[0].cardResults);
});
