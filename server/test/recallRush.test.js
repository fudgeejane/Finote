const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, afterEach, before, beforeEach, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const RecallRushProgress = require("../models/RecallRushProgress");
const AIStudyTools = require("../services/AIStudyTools");
const RecallRushRoutes = require("../routes/RecallRushRoutes");
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "test-only-recall-rush-jwt-secret";

let mongo;
let server;
let baseUrl;
let firstUser;
let secondUser;
let firstToken;
let secondToken;
let notebook;
let firstNote;
let otherNote;
const originalGenerate = AIStudyTools.generateRecallQuestions;
const originalEvaluate = AIStudyTools.evaluateRecallAnswer;
const questions = [
  {
    type: "Identification",
    prompt: "What type of network connects locations across a metropolitan area?",
    answer: "Metropolitan Area Network (MAN).",
    explanation: "The note describes a MAN as connecting locations within a metropolitan area.",
  },
  {
    type: "True or False",
    prompt: "A local area network connects devices within a limited local area.",
    answer: "True.",
    explanation: "The note defines a LAN by its limited local coverage.",
  },
];

async function createUser(email) {
  const user = await User.create({
    email,
    passwordHash: "test-password-hash",
    emailVerifiedAt: new Date(),
    tokenVersion: 0,
  });
  return attachTestSession(user);
}

function tokenFor(user) {
  return createTestAccessToken(user);
}

async function request(path, token, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  return {
    status: response.status,
    body: await response.json(),
    retryAfter: response.headers.get("retry-after"),
  };
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } });
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Notebook.init(), Note.init(), RecallRushProgress.init()]);
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/recall-rush", RecallRushRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  AIStudyTools.generateRecallQuestions = originalGenerate;
  AIStudyTools.evaluateRecallAnswer = originalEvaluate;
  await Promise.all([
    clearTestSessions(),
    RecallRushProgress.deleteMany({}),
    Note.deleteMany({}),
    Notebook.deleteMany({}),
    User.deleteMany({}),
  ]);
  firstUser = await createUser("first-recall@example.test");
  secondUser = await createUser("second-recall@example.test");
  firstToken = tokenFor(firstUser);
  secondToken = tokenFor(secondUser);
  notebook = await Notebook.create({ user: firstUser._id, name: "Networking" });
  firstNote = await Note.create({
    user: firstUser._id,
    notebook: notebook._id,
    title: "Network types",
    content: "<p>A MAN connects locations across a metropolitan area. A LAN connects devices within a limited local area.</p>",
  });
  const otherNotebook = await Notebook.create({ user: secondUser._id, name: "Private" });
  otherNote = await Note.create({
    user: secondUser._id,
    notebook: otherNotebook._id,
    title: "Private note",
    content: "<p>Other user's content.</p>",
  });
});

afterEach(() => {
  AIStudyTools.generateRecallQuestions = originalGenerate;
  AIStudyTools.evaluateRecallAnswer = originalEvaluate;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("lists only owned notes and generates questions from the saved note, never flashcards", async () => {
  let generationInput;
  AIStudyTools.generateRecallQuestions = async (input) => {
    generationInput = input;
    return questions;
  };
  const noAuth = await request("/api/recall-rush/notes", null);
  assert.equal(noAuth.status, 401);
  const list = await request("/api/recall-rush/notes", firstToken);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.notes.map((note) => note.id), [String(firstNote._id)]);
  assert.equal(list.body.notes[0].notebookId, String(notebook._id));
  assert.equal(list.body.notes[0].notebookTitle, notebook.name);
  assert.equal(list.body.notes[0].hasContent, true);

  const foreign = await request(`/api/recall-rush/notes/${firstNote._id}`, secondToken);
  assert.equal(foreign.status, 404);
  const details = await request(`/api/recall-rush/notes/${firstNote._id}`, firstToken);
  assert.equal(details.status, 200);
  assert.equal(details.body.note.content, firstNote.content);
  const started = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: "{}",
  });
  assert.equal(started.status, 201);
  assert.deepEqual(generationInput, {
    title: firstNote.title,
    content: firstNote.content,
  });
  assert.equal(started.body.session.noteId, String(firstNote._id));
  assert.equal(started.body.session.questions.length, 2);
  assert.equal(started.body.session.questionIndices.length, 2);

  const foreignHistory = await request("/api/recall-rush/history", secondToken);
  assert.deepEqual(foreignHistory.body.attempts, []);
  assert.notEqual(String(otherNote._id), String(firstNote._id));
});

