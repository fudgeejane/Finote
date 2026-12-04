const assert = require("node:assert/strict");
const { once } = require("node:events");
const { after, afterEach, before, beforeEach, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../models/User");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const NotebookMatchingBatch = require("../models/NotebookMatchingBatch");
const AIStudyTools = require("../services/AIStudyTools");
const StudyMaterialRoutes = require("../routes/StudyMaterialRoutes");
const {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
} = require("../test-support/authSession");

process.env.JWT_ACCESS_SECRET = "test-only-study-material-jwt-secret";

let mongo;
let server;
let baseUrl;
let firstUser;
let secondUser;
let firstToken;
let secondToken;
let notebook;
let firstNote;
const originalGenerate = AIStudyTools.generateStudyMaterial;
const originalGenerateGlossary = AIStudyTools.generateGlossary;
const originalGenerateStudyGuide = AIStudyTools.generateStudyGuide;
const originalEvaluateRecallAnswer = AIStudyTools.evaluateRecallAnswer;
const originalGenerateGlossaryBatch = AIStudyTools.generateGlossaryBatch;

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

function examQuestions(count = 2) {
  return Array.from({ length: count }, (_, index) => ({
    type: index ? "Identification" : "Multiple Choice",
    prompt: `Question ${index + 1}`,
    ...(index ? {} : { options: ["Option A", "Option B", "Option C", "Option D"] }),
    answer: index ? "Answer B" : "Option A",
    explanation: "Supported by the selected note.",
  }));
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 30_000 },
  });
  await mongoose.connect(mongo.getUri());
  await Promise.all([
    Notebook.init(),
    Note.init(),
    StudyMaterial.init(),
    NotebookMatchingProgress.init(),
    NotebookMatchingBatch.init(),
  ]);

  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/study-materials", StudyMaterialRoutes);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await clearTestSessions();
  AIStudyTools.generateStudyMaterial = originalGenerate;
  AIStudyTools.generateGlossary = originalGenerateGlossary;
  AIStudyTools.generateStudyGuide = originalGenerateStudyGuide;
  AIStudyTools.evaluateRecallAnswer = originalEvaluateRecallAnswer;
  AIStudyTools.generateGlossaryBatch = originalGenerateGlossaryBatch;
  await StudyMaterial.deleteMany({});
  await StudyProgress.deleteMany({});
  await NotebookMatchingProgress.deleteMany({});
  await NotebookMatchingBatch.deleteMany({});
  await Note.deleteMany({});
  await Notebook.deleteMany({});
  await User.deleteMany({});
  firstUser = await createUser("first-study@example.test");
  secondUser = await createUser("second-study@example.test");
  firstToken = tokenFor(firstUser);
  secondToken = tokenFor(secondUser);
  notebook = await Notebook.create({ user: firstUser._id, name: "Biology" });
  firstNote = await Note.create({
    user: firstUser._id,
    notebook: notebook._id,
    title: "Cell structure",
    content: "<p>Cells are the basic units of life.</p>",
  });
});

afterEach(() => {
  AIStudyTools.generateStudyMaterial = originalGenerate;
  AIStudyTools.generateGlossary = originalGenerateGlossary;
  AIStudyTools.generateStudyGuide = originalGenerateStudyGuide;
  AIStudyTools.evaluateRecallAnswer = originalEvaluateRecallAnswer;
  AIStudyTools.generateGlossaryBatch = originalGenerateGlossaryBatch;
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

test("generates a selected-note-only glossary with the stable Finnie Insights response shape", async () => {
  let source;
  AIStudyTools.generateGlossary = async (note) => {
    source = note;
    return { entries: [{ term: "Cell", definition: "The basic unit of life." }], sourceTruncated: true };
  };

  const response = await request(`/api/study-materials/glossary/${firstNote._id}`, firstToken);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.glossary, {
    noteId: String(firstNote._id),
    noteTitle: "Cell structure",
    entries: [{ term: "Cell", definition: "The basic unit of life." }],
    sourceTruncated: true,
  });
  assert.equal(source.content, firstNote.content);

  const inaccessible = await request(`/api/study-materials/glossary/${firstNote._id}`, secondToken);
  assert.equal(inaccessible.status, 404);
});

test("generates key concepts and glossary for only the requested note", async () => {
  let source;
  AIStudyTools.generateStudyGuide = async (note) => {
    source = note;
    return {
      glossary: [{ term: "Cell", definition: "The basic unit of life." }],
      keyConcepts: [{ title: "Cell structure", detail: "Cells are the basic units of life." }],
    };
  };

  const response = await request(`/api/study-materials/study-guide/${firstNote._id}`, firstToken);

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.studyGuide, {
    noteId: String(firstNote._id),
    noteTitle: "Cell structure",
    glossary: [{ term: "Cell", definition: "The basic unit of life." }],
    keyConcepts: [{ title: "Cell structure", detail: "Cells are the basic units of life." }],
  });
  assert.equal(source.content, firstNote.content);

  const inaccessible = await request(`/api/study-materials/study-guide/${firstNote._id}`, secondToken);
  assert.equal(inaccessible.status, 404);
});

