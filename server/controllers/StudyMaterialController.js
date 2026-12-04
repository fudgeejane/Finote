const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const Notebook = require("../models/Notebook");
const Note = require("../models/Note");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const NotebookMatchingBatch = require("../models/NotebookMatchingBatch");
const AIStudyTools = require("../services/AIStudyTools");
const uniqueName = require("../utils/uniqueName");
const { gradeAutoGradableQuestions, isAutoGradableQuestion } = require("../utils/mockExamScoring");
const { recordLearningActivity, validZone } = require("../utils/recordLearningActivity");

const MAX_TITLE_LENGTH = 100;
const MAX_NOTE_IDS = 25;
const MAX_QUESTIONS = 100;
const MAX_CARDS = 100;
const QUESTION_TYPES = [
  "Multiple Choice",
  "True or False",
  "Identification",
  "Enumeration",
  "Problem Solving",
  "Short Answer",
  "Essay",
  "Fill in the Blanks",
];
function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function readTitle(value) {
  if (typeof value !== "string") {
    throw validationError("Study material name must be a text value.");
  }
  const title = value.trim();
  if (!title || title.length > MAX_TITLE_LENGTH) {
    throw validationError(
      `Study material name must be between 1 and ${MAX_TITLE_LENGTH} characters.`
    );
  }
  return title;
}

function validateInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw validationError("Study material data must be an object.");
  }
  if (!["mock-exams", "flashcards"].includes(body.type)) {
    throw validationError("Study material type is invalid.");
  }
  if (
    typeof body.notebookId !== "string" ||
    !mongoose.isValidObjectId(body.notebookId)
  ) {
    throw validationError("Notebook ID is invalid.");
  }
  if (
    !Array.isArray(body.noteIds) ||
    body.noteIds.length < 1 ||
    body.noteIds.length > MAX_NOTE_IDS ||
    body.noteIds.some(
      (id) => typeof id !== "string" || !mongoose.isValidObjectId(id)
    )
  ) {
    throw validationError(`Select between 1 and ${MAX_NOTE_IDS} valid notes.`);
  }
  const noteIds = [...new Set(body.noteIds.map(String))];
  if (noteIds.length !== body.noteIds.length) {
    throw validationError("Selected notes must be unique.");
  }
  if (
    body.type === "mock-exams" &&
    (!Number.isInteger(body.totalQuestions) ||
      body.totalQuestions < 1 ||
      body.totalQuestions > MAX_QUESTIONS)
  ) {
    throw validationError(`Question count must be between 1 and ${MAX_QUESTIONS}.`);
  }
  if (
    body.instructions !== undefined &&
    (typeof body.instructions !== "string" || body.instructions.length > 1000)
  ) {
    throw validationError("Instructions must be 1,000 characters or fewer.");
  }
  if (body.type === "mock-exams" && Object.hasOwn(body, "difficulty")) {
    throw validationError("Difficulty is not configurable for mock exams.");
  }
  if (body.type === "mock-exams" && Object.hasOwn(body, "questionTypes")) {
    throw validationError("Question formats are selected by AI from the selected notes.");
  }
  const durationMinutes = body.durationMinutes === undefined ? 60 : body.durationMinutes;
  if (
    body.type === "mock-exams" &&
    (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 240)
  ) {
    throw validationError("Exam time must be between 1 and 240 minutes.");
  }
  return {
    title: readTitle(body.title),
    type: body.type,
    notebookId: body.notebookId,
    noteIds,
    totalQuestions: body.totalQuestions,
    durationMinutes: body.type === "mock-exams" ? durationMinutes : undefined,
    instructions: (body.instructions || "").trim(),
  };
}

function readText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw validationError(`The AI returned an invalid ${field}. Please try again.`);
  }
  return value.trim();
}

function uniqueBy(items, key) {
  const normalized = items.map((item) => key(item).toLowerCase().replace(/\s+/g, " ").trim());
  return new Set(normalized).size === items.length;
}

function recallChallenge(card) {
  const question = String(card.question || "").trim();
  const term = question.match(/^what\s+(?:is|are)\s+(?:(?:the|a|an)\s+)?(.+?)[?.!]?$/i)?.[1]
    || question.match(/^define\s+(.+?)[?.!]?$/i)?.[1]
    || question.match(/^what\s+does\s+(.+?)\s+mean[?.!]?$/i)?.[1]
    || question.match(/^what\s+does\s+(?:this|the)\s+notes?\s+say\s+about\s+(.+?)[?.!]?$/i)?.[1];
  if (term && String(card.answer || "").trim()) {
    return {
      prompt: card.answer,
      answer: term.trim().replace(/[?.!]+$/, ""),
    };
  }
  return { prompt: question, answer: card.answer };
}

function normalizeRecallAnswer(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;:!?]+$/, "")
    .toLocaleLowerCase();
}

function isRecallAnswerCorrect(submitted, expected) {
  const answer = normalizeRecallAnswer(submitted);
  const correctAnswer = normalizeRecallAnswer(expected);
  return answer === correctAnswer || answer.replace(/\s+analysis$/, "") === correctAnswer;
}

