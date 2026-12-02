const crypto = require("node:crypto");
const mongoose = require("mongoose");
const AIStudyTools = require("../services/AIStudyTools");
const Note = require("../models/Note");
const Notebook = require("../models/Notebook");
const RecallRushProgress = require("../models/RecallRushProgress");

const ATTEMPT_STATUSES = new Set(["completed", "out-of-lives"]);
const QUESTION_BANK_PROMPT_VERSION = "teacher-recall-v3";
const questionBankGenerations = new Map();

function validationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isObjectBody(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function handleError(res, error, action) {
  if (error.code === "AI_RATE_LIMIT") {
    if (Number.isInteger(error.retryAfterSeconds)) {
      res.set("Retry-After", String(error.retryAfterSeconds));
    }
    return res.status(429).json({ error: error.message });
  }
  if ([400, 404, 409, 413, 429, 502, 503].includes(error.statusCode)) {
    if (error.statusCode === 429 && Number.isInteger(error.retryAfterSeconds)) {
      res.set("Retry-After", String(error.retryAfterSeconds));
    }
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ error: error.message });
  }
  console.error(`${action} failed:`, error.message);
  return res.status(500).json({ error: `Could not ${action}.` });
}

async function getOwnedNote(noteId, userId) {
  if (!mongoose.isValidObjectId(noteId)) {
    throw validationError("Note ID is invalid.");
  }
  const note = await Note.findOne({ _id: noteId, user: userId }).lean();
  if (!note) throw validationError("Note not found.", 404);
  const notebook = await Notebook.findOne({ _id: note.notebook, user: userId }).select("_id name").lean();
  if (!notebook) throw validationError("Note not found.", 404);
  return { note, notebook };
}