test("turns an upstream token-budget rejection into a retryable Finnie Insight error", async () => {
  AIStudyTools.generateGlossary = async () => {
    const error = new Error("Groq API returned HTTP 413: Request too large for model.");
    error.statusCode = 413;
    error.code = "AI_REQUEST_TOO_LARGE";
    throw error;
  };

  const response = await request(`/api/study-materials/glossary/${firstNote._id}`, firstToken);

  assert.equal(response.status, 413);
  assert.match(response.body.error, /too large for Finnie to process/);
  assert.doesNotMatch(response.body.error, /Groq API|organization|TPM/);
});

test("generates and persists owner-scoped mock exams with validated questions", async () => {
  let generationInput;
  AIStudyTools.generateStudyMaterial = async (input) => {
    generationInput = input;
    return { questions: examQuestions() };
  };

  const created = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "Cell exam",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 2,
    }),
  });

  assert.equal(created.status, 201);
  assert.equal(generationInput.totalQuestions, 2);
  assert.equal(generationInput.notes[0].content, firstNote.content);
  assert.equal(created.body.material.questions.length, 2);
  assert.equal(created.body.material.questions[0].options.length, 4);
  const saved = await StudyMaterial.findById(created.body.material.id).lean();
  assert.equal(String(saved.user), String(firstUser._id));
  assert.equal(String(saved.sourceNotebook), String(notebook._id));

  const ownList = await request("/api/study-materials?type=mock-exams", firstToken);
  const otherList = await request("/api/study-materials", secondToken);
  assert.equal(ownList.body.materials.length, 1);
  assert.equal(otherList.body.materials.length, 0);
  assert.equal(
    (await request(`/api/study-materials/${created.body.material.id}`, firstToken)).status,
    200
  );
  assert.equal(
    (await request(`/api/study-materials/${created.body.material.id}`, secondToken)).status,
    404
  );
  assert.equal((await request("/api/study-materials")).status, 401);
});

test("generates AI-selected enumeration questions and persists the configured duration", async () => {
  let generationInput;
  AIStudyTools.generateStudyMaterial = async (input) => {
    generationInput = input;
    return {
      questions: [{
        type: "Enumeration",
        prompt: "Name the three main parts of a cell.",
        answerItems: ["Nucleus", "Cytoplasm", "Cell membrane"],
        answer: "Nucleus | Cytoplasm | Cell membrane",
        explanation: "These structures form the basic cell.",
      }],
    };
  };
  const created = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "Cell structure exam",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 1,
      durationMinutes: 45,
    }),
  });

  assert.equal(created.status, 201);
  assert.equal(generationInput.questionTypes, undefined);
  assert.equal(generationInput.difficulty, undefined);
  assert.deepEqual(created.body.material.questions[0].answerItems, ["Nucleus", "Cytoplasm", "Cell membrane"]);
  assert.equal(created.body.material.durationMinutes, 45);
  assert.equal(Object.hasOwn(created.body.material, "difficulty"), false);
  const saved = await StudyMaterial.findById(created.body.material.id).lean();
  assert.equal(saved.durationMinutes, 45);
  assert.equal(Object.hasOwn(saved, "difficulty"), false);
  assert.deepEqual(saved.questionTypes, ["Enumeration"]);
});