function validateGeneratedContent(type, result, totalQuestions) {
  if (type === "mock-exams") {
    if (!Array.isArray(result?.questions) || result.questions.length !== totalQuestions) {
      throw validationError("The AI did not generate the requested number of questions. Please try again.");
    }
    const questions = result.questions.map((question) => {
      if (!question || typeof question !== "object" || Array.isArray(question)) {
        throw validationError("The AI returned an invalid question. Please try again.");
      }
      const normalized = {
        id: randomUUID(),
        type: readText(question.type, "question type", 60),
        prompt: readText(question.prompt, "question", 5000),
        answer: "",
        explanation: "",
      };
      if (!QUESTION_TYPES.includes(normalized.type)) {
        throw validationError("The AI returned an unsupported question type. Please try again.");
      }
      if (normalized.type === "Enumeration") {
        if (!Array.isArray(question.answerItems) || question.answerItems.length < 2 || question.answerItems.length > 20) {
          throw validationError("The AI returned an invalid enumeration answer. Please try again.");
        }
        normalized.answerItems = question.answerItems.map((item) =>
          readText(item, "enumeration answer item", 1000)
        );
        if (!uniqueBy(normalized.answerItems, (item) => item)) {
          throw validationError("The AI returned duplicate enumeration answer items. Please try again.");
        }
        normalized.answer = normalized.answerItems.join(" | ");
      } else {
        normalized.answer = readText(question.answer, "answer", 5000);
        if (question.answerItems !== undefined) {
          throw validationError("Only Enumeration questions may contain answer items.");
        }
      }
      if (normalized.type === "True or False") {
        if (!["true", "false"].includes(normalized.answer.toLowerCase())) {
          throw validationError("The AI returned an invalid True or False answer. Please try again.");
        }
        normalized.answer = normalized.answer.toLowerCase() === "true" ? "True" : "False";
        normalized.options = ["True", "False"];
      }
      if (
        question.explanation !== undefined &&
        (typeof question.explanation !== "string" ||
          question.explanation.length > 5000)
      ) {
        throw validationError("The AI returned an invalid explanation. Please try again.");
      }
      normalized.explanation = (question.explanation || "").trim();
      if (normalized.type === "Multiple Choice") {
        if (
          !Array.isArray(question.options) ||
          question.options.length !== 4
        ) {
          throw validationError("Multiple Choice questions must have exactly four answer choices. Please try again.");
        }
        normalized.options = question.options.map((option) =>
          readText(option, "answer choice", 1000)
        );
        if (!uniqueBy(normalized.options, (option) => option)) {
          throw validationError("The AI returned duplicate answer choices. Please try again.");
        }
        if (!normalized.options.includes(normalized.answer)) {
          throw validationError("The AI returned an answer that is not one of the choices. Please try again.");
        }
      } else if (question.options !== undefined) {
        throw validationError("Only choice questions may contain answer options.");
      }
      return normalized;
    });
    if (!uniqueBy(questions, (question) => question.prompt)) {
      throw validationError("The AI returned repetitive questions. Please try again.");
    }
    return { questions };
  }

  if (
    !Array.isArray(result?.cards) ||
    result.cards.length < 1 ||
    result.cards.length > MAX_CARDS
  ) {
    throw validationError("The AI returned an invalid flashcard set. Please try again.");
  }
  const cards = result.cards.map((card) => {
    if (!card || typeof card !== "object" || Array.isArray(card)) {
      throw validationError("The AI returned an invalid flashcard. Please try again.");
    }
    return {
      question: readText(card.question, "flashcard front", 2000),
      answer: readText(card.answer, "flashcard back", 5000),
    };
  });
  if (!uniqueBy(cards, (card) => card.question)) {
    throw validationError("The AI returned repetitive flashcards. Please try again.");
  }
  return { cards };
}

function serializeMaterial(material) {
  return {
    id: String(material._id),
    type: material.type,
    title: material.title,
    sourceNotebookId: String(material.sourceNotebook),
    sourceNotes: material.sourceNotes.map((source) => ({
      id: String(source.note),
      title: source.title,
    })),
    description: material.description || "",
    instructions: material.instructions || "",
    questionTypes: material.questionTypes || [],
    durationMinutes: material.type === "mock-exams" ? material.durationMinutes || 60 : undefined,
    questions: material.questions || [],
    cards: material.cards || [],
    createdAt: material.createdAt,
    updatedAt: material.updatedAt,
  };
}

function handleError(res, error, action) {
  if (error.statusCode === 400 || error.name === "ValidationError") {
    return res.status(400).json({ error: error.message });
  }
  if (error.statusCode === 503 || error.statusCode === 502 || error.statusCode === 413) {
    console.error(`${action} failed (${error.code || "AI_UNKNOWN"}):`, error.message);
    const message = error.code === "AI_CAPACITY"
      ? "The AI service is temporarily busy. Your selections are still here; please try again shortly."
      : error.code === "AI_TIMEOUT"
        ? "AI generation took too long. Your selections are still here; please try again."
        : error.code === "AI_REQUEST_TOO_LARGE"
          ? "This note is still too large for Finnie to process at once. Split it into smaller notes and try again."
          : error.code === "AI_AUTH"
            ? "Finnie could not connect to the AI service. Please contact support if this continues."
            : error.code === "AI_INVALID_REQUEST"
              ? "The AI provider rejected this generation request. Try fewer notes or shorter instructions."
              : error.code === "AI_UPSTREAM"
                ? "The AI provider returned an error. Please try again shortly."
                : error.message;
    const responseStatus = error.code === "AI_RATE_LIMIT" ? 429 : error.statusCode;
    const responseBody = { error: message };
    if (error.code === "AI_RATE_LIMIT" && Number.isInteger(error.retryAfterSeconds) && error.retryAfterSeconds > 0) {
      res.set("Retry-After", String(error.retryAfterSeconds));
      responseBody.retryAfterSeconds = error.retryAfterSeconds;
    }
    return res.status(responseStatus).json(responseBody);
  }
  console.error(`${action} failed (${error.code || "UNKNOWN"}):`, error.message);
  return res.status(500).json({ error: `Could not ${action}.` });
}

async function generate(req, res) {
  try {
    const input = validateInput(req.body);
    const notebook = await Notebook.findOne({
      _id: input.notebookId,
      user: req.user._id,
    }).select("_id name");
    if (!notebook) {
      return res.status(404).json({ error: "Notebook not found." });
    }
    const notes = await Note.find({
      _id: { $in: input.noteIds },
      user: req.user._id,
      notebook: notebook._id,
    })
      .select("_id title content")
      .lean();
    if (notes.length !== input.noteIds.length) {
      return res.status(404).json({ error: "One or more selected notes were not found in this notebook." });
    }
    const generated = await AIStudyTools.generateStudyMaterial({
      type: input.type,
      title: input.title,
      subjectName: notebook.name,
      notes,
      totalQuestions: input.totalQuestions,
      instructions: input.instructions,
    });
    const content = validateGeneratedContent(
      input.type,
      generated,
      input.totalQuestions
    );
    const existingTitles = await StudyMaterial.distinct("title", {
      user: req.user._id,
      type: input.type,
    });
    const material = await StudyMaterial.create({
      user: req.user._id,
      type: input.type,
      title: uniqueName(input.title, existingTitles, MAX_TITLE_LENGTH),
      instructions: input.instructions,
      durationMinutes: input.type === "mock-exams" ? input.durationMinutes : undefined,
      questionTypes: input.type === "mock-exams"
        ? [...new Set(content.questions.map((question) => question.type))]
        : undefined,
      sourceNotebook: notebook._id,
      sourceNotes: notes.map((note) => ({ note: note._id, title: note.title })),
      ...content,
    });
    return res.status(201).json({ material: serializeMaterial(material) });
  } catch (error) {
    return handleError(res, error, "generate study material");
  }
}

async function formatNote(req, res) {
  try {
    const { title, content } = req.body || {};
    if (typeof content !== "string" || content.length > 200000) {
      throw validationError("Note content is invalid or too long to format.");
    }
    const html = await AIStudyTools.formatNote({ title, content });
    return res.json({ html });
  } catch (error) {
    return handleError(res, error, "format note");
  }
}