function noteSummary(note, notebook) {
  const plainText = String(note.content || "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .trim();
  return {
    id: String(note._id),
    notebookId: String(note.notebook),
    title: note.title,
    notebookTitle: notebook?.name || "",
    updatedAt: note.updatedAt,
    hasContent: Boolean(plainText),
  };
}

function decorateAttempt(attempt, note) {
  return {
    ...attempt,
    noteId: String(note._id),
    noteTitle: note.title,
  };
}

async function attemptsForNote(userId, noteId) {
  const progress = await RecallRushProgress.findOne({ user: userId, note: noteId }).lean();
  return progress?.attempts || [];
}

async function listNotes(req, res) {
  try {
    const notes = await Note.find({ user: req.user._id })
      .select("_id title content notebook updatedAt")
      .sort({ updatedAt: -1 })
      .lean();
    const notebookIds = [...new Set(notes.map((note) => String(note.notebook)))];
    const notebooks = await Notebook.find({ _id: { $in: notebookIds }, user: req.user._id })
      .select("_id name")
      .lean();
    const notebooksById = new Map(notebooks.map((notebook) => [String(notebook._id), notebook]));
    const ownedNotes = notes.filter((note) => notebooksById.has(String(note.notebook)));
    const history = await historyForNotes(req.user._id, ownedNotes);
    return res.json({
      notes: ownedNotes.map((note) => noteSummary(note, notebooksById.get(String(note.notebook)))),
      attempts: history,
    });
  } catch (error) {
    return handleError(res, error, "load Recall Rush notes");
  }
}

async function historyForNotes(userId, notes) {
  if (!notes.length) return [];
  const noteIds = notes.map((note) => note._id);
  const progressRecords = await RecallRushProgress.find({ user: userId, note: { $in: noteIds } })
    .select("note attempts")
    .lean();
  const notesById = new Map(notes.map((note) => [String(note._id), note]));
  return progressRecords
    .flatMap((record) => {
      const note = notesById.get(String(record.note));
      return note ? (record.attempts || []).map((attempt) => decorateAttempt(attempt, note)) : [];
    })
    .sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
}

async function readHistory(req, res) {
  try {
    const records = await RecallRushProgress.find({ user: req.user._id })
      .select("note attempts")
      .lean();
    const noteIds = [...new Set(records.map((record) => String(record.note)))];
    const notes = await Note.find({ _id: { $in: noteIds }, user: req.user._id })
      .select("_id title")
      .lean();
    const notesById = new Map(notes.map((note) => [String(note._id), note]));
    const attempts = records.flatMap((record) => {
      const note = notesById.get(String(record.note));
      return note ? (record.attempts || []).map((attempt) => decorateAttempt(attempt, note)) : [];
    }).sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
    return res.json({ attempts });
  } catch (error) {
    return handleError(res, error, "load Recall Rush history");
  }
}

async function readNote(req, res) {
  try {
    const { note, notebook } = await getOwnedNote(req.params.noteId, req.user._id);
    const attempts = await attemptsForNote(req.user._id, note._id);
    return res.json({
      note: { ...noteSummary(note, notebook), content: note.content },
      attempts: attempts.map((attempt) => decorateAttempt(attempt, note)),
    });
  } catch (error) {
    return handleError(res, error, "load Recall Rush note");
  }
}

async function ensureProgress(userId, noteId) {
  const filter = { user: userId, note: noteId };
  try {
    await RecallRushProgress.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return filter;
}

function getQuestionBankHash(note) {
  return crypto
    .createHash("sha256")
    .update(QUESTION_BANK_PROMPT_VERSION)
    .update("\0")
    .update(String(note.title || ""))
    .update("\0")
    .update(String(note.content || ""))
    .digest("hex");
}

function getReusableQuestionBank(progress, note) {
  const noteUpdatedAt = new Date(note.updatedAt).getTime();
  const candidates = [
    ...(progress?.sessions || []).map((session) => ({
      questions: session.questions,
      generatedAt: new Date(session.startedAt).getTime(),
      version: session.questionBankVersion,
    })),
    ...(progress?.attempts || []).map((attempt) => ({
      questions: attempt.questions,
      generatedAt: new Date(attempt.completedAt).getTime(),
      version: attempt.questionBankVersion,
    })),
  ].filter((candidate) =>
    Array.isArray(candidate.questions) &&
    AIStudyTools.isRecallQuestionBankCompatible(candidate.questions) &&
    candidate.version === QUESTION_BANK_PROMPT_VERSION &&
    Number.isFinite(candidate.generatedAt) &&
    candidate.generatedAt >= noteUpdatedAt
  );
  candidates.sort((first, second) => second.generatedAt - first.generatedAt);
  return candidates[0]?.questions || null;
}

async function getQuestionBank({ filter, note, progress, userId }) {
  const hash = getQuestionBankHash(note);
  if (
    progress?.questionBankVersion === QUESTION_BANK_PROMPT_VERSION &&
    progress?.questionBankHash === hash &&
    AIStudyTools.isRecallQuestionBankCompatible(progress.questionBank)
  ) {
    return progress.questionBank;
  }

  const reusableQuestions = getReusableQuestionBank(progress, note);
  if (reusableQuestions) {
    await RecallRushProgress.updateOne(filter, {
      $set: {
        questionBank: reusableQuestions,
        questionBankHash: hash,
        questionBankVersion: QUESTION_BANK_PROMPT_VERSION,
      },
    });
    return reusableQuestions;
  }

  const generationKey = `${userId}:${note._id}:${hash}`;
  let generation = questionBankGenerations.get(generationKey);
  if (!generation) {
    generation = AIStudyTools.generateRecallQuestions({
      title: note.title,
      content: note.content,
    }).then(async (questions) => {
      if (!Array.isArray(questions) || !questions.length) {
        throw validationError("This note does not contain enough supported material for a Recall Rush challenge.", 400);
      }
      if (!AIStudyTools.isRecallQuestionBankCompatible(questions)) {
        throw validationError("Recall Rush questions must use supported question types.", 502);
      }
      await RecallRushProgress.updateOne(filter, {
        $set: {
          questionBank: questions,
          questionBankHash: hash,
          questionBankVersion: QUESTION_BANK_PROMPT_VERSION,
        },
      });
      return questions;
    });
    questionBankGenerations.set(generationKey, generation);
  }

  try {
    return await generation;
  } finally {
    if (questionBankGenerations.get(generationKey) === generation) {
      questionBankGenerations.delete(generationKey);
    }
  }
}

function shuffleIndices(length) {
  const indices = Array.from({ length }, (_, index) => index);
  for (let index = indices.length - 1; index > 0; index -= 1) {
    const other = crypto.randomInt(index + 1);
    [indices[index], indices[other]] = [indices[other], indices[index]];
  }
  return indices;
}

async function createSession(req, res) {
  try {
    const { note } = await getOwnedNote(req.params.noteId, req.user._id);
    const body = req.body || {};
    if (
      !isObjectBody(body) ||
      Object.keys(body).some((key) => key !== "retrySessionId") ||
      (body.retrySessionId !== undefined &&
        (typeof body.retrySessionId !== "string" || !/^[\w-]{1,100}$/.test(body.retrySessionId)))
    ) {
      throw validationError("Recall Rush session request is invalid.");
    }

    const filter = await ensureProgress(req.user._id, note._id);
    const progress = await RecallRushProgress.findOne(filter).lean();
    let questions;
    let questionBankVersion = QUESTION_BANK_PROMPT_VERSION;
    if (body.retrySessionId) {
      const previousAttempt = progress?.attempts?.find((attempt) => attempt.sessionId === body.retrySessionId);
      const previousSession = progress?.sessions?.find((session) => session.sessionId === body.retrySessionId);
      const previous = previousAttempt || previousSession;
      if (!previous) throw validationError("The Recall Rush attempt to retry was not found.", 404);
      questionBankVersion = previous.questionBankVersion || "legacy";
      const missedQuestions = (previous.answers || [])
        .filter((answer) => !answer.isCorrect)
        .map((answer) => previous.questions?.[answer.questionIndex])
        .filter(Boolean);
      if (!missedQuestions.length) throw validationError("There are no missed questions to retry.");
      questions = missedQuestions;
    } else {
      questions = await getQuestionBank({
        filter,
        note,
        progress,
        userId: req.user._id,
      });
    }

    if (!Array.isArray(questions) || !questions.length) {
      throw validationError("This note does not contain enough supported material for a Recall Rush challenge.", 400);
    }
    const session = {
      sessionId: crypto.randomUUID(),
      noteId: String(note._id),
      noteTitle: note.title,
      questionBankVersion,
      questions,
      questionIndices: shuffleIndices(questions.length),
      startedAt: Date.now(),
      answers: [],
    };
    const savedProgress = await RecallRushProgress.findOneAndUpdate(
      filter,
      { $push: { sessions: session } },
      { returnDocument: "after" }
    );
    if (!savedProgress) throw new Error("Recall Rush session could not be stored.");
    return res.status(201).json({
      session: {
        ...session,
        currentIndex: 0,
        lives: 10,
        responses: [],
        status: "",
      },
    });
  } catch (error) {
    return handleError(res, error, "create Recall Rush session");
  }
}

async function discardSession(req, res) {
  try {
    const { note } = await getOwnedNote(req.params.noteId, req.user._id);
    const { sessionId } = req.params;
    if (!/^[\w-]{1,100}$/.test(sessionId)) {
      throw validationError("Recall Rush session ID is invalid.");
    }
    const filter = { user: req.user._id, note: note._id };
    const progress = await RecallRushProgress.findOne(filter).lean();
    const session = progress?.sessions?.find((item) => item.sessionId === sessionId);
    if (progress?.attempts?.some((attempt) => attempt.sessionId === sessionId)) {
      throw validationError("A saved Recall Rush attempt cannot be discarded.", 409);
    }
    if (session) {
      await RecallRushProgress.updateOne(filter, { $pull: { sessions: { sessionId } } });
    }
    return res.status(204).end();
  } catch (error) {
    return handleError(res, error, "discard Recall Rush session");
  }
}

function isRecallAnswerCorrect(submitted, expected) {
  const normalize = (value) => String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?]+$/, "")
    .toLocaleLowerCase();
  const answer = normalize(submitted);
  const correctAnswer = normalize(expected);
  return answer === correctAnswer || answer.replace(/\s+analysis$/, "") === correctAnswer;
}