test("rejects multiple-choice questions unless they have exactly four choices", async () => {
  for (const choiceCount of [3, 5]) {
    AIStudyTools.generateStudyMaterial = async () => ({
      questions: [{
        type: "Multiple Choice",
        prompt: "Which choice is supported by the note?",
        options: Array.from({ length: choiceCount }, (_, index) => `Option ${index + 1}`),
        answer: "Option 1",
        explanation: "The answer is supported by the selected note.",
      }],
    });

    const response = await request("/api/study-materials/generate", firstToken, {
      method: "POST",
      body: JSON.stringify({
        type: "mock-exams",
        title: `Choice count ${choiceCount} exam`,
        notebookId: String(notebook._id),
        noteIds: [String(firstNote._id)],
        totalQuestions: 1,
      }),
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.error, "Multiple Choice questions must have exactly four answer choices. Please try again.");
  }
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("rejects a difficulty setting instead of applying an unrequested exam level", async () => {
  let generationCalled = false;
  AIStudyTools.generateStudyMaterial = async () => {
    generationCalled = true;
    return { questions: examQuestions(1) };
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "No difficulty exam",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 1,
      difficulty: "Hard",
    }),
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Difficulty is not configurable for mock exams.");
  assert.equal(generationCalled, false);
});

test("grades enumeration attempts and validates elapsed time against the exam duration", async () => {
  const exam = await StudyMaterial.create({
    user: firstUser._id,
    type: "mock-exams",
    title: "Cell enumeration exam",
    sourceNotebook: notebook._id,
    sourceNotes: [{ note: firstNote._id, title: firstNote.title }],
    durationMinutes: 10,
    questions: [{
      id: "enumeration-question",
      type: "Enumeration",
      prompt: "Name the three main parts of a cell.",
      answerItems: ["Nucleus", "Cytoplasm", "Cell membrane"],
      answer: "Nucleus | Cytoplasm | Cell membrane",
      explanation: "",
    }],
  });
  const attemptBody = {
    submissionId: "enumeration-attempt-1",
    answers: { "enumeration-question": JSON.stringify(["Cell membrane", "Nucleus", "Cytoplasm"]) },
    timeSpentSeconds: 245,
    timezone: "UTC",
  };
  const saved = await request(`/api/study-materials/${exam.id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(attemptBody),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempts[0].score, 100);
  assert.equal(saved.body.attempts[0].timeSpentSeconds, 245);

  const overTime = await request(`/api/study-materials/${exam.id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({ ...attemptBody, submissionId: "enumeration-attempt-over-time", timeSpentSeconds: 601 }),
  });
  assert.equal(overTime.status, 400);
});

test("rejects mock exam attempts until every question has an answer", async () => {
  const exam = await StudyMaterial.create({
    user: firstUser._id,
    type: "mock-exams",
    title: "Complete answers exam",
    sourceNotebook: notebook._id,
    sourceNotes: [{ note: firstNote._id, title: firstNote.title }],
    durationMinutes: 10,
    questions: [
      {
        id: "question-one",
        type: "Identification",
        prompt: "What is a cell?",
        answer: "The basic unit of life.",
      },
      {
        id: "question-two",
        type: "Multiple Choice",
        prompt: "Which term is supported by the note?",
        options: ["Cell", "Tissue", "Organ", "System"],
        answer: "Cell",
      },
    ],
  });
  const submission = {
    submissionId: "incomplete-exam-attempt",
    answers: { "question-one": "The basic unit of life." },
  };
  const missingAnswer = await request(`/api/study-materials/${exam.id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(submission),
  });
  assert.equal(missingAnswer.status, 400);
  assert.equal(missingAnswer.body.error, "Answer every question before submitting the exam.");

  const blankAnswer = await request(`/api/study-materials/${exam.id}/attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      ...submission,
      submissionId: "blank-exam-attempt",
      answers: { ...submission.answers, "question-two": "  " },
    }),
  });
  assert.equal(blankAnswer.status, 400);
  assert.equal(blankAnswer.body.error, "Answer every question before submitting the exam.");
  assert.equal(await StudyProgress.countDocuments({ material: exam._id }), 0);
});