async function generateStudyGuide(req, res) {
  if (!mongoose.isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ error: "Note ID is invalid." });
  }
  try {
    const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id })
      .select("title content")
      .lean();
    if (!note) return res.status(404).json({ error: "Note not found." });
    const studyGuide = await AIStudyTools.generateStudyGuide(note);
    return res.status(200).json({
      studyGuide: {
        noteId: String(note._id),
        noteTitle: note.title || "Untitled note",
        ...studyGuide,
      },
    });
  } catch (error) {
    return handleError(res, error, "generate note study guide");
  }
}

async function generateNoteGlossary(req, res) {
  if (!mongoose.isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ error: "Note ID is invalid." });
  }
  try {
    const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id })
      .select("title content")
      .lean();
    if (!note) return res.status(404).json({ error: "Note not found." });
    const { entries, sourceTruncated } = await AIStudyTools.generateGlossary(note);
    return res.status(200).json({
      glossary: {
        noteId: String(note._id),
        noteTitle: note.title,
        entries,
        sourceTruncated,
      },
    });
  } catch (error) {
    return handleError(res, error, "generate note glossary");
  }
}

function readableFocusText(value) {
  return String(value || "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\s*br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function getFocusConcepts(req, res) {
  if (!mongoose.isValidObjectId(req.query.notebookId)) return res.status(400).json({ error: "Notebook ID is invalid." });
  try {
    const notebook = await Notebook.findOne({ _id: req.query.notebookId, user: req.user._id }).select("_id").lean();
    if (!notebook) return res.status(404).json({ error: "Notebook not found." });
    const notes = await Note.find({ user: req.user._id, notebook: notebook._id }).sort({ createdAt: 1 }).select("_id title content").lean();
    const concepts = notes.flatMap((note) => {
      const text = readableFocusText(note.content);
      if (!text) return [];
      const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
      const detail = (sentences.slice(0, 2).join(" ") || text).slice(0, 500);
      return [{
        id: `${note._id}:overview`,
        title: note.title || "Untitled note",
        detail,
        noteId: String(note._id),
        noteTitle: note.title || "Untitled note",
      }];
    });
    return res.json({ concepts: concepts.slice(0, 40) });
  } catch (error) {
    return handleError(res, error, "load focus concepts");
  }
}

async function list(req, res) {
  const filter = { user: req.user._id };
  if (req.query.type !== undefined) {
    if (!["mock-exams", "flashcards"].includes(req.query.type)) {
      return res.status(400).json({ error: "Study material type is invalid." });
    }
    filter.type = req.query.type;
  }
  try {
    const materials = await StudyMaterial.find(filter)
      .sort({ updatedAt: -1 })
      .lean();
    return res.status(200).json({
      materials: materials.map(serializeMaterial),
    });
  } catch (error) {
    return handleError(res, error, "load study materials");
  }
}

async function getById(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  try {
    const material = await StudyMaterial.findOne({
      _id: req.params.materialId,
      user: req.user._id,
    }).lean();
    if (!material) {
      return res.status(404).json({ error: "Study material not found." });
    }
    return res.status(200).json({ material: serializeMaterial(material) });
  } catch (error) {
    return handleError(res, error, "load study material");
  }
}

async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw validationError("Exam settings must be an object.");
    }
    const allowedFields = ["title", "description", "instructions"];
    if (Object.keys(req.body).some((field) => !allowedFields.includes(field))) {
      throw validationError("Questions and answers cannot be edited. Change only exam-level settings.");
    }
    const existingMaterial = await StudyMaterial.findOne({
      _id: req.params.materialId,
      user: req.user._id,
    }).select("type title description instructions");
    if (!existingMaterial) {
      return res.status(404).json({ error: "Study material not found." });
    }
    const changes = {};
    if (Object.hasOwn(req.body, "title")) {
      const requestedTitle = readTitle(req.body.title);
      const existingTitles = await StudyMaterial.distinct("title", {
        user: req.user._id,
        type: existingMaterial.type,
        _id: { $ne: existingMaterial._id },
      });
      changes.title = uniqueName(requestedTitle, existingTitles, MAX_TITLE_LENGTH);
    }
    for (const field of ["description", "instructions"]) {
      if (Object.hasOwn(req.body, field)) {
        if (typeof req.body[field] !== "string" || req.body[field].length > 1000) {
          throw validationError(`${field} must be 1,000 characters or fewer.`);
        }
        changes[field] = req.body[field].trim();
      }
    }
    if (!Object.keys(changes).length) throw validationError("Provide an exam-level setting to update.");
    const material = await StudyMaterial.findOneAndUpdate(
      { _id: req.params.materialId, user: req.user._id },
      { $set: changes },
      { new: true, runValidators: true }
    ).lean();
    if (!material) {
      return res.status(404).json({ error: "Study material not found." });
    }
    return res.status(200).json({ material: serializeMaterial(material) });
  } catch (error) {
    return handleError(res, error, "update study material");
  }
}

async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  try {
    const material = await StudyMaterial.findOneAndDelete({
      _id: req.params.materialId,
      user: req.user._id,
    });
    if (!material) {
      return res.status(404).json({ error: "Study material not found." });
    }
    return res.status(200).json({ message: "Study material deleted." });
  } catch (error) {
    return handleError(res, error, "delete study material");
  }
}

async function readProgress(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ error: "Study material ID is invalid." });
  const material = await StudyMaterial.findOne({ _id: req.params.materialId, user: req.user._id }).select("_id");
  if (!material) return res.status(404).json({ error: "Study material not found." });
  const progress = await StudyProgress.findOne({ user: req.user._id, material: material._id }).lean();
  return res.json({
    state: progress?.state || {},
    attempts: progress?.attempts || [],
    flashcardSessions: progress?.flashcardSessions || [],
  });
}

