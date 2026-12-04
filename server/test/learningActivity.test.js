const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, before, beforeEach, test } = require("node:test");
const express = require("express");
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
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "test-only-learning-activity-jwt-secret";
let mongo; let server; let baseUrl; let user; let otherUser; let token; let otherToken; let note; let flashcards; let exam; let notebook;
const tokenFor = createTestAccessToken;
async function createUser(email) {
  const newUser = await User.create({ email, passwordHash: "test-password-hash", emailVerifiedAt: new Date(), tokenVersion: 0 });
  return attachTestSession(newUser);
}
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
  await Promise.all([clearTestSessions(), LearningActivity.deleteMany({}), StudyProgress.deleteMany({}), RecallRushProgress.deleteMany({}), NotebookMatchingProgress.deleteMany({}), StudyMaterial.deleteMany({}), Note.deleteMany({}), Notebook.deleteMany({}), User.deleteMany({})]);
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
    questions: [{ id: "ENUM", type: "Essay", prompt: "List items", answer: "A, B" }],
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
  const progress = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&range=all&tool=all&timezone=UTC`,
    token
  );
  assert.equal(progress.status, 200);
  assert.equal(progress.body.toolMetrics.mockExams.total, 2);
  assert.equal(progress.body.toolMetrics.mockExams.scored, 1);
  assert.ok(progress.body.history.items.some((item) =>
    item.tool === "mockExams" && item.notebookId === String(notebook._id)
  ));
});

test("self-review Mock Exams plot automatically graded accuracy without creating an overall score", async () => {
  const mixedExam = await StudyMaterial.create({
    user: user._id,
    sourceNotebook: notebook._id,
    type: "mock-exams",
    title: "Mixed review",
    questions: [
      { id: "AUTO", type: "Identification", prompt: "Auto-graded question", answer: "Correct" },
      { id: "MANUAL", type: "Essay", prompt: "Self-review question", answer: "Review this answer" },
    ],
  });
  const submitted = await request(`/api/study-materials/${mixedExam._id}/attempts`, token, {
    method: "POST",
    body: JSON.stringify({
      submissionId: "mixed-review-1",
      answers: { AUTO: "Correct", MANUAL: "My response" },
      timezone: "UTC",
    }),
  });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.attempts[0].score, null);
  assert.equal(submitted.body.attempts[0].correctCount, 1);
  assert.equal(submitted.body.attempts[0].questionCount, 1);

  const progress = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&range=all&tool=all&timezone=UTC`,
    token
  );
  assert.equal(progress.status, 200);
  assert.equal(progress.body.toolMetrics.mockExams.total, 1);
  assert.equal(progress.body.toolMetrics.mockExams.scored, 0);
  assert.equal(progress.body.toolMetrics.mockExams.awaitingReview, 1);
  assert.equal(progress.body.toolMetrics.mockExams.average.value, null);
  assert.equal(progress.body.trend.length, 1);
  assert.equal(progress.body.trend[0].scores.mockExams, 100);
  assert.equal(progress.body.history.items[0].score, null);
  assert.equal(progress.body.history.items[0].awaitingReview, true);

  const legacyExam = await StudyMaterial.create({
    user: user._id,
    sourceNotebook: notebook._id,
    type: "mock-exams",
    title: "Older mixed review",
    questions: [
      { id: "AUTO", type: "Identification", prompt: "Auto-graded question", answer: "Correct" },
      { id: "MANUAL", type: "Essay", prompt: "Self-review question", answer: "Review this answer" },
    ],
  });
  const legacyCompletedAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await StudyProgress.create({
    user: user._id,
    material: legacyExam._id,
    attempts: [{
      submissionId: "legacy-mixed-review",
      answers: { AUTO: "Incorrect", MANUAL: "My response" },
      completedAt: legacyCompletedAt,
      score: null,
      correctCount: null,
      questionCount: 0,
      notebookId: notebook._id,
    }],
  });
  await LearningActivity.create({
    user: user._id,
    eventId: `exam:${legacyExam._id}:legacy-mixed-review`,
    type: "mock-exam-submitted",
    reference: legacyExam._id,
    notebookId: notebook._id,
    score: null,
    correctCount: null,
    questionCount: 0,
    timezone: "UTC",
    occurredAt: legacyCompletedAt,
  });
  const updatedProgress = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&range=all&tool=all&timezone=UTC`,
    token
  );
  const legacyTrend = updatedProgress.body.trend.find((day) =>
    day.date === legacyCompletedAt.toISOString().slice(0, 10)
  );
  assert.equal(updatedProgress.body.toolMetrics.mockExams.total, 2);
  assert.equal(updatedProgress.body.toolMetrics.mockExams.scored, 0);
  assert.equal(updatedProgress.body.toolMetrics.mockExams.average.value, null);
  assert.equal(legacyTrend.scores.mockExams, 0);
});

test("recent progress history includes older Mock Exam attempts outside the selected chart range", async () => {
  const completedAt = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
  await StudyProgress.create({
    user: user._id,
    material: exam._id,
    attempts: [{
      submissionId: "older-mock-exam",
      completedAt,
      score: null,
      notebookId: notebook._id,
    }],
  });
  await LearningActivity.create({
    user: user._id,
    eventId: `exam:${exam._id}:older-mock-exam`,
    type: "mock-exam-submitted",
    reference: exam._id,
    notebookId: notebook._id,
    score: null,
    timezone: "UTC",
    occurredAt: completedAt,
  });

  const result = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&range=30d&tool=all&timezone=UTC`,
    token
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.completedCount, 0);
  assert.equal(result.body.toolMetrics.mockExams.total, 0);
  assert.equal(result.body.allTimeCompletedCount, 1);
  assert.equal(result.body.allTimeToolHistoryCounts.mockExams, 1);
  assert.equal(result.body.allTimeToolMetrics.mockExams.total, 1);
  assert.equal(result.body.allTimeToolMetrics.mockExams.awaitingReview, 1);
  assert.equal(result.body.notebooks[0].allTimeCompletedCount, 1);
  assert.equal(result.body.notebooks[0].allTimeToolHistoryCounts.mockExams, 1);
  assert.equal(result.body.history.items.length, 1);
  assert.equal(result.body.history.items[0].tool, "mockExams");
  assert.equal(result.body.history.items[0].score, null);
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
    { user: user._id, eventId: `exam:${exam._id}:exam-ungraded`, type: "mock-exam-submitted", reference: exam._id, score: null, correctCount: 1, questionCount: 2, timezone: "UTC", occurredAt: completedAt },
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
  assert.deepEqual(result.body.tools.flashcards.score, { value: 50, numerator: 2, denominator: 4 });
  assert.equal(result.body.tools.flashcards.pointsEarned, 2);
  assert.equal(result.body.tools.flashcards.pointsPossible, 4);
  assert.deepEqual(result.body.tools.flashcards.score, { value: 50, numerator: 2, denominator: 4 });
  assert.equal(result.body.tools.flashcards.pointsEarned, 2);
  assert.equal(result.body.tools.flashcards.pointsPossible, 4);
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
  const heatmapQuery = `/api/learning-activity/progress?notebookId=${notebook._id}&year=${completedAt.getUTCFullYear()}&range=all&timezone=UTC`;
  const withFailed = await request(`${heatmapQuery}&includeFailed=true`, token);
  const completedOnly = await request(`${heatmapQuery}&includeFailed=false`, token);
  const date = completedAt.toISOString().slice(0, 10);
  const includedCount = withFailed.body.heatmapDays.find((day) => day.date === date).count;
  const completedCount = completedOnly.body.heatmapDays.find((day) => day.date === date).count;
  assert.equal(includedCount - completedCount, 2);

  const allToolTrend = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&range=all&tool=all&timezone=UTC`,
    token
  );
  const trendDay = allToolTrend.body.trend.find((day) => day.date === date);
  assert.equal(allToolTrend.status, 200);
  assert.equal(trendDay.scores.flashcards, 50);
  assert.equal(trendDay.scores.mockExams, 50);
  assert.ok(Number.isFinite(trendDay.scores.recallRush));
  assert.ok(Number.isFinite(trendDay.scores.matchingType));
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
  await RecallRushProgress.create({
    user: user._id,
    note: note._id,
    attempts: [{
      sessionId: "insight-recall",
      completedAt,
      status: "completed",
      answers: [{ isCorrect: true }],
    }],
  });
  await NotebookMatchingProgress.create({
    user: user._id,
    notebook: notebook._id,
    attempts: [{
      attemptId: "insight-matching",
      noteId: String(note._id),
      completedAt,
      attempts: 1,
      matchedPairs: [{ term: "Cell" }],
    }],
  });
  await Note.updateOne({ _id: note._id }, { $set: { content: "private note contents must not be sent to AI" } });
  const originalFetch = global.fetch;
  const originalApiKey = process.env.GROQ_API_KEY;
  const originalModel = process.env.GROQ_MODEL;
  let promptBody = "";
  let completionRequest;
  process.env.GROQ_API_KEY = "test-only-key";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (input, options) => {
    if (String(input).startsWith("https://api.groq.com/")) {
      promptBody = options.body;
      completionRequest = JSON.parse(options.body);
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
            notebooks: [{
              notebookId: String(notebook._id),
              insight: "Flashcards are currently your strongest study tool. Keep building on that strength with regular review.",
              recommendations: ["Review a small set of flashcards to reinforce your strongest study tool."],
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
    assert.equal(result.body.insights.notebooks[0].basedOn, "Based on 6 completed activities");
    assert.deepEqual(result.body.insights.notebooks[0].doingBest, {
      tool: "Flashcards",
      score: 100,
    });
    assert.equal(
      result.body.insights.notebooks[0].insight,
      "Flashcards are currently your strongest study tool. Keep building on that strength with regular review.",
    );
    assert.equal(result.body.insights.notebooks[0].recommendations.length, 1);
    assert.equal(typeof result.body.insights.notebooks[0].recommendations[0].text, "string");
    assert.deepEqual(result.body.insights.notebooks[0].recommendations[0].action, {
      label: "Practice Flashcards",
      href: "/flashcards",
    });
    assert.equal(promptBody.includes(String(notebook._id)), true);
    assert.equal(promptBody.includes("Focus the insight and suggestions on doingBest"), true);
    assert.equal(promptBody.includes("private note contents must not be sent to AI"), false);
    assert.equal(completionRequest.max_completion_tokens, 1200);
    assert.equal(completionRequest.include_reasoning, false);
    assert.equal(completionRequest.reasoning_effort, "low");
  } finally {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
  }
});

test("withholds Finnie insights until all four study tools have been tried", async () => {
  const completedAt = new Date();
  await StudyProgress.create({
    user: user._id,
    material: flashcards._id,
    flashcardSessions: [{
      sessionId: "incomplete-round",
      completedAt,
      cardsReviewed: 1,
      gotIt: 1,
      reviewAgain: 0,
    }],
    attempts: [{ submissionId: "incomplete-exam", completedAt, score: 80 }],
  });
  await RecallRushProgress.create({
    user: user._id,
    note: note._id,
    attempts: [{
      sessionId: "incomplete-recall",
      completedAt,
      status: "completed",
      answers: [{ isCorrect: true }],
    }],
  });

  const result = await request("/api/learning-activity/insights", token, {
    method: "POST",
    body: JSON.stringify({ timezone: "UTC", notebookId: String(notebook._id) }),
  });

  assert.equal(result.status, 200);
  assert.deepEqual(result.body.insights, { notebooks: [] });
  assert.equal(result.body.reason, "not-enough-data");
});

test("Matching Type insights recommend practicing an existing note and link to it directly", async () => {
  const completedAt = new Date();
  await StudyProgress.create([
    {
      user: user._id,
      material: flashcards._id,
      flashcardSessions: [
        { sessionId: "matching-insight-round-a", completedAt, cardsReviewed: 4, gotIt: 3, reviewAgain: 1 },
        { sessionId: "matching-insight-round-b", completedAt, cardsReviewed: 4, gotIt: 3, reviewAgain: 1 },
        { sessionId: "matching-insight-round-c", completedAt, cardsReviewed: 4, gotIt: 3, reviewAgain: 1 },
      ],
    },
    {
      user: user._id,
      material: exam._id,
      attempts: [{ submissionId: "matching-insight-exam", completedAt, score: 40 }],
    },
  ]);
  await RecallRushProgress.create({
    user: user._id,
    note: note._id,
    attempts: [{
      sessionId: "matching-insight-recall",
      completedAt,
      status: "completed",
      answers: [{ isCorrect: false }],
    }],
  });
  await NotebookMatchingProgress.create({
    user: user._id,
    notebook: notebook._id,
    attempts: [{
      attemptId: "matching-insight-attempt",
      noteId: String(note._id),
      noteTitle: note.title,
      completedAt,
      attempts: 2,
      matchedPairs: [{ term: "Cell" }, { term: "DNA" }],
    }],
  });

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
            insight: "Matching Type is currently your strongest study tool.",
            recommendations: ["Create a new Matching Type for this subject."],
          }],
        }) } }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return originalFetch(input, options);
  };
  try {
    const result = await request("/api/learning-activity/insights", token, {
      method: "POST",
      body: JSON.stringify({ timezone: "UTC", notebookId: String(notebook._id) }),
    });
    assert.equal(result.status, 200);
    const insight = result.body.insights.notebooks[0];
    assert.deepEqual(insight.doingBest, { tool: "Matching Type", score: 100 });
    assert.deepEqual(insight.recommendations, [{
      text: "Practice Matching Type using an existing note; each round is generated from the note you select.",
      action: {
        label: "Practice Matching Type",
        href: `/matching-type/${notebook.id}/${note.id}`,
      },
    }]);
    assert.equal(promptBody.includes("Never recommend creating a new Matching Type."), true);
    assert.equal(promptBody.includes(String(note._id)), true);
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
  assert.equal(firstPage.body.insights.available, false);
  assert.equal(firstPage.body.insights.basedOn, null);
  assert.equal(firstPage.body.heatmapDays.find((day) => day.date === "2025-01-01").count, 1);
  assert.equal(firstPage.body.heatmapDays.find((day) => day.date === "2025-01-02").count, 1);
  assert.equal(firstPage.body.history.items.length, 2);
  assert.equal(firstPage.body.history.items.some((item) => "answers" in item), false);
  assert.deepEqual(firstPage.body.toolMetrics.flashcards.score, { value: 100, numerator: 3, denominator: 3 });
  assert.equal(firstPage.body.toolMetrics.flashcards.pointsEarned, 3);
  assert.equal(firstPage.body.toolMetrics.flashcards.pointsPossible, 3);
  assert.equal(firstPage.body.history.items[0].result.pointsEarned, 1);
  assert.equal(firstPage.body.history.items[0].result.pointsPossible, 1);
  assert.ok(firstPage.body.history.nextCursor);

  const secondPage = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&year=2025&range=all&tool=flashcards&historyLimit=2&historyCursor=${encodeURIComponent(firstPage.body.history.nextCursor)}&timezone=America%2FLos_Angeles`,
    token
  );
  assert.equal(secondPage.status, 200);
  assert.equal(secondPage.body.history.items.length, 1);
  assert.equal(secondPage.body.history.nextCursor, null);
});