test("generates flashcards and allows only the creator to rename or delete", async () => {
  AIStudyTools.generateStudyMaterial = async () => ({
    cards: [{ question: "What are cells?", answer: "The basic units of life." }],
  });
  const created = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "flashcards",
      title: "Cell cards",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
    }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.material.cards[0].answer, "The basic units of life.");

  const materialId = created.body.material.id;
  assert.equal(
    (await request(`/api/study-materials/${materialId}`, secondToken, {
      method: "PATCH",
      body: JSON.stringify({ title: "Stolen" }),
    })).status,
    404
  );
  assert.equal(
    (await request(`/api/study-materials/${materialId}`, secondToken, {
      method: "DELETE",
    })).status,
    404
  );
  const renamed = await request(`/api/study-materials/${materialId}`, firstToken, {
    method: "PATCH",
    body: JSON.stringify({ title: "Updated cards" }),
  });
  assert.equal(renamed.body.material.title, "Updated cards");
  assert.equal(
    (await request(`/api/study-materials/${materialId}`, firstToken, {
      method: "DELETE",
    })).status,
    200
  );
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("rejects notes from another notebook and does not call AI", async () => {
  const otherNotebook = await Notebook.create({
    user: firstUser._id,
    name: "Chemistry",
  });
  const otherNote = await Note.create({
    user: firstUser._id,
    notebook: otherNotebook._id,
    title: "Atoms",
    content: "Atoms contain protons and neutrons.",
  });
  let called = false;
  AIStudyTools.generateStudyMaterial = async () => {
    called = true;
    return { cards: [{ question: "Q", answer: "A" }] };
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "flashcards",
      title: "Invalid source",
      notebookId: String(notebook._id),
      noteIds: [String(otherNote._id)],
    }),
  });
  assert.equal(response.status, 404);
  assert.equal(called, false);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("does not save generated material when AI output fails validation", async () => {
  AIStudyTools.generateStudyMaterial = async () => ({
    questions: examQuestions(1),
  });
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "Incomplete exam",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 2,
    }),
  });
  assert.equal(response.status, 400);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("rejects configured mock exam question types so AI selects from the notes", async () => {
  let generationCalled = false;
  AIStudyTools.generateStudyMaterial = async () => {
    generationCalled = true;
    return { questions: examQuestions(1) };
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "Configured format exam",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 1,
      questionTypes: ["Enumeration"],
    }),
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Question formats are selected by AI from the selected notes.");
  assert.equal(generationCalled, false);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("stores Recall Rush attempts with server-graded answers and owner-scoped history", async () => {
  const deck = await StudyMaterial.create({
    user: firstUser._id,
    type: "flashcards",
    title: "Cell cards",
    sourceNotebook: notebook._id,
    sourceNotes: [{ note: firstNote._id, title: firstNote.title }],
    cards: [
      { question: "What are cells?", answer: "The basic units of life." },
      { question: "What is DNA?", answer: "Genetic material." },
    ],
  });
  const attemptBody = {
    sessionId: "recall-test-1",
    questionIndices: [1, 0],
    answers: [
      { cardIndex: 1, answer: "DNA" },
      { cardIndex: 0, answer: "cells analysis" },
    ],
    timeUsedSeconds: 34,
    remainingLives: 10,
    status: "completed",
  };
  for (const answer of attemptBody.answers) {
    const graded = await request(`/api/study-materials/${deck.id}/recall-rush-answer`, firstToken, {
      method: "POST",
      body: JSON.stringify({
        sessionId: attemptBody.sessionId,
        questionIndices: attemptBody.questionIndices,
        ...answer,
      }),
    });
    assert.equal(graded.status, 200);
  }
  const saved = await request(`/api/study-materials/${deck.id}/recall-rush-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(attemptBody),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempt.score, 2);
  assert.equal(saved.body.attempt.correctCount, 2);
  assert.equal(saved.body.attempt.incorrectCount, 0);
  assert.equal(saved.body.attempt.accuracy, 100);
  assert.equal(saved.body.attempt.answers[1].correctAnswer, "cells");
  assert.equal(saved.body.attempt.notebookId, String(notebook._id));
  const savedRecallProgress = await StudyProgress.findOne({ user: firstUser._id, material: deck._id }).lean();
  assert.equal(String(savedRecallProgress.recallRushAttempts[0].notebookId), String(notebook._id));

  const perDeck = await request(`/api/study-materials/${deck.id}/recall-rush-attempts`, firstToken);
  const ownerHistory = await request("/api/study-materials/recall-rush/history", firstToken);
  const otherHistory = await request("/api/study-materials/recall-rush/history", secondToken);
  assert.equal(perDeck.body.attempts.length, 1);
  assert.equal(ownerHistory.body.attempts[0].materialTitle, "Cell cards");
  assert.equal(otherHistory.body.attempts.length, 0);

  const tampered = await request(`/api/study-materials/${deck.id}/recall-rush-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      ...attemptBody,
      sessionId: "recall-test-tampered",
      answers: [{ cardIndex: 0, answer: "The basic unit of life." }],
      score: 100,
    }),
  });
  assert.equal(tampered.status, 400);

  const unfinishedBody = {
    sessionId: "recall-test-abandoned",
    questionIndices: [1, 0],
    answers: [{ cardIndex: 1, answer: "DNA" }],
    timeUsedSeconds: 14,
    remainingLives: 10,
    status: "abandoned",
  };
  const unfinishedGrade = await request(`/api/study-materials/${deck.id}/recall-rush-answer`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: unfinishedBody.sessionId,
      questionIndices: unfinishedBody.questionIndices,
      ...unfinishedBody.answers[0],
    }),
  });
  assert.equal(unfinishedGrade.status, 200);
  const unfinished = await request(`/api/study-materials/${deck.id}/recall-rush-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(unfinishedBody),
  });
  assert.equal(unfinished.status, 201);
  assert.equal(unfinished.body.attempt.status, "abandoned");
  assert.equal(unfinished.body.attempt.answers.length, 1);
  const historyAfterUnfinished = await request("/api/study-materials/recall-rush/history", firstToken);
  assert.equal(historyAfterUnfinished.body.attempts.some((attempt) => attempt.sessionId === unfinishedBody.sessionId), true);
});

test("stores completed Matching Type attempts in owner-scoped deck and global history", async () => {
  const deck = await StudyMaterial.create({
    user: firstUser._id,
    type: "flashcards",
    title: "Cell cards",
    sourceNotebook: notebook._id,
    sourceNotes: [{ note: firstNote._id, title: firstNote.title }],
    cards: [
      { question: "What are cells?", answer: "The basic units of life." },
      { question: "What is DNA?", answer: "Genetic material." },
    ],
  });
  const attemptBody = {
    attemptId: "matching-test-1",
    elapsedSeconds: 42,
    attempts: 3,
    pairs: [
      { cardIndex: 0, term: "cells", definition: "The basic units of life." },
      { cardIndex: 1, term: "DNA", definition: "Genetic material." },
    ],
  };
  const saved = await request(`/api/study-materials/${deck.id}/matching-type-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(attemptBody),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempt.totalPairs, 2);
  assert.equal(saved.body.attempt.accuracy, 67);
  assert.equal(saved.body.attempt.attempts, 3);
  assert.equal(saved.body.attempt.notebookId, String(notebook._id));
  const savedMatchingProgress = await StudyProgress.findOne({ user: firstUser._id, material: deck._id }).lean();
  assert.equal(String(savedMatchingProgress.matchingAttempts[0].notebookId), String(notebook._id));

  const repeated = await request(`/api/study-materials/${deck.id}/matching-type-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify(attemptBody),
  });
  const globalHistory = await request("/api/study-materials/matching-type/history", firstToken);
  const deckHistory = await request(`/api/study-materials/matching-type/history?materialId=${deck.id}`, firstToken);
  const otherHistory = await request("/api/study-materials/matching-type/history", secondToken);
  assert.equal(repeated.body.attempt.attemptId, "matching-test-1");
  assert.equal(globalHistory.body.attempts.length, 1);
  assert.equal(globalHistory.body.attempts[0].notebookTitle, "Biology");
  assert.equal(deckHistory.body.attempts.length, 1);
  assert.equal(otherHistory.body.attempts.length, 0);

  const invalidAttempt = await request(`/api/study-materials/${deck.id}/matching-type-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({ ...attemptBody, attemptId: "matching-invalid", attempts: 1 }),
  });
  assert.equal(invalidAttempt.status, 400);
});