async function gradeAnswer(req, res) {
  try {
    const { note } = await getOwnedNote(req.params.noteId, req.user._id);
    const { sessionId } = req.params;
    const body = req.body;
    if (
      !/^[\w-]{1,100}$/.test(sessionId) ||
      !isObjectBody(body) ||
      Object.keys(body).some((key) => !["questionIndex", "answer"].includes(key)) ||
      !Number.isInteger(body.questionIndex) ||
      typeof body.answer !== "string" ||
      body.answer.length > 5000
    ) {
      throw validationError("Recall Rush answer is invalid.");
    }

    const filter = { user: req.user._id, note: note._id };
    const progress = await RecallRushProgress.findOne(filter).lean();
    const session = progress?.sessions?.find((item) => item.sessionId === sessionId);
    if (!session) {
      const saved = progress?.attempts?.find((attempt) => attempt.sessionId === sessionId);
      if (saved) throw validationError("This Recall Rush attempt has already ended.", 409);
      throw validationError("Recall Rush session was not found.", 404);
    }
    const questionIndex = body.questionIndex;
    if (!session.questionIndices.includes(questionIndex) || !session.questions[questionIndex]) {
      throw validationError("Recall Rush question index is invalid.");
    }
    const submittedAnswer = body.answer.trim();
    const previousAnswer = session.answers.find((answer) => answer.questionIndex === questionIndex);
    if (previousAnswer) {
      if (previousAnswer.submittedAnswer === submittedAnswer) {
        return res.json({ answer: previousAnswer });
      }
      throw validationError("This Recall Rush question has already been answered.", 409);
    }

    const question = session.questions[questionIndex];
    const isCorrect = submittedAnswer
      ? isRecallAnswerCorrect(submittedAnswer, question.answer) ||
        await AIStudyTools.evaluateRecallAnswer({
          prompt: question.prompt,
          expectedAnswer: question.answer,
          explanation: question.explanation,
          submittedAnswer,
        })
      : false;
    const gradedAnswer = {
      questionIndex,
      question: question.prompt,
      questionType: question.type,
      submittedAnswer,
      correctAnswer: question.answer,
      explanation: question.explanation,
      isCorrect,
    };
    const saved = await RecallRushProgress.updateOne(
      {
        ...filter,
        sessions: {
          $elemMatch: {
            sessionId,
            "answers.questionIndex": { $ne: questionIndex },
          },
        },
      },
      { $push: { "sessions.$.answers": gradedAnswer } }
    );
    if (!saved.modifiedCount) {
      const refreshed = await RecallRushProgress.findOne(filter).lean();
      const duplicate = refreshed?.sessions?.find((item) => item.sessionId === sessionId)
        ?.answers?.find((answer) => answer.questionIndex === questionIndex);
      if (duplicate?.submittedAnswer === submittedAnswer) return res.json({ answer: duplicate });
      throw validationError("Recall Rush answer could not be saved.", 409);
    }
    return res.json({ answer: gradedAnswer });
  } catch (error) {
    return handleError(res, error, "grade Recall Rush answer");
  }
}