test("progress summary separates today's focus time from the current week's focus time", async () => {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const yesterday = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
  const weekStart = new Date(todayStart.getTime() - ((todayStart.getUTCDay() + 6) % 7) * 24 * 60 * 60 * 1000);
  await LearningActivity.create([
    {
      user: user._id,
      eventId: "focus-today",
      type: "pomodoro-completed",
      reference: note._id,
      notebookId: notebook._id,
      durationMinutes: 25,
      timezone: "UTC",
      occurredAt: new Date(todayStart.getTime() + 60 * 60 * 1000),
    },
    {
      user: user._id,
      eventId: "focus-yesterday",
      type: "pomodoro-completed",
      reference: note._id,
      notebookId: notebook._id,
      durationMinutes: 35,
      timezone: "UTC",
      occurredAt: yesterday,
    },
  ]);
  const result = await request("/api/learning-activity/progress?notebookId=all&range=30d&historyLimit=1&timezone=UTC", token);
  assert.equal(result.status, 200);
  assert.equal(result.body.completedCount, 0);
  assert.equal(result.body.studySecondsToday, 25 * 60);
  assert.equal(result.body.studySecondsThisWeek, 25 * 60 + (yesterday >= weekStart ? 35 * 60 : 0));
  assert.equal(result.body.studyMinutesToday, 25);
  assert.equal(result.body.studyMinutesThisWeek, 25 + (yesterday >= weekStart ? 35 : 0));
});