test("reuses generated questions until the saved note content changes", async () => {
  const generationInputs = [];
  AIStudyTools.generateRecallQuestions = async (input) => {
    generationInputs.push(input);
    await new Promise((resolve) => setTimeout(resolve, 10));
    return questions;
  };
  const path = `/api/recall-rush/notes/${firstNote._id}/sessions`;
  const [first, concurrent] = await Promise.all([
    request(path, firstToken, { method: "POST", body: "{}" }),
    request(path, firstToken, { method: "POST", body: "{}" }),
  ]);
  assert.equal(first.status, 201);
  assert.equal(concurrent.status, 201);
  assert.notEqual(first.body.session.sessionId, concurrent.body.session.sessionId);
  assert.equal(generationInputs.length, 1);

  const cached = await request(path, firstToken, { method: "POST", body: "{}" });
  assert.equal(cached.status, 201);
  assert.equal(generationInputs.length, 1);

  const updatedContent = `${firstNote.content}<p>A newly added note section.</p>`;
  await Note.updateOne({ _id: firstNote._id }, { $set: { content: updatedContent } });
  const regenerated = await request(path, firstToken, { method: "POST", body: "{}" });
  assert.equal(regenerated.status, 201);
  assert.equal(generationInputs.length, 2);
  assert.equal(generationInputs[1].content, updatedContent);
});

test("seeds the question cache from a saved session when the note has not changed", async () => {
  await RecallRushProgress.create({
    user: firstUser._id,
    note: firstNote._id,
    sessions: [{
      sessionId: "previous-session",
      startedAt: Date.now(),
      questionBankVersion: "teacher-recall-v3",
      questions,
      questionIndices: [0, 1],
      answers: [],
    }],
  });
  let generationCalls = 0;
  AIStudyTools.generateRecallQuestions = async () => {
    generationCalls += 1;
    throw new Error("Question cache should avoid a provider call.");
  };

  const response = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions`,
    firstToken,
    { method: "POST", body: "{}" },
  );
  assert.equal(response.status, 201);
  assert.equal(generationCalls, 0);
  assert.deepEqual(response.body.session.questions, questions);
  const progress = await RecallRushProgress.findOne({
    user: firstUser._id,
    note: firstNote._id,
  }).lean();
  assert.ok(progress.questionBankHash);
  assert.deepEqual(progress.questionBank, questions);
});

test("returns a retryable rate-limit response when AI question generation is over quota", async () => {
  let generationCalls = 0;
  AIStudyTools.generateRecallQuestions = async () => {
    generationCalls += 1;
    if (generationCalls === 1) {
      const error = new Error("The AI service is temporarily rate-limited. Please try again in about 9 seconds.");
      error.statusCode = 503;
      error.code = "AI_RATE_LIMIT";
      error.retryAfterSeconds = 9;
      throw error;
    }
    return questions;
  };

  const path = `/api/recall-rush/notes/${firstNote._id}/sessions`;
  const response = await request(
    path,
    firstToken,
    { method: "POST", body: "{}" }
  );

  assert.equal(response.status, 429);
  assert.equal(response.retryAfter, "9");
  assert.match(response.body.error, /try again in about 9 seconds/i);
  const retried = await request(path, firstToken, { method: "POST", body: "{}" });
  assert.equal(retried.status, 201);
  const cached = await request(path, firstToken, { method: "POST", body: "{}" });
  assert.equal(cached.status, 201);
  assert.equal(generationCalls, 2);
});

test("grades and saves note-based attempts on the server, then retries missed questions", async () => {
  AIStudyTools.generateRecallQuestions = async () => questions;
  AIStudyTools.evaluateRecallAnswer = async ({ submittedAnswer }) => submittedAnswer === "A city-wide network";
  const started = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: "{}",
  });
  const { session } = started.body;
  const missedIndex = session.questionIndices[0];
  const missed = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}/answer`,
    firstToken,
    { method: "POST", body: JSON.stringify({ questionIndex: missedIndex, answer: "A private network" }) }
  );
  assert.equal(missed.status, 200);
  assert.equal(missed.body.answer.isCorrect, false);
  assert.equal(missed.body.answer.questionType, questions[missedIndex].type);

  const correctIndex = session.questionIndices[1];
  const correct = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}/answer`,
    firstToken,
    { method: "POST", body: JSON.stringify({ questionIndex: correctIndex, answer: "A city-wide network" }) }
  );
  assert.equal(correct.status, 200);
  assert.equal(correct.body.answer.isCorrect, true);
  assert.equal(correct.body.answer.correctAnswer, questions[correctIndex].answer);
  assert.equal(correct.body.answer.explanation, questions[correctIndex].explanation);

  const saved = await request(`/api/recall-rush/notes/${firstNote._id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: session.sessionId,
      questionIndices: session.questionIndices,
      timeUsedSeconds: 30,
      remainingLives: 9,
      status: "completed",
    }),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempt.noteTitle, firstNote.title);
  assert.equal(saved.body.attempt.score, 1);
  assert.equal(saved.body.attempt.totalQuestions, 2);
  assert.equal(saved.body.attempt.accuracy, 50);
  assert.equal(saved.body.attempt.answers[0].submittedAnswer, "A private network");
  assert.equal(saved.body.attempt.notebookId, String(notebook._id));
  const savedProgress = await RecallRushProgress.findOne({ user: firstUser._id, note: firstNote._id }).lean();
  assert.equal(savedProgress.attempts[0].notebookId, String(notebook._id));

  const retry = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: JSON.stringify({ retrySessionId: session.sessionId }),
  });
  assert.equal(retry.status, 201);
  assert.equal(retry.body.session.questions.length, 1);
  assert.equal(retry.body.session.questions[0].prompt, questions[missedIndex].prompt);

  const history = await request("/api/recall-rush/history", firstToken);
  assert.equal(history.body.attempts.length, 1);
  assert.equal(history.body.attempts[0].noteId, String(firstNote._id));
  const otherHistory = await request("/api/recall-rush/history", secondToken);
  assert.deepEqual(otherHistory.body.attempts, []);
});