test("stores notebook Matching Type attempts and scopes history to the notebook owner", async () => {
  const secondNotebook = await Notebook.create({
    user: firstUser._id,
    name: "Chemistry",
  });
  const attemptBody = {
    attemptId: "notebook-matching-1",
    noteId: String(firstNote._id),
    elapsedSeconds: 54,
    attempts: 4,
    pairs: [
      { cardIndex: 0, term: "Cell", definition: "Basic unit of life." },
      { cardIndex: 1, term: "DNA", definition: "Genetic material." },
    ],
  };
  const saved = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/attempts`,
    firstToken,
    { method: "POST", body: JSON.stringify(attemptBody) }
  );
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempt.notebookTitle, "Biology");
  assert.equal(saved.body.attempt.noteId, String(firstNote._id));
  assert.equal(saved.body.attempt.noteTitle, firstNote.title);
  assert.equal(saved.body.attempt.accuracy, 50);
  assert.equal(saved.body.attempt.notebookId, String(notebook._id));
  const notebookProgress = await NotebookMatchingProgress.findOne({ user: firstUser._id, notebook: notebook._id }).lean();
  assert.equal(notebookProgress.attempts[0].notebookId, String(notebook._id));

  const globalHistory = await request("/api/study-materials/matching-type/history", firstToken);
  const notebookHistory = await request(
    `/api/study-materials/matching-type/history?notebookId=${notebook.id}`,
    firstToken
  );
  const emptyNotebookHistory = await request(
    `/api/study-materials/matching-type/history?notebookId=${secondNotebook.id}`,
    firstToken
  );
  const otherUserHistory = await request("/api/study-materials/matching-type/history", secondToken);
  assert.equal(globalHistory.body.attempts.length, 1);
  assert.equal(notebookHistory.body.attempts.length, 1);
  assert.equal(emptyNotebookHistory.body.attempts.length, 0);
  assert.equal(otherUserHistory.body.attempts.length, 0);

  const duplicate = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/attempts`,
    firstToken,
    { method: "POST", body: JSON.stringify(attemptBody) }
  );
  assert.equal(duplicate.body.attempt.attemptId, attemptBody.attemptId);
  assert.equal((await request("/api/study-materials/matching-type/history", firstToken)).body.attempts.length, 1);
});