test("completed focus sessions record actual study seconds without break time", async () => {
  const completed = await request("/api/learning-activity/focus-session-completed", token, {
    method: "POST",
    body: JSON.stringify({
      notebookId: String(notebook._id),
      sessionId: "actual-focus-615",
      durationSeconds: 615,
      timezone: "UTC",
    }),
  });
  assert.equal(completed.status, 201);
  assert.equal(completed.body.session.durationSeconds, 615);

  const withBreakValue = await request("/api/learning-activity/focus-session-completed", token, {
    method: "POST",
    body: JSON.stringify({
      notebookId: String(notebook._id),
      sessionId: "focus-with-break-value",
      durationSeconds: 615,
      breakMinutes: 15,
      timezone: "UTC",
    }),
  });
  assert.equal(withBreakValue.status, 400);

  const progress = await request(
    "/api/learning-activity/progress?notebookId=all&range=30d&historyLimit=1&timezone=UTC",
    token
  );
  assert.equal(progress.status, 200);
  assert.equal(progress.body.studySecondsToday, 615);
  assert.equal(progress.body.studyMinutesToday, 10);
});

test("flashcard completion allows skipped cards and only scores explicit ratings", async () => {
  const material = await StudyMaterial.findById(flashcards._id);
  material.cards.push({ question: "Q2", answer: "A2" });
  material.cards.push({ question: "Q3", answer: "A3" });
  await material.save();
  const route = `/api/study-materials/${material._id}/sessions`;
  const incompleteProgress = await request(`/api/study-materials/${material._id}/progress`, token, {
    method: "PUT",
    body: JSON.stringify({ state: { cardIndex: 2, complete: false } }),
  });
  assert.equal(incompleteProgress.status, 200);
  assert.equal(await LearningActivity.countDocuments({ user: user._id, type: "flashcards-completed" }), 0);
  const payload = { sessionId: "session-1", indices: [1, 0, 2], ratings: { 0: "review-again", 1: "got-it" }, timezone: "UTC" };
  const completed = await request(route, token, { method: "POST", body: JSON.stringify(payload) });
  assert.equal(completed.status, 201);
  assert.equal(String(completed.body.session.notebookId), String(notebook._id));
  assert.deepEqual(completed.body.session.indices, [1, 0, 2]);
  assert.equal(completed.body.session.cardsReviewed, 3);
  assert.equal(completed.body.session.gotIt, 1);
  assert.equal(completed.body.session.reviewAgain, 1);
  assert.equal((await request(route, token, { method: "POST", body: JSON.stringify(payload) })).status, 201);
  const historyProgress = await request(`/api/study-materials/${material._id}/progress`, token);
  assert.equal(historyProgress.status, 200);
  assert.equal(historyProgress.body.flashcardSessions.length, 1);
  assert.equal(historyProgress.body.flashcardSessions[0].sessionId, "session-1");
  assert.deepEqual(historyProgress.body.flashcardSessions[0].indices, [1, 0, 2]);
  assert.equal(await LearningActivity.countDocuments({ user: user._id, type: "flashcards-completed" }), 1);
  const scoredProgress = await request(
    `/api/learning-activity/progress?notebookId=${notebook._id}&year=${new Date().getFullYear()}&range=all&tool=flashcards&timezone=UTC`,
    token
  );
  assert.equal(scoredProgress.status, 200);
  assert.deepEqual(scoredProgress.body.toolMetrics.flashcards.score, { value: 33, numerator: 1, denominator: 3 });
  assert.equal(scoredProgress.body.history.items[0].score, 33);
  assert.equal(scoredProgress.body.history.items[0].result.skipped, 1);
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