test("discards unfinished attempts without adding history and rejects forged grading or session order", async () => {
  AIStudyTools.generateRecallQuestions = async () => questions;
  const started = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: "{}",
  });
  const { session } = started.body;
  const forged = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}/answer`,
    firstToken,
    { method: "POST", body: JSON.stringify({ questionIndex: 99, answer: "correct" }) }
  );
  assert.equal(forged.status, 400);

  const saved = await request(`/api/recall-rush/notes/${firstNote._id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: session.sessionId,
      questionIndices: [...session.questionIndices].reverse(),
      timeUsedSeconds: 15,
      remainingLives: 10,
      status: "abandoned",
    }),
  });
  assert.equal(saved.status, 400);

  const incomplete = await request(`/api/recall-rush/notes/${firstNote._id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: session.sessionId,
      questionIndices: session.questionIndices,
      timeUsedSeconds: 15,
      remainingLives: 10,
      status: "abandoned",
    }),
  });
  assert.equal(incomplete.status, 400);

  const timedUp = await request(`/api/recall-rush/notes/${firstNote._id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: session.sessionId,
      questionIndices: session.questionIndices,
      timeUsedSeconds: session.questionIndices.length * 60,
      remainingLives: 10,
      status: "time-up",
    }),
  });
  assert.equal(timedUp.status, 400);

  const answered = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}/answer`,
    firstToken,
    { method: "POST", body: JSON.stringify({ questionIndex: session.questionIndices[0], answer: "" }) }
  );
  assert.equal(answered.status, 200);
  const discarded = await fetch(
    `${baseUrl}/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}`,
    { method: "DELETE", headers: { authorization: `Bearer ${firstToken}` } }
  );
  assert.equal(discarded.status, 204);
  const history = await request("/api/recall-rush/history", firstToken);
  assert.deepEqual(history.body.attempts, []);
  const progress = await RecallRushProgress.findOne({ user: firstUser._id, note: firstNote._id }).lean();
  assert.equal(progress.sessions.length, 0);
  assert.equal(progress.attempts.length, 0);
});

test("records an unanswered timed-out item as incorrect without AI grading", async () => {
  AIStudyTools.generateRecallQuestions = async () => questions;
  AIStudyTools.evaluateRecallAnswer = async () => {
    throw new Error("A timeout must not be sent for conceptual grading.");
  };
  const started = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: "{}",
  });
  const { session } = started.body;
  const questionIndex = session.questionIndices[0];
  const timedOut = await request(
    `/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}/answer`,
    firstToken,
    { method: "POST", body: JSON.stringify({ questionIndex, answer: "" }) }
  );
  assert.equal(timedOut.status, 200);
  assert.equal(timedOut.body.answer.isCorrect, false);
  assert.equal(timedOut.body.answer.submittedAnswer, "");

  const saved = await request(`/api/recall-rush/notes/${firstNote._id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: session.sessionId,
      questionIndices: session.questionIndices,
      timeUsedSeconds: 60,
      remainingLives: 9,
      status: "abandoned",
    }),
  });
  assert.equal(saved.status, 400);
  const progress = await RecallRushProgress.findOne({ user: firstUser._id, note: firstNote._id }).lean();
  assert.equal(progress.sessions[0].answers[0].isCorrect, false);
  const discarded = await fetch(
    `${baseUrl}/api/recall-rush/notes/${firstNote._id}/sessions/${session.sessionId}`,
    { method: "DELETE", headers: { authorization: `Bearer ${firstToken}` } }
  );
  assert.equal(discarded.status, 204);
});

test("discards a prepared session when the learner does not continue", async () => {
  AIStudyTools.generateRecallQuestions = async () => questions;
  const started = await request(`/api/recall-rush/notes/${firstNote._id}/sessions`, firstToken, {
    method: "POST",
    body: "{}",
  });
  const response = await fetch(
    `${baseUrl}/api/recall-rush/notes/${firstNote._id}/sessions/${started.body.session.sessionId}`,
    { method: "DELETE", headers: { authorization: `Bearer ${firstToken}` } }
  );
  assert.equal(response.status, 204);
  const progress = await RecallRushProgress.findOne({ user: firstUser._id, note: firstNote._id }).lean();
  assert.equal(progress.sessions.length, 0);
});