test("caches notebook Matching Type batches until their source note changes", async () => {
  const longNote = await Note.create({
    user: firstUser._id,
    notebook: notebook._id,
    title: "Long network note",
    content: `<p>${"Network content. ".repeat(400)}</p>`,
  });
  const generatedBatches = [];
  AIStudyTools.generateGlossaryBatch = async ({ batchIndex }) => {
    generatedBatches.push(batchIndex);
    return {
      entries: [{ term: `Network term ${batchIndex + 1}`, definition: `Definition ${batchIndex + 1}` }],
      sourceTruncated: false,
    };
  };
  const manifest = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/manifest`,
    firstToken
  );
  assert.equal(manifest.status, 200);
  const manifestedNote = manifest.body.notes.find((note) => note.id === String(longNote._id));
  assert.equal(manifestedNote.batchCount, 2);

  const generated = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/notes/${longNote.id}/batches/1`,
    firstToken,
    { method: "POST", body: "{}" }
  );
  assert.equal(generated.status, 200);
  assert.equal(generated.body.batch.entries[0].term, "Network term 2");
  assert.deepEqual(generatedBatches, [1]);

  const cached = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/notes/${longNote.id}/batches/1`,
    firstToken,
    { method: "POST", body: "{}" }
  );
  assert.equal(cached.status, 200);
  assert.equal(cached.body.batch.entries[0].term, "Network term 2");
  assert.deepEqual(generatedBatches, [1]);

  await Note.updateOne(
    { _id: longNote._id },
    {
      $set: {
        content: `<p>${"Updated network content. ".repeat(400)}</p>`,
        updatedAt: new Date(longNote.updatedAt.getTime() + 60_000),
      },
    },
    { timestamps: false }
  );
  const regenerated = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/notes/${longNote.id}/batches/1`,
    firstToken,
    { method: "POST", body: "{}" }
  );
  assert.equal(regenerated.status, 200);
  assert.deepEqual(generatedBatches, [1, 1]);

  const addedNote = await Note.create({
    user: firstUser._id,
    notebook: notebook._id,
    title: "New matching concepts",
    content: "<p>New source content.</p>",
  });
  const addedBatch = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/notes/${addedNote.id}/batches/0`,
    firstToken,
    { method: "POST", body: "{}" }
  );
  assert.equal(addedBatch.status, 200);
  assert.deepEqual(generatedBatches, [1, 1, 0]);

  const otherUserBatch = await request(
    `/api/study-materials/matching-type/notebooks/${notebook.id}/notes/${longNote.id}/batches/0`,
    secondToken,
    { method: "POST", body: "{}" }
  );
  assert.equal(otherUserBatch.status, 404);
  assert.deepEqual(generatedBatches, [1, 1, 0]);
});

test("uses conceptual AI grading and saves the server's grade with the attempt", async () => {
  const deck = await StudyMaterial.create({
    user: firstUser._id,
    type: "flashcards",
    title: "Network concepts",
    sourceNotebook: notebook._id,
    sourceNotes: [{ note: firstNote._id, title: firstNote.title }],
    cards: [{
      question: "What is Bus Topology?",
      answer: "All devices connect to one main communication cable called the backbone.",
    }],
  });
  let evaluationInput;
  AIStudyTools.evaluateRecallAnswer = async (input) => {
    evaluationInput = input;
    return input.submittedAnswer === "A shared backbone network";
  };
  const graded = await request(`/api/study-materials/${deck.id}/recall-rush-answer`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: "conceptual-recall-1",
      questionIndices: [0],
      cardIndex: 0,
      answer: "A shared backbone network",
    }),
  });
  assert.equal(graded.status, 200);
  assert.equal(graded.body.answer.isCorrect, true);
  assert.equal(evaluationInput.expectedAnswer, "Bus Topology");

  const saved = await request(`/api/study-materials/${deck.id}/recall-rush-attempts`, firstToken, {
    method: "POST",
    body: JSON.stringify({
      sessionId: "conceptual-recall-1",
      questionIndices: [0],
      answers: [{ cardIndex: 0, answer: "A shared backbone network" }],
      timeUsedSeconds: 8,
      remainingLives: 10,
      status: "completed",
    }),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.body.attempt.score, 1);
  assert.equal(saved.body.attempt.answers[0].isCorrect, true);
});

test("returns a retry-friendly message when GroqCloud is overloaded", async () => {
  AIStudyTools.generateStudyMaterial = async () => {
    const error = new Error(
      "Groq API returned HTTP 503: This model is currently experiencing high demand."
    );
    error.statusCode = 503;
    error.code = "AI_CAPACITY";
    throw error;
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "mock-exams",
      title: "Retry test",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
      totalQuestions: 2,
    }),
  });
  assert.equal(response.status, 503);
  assert.match(response.body.error, /temporarily busy/);
  assert.doesNotMatch(response.body.error, /Groq API returned HTTP 503/);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("returns the AI rate-limit cooldown for study-material generation", async () => {
  AIStudyTools.generateStudyMaterial = async () => {
    const error = new Error("The AI service is temporarily rate-limited. Please try again in about 32 seconds.");
    error.statusCode = 503;
    error.code = "AI_RATE_LIMIT";
    error.retryAfterSeconds = 32;
    throw error;
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "flashcards",
      title: "Retry test",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
    }),
  });
  assert.equal(response.status, 429);
  assert.equal(response.retryAfter, "32");
  assert.equal(response.body.retryAfterSeconds, 32);
  assert.match(response.body.error, /try again in about 32 seconds/i);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});

test("returns an actionable message when the AI provider rejects a study-material request", async () => {
  AIStudyTools.generateStudyMaterial = async () => {
    const error = new Error("Groq API returned HTTP 400: Invalid response_format.");
    error.statusCode = 502;
    error.code = "AI_INVALID_REQUEST";
    throw error;
  };
  const response = await request("/api/study-materials/generate", firstToken, {
    method: "POST",
    body: JSON.stringify({
      type: "flashcards",
      title: "Cell cards",
      notebookId: String(notebook._id),
      noteIds: [String(firstNote._id)],
    }),
  });
  assert.equal(response.status, 502);
  assert.match(response.body.error, /provider rejected this generation request/);
  assert.doesNotMatch(response.body.error, /Groq API|Invalid response_format/);
  assert.equal(await StudyMaterial.countDocuments({}), 0);
});