async function saveProgress(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ error: "Study material ID is invalid." });
  if (!req.body || typeof req.body.state !== "object" || Array.isArray(req.body.state) || JSON.stringify(req.body.state).length > 100000) return res.status(400).json({ error: "Study progress is invalid." });
  const material = await StudyMaterial.findOne({ _id: req.params.materialId, user: req.user._id }).select("_id");
  if (!material) return res.status(404).json({ error: "Study material not found." });
  const progress = await StudyProgress.findOneAndUpdate({ user: req.user._id, material: material._id }, { $set: { state: req.body.state } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return res.json({ state: progress.state });
}

function hasCompleteExamAnswer(question, answer) {
  if (typeof answer !== "string" || !answer.trim()) return false;
  if (question.type === "Enumeration") {
    let items;
    try { items = JSON.parse(answer); }
    catch { return false; }
    return Array.isArray(items) &&
      Array.isArray(question.answerItems) &&
      question.answerItems.length > 0 &&
      items.length === question.answerItems.length &&
      items.every((item) => typeof item === "string" && Boolean(item.trim()));
  }
  if (question.type === "Matching Type") {
    let matches;
    try { matches = JSON.parse(answer); }
    catch { return false; }
    return matches &&
      typeof matches === "object" &&
      !Array.isArray(matches) &&
      Array.isArray(question.matchingTerms) &&
      question.matchingTerms.length > 0 &&
      question.matchingTerms.every((_, index) =>
        typeof matches[String(index + 1)] === "string" &&
        Boolean(matches[String(index + 1)].trim())
      );
  }
  return true;
}

async function saveAttempt(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ error: "Study material ID is invalid." });
  const material = await StudyMaterial.findOne({ _id: req.params.materialId, user: req.user._id, type: "mock-exams" }).select("_id title questions sourceNotebook durationMinutes");
  if (!material) return res.status(404).json({ error: "Mock exam not found." });
  if (!req.body || typeof req.body.answers !== "object" || Array.isArray(req.body.answers) || typeof req.body.submissionId !== "string" || !/^[\w-]{1,100}$/.test(req.body.submissionId)) return res.status(400).json({ error: "Exam attempt is invalid." });
  if (req.body.timezone !== undefined && !validZone(req.body.timezone)) return res.status(400).json({ error: "Timezone must be a valid IANA timezone." });
  if (Object.keys(req.body).some((key) => !["answers", "submissionId", "timezone", "score", "timeSpentSeconds"].includes(key))) return res.status(400).json({ error: "Exam attempt is invalid." });
  const questions = material.questions || [];
  if (questions.some((question) =>
    !hasCompleteExamAnswer(question, req.body.answers[question.id || question.prompt])
  )) {
    return res.status(400).json({ error: "Answer every question before submitting the exam." });
  }
  const durationSeconds = (material.durationMinutes || 60) * 60;
  if (
    req.body.timeSpentSeconds !== undefined &&
    (!Number.isInteger(req.body.timeSpentSeconds) ||
      req.body.timeSpentSeconds < 0 ||
      req.body.timeSpentSeconds > durationSeconds)
  ) return res.status(400).json({ error: "Exam duration is invalid." });
  const { gradableQuestions: gradable, correctCount } = gradeAutoGradableQuestions(questions, req.body.answers);
  const fullyGradable = gradable.length > 0 && gradable.length === questions.length;
  const score = fullyGradable ? Math.round(correctCount / gradable.length * 100) : null;
  const attempt = {
    submissionId: req.body.submissionId,
    answers: req.body.answers,
    completedAt: new Date(),
    ...(req.body.timeSpentSeconds !== undefined ? { timeSpentSeconds: req.body.timeSpentSeconds } : {}),
    score,
    correctCount: gradable.length ? correctCount : null,
    questionCount: gradable.length,
    notebookId: material.sourceNotebook,
  };
  const filter = { user: req.user._id, material: material._id };
  try { await StudyProgress.updateOne(filter, { $setOnInsert: { user: req.user._id, material: material._id } }, { upsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
  const progress = await StudyProgress.findOneAndUpdate({ ...filter, "attempts.submissionId": { $ne: attempt.submissionId } }, { $push: { attempts: { $each: [attempt], $slice: -50 } } }, { new: true });
  const result = progress || await StudyProgress.findOne(filter);
  const storedAttempt = result.attempts.find((item) => item.submissionId === attempt.submissionId);
  await recordLearningActivity({ user: req.user._id, eventId: `exam:${material._id}:${attempt.submissionId}`, type: "mock-exam-submitted", reference: material._id, notebookId: material.sourceNotebook, title: "", score: storedAttempt?.score ?? score, correctCount: storedAttempt?.correctCount ?? attempt.correctCount, questionCount: storedAttempt?.questionCount ?? attempt.questionCount, occurredAt: storedAttempt?.completedAt || attempt.completedAt, timezone: req.body.timezone });
  return res.status(201).json({ attempts: result.attempts });
}

async function completeFlashcardSession(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ error: "Study material ID is invalid." });
  const material = await StudyMaterial.findOne({ _id: req.params.materialId, user: req.user._id, type: "flashcards" }).select("_id title cards sourceNotebook");
  if (!material) return res.status(404).json({ error: "Flashcard set not found." });
  const { sessionId, indices, ratings, timezone } = req.body || {};
  if (timezone !== undefined && !validZone(timezone)) return res.status(400).json({ error: "Timezone must be a valid IANA timezone." });
  if (Object.keys(req.body || {}).some((key) => !["sessionId", "indices", "ratings", "timezone"].includes(key)) || typeof sessionId !== "string" || !/^[\w-]{1,100}$/.test(sessionId) || !Array.isArray(indices) || !indices.length || !ratings || typeof ratings !== "object" || Array.isArray(ratings)) return res.status(400).json({ error: "Completed flashcard session is invalid." });
  const unique = new Set(indices);
  if (unique.size !== indices.length || indices.some((index) => !Number.isInteger(index) || index < 0 || index >= material.cards.length)) return res.status(400).json({ error: "Card order is invalid." });
  if (Object.entries(ratings).some(([index, rating]) => !/^\d+$/.test(index) || Number(index) < 0 || Number(index) >= material.cards.length || !["got-it", "review-again"].includes(rating))) return res.status(400).json({ error: "Card ratings are invalid." });
  const gotIt = indices.filter((index) => ratings[index] === "got-it").length;
  const reviewAgain = indices.filter((index) => ratings[index] === "review-again").length;
  const completedAt = new Date();
  const filter = { user: req.user._id, material: material._id };
  const cardResults = indices
    .filter((cardIndex) => ["got-it", "review-again"].includes(ratings[cardIndex]))
    .map((cardIndex) => ({ cardIndex, rating: ratings[cardIndex] }));
  const session = { sessionId, completedAt, indices, cardsReviewed: indices.length, gotIt, reviewAgain, cardResults, notebookId: material.sourceNotebook };
  try { await StudyProgress.updateOne(filter, { $setOnInsert: { user: req.user._id, material: material._id } }, { upsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
  await StudyProgress.updateOne({ ...filter, "flashcardSessions.sessionId": { $ne: sessionId } }, { $push: { flashcardSessions: { $each: [session], $slice: -500 } } });
  const stored = await StudyProgress.findOne(filter).lean();
  const prior = (stored.flashcardSessions || []).find((item) => item.sessionId === sessionId);
  if (prior.cardsReviewed !== indices.length || prior.gotIt !== gotIt || prior.reviewAgain !== reviewAgain ||
      (prior.indices && JSON.stringify(prior.indices) !== JSON.stringify(indices)) ||
      (prior.cardResults && JSON.stringify(prior.cardResults) !== JSON.stringify(cardResults))) return res.status(409).json({ error: "Session ID was already used for a different completed round." });
  await recordLearningActivity({ user: req.user._id, eventId: `flashcards:${material._id}:${sessionId}`, type: "flashcards-completed", reference: material._id, notebookId: material.sourceNotebook, title: material.title, session: sessionId, cardsReviewed: indices.length, gotIt, reviewAgain, cardResults, occurredAt: prior.completedAt, timezone });
  return res.status(201).json({ session: prior });
}

async function readRecallRushHistory(req, res) {
  const progressRecords = await StudyProgress.find({
    user: req.user._id,
    recallRushAttempts: { $exists: true, $ne: [] },
  })
    .populate({ path: "material", select: "title type", match: { type: "flashcards" } })
    .lean();
  const history = progressRecords.flatMap((record) =>
    record.material
      ? (record.recallRushAttempts || []).map((attempt) => ({
          ...attempt,
          materialId: String(record.material._id),
          materialTitle: record.material.title,
        }))
      : []
  );
  history.sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
  return res.json({ attempts: history });
}

async function readMatchingTypeHistory(req, res) {
  const { materialId, notebookId } = req.query;
  if (materialId !== undefined && notebookId !== undefined) {
    return res.status(400).json({ error: "Choose a notebook or deck history, not both." });
  }
  let selectedNotebook = null;
  if (notebookId !== undefined) {
    if (!mongoose.isValidObjectId(notebookId)) {
      return res.status(400).json({ error: "Notebook ID is invalid." });
    }
    selectedNotebook = await Notebook.findOne({
      _id: notebookId,
      user: req.user._id,
    }).select("_id");
    if (!selectedNotebook) return res.status(404).json({ error: "Notebook not found." });
  }
  if (materialId !== undefined) {
    if (!mongoose.isValidObjectId(materialId)) {
      return res.status(400).json({ error: "Flashcard deck ID is invalid." });
    }
    const material = await StudyMaterial.findOne({
      _id: materialId,
      user: req.user._id,
      type: "flashcards",
    }).select("_id");
    if (!material) return res.status(404).json({ error: "Flashcard set not found." });
  }

  let notebookAttempts = [];
  if (materialId === undefined) {
    const notebookProgressRecords = await NotebookMatchingProgress.find({
        user: req.user._id,
        ...(selectedNotebook ? { notebook: selectedNotebook._id } : {}),
      })
        .populate({ path: "notebook", select: "name" })
        .lean();
    notebookAttempts = notebookProgressRecords.flatMap((record) =>
      record.notebook
        ? (record.attempts || []).map((attempt) => ({
            ...attempt,
            notebookId: String(record.notebook._id),
            notebookTitle: record.notebook.name,
          }))
        : []
    );
  }

  const legacyFilter = {
    user: req.user._id,
    matchingAttempts: { $exists: true, $ne: [] },
  };
  if (materialId !== undefined) legacyFilter.material = materialId;
  const progressRecords = await StudyProgress.find(legacyFilter)
    .populate({
      path: "material",
      select: "title type sourceNotebook",
      match: { type: "flashcards" },
      populate: { path: "sourceNotebook", select: "name" },
    })
    .lean();
  const legacyAttempts = progressRecords.flatMap((record) => {
    if (!record.material || (
      selectedNotebook &&
      String(record.material.sourceNotebook?._id) !== String(selectedNotebook._id)
    )) return [];
    return (record.matchingAttempts || []).map((attempt) => ({
      ...attempt,
      materialId: String(record.material._id),
      materialTitle: record.material.title,
      notebookId: String(record.material.sourceNotebook?._id || ""),
      notebookTitle: record.material.sourceNotebook?.name || "",
    }));
  });
  const attempts = [...notebookAttempts, ...legacyAttempts];
  attempts.sort((first, second) => new Date(second.completedAt) - new Date(first.completedAt));
  return res.json({ attempts });
}

async function getNotebookMatchingManifest(req, res) {
  if (!mongoose.isValidObjectId(req.params.notebookId)) {
    return res.status(400).json({ error: "Notebook ID is invalid." });
  }
  try {
    const notebook = await Notebook.findOne({
      _id: req.params.notebookId,
      user: req.user._id,
    }).select("_id name");
    if (!notebook) return res.status(404).json({ error: "Notebook not found." });
    const notes = await Note.find({
      user: req.user._id,
      notebook: notebook._id,
    })
      .sort({ updatedAt: -1 })
      .select("_id title updatedAt content")
      .lean();
    return res.json({
      notebook: { id: String(notebook._id), name: notebook.name },
      notes: notes.map((note) => ({
        id: String(note._id),
        title: note.title || "Untitled note",
        updatedAt: note.updatedAt,
        batchCount: AIStudyTools.getGlossaryBatchCount(note.content),
      })),
    });
  } catch (error) {
    return handleError(res, error, "load notebook Matching Type batches");
  }
}

async function generateNotebookMatchingBatch(req, res) {
  const { notebookId, noteId } = req.params;
  if (!mongoose.isValidObjectId(notebookId) || !mongoose.isValidObjectId(noteId)) {
    return res.status(400).json({ error: "Notebook or note ID is invalid." });
  }
  if (!/^\d+$/.test(req.params.batchIndex)) {
    return res.status(400).json({ error: "Matching Type content batch is invalid." });
  }
  const batchIndex = Number(req.params.batchIndex);
  if (!Number.isSafeInteger(batchIndex)) {
    return res.status(400).json({ error: "Matching Type content batch is invalid." });
  }
  const note = await Note.findOne({
    _id: noteId,
    notebook: notebookId,
    user: req.user._id,
  })
    .select("title content updatedAt")
    .lean();
  if (!note) return res.status(404).json({ error: "Note not found in this notebook." });
  try {
    const batchFilter = {
      user: req.user._id,
      notebook: notebookId,
      note: note._id,
      noteUpdatedAt: note.updatedAt,
      batchIndex,
    };
    await NotebookMatchingBatch.deleteMany({
      user: req.user._id,
      notebook: notebookId,
      note: note._id,
      noteUpdatedAt: { $ne: note.updatedAt },
    });
    let cachedBatch = await NotebookMatchingBatch.findOne(batchFilter)
      .select("entries")
      .lean();
    if (!cachedBatch) {
      const { entries } = await AIStudyTools.generateGlossaryBatch({
        title: note.title,
        content: note.content,
        batchIndex,
      });
      try {
        await NotebookMatchingBatch.updateOne(
          batchFilter,
          { $setOnInsert: { ...batchFilter, entries } },
          { upsert: true }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
      cachedBatch = await NotebookMatchingBatch.findOne(batchFilter)
        .select("entries")
        .lean();
    }
    if (!cachedBatch) throw new Error("Generated Matching Type batch could not be cached.");
    return res.json({ batch: { batchIndex, entries: cachedBatch.entries } });
  } catch (error) {
    return handleError(res, error, "generate notebook Matching Type pairs");
  }
}

async function saveNotebookMatchingAttempt(req, res) {
  if (!mongoose.isValidObjectId(req.params.notebookId)) {
    return res.status(400).json({ error: "Notebook ID is invalid." });
  }
  const notebook = await Notebook.findOne({
    _id: req.params.notebookId,
    user: req.user._id,
  }).select("_id name");
  if (!notebook) return res.status(404).json({ error: "Notebook not found." });

  const body = req.body;
  if (
    !body ||
    Object.keys(body).some((key) => !["attemptId", "noteId", "elapsedSeconds", "attempts", "pairs", "missedTerms"].includes(key)) ||
    typeof body.attemptId !== "string" ||
    !/^[\w-]{1,100}$/.test(body.attemptId) ||
    typeof body.noteId !== "string" ||
    !mongoose.isValidObjectId(body.noteId) ||
    !Number.isInteger(body.elapsedSeconds) ||
    body.elapsedSeconds < 0 ||
    body.elapsedSeconds > 86400 ||
    !Number.isInteger(body.attempts) ||
    body.attempts < 2 ||
    body.attempts > 100000 ||
    !Array.isArray(body.pairs) ||
    body.pairs.length < 2 ||
    body.pairs.length > 1000 ||
    body.attempts < body.pairs.length ||
    body.pairs.some((pair, index) =>
      !pair ||
      typeof pair !== "object" ||
      Array.isArray(pair) ||
      Object.keys(pair).some((key) => !["cardIndex", "term", "definition"].includes(key)) ||
      pair.cardIndex !== index ||
      typeof pair.term !== "string" ||
      !pair.term.trim() ||
      pair.term.length > 5000 ||
      typeof pair.definition !== "string" ||
      !pair.definition.trim() ||
      pair.definition.length > 5000
    ) ||
    (body.missedTerms !== undefined && (
      !Array.isArray(body.missedTerms) ||
      body.missedTerms.length > 1000 ||
      body.missedTerms.some((term) => typeof term !== "string" || !term.trim() || term.length > 5000) ||
      new Set(body.missedTerms.map((term) => term.trim().toLocaleLowerCase())).size !== body.missedTerms.length
    ))
  ) {
    return res.status(400).json({ error: "Completed Matching Type attempt is invalid." });
  }
  const note = await Note.findOne({
    _id: body.noteId,
    notebook: notebook._id,
    user: req.user._id,
  }).select("_id title");
  if (!note) return res.status(404).json({ error: "Note not found in this notebook." });
  const attempt = {
    attemptId: body.attemptId,
    noteId: String(note._id),
    noteTitle: note.title || "Untitled note",
    notebookId: String(notebook._id),
    completedAt: new Date(),
    elapsedSeconds: body.elapsedSeconds,
    attempts: body.attempts,
    matchedPairs: body.pairs.map(({ cardIndex, term, definition }) => ({
      cardIndex,
      term: term.trim(),
      definition: definition.trim(),
    })),
    ...(body.missedTerms !== undefined ? { missedTerms: body.missedTerms.map((term) => term.trim()) } : {}),
    totalPairs: body.pairs.length,
    accuracy: Math.round((body.pairs.length / body.attempts) * 100),
  };
  const filter = { user: req.user._id, notebook: notebook._id };
  try {
    await NotebookMatchingProgress.updateOne(
      filter,
      { $setOnInsert: { user: req.user._id, notebook: notebook._id } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  await NotebookMatchingProgress.updateOne(
    { ...filter, "attempts.attemptId": { $ne: attempt.attemptId } },
    { $push: { attempts: { $each: [attempt], $slice: -100 } } }
  );
  const progress = await NotebookMatchingProgress.findOne(filter).lean();
  const savedAttempt = progress.attempts.find(
    (entry) => entry.attemptId === attempt.attemptId
  );
  return res.status(201).json({
    attempt: {
      ...savedAttempt,
      notebookId: String(notebook._id),
      notebookTitle: notebook.name,
    },
  });
}

async function saveMatchingTypeAttempt(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Flashcard deck ID is invalid." });
  }
  const material = await StudyMaterial.findOne({
    _id: req.params.materialId,
    user: req.user._id,
    type: "flashcards",
  }).select("_id cards sourceNotebook");
  if (!material) return res.status(404).json({ error: "Flashcard set not found." });

  const body = req.body;
  if (
    !body ||
    Object.keys(body).some((key) => !["attemptId", "elapsedSeconds", "attempts", "pairs", "missedTerms"].includes(key)) ||
    typeof body.attemptId !== "string" ||
    !/^[\w-]{1,100}$/.test(body.attemptId) ||
    !Number.isInteger(body.elapsedSeconds) ||
    body.elapsedSeconds < 0 ||
    body.elapsedSeconds > 86400 ||
    !Number.isInteger(body.attempts) ||
    body.attempts < 2 ||
    body.attempts > 10000 ||
    !Array.isArray(body.pairs) ||
    body.pairs.length < 2 ||
    body.pairs.length > 100 ||
    body.attempts < body.pairs.length ||
    body.pairs.some((pair) =>
      !pair ||
      typeof pair !== "object" ||
      Array.isArray(pair) ||
      Object.keys(pair).some((key) => !["cardIndex", "term", "definition"].includes(key)) ||
      !Number.isInteger(pair.cardIndex) ||
      pair.cardIndex < 0 ||
      pair.cardIndex >= material.cards.length ||
      typeof pair.term !== "string" ||
      !pair.term.trim() ||
      pair.term.length > 5000 ||
      typeof pair.definition !== "string" ||
      !pair.definition.trim() ||
      pair.definition.length > 5000
    ) ||
    new Set(body.pairs.map((pair) => pair.cardIndex)).size !== body.pairs.length ||
    (body.missedTerms !== undefined && (
      !Array.isArray(body.missedTerms) ||
      body.missedTerms.length > 100 ||
      body.missedTerms.some((term) => typeof term !== "string" || !term.trim() || term.length > 5000) ||
      new Set(body.missedTerms.map((term) => term.trim().toLocaleLowerCase())).size !== body.missedTerms.length
    ))
  ) {
    return res.status(400).json({ error: "Completed Matching Type attempt is invalid." });
  }
  const attempt = {
    attemptId: body.attemptId,
    notebookId: String(material.sourceNotebook),
    completedAt: new Date(),
    elapsedSeconds: body.elapsedSeconds,
    attempts: body.attempts,
    matchedPairs: body.pairs.map((pair) => ({
      cardIndex: pair.cardIndex,
      term: pair.term.trim(),
      definition: pair.definition.trim(),
    })),
    ...(body.missedTerms !== undefined ? { missedTerms: body.missedTerms.map((term) => term.trim()) } : {}),
    totalPairs: body.pairs.length,
    accuracy: Math.round((body.pairs.length / body.attempts) * 100),
  };
  const filter = { user: req.user._id, material: material._id };
  try {
    await StudyProgress.updateOne(
      filter,
      { $setOnInsert: { user: req.user._id, material: material._id } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  await StudyProgress.updateOne(
    { ...filter, "matchingAttempts.attemptId": { $ne: attempt.attemptId } },
    { $push: { matchingAttempts: { $each: [attempt], $slice: -100 } } }
  );
  const progress = await StudyProgress.findOne(filter).lean();
  const savedAttempt = progress.matchingAttempts.find(
    (entry) => entry.attemptId === attempt.attemptId
  );
  return res.status(201).json({ attempt: savedAttempt });
}

async function readRecallRushAttempts(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  const material = await StudyMaterial.findOne({
    _id: req.params.materialId,
    user: req.user._id,
    type: "flashcards",
  }).select("_id");
  if (!material) return res.status(404).json({ error: "Flashcard set not found." });
  const progress = await StudyProgress.findOne({
    user: req.user._id,
    material: material._id,
  }).lean();
  return res.json({ attempts: progress?.recallRushAttempts || [] });
}

async function gradeRecallRushAnswer(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  const material = await StudyMaterial.findOne({
    _id: req.params.materialId,
    user: req.user._id,
    type: "flashcards",
  }).select("_id cards");
  if (!material) return res.status(404).json({ error: "Flashcard set not found." });

  const body = req.body;
  if (
    !body ||
    Object.keys(body).some((key) => !["sessionId", "questionIndices", "cardIndex", "answer"].includes(key)) ||
    typeof body.sessionId !== "string" ||
    !/^[\w-]{1,100}$/.test(body.sessionId) ||
    !Array.isArray(body.questionIndices) ||
    !body.questionIndices.length ||
    body.questionIndices.length > material.cards.length ||
    new Set(body.questionIndices).size !== body.questionIndices.length ||
    body.questionIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= material.cards.length) ||
    !Number.isInteger(body.cardIndex) ||
    !body.questionIndices.includes(body.cardIndex) ||
    typeof body.answer !== "string" ||
    !body.answer.trim() ||
    body.answer.length > 5000
  ) {
    return res.status(400).json({ error: "Recall Rush answer is invalid." });
  }

  const filter = { user: req.user._id, material: material._id };
  const progress = await StudyProgress.findOne(filter).lean();
  const completedAttempt = progress?.recallRushAttempts?.find((attempt) => attempt.sessionId === body.sessionId);
  if (completedAttempt) {
    return res.status(409).json({ error: "This Recall Rush attempt has already ended." });
  }
  let draft = progress?.recallRushSessions?.find((attempt) => attempt.sessionId === body.sessionId);
  if (draft && JSON.stringify(draft.questionIndices) !== JSON.stringify(body.questionIndices)) {
    return res.status(409).json({ error: "Recall Rush question order changed during the attempt." });
  }
  const previousAnswer = draft?.answers?.find((answer) => answer.cardIndex === body.cardIndex);
  if (previousAnswer) {
    if (previousAnswer.submittedAnswer === body.answer.trim()) return res.json({ answer: previousAnswer });
    return res.status(409).json({ error: "An answer was already submitted for this question." });
  }

  const card = material.cards[body.cardIndex];
  const challenge = recallChallenge(card);
  const submittedAnswer = body.answer.trim();
  let isCorrect;
  try {
    isCorrect = isRecallAnswerCorrect(submittedAnswer, challenge.answer) ||
      await AIStudyTools.evaluateRecallAnswer({
        prompt: challenge.prompt,
        expectedAnswer: challenge.answer,
        explanation: card.answer,
        submittedAnswer,
      });
  } catch (error) {
    return handleError(res, error, "evaluate Recall Rush answer");
  }
  const gradedAnswer = {
    cardIndex: body.cardIndex,
    question: challenge.prompt,
    submittedAnswer,
    correctAnswer: challenge.answer,
    explanation: card.answer,
    isCorrect,
  };

  try {
    await StudyProgress.updateOne(
      filter,
      { $setOnInsert: { user: req.user._id, material: material._id } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  const currentProgress = await StudyProgress.findOne(filter).lean();
  draft = (currentProgress.recallRushSessions || []).find((attempt) => attempt.sessionId === body.sessionId);
  if (!draft) {
    const staleBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await StudyProgress.updateOne(filter, {
      $pull: { recallRushSessions: { startedAt: { $lt: staleBefore } } },
    });
    await StudyProgress.updateOne(
      { ...filter, "recallRushSessions.sessionId": { $ne: body.sessionId } },
      {
        $push: {
          recallRushSessions: {
            sessionId: body.sessionId,
            questionIndices: body.questionIndices,
            startedAt: new Date(),
            answers: [],
          },
        },
      }
    );
  }
  const updated = await StudyProgress.updateOne(
    {
      ...filter,
      recallRushSessions: {
        $elemMatch: {
          sessionId: body.sessionId,
          "answers.cardIndex": { $ne: body.cardIndex },
        },
      },
    },
    { $push: { "recallRushSessions.$.answers": gradedAnswer } }
  );
  if (!updated.modifiedCount) {
    const latest = await StudyProgress.findOne(filter).lean();
    const savedAnswer = latest?.recallRushSessions
      ?.find((attempt) => attempt.sessionId === body.sessionId)
      ?.answers?.find((answer) => answer.cardIndex === body.cardIndex);
    if (savedAnswer?.submittedAnswer === submittedAnswer) return res.json({ answer: savedAnswer });
    return res.status(409).json({ error: "Recall Rush answer could not be saved." });
  }
  return res.json({ answer: gradedAnswer });
}

async function saveRecallRushAttempt(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) {
    return res.status(400).json({ error: "Study material ID is invalid." });
  }
  const material = await StudyMaterial.findOne({
    _id: req.params.materialId,
    user: req.user._id,
    type: "flashcards",
  }).select("_id title cards sourceNotebook");
  if (!material) return res.status(404).json({ error: "Flashcard set not found." });
  const body = req.body;
  const statuses = ["completed", "out-of-lives", "time-up", "abandoned"];
  if (
    !body ||
    Object.keys(body).some((key) => !["sessionId", "questionIndices", "answers", "timeUsedSeconds", "remainingLives", "status"].includes(key)) ||
    typeof body.sessionId !== "string" ||
    !/^[\w-]{1,100}$/.test(body.sessionId) ||
    !Array.isArray(body.questionIndices) ||
    !body.questionIndices.length ||
    body.questionIndices.length > material.cards.length ||
    new Set(body.questionIndices).size !== body.questionIndices.length ||
    body.questionIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= material.cards.length) ||
    !Array.isArray(body.answers) ||
    body.answers.length > body.questionIndices.length ||
    !Number.isInteger(body.timeUsedSeconds) ||
    body.timeUsedSeconds < 0 ||
    body.timeUsedSeconds > body.questionIndices.length * 60 ||
    !Number.isInteger(body.remainingLives) ||
    body.remainingLives < 0 ||
    body.remainingLives > 10 ||
    !statuses.includes(body.status)
  ) {
    return res.status(400).json({ error: "Recall Rush attempt is invalid." });
  }
  const seen = new Set();
  const invalidAnswers = body.answers.some((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      Array.isArray(entry) ||
      Object.keys(entry).some((key) => !["cardIndex", "answer"].includes(key)) ||
      !Number.isInteger(entry.cardIndex) ||
      !body.questionIndices.includes(entry.cardIndex) ||
      seen.has(entry.cardIndex) ||
      typeof entry.answer !== "string" ||
      entry.answer.length > 5000
    ) return true;
    seen.add(entry.cardIndex);
    return false;
  });
  if (invalidAnswers) {
    return res.status(400).json({ error: "Recall Rush answers are invalid." });
  }
  const filter = { user: req.user._id, material: material._id };
  const progressBeforeSave = await StudyProgress.findOne(filter).lean();
  const existingAttempt = progressBeforeSave?.recallRushAttempts?.find(
    (entry) => entry.sessionId === body.sessionId
  );
  if (existingAttempt) return res.status(201).json({ attempt: existingAttempt });
  const draft = progressBeforeSave?.recallRushSessions?.find(
    (entry) => entry.sessionId === body.sessionId
  );
  if (
    (draft && JSON.stringify(draft.questionIndices) !== JSON.stringify(body.questionIndices)) ||
    (draft && draft.answers.length !== body.answers.length) ||
    (draft && body.answers.some((entry) => {
      const saved = draft.answers.find((answer) => answer.cardIndex === entry.cardIndex);
      return !saved || saved.submittedAnswer !== entry.answer.trim();
    }))
  ) {
    return res.status(409).json({ error: "Recall Rush answers do not match the server-graded responses." });
  }
  let answers = draft?.answers || [];
  if (!draft && body.answers.length) {
    try {
      answers = await Promise.all(body.answers.map(async (entry) => {
        const card = material.cards[entry.cardIndex];
        const challenge = recallChallenge(card);
        const submittedAnswer = entry.answer.trim();
        const isCorrect = isRecallAnswerCorrect(submittedAnswer, challenge.answer) ||
          await AIStudyTools.evaluateRecallAnswer({
            prompt: challenge.prompt,
            expectedAnswer: challenge.answer,
            explanation: card.answer,
            submittedAnswer,
          });
        return {
          cardIndex: entry.cardIndex,
          question: challenge.prompt,
          submittedAnswer,
          correctAnswer: challenge.answer,
          explanation: card.answer,
          isCorrect,
        };
      }));
    } catch (error) {
      return handleError(res, error, "evaluate Recall Rush attempt");
    }
  }
  const correctCount = answers.filter((answer) => answer.isCorrect).length;
  const incorrectCount = answers.length - correctCount;
  if (
    body.remainingLives !== Math.max(0, 10 - incorrectCount) ||
    (body.status === "completed" && answers.length !== body.questionIndices.length) ||
    (body.status === "out-of-lives" && body.remainingLives !== 0) ||
    (body.status === "time-up" && body.timeUsedSeconds < body.questionIndices.length * 60)
  ) {
    return res.status(400).json({ error: "Recall Rush result does not match the submitted answers." });
  }
  const attempt = {
    sessionId: body.sessionId,
    notebookId: material.sourceNotebook,
    completedAt: new Date(),
    score: correctCount,
    correctCount,
    incorrectCount,
    totalQuestions: body.questionIndices.length,
    accuracy: answers.length ? Math.round((correctCount / answers.length) * 100) : 0,
    timeUsedSeconds: body.timeUsedSeconds,
    remainingLives: body.remainingLives,
    status: body.status,
    timedOut: body.status === "time-up",
    answers,
  };
  try {
    await StudyProgress.updateOne(
      filter,
      { $setOnInsert: { user: req.user._id, material: material._id } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  const updated = await StudyProgress.findOneAndUpdate(
    { ...filter, "recallRushAttempts.sessionId": { $ne: attempt.sessionId } },
    {
      $push: { recallRushAttempts: attempt },
      $pull: { recallRushSessions: { sessionId: attempt.sessionId } },
    },
    { returnDocument: "after" }
  ).lean();
  const progress = updated || await StudyProgress.findOne(filter).lean();
  const savedAttempt = progress.recallRushAttempts.find(
    (entry) => entry.sessionId === attempt.sessionId
  );
  return res.status(201).json({ attempt: savedAttempt });
}

async function createMissedFlashcards(req, res) {
  if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ error: "Study material ID is invalid." });
  const exam = await StudyMaterial.findOne({ _id: req.params.materialId, user: req.user._id, type: "mock-exams" });
  if (!exam) return res.status(404).json({ error: "Mock exam not found." });
  const answers = req.body?.answers || {};
  const normalizedAnswer = (value) => String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const missed = exam.questions.filter((question) => {
    if (!isAutoGradableQuestion(question)) return false;
    const submitted = answers[question.id || question.prompt];
    if (question.type !== "Enumeration") {
      return normalizedAnswer(submitted) !== normalizedAnswer(question.answer);
    }
    let items;
    try { items = JSON.parse(String(submitted || "[]")); }
    catch { return true; }
    if (!Array.isArray(items) || items.length !== question.answerItems?.length) return true;
    const actual = items.map(normalizedAnswer).sort();
    const expected = question.answerItems.map(normalizedAnswer).sort();
    return !actual.every((item, index) => item && item === expected[index]);
  });
  if (!missed.length) return res.status(400).json({ error: "There are no missed automatically gradable questions to turn into flashcards." });
  const existingTitles = await StudyMaterial.distinct("title", { user: req.user._id, type: "flashcards" });
  const material = await StudyMaterial.create({ user: req.user._id, type: "flashcards", title: uniqueName(`${exam.title} missed questions`, existingTitles, MAX_TITLE_LENGTH), sourceNotebook: exam.sourceNotebook, sourceNotes: exam.sourceNotes, cards: missed.map((q) => ({ question: q.prompt, answer: q.answer })) });
  return res.status(201).json({ material: serializeMaterial(material) });
}

module.exports = { generate, formatNote, generateStudyGuide, generateNoteGlossary, getFocusConcepts, getById, list, remove, update, readProgress, saveProgress, saveAttempt, completeFlashcardSession, readRecallRushHistory, readRecallRushAttempts, gradeRecallRushAnswer, saveRecallRushAttempt, createMissedFlashcards, readMatchingTypeHistory, saveMatchingTypeAttempt, saveNotebookMatchingAttempt, getNotebookMatchingManifest, generateNotebookMatchingBatch };