async function saveAttempt(req, res) {
  try {
    const { note } = await getOwnedNote(req.params.noteId, req.user._id);
    const body = req.body;
    if (
      !isObjectBody(body) ||
      Object.keys(body).some((key) => !["sessionId", "questionIndices", "timeUsedSeconds", "remainingLives", "status"].includes(key)) ||
      typeof body.sessionId !== "string" ||
      !/^[\w-]{1,100}$/.test(body.sessionId) ||
      !Array.isArray(body.questionIndices) ||
      !Number.isInteger(body.timeUsedSeconds) ||
      body.timeUsedSeconds < 0 ||
      !Number.isInteger(body.remainingLives) ||
      body.remainingLives < 0 ||
      body.remainingLives > 10 ||
      !ATTEMPT_STATUSES.has(body.status)
    ) {
      throw validationError("Recall Rush attempt is invalid.");
    }
    const filter = { user: req.user._id, note: note._id };
    const progress = await RecallRushProgress.findOne(filter).lean();
    const existing = progress?.attempts?.find((attempt) => attempt.sessionId === body.sessionId);
    if (existing) return res.status(201).json({ attempt: decorateAttempt(existing, note) });
    const session = progress?.sessions?.find((item) => item.sessionId === body.sessionId);
    if (!session) throw validationError("Recall Rush session was not found.", 404);
    if (
      JSON.stringify(body.questionIndices) !== JSON.stringify(session.questionIndices) ||
      body.timeUsedSeconds > session.questionIndices.length * 60 ||
      body.questionIndices.length !== session.questions.length
    ) {
      throw validationError("Recall Rush attempt does not match its saved session.");
    }

    const answers = session.answers || [];
    const correctCount = answers.filter((answer) => answer.isCorrect).length;
    const incorrectCount = answers.length - correctCount;
    if (
      body.remainingLives !== Math.max(0, 10 - incorrectCount) ||
      (body.status === "completed" && answers.length !== session.questionIndices.length) ||
      (body.status === "out-of-lives" && body.remainingLives !== 0)
    ) {
      throw validationError("Recall Rush result does not match the saved answers.");
    }
    const attempt = {
      sessionId: session.sessionId,
      noteId: String(note._id),
      noteTitle: note.title,
      notebookId: String(note.notebook),
      questionBankVersion: session.questionBankVersion,
      questions: session.questions,
      questionIndices: session.questionIndices,
      completedAt: new Date(),
      score: correctCount,
      correctCount,
      incorrectCount,
      totalQuestions: session.questions.length,
      accuracy: answers.length ? Math.round((correctCount / answers.length) * 100) : 0,
      timeUsedSeconds: body.timeUsedSeconds,
      remainingLives: body.remainingLives,
      status: body.status,
      timedOut: body.status === "time-up",
      answers,
    };
    const updated = await RecallRushProgress.findOneAndUpdate(
      { ...filter, "attempts.sessionId": { $ne: attempt.sessionId } },
      {
        $push: { attempts: attempt },
        $pull: { sessions: { sessionId: attempt.sessionId } },
      },
      { returnDocument: "after" }
    ).lean();
    const savedAttempt = updated?.attempts?.find((item) => item.sessionId === attempt.sessionId)
      || (await RecallRushProgress.findOne(filter).lean())?.attempts?.find((item) => item.sessionId === attempt.sessionId);
    if (!savedAttempt) throw new Error("Recall Rush attempt could not be stored.");
    return res.status(201).json({ attempt: decorateAttempt(savedAttempt, note) });
  } catch (error) {
    return handleError(res, error, "save Recall Rush attempt");
  }
}

module.exports = {
  listNotes,
  readHistory,
  readNote,
  createSession,
  discardSession,
  gradeAnswer,
  saveAttempt,
};
