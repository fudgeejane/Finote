const mongoose = require("mongoose");
const LearningActivity = require("../models/LearningActivity");
const Note = require("../models/Note");
const Notebook = require("../models/Notebook");
const StudyMaterial = require("../models/StudyMaterial");
const StudyProgress = require("../models/StudyProgress");
const RecallRushProgress = require("../models/RecallRushProgress");
const NotebookMatchingProgress = require("../models/NotebookMatchingProgress");
const { validZone } = require("../utils/recordLearningActivity");
const { recordLearningActivity } = require("../utils/recordLearningActivity");
const { localDateTimeToUtc } = require("../utils/ZonedDateTime");
const { completeChat } = require("../services/GroqClient");
const { gradeAutoGradableQuestions } = require("../utils/mockExamScoring");

const MAX_INSIGHT_COMPLETION_TOKENS = 8192;
const INSIGHT_COMPLETION_TOKENS_PER_NOTEBOOK = 1200;

const dayKey = (date, zone) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date)
    .reduce((values, part) => ({ ...values, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const shiftDay = (key, offset) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10); };
const uniqueBy = (items, keyOf) => [...new Map(items.map((item) => [keyOf(item), item])).values()];
const progressTools = {
  flashcards: { label: "Flashcards", href: "/flashcards" },
  mockExams: { label: "Mock Exams", href: "/mock-exams" },
  recallRush: { label: "Recall Rush", href: "/recall-rush" },
  matchingType: { label: "Matching Type", href: "/matching-type" },
};
const PROGRESS_PASS_THRESHOLD = 75;

function calculateStreak(events, zone, now = new Date()) {
  const activeDates = new Set(events.map((item) => dayKey(item.occurredAt, zone)));
  const today = dayKey(now, zone);
  const streakEndDate = activeDates.has(today) ? today : shiftDay(today, -1);
  let streak = 0;
  let cursor = streakEndDate;

  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }

  if (!streak) return { streak: 0, streakExpiresAt: null };

  // Keep the streak alive for the entire calendar day after the last active
  // day. It can only reset at the following local midnight.
  const resetDate = shiftDay(streakEndDate, 2);
  return {
    streak,
    streakExpiresAt: localDateTimeToUtc(resetDate, "00:00", zone),
  };
}

async function record(_req, res) {
  return res.status(410).json({ error: "Activity is recorded automatically when a learning action is successfully saved." });
}

async function recordFocusSession(req, res) {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const allowed = ["noteId", "notebookId", "sessionId", "durationMinutes", "durationSeconds", "timezone"];
  const hasNote = mongoose.isValidObjectId(body.noteId);
  const hasNotebook = mongoose.isValidObjectId(body.notebookId);
  const hasDurationSeconds = body.durationSeconds !== undefined;
  const hasDurationMinutes = body.durationMinutes !== undefined;
  if (Object.keys(body).some((key) => !allowed.includes(key)) ||
      (hasNote === hasNotebook) ||
      (body.noteId !== undefined && !hasNote) ||
      (body.notebookId !== undefined && !hasNotebook) ||
      typeof body.sessionId !== "string" || !/^[\w-]{1,100}$/.test(body.sessionId) ||
      hasDurationSeconds === hasDurationMinutes ||
      (hasDurationSeconds && (!Number.isInteger(body.durationSeconds) || body.durationSeconds < 1 || body.durationSeconds > 86400)) ||
      (hasDurationMinutes && (!Number.isInteger(body.durationMinutes) || body.durationMinutes < 1 || body.durationMinutes > 720)) ||
      !validZone(body.timezone)) {
    return res.status(400).json({ error: "Completed focus session is invalid." });
  }
  const source = hasNote
    ? await Note.findOne({ _id: body.noteId, user: req.user._id }).select("_id title notebook").lean()
    : await Notebook.findOne({ _id: body.notebookId, user: req.user._id }).select("_id name").lean();
  if (!source) return res.status(404).json({ error: hasNote ? "Note not found." : "Notebook not found." });
  const notebook = hasNote
    ? await Notebook.findOne({ _id: source.notebook, user: req.user._id }).select("_id").lean()
    : source;
  if (!notebook) return res.status(404).json({ error: "Notebook not found." });
  const referenceId = source._id;
  const title = hasNote ? source.title : source.name;
  const eventId = `pomodoro:${hasNote ? "note" : "notebook"}:${referenceId}:${body.sessionId}`;
  const event = await recordLearningActivity({
    user: req.user._id,
    eventId,
    type: "pomodoro-completed",
    reference: referenceId,
    notebookId: notebook._id,
    title,
    session: body.sessionId,
    ...(hasDurationSeconds ? { durationSeconds: body.durationSeconds } : { durationMinutes: body.durationMinutes }),
    timezone: body.timezone,
  });
  const duration = Number.isInteger(event.durationSeconds)
    ? { durationSeconds: event.durationSeconds }
    : { durationMinutes: event.durationMinutes };
  return res.status(201).json({ session: { completedAt: event.occurredAt, ...duration, title: event.title, reference: String(referenceId) } });
}

async function buildSummary(userId, zone, now = new Date(), includeActivityItems = false) {
  const user = new mongoose.Types.ObjectId(userId);
  const [events, materials, progressRecords, recallRecords, matchingRecords, notes, notebooks] = await Promise.all([
    LearningActivity.find({ user, type: { $in: ["flashcards-completed", "mock-exam-submitted"] } })
      .sort({ occurredAt: -1 }).limit(10000)
      .select("eventId type reference notebookId title score correctCount questionCount session cardsReviewed gotIt reviewAgain cardResults occurredAt").lean(),
    StudyMaterial.find({ user }).select("_id type title sourceNotebook cards questions").lean(),
    StudyProgress.find({ user }).select("material attempts flashcardSessions recallRushAttempts matchingAttempts").lean(),
    RecallRushProgress.find({ user }).select("note attempts").lean(),
    NotebookMatchingProgress.find({ user }).select("notebook attempts").lean(),
    Note.find({ user }).select("_id notebook title").lean(),
    Notebook.find({ user }).select("_id name").lean(),
  ]);
  const materialById = new Map(materials.map((item) => [String(item._id), item]));
  const noteById = new Map(notes.map((item) => [String(item._id), item]));
  const notebookById = new Map(notebooks.map((item) => [String(item._id), item]));
  const idOf = (value) => value ? String(value._id || value) : null;
  const storedExamAttempts = new Map(progressRecords.flatMap((record) =>
    (record.attempts || []).filter((item) => item.submissionId).map((item) => [
      `${String(record.material)}:${item.submissionId}`,
      item,
    ])
  ));
  const savedExamCounts = (materialId, attempt) => {
    if (!attempt) return null;
    if (Number.isFinite(attempt.correctCount) && Number.isFinite(attempt.questionCount) && attempt.questionCount > 0) {
      return { correctCount: attempt.correctCount, questionCount: attempt.questionCount };
    }
    const material = materialById.get(String(materialId));
    const result = gradeAutoGradableQuestions(material?.questions, attempt.answers);
    if (!result.questionCount || !result.gradableQuestions.every((question) =>
      Object.prototype.hasOwnProperty.call(attempt.answers || {}, question.id || question.prompt)
    )) return null;
    return { correctCount: result.correctCount, questionCount: result.questionCount };
  };
  const materialNotebookId = (materialId) => idOf(materialById.get(String(materialId))?.sourceNotebook);
  const noteNotebookId = (noteId) => idOf(noteById.get(String(noteId))?.notebook);
  const verifiedNoteId = (noteId, notebookId) => {
    const id = idOf(noteId);
    return id && noteById.has(id) && noteNotebookId(id) === idOf(notebookId) ? id : null;
  };
  const validDate = (value) => value && Number.isFinite(new Date(value).getTime());
  const clampPercentage = (value) => Math.min(100, Math.max(0, Math.round(value)));
  const flashcardScore = (pointsEarned, pointsPossible) => ({
    pointsEarned,
    pointsPossible,
    score: pointsPossible ? clampPercentage((pointsEarned / pointsPossible) * 100) : null,
  });
  const savedFlashcards = [
    ...events.filter((item) => item.type === "flashcards-completed").map((item) => ({
      id: item.session || item.eventId,
      materialId: String(item.reference),
      notebookId: idOf(item.notebookId) || materialNotebookId(item.reference),
      title: item.title || materialById.get(String(item.reference))?.title || "Deleted flashcard set",
      completedAt: item.occurredAt,
      cardsReviewed: Number(item.cardsReviewed) || 0,
      gotIt: Number(item.gotIt) || 0,
      reviewAgain: Number(item.reviewAgain) || 0,
      ...flashcardScore(Number(item.gotIt) || 0, Number(item.cardsReviewed) || 0),
      skipped: Math.max(0, (Number(item.cardsReviewed) || 0) - (Number(item.gotIt) || 0) - (Number(item.reviewAgain) || 0)),
      cardResults: Array.isArray(item.cardResults) ? item.cardResults : null,
    })),
    ...progressRecords.flatMap((record) => (record.flashcardSessions || []).map((item) => ({
      id: item.sessionId,
      materialId: String(record.material),
      notebookId: idOf(item.notebookId) || materialNotebookId(record.material),
      title: materialById.get(String(record.material))?.title || "Deleted flashcard set",
      completedAt: item.completedAt,
      cardsReviewed: Number(item.cardsReviewed) || 0,
      gotIt: Number(item.gotIt) || 0,
      reviewAgain: Number(item.reviewAgain) || 0,
      ...flashcardScore(Number(item.gotIt) || 0, Number(item.cardsReviewed) || 0),
      skipped: Math.max(0, (Number(item.cardsReviewed) || 0) - (Number(item.gotIt) || 0) - (Number(item.reviewAgain) || 0)),
      cardResults: Array.isArray(item.cardResults) ? item.cardResults : null,
    }))),
  ].filter((item) => item.id && validDate(item.completedAt) && item.cardsReviewed > 0);
  const flashcards = uniqueBy(savedFlashcards, (item) => `${item.materialId}:${item.id}`);
  const savedExams = [
    ...events.filter((item) => item.type === "mock-exam-submitted").map((item) => {
      const materialId = String(item.reference);
      const id = String(item.eventId || "").split(":").at(-1);
      const storedCounts = savedExamCounts(
        materialId,
        storedExamAttempts.get(`${materialId}:${id}`)
      );
      const hasEventCounts = Number.isFinite(item.correctCount) &&
        Number.isFinite(item.questionCount) && item.questionCount > 0;
      return {
        id,
        materialId,
        notebookId: idOf(item.notebookId) || materialNotebookId(item.reference),
        title: item.title || materialById.get(materialId)?.title || "Deleted mock exam",
        completedAt: item.occurredAt,
        score: Number.isFinite(item.score) ? clampPercentage(item.score) : null,
        correctCount: hasEventCounts ? item.correctCount : storedCounts?.correctCount ?? null,
        questionCount: hasEventCounts ? item.questionCount : storedCounts?.questionCount ?? (Number.isFinite(item.questionCount) ? item.questionCount : null),
      };
    }),
    ...progressRecords.flatMap((record) => (record.attempts || []).map((item) => {
      const materialId = String(record.material);
      const storedCounts = savedExamCounts(materialId, item);
      return {
        id: item.submissionId,
        materialId,
        notebookId: idOf(item.notebookId) || materialNotebookId(record.material),
        title: materialById.get(materialId)?.title || "Deleted mock exam",
        completedAt: item.completedAt,
        score: Number.isFinite(item.score) ? clampPercentage(item.score) : null,
        correctCount: storedCounts?.correctCount ?? (Number.isFinite(item.correctCount) ? item.correctCount : null),
        questionCount: storedCounts?.questionCount ?? (Number.isFinite(item.questionCount) ? item.questionCount : null),
      };
    })),
  ].filter((item) => item.id && validDate(item.completedAt));
  const exams = uniqueBy(savedExams, (item) => `${item.materialId}:${item.id}`);
  const savedRecallAttempts = [
    ...progressRecords.flatMap((record) => (record.recallRushAttempts || []).map((item) => ({
      ...item,
      sourceId: String(record.material),
      notebookId: idOf(item.notebookId) || materialNotebookId(record.material),
      title: materialById.get(String(record.material))?.title || "Deleted flashcard set",
    }))),
    ...recallRecords.flatMap((record) => (record.attempts || []).map((item) => ({
      ...item,
      sourceId: String(record.note),
      notebookId: idOf(item.notebookId) || noteNotebookId(record.note),
      title: item.noteTitle || "Deleted note",
    }))),
  ].filter((item) => {
    if (!item.sessionId || !validDate(item.completedAt) || !["completed", "out-of-lives", "time-up"].includes(item.status)) return false;
    const answered = Array.isArray(item.answers) ? item.answers.length : (Number(item.correctCount) || 0) + (Number(item.incorrectCount) || 0);
    return answered > 0 || (includeActivityItems && item.status === "time-up");
  }).map((item) => {
    const answers = Array.isArray(item.answers) ? item.answers : [];
    const answered = answers.length || (Number(item.correctCount) || 0) + (Number(item.incorrectCount) || 0);
    const correct = answers.length ? answers.filter((answer) => answer.isCorrect === true).length : Number(item.correctCount) || 0;
    return {
      id: item.sessionId,
      sourceId: item.sourceId,
      notebookId: item.notebookId,
      title: item.title,
      completedAt: item.completedAt,
      status: item.status,
      correct,
      answered,
      accuracy: answered ? Math.round((correct / answered) * 100) : 0,
      timedOut: typeof item.timedOut === "boolean" ? item.timedOut : null,
    };
  });
  const recallAttempts = uniqueBy(savedRecallAttempts, (item) => `${item.sourceId}:${item.id}`);
  const savedMatchingAttempts = [
    ...progressRecords.flatMap((record) => (record.matchingAttempts || []).map((item) => ({
      ...item,
      sourceId: String(record.material),
      noteId: verifiedNoteId(item.noteId, idOf(item.notebookId) || materialNotebookId(record.material)),
      notebookId: idOf(item.notebookId) || materialNotebookId(record.material),
      title: materialById.get(String(record.material))?.title || "Deleted flashcard set",
    }))),
    ...matchingRecords.flatMap((record) => (record.attempts || []).map((item) => ({
      ...item,
      sourceId: String(record.notebook),
      noteId: verifiedNoteId(item.noteId, idOf(item.notebookId) || idOf(record.notebook)),
      notebookId: idOf(item.notebookId) || idOf(record.notebook),
      title: item.noteTitle || "Notebook Matching Type",
    }))),
  ].filter((item) => item.attemptId && validDate(item.completedAt) && Array.isArray(item.matchedPairs) && item.matchedPairs.length > 0 && Number.isFinite(item.attempts) && item.attempts >= item.matchedPairs.length)
    .map((item) => ({
      id: item.attemptId,
      sourceId: item.sourceId,
      notebookId: item.notebookId,
      title: item.title,
      completedAt: item.completedAt,
      correct: item.matchedPairs.length,
      guesses: item.attempts,
      accuracy: Math.round((item.matchedPairs.length / item.attempts) * 100),
      pairs: item.matchedPairs,
      noteId: item.noteId,
      missedTerms: Array.isArray(item.missedTerms) ? item.missedTerms : null,
    }));
  const matchingAttempts = uniqueBy(savedMatchingAttempts, (item) => `${item.notebookId}:${item.sourceId}:${item.id}`);
  const scoredExams = exams.filter((item) => Number.isFinite(item.score));
  const gotIt = flashcards.reduce((sum, item) => sum + item.gotIt, 0);
  const cardsReviewed = flashcards.reduce((sum, item) => sum + item.cardsReviewed, 0);
  const recallCorrect = recallAttempts.reduce((sum, item) => sum + item.correct, 0);
  const recallAnswered = recallAttempts.reduce((sum, item) => sum + item.answered, 0);
  const matchingCorrect = matchingAttempts.reduce((sum, item) => sum + item.correct, 0);
  const matchingGuesses = matchingAttempts.reduce((sum, item) => sum + item.guesses, 0);
  const metric = (numerator, denominator) => ({
    value: denominator ? clampPercentage((numerator / denominator) * 100) : null,
    numerator,
    denominator,
  });
  const averageRoundMetric = (attempts, property) => ({
    value: attempts.length ? clampPercentage(attempts.reduce((sum, item) => sum + item[property], 0) / attempts.length) : null,
    numerator: attempts.reduce((sum, item) => sum + item[property], 0),
    denominator: attempts.length,
  });
  const eligible = {
    flashcards: materials.filter((item) => item.type === "flashcards" && item.cards?.length).length,
    mockExams: materials.filter((item) => item.type === "mock-exams" && item.questions?.length).length,
    recallRush: materials.filter((item) => item.type === "flashcards" && item.cards?.length).length + notes.length,
    matchingType: materials.filter((item) => item.type === "flashcards" && item.cards?.length).length + notes.length,
  };
  const toolStatus = (contentCount, completedCount, hasMetric = true) => completedCount > 0
    ? hasMetric ? "started" : "awaiting-review"
    : contentCount === 0 ? "n/a" : "not-started";
  const examScore = averageRoundMetric(scoredExams, "score");
  const recallAccuracy = averageRoundMetric(recallAttempts, "accuracy");
  const matchingAccuracy = averageRoundMetric(matchingAttempts, "accuracy");
  const flashcardRate = metric(gotIt, cardsReviewed);
  const tools = {
    flashcards: {
      status: toolStatus(eligible.flashcards, flashcards.length),
      eligibleContent: eligible.flashcards,
      sessions: flashcards.length,
      cardsReviewed,
      gotIt,
      pointsEarned: gotIt,
      pointsPossible: cardsReviewed,
      reviewAgain: flashcards.reduce((sum, item) => sum + item.reviewAgain, 0),
      score: flashcardRate,
      gotItRate: flashcardRate,
      recent: flashcards.slice().sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0, 10),
    },
    mockExams: {
      status: toolStatus(eligible.mockExams, exams.length, scoredExams.length > 0),
      eligibleContent: eligible.mockExams,
      total: exams.length,
      scored: scoredExams.length,
      awaitingReview: exams.length - scoredExams.length,
      average: examScore,
      trend: scoredExams.slice().sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt)).slice(-30).map((item) => ({ score: item.score, date: item.completedAt })),
    },
    recallRush: {
      status: toolStatus(eligible.recallRush, recallAttempts.length),
      eligibleContent: eligible.recallRush,
      attempts: recallAttempts.length,
      correct: recallCorrect,
      answered: recallAnswered,
      averageAccuracy: recallAccuracy,
      passed: recallAttempts.filter((item) => item.accuracy >= 75).length,
      passRate: metric(recallAttempts.filter((item) => item.accuracy >= 75).length, recallAttempts.length),
      recent: recallAttempts.slice().sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0, 10),
    },
    matchingType: {
      status: toolStatus(eligible.matchingType, matchingAttempts.length),
      eligibleContent: eligible.matchingType,
      attempts: matchingAttempts.length,
      correctMatches: matchingCorrect,
      guesses: matchingGuesses,
      averageAccuracy: matchingAccuracy,
      recent: matchingAttempts.slice().sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0, 10),
    },
  };
  const scoreRecords = [
    ...flashcards.map((item) => ({
      toolId: "flashcards",
      notebookId: item.notebookId,
      completedAt: item.completedAt,
      score: item.score,
    })),
    ...scoredExams.map((item) => ({ toolId: "mockExams", notebookId: item.notebookId, completedAt: item.completedAt, score: item.score })),
    ...recallAttempts.map((item) => ({ toolId: "recallRush", notebookId: item.notebookId, completedAt: item.completedAt, score: item.accuracy })),
    ...matchingAttempts.map((item) => ({ toolId: "matchingType", notebookId: item.notebookId, completedAt: item.completedAt, score: item.accuracy })),
  ].filter((item) => item.notebookId && notebookById.has(item.notebookId) && Number.isFinite(item.score));
  const toolLabels = { flashcards: "Flashcards", mockExams: "Mock Exams", recallRush: "Recall Rush", matchingType: "Matching Type" };
  const recommendationsByTool = {
    flashcards: (name) => `Review cards marked “Review again” in ${name}, then complete another round.`,
    mockExams: (name) => `Take another Mock Exam for ${name}, then review the questions you miss.`,
    recallRush: (name) => `Do another Recall Rush for ${name} and revisit each missed answer.`,
    matchingType: (name) => `Replay Matching Type for ${name}, focusing on pairs you missed.`,
  };
  const notebookProgress = notebooks.map((notebook) => {
    const notebookId = String(notebook._id);
    const sessions = scoreRecords
      .filter((item) => item.notebookId === notebookId)
      .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
    const toolScores = Object.keys(toolLabels).flatMap((toolId) => {
      const attempts = sessions.filter((item) => item.toolId === toolId);
      if (!attempts.length) return [];
      const weighted = attempts.reduce((total, item, index) => {
        const weight = attempts.length === 1 ? 1 : 1 + (0.2 * index) / (attempts.length - 1);
        return { score: total.score + clampPercentage(item.score) * weight, weight: total.weight + weight };
      }, { score: 0, weight: 0 });
      return [{
        toolId,
        tool: toolLabels[toolId],
        score: clampPercentage(weighted.score / weighted.weight),
        sessionCount: attempts.length,
      }];
    });
    const scoredSessionCount = sessions.length;
    const progressPercentage = toolScores.length
      ? clampPercentage(toolScores.reduce((total, item) => total + item.score, 0) / toolScores.length)
      : null;
    const best = scoredSessionCount >= 3
      ? toolScores.reduce((current, item) => !current || item.score > current.score ? item : current, null)
      : null;
    const weakest = scoredSessionCount >= 3
      ? toolScores.reduce((current, item) => !current || item.score < current.score ? item : current, null)
      : null;
    const recommendations = weakest ? [
      recommendationsByTool[weakest.toolId](notebook.name),
      `Practice ${weakest.tool} again in a few days and compare your next result with ${weakest.score}%.`,
    ] : [];
    return {
      notebookId,
      notebookName: notebook.name,
      progressPercentage,
      scoredSessionCount,
      toolScores,
      doingBest: best ? { tool: best.tool, score: best.score } : null,
      needsImprovement: weakest ? { tool: weakest.tool, score: weakest.score } : null,
      recommendations,
    };
  });

  const activityItems = [
    ...flashcards.map((item) => ({
      id: `flashcards:${item.materialId}:${item.id}`,
      type: "flashcards",
      notebookId: item.notebookId,
      notebookName: notebookById.get(item.notebookId)?.name || null,
      title: item.title,
      occurredAt: item.completedAt,
      detail: `${item.pointsEarned}/${item.pointsPossible} points · ${item.score}% · ${item.reviewAgain} review again · ${item.skipped} skipped`,
      result: {
        cardsReviewed: item.cardsReviewed,
        gotIt: item.gotIt,
        reviewAgain: item.reviewAgain,
        pointsEarned: item.pointsEarned,
        pointsPossible: item.pointsPossible,
        skipped: item.skipped,
      },
      ...(includeActivityItems ? { status: "completed" } : {}),
      ...(includeActivityItems ? {
        details: { cardResults: item.cardResults },
        detailAvailable: Array.isArray(item.cardResults),
      } : {}),
      href: materialById.has(item.materialId) ? `/flashcards/${encodeURIComponent(item.materialId)}` : null,
      performance: item.score,
    })),
    ...exams.map((item) => ({
      id: `mock-exams:${item.materialId}:${item.id}`,
      type: "mockExams",
      notebookId: item.notebookId,
      notebookName: notebookById.get(item.notebookId)?.name || null,
      title: item.title,
      occurredAt: item.completedAt,
      detail: item.score == null ? "Submitted · awaiting review" : `Scored ${item.score}%`,
      result: {
        score: item.score,
        ...(includeActivityItems ? { correctCount: item.correctCount, questionCount: item.questionCount } : {}),
      },
      ...(includeActivityItems ? { status: "completed" } : {}),
      href: materialById.has(item.materialId) ? `/mock-exams/${encodeURIComponent(item.materialId)}` : null,
      performance: Number.isFinite(item.score) ? clampPercentage(item.score) : null,
    })),
    ...recallAttempts.map((item) => ({
      id: `recall-rush:${item.sourceId}:${item.id}`,
      type: "recallRush",
      notebookId: item.notebookId,
      notebookName: notebookById.get(item.notebookId)?.name || null,
      title: item.title,
      occurredAt: item.completedAt,
      detail: `${item.accuracy}% accuracy · ${item.status.replaceAll("-", " ")}`,
      ...(includeActivityItems ? { status: item.status } : {}),
      result: {
        correct: item.correct,
        answered: item.answered,
        accuracy: item.accuracy,
        status: item.status,
        ...(includeActivityItems ? { timedOut: item.timedOut === true } : {}),
      },
      ...(includeActivityItems ? {
        details: { timedOut: typeof item.timedOut === "boolean" ? item.timedOut : null },
        detailAvailable: typeof item.timedOut === "boolean",
      } : {}),
      href: null,
      performance: clampPercentage(item.accuracy),
    })),
    ...matchingAttempts.map((item) => ({
      id: `matching-type:${item.notebookId}:${item.sourceId}:${item.id}`,
      type: "matchingType",
      notebookId: item.notebookId,
      notebookName: notebookById.get(item.notebookId)?.name || null,
      title: item.title,
      occurredAt: item.completedAt,
      detail: `${item.accuracy}% accuracy · ${item.correct} correct of ${item.guesses} guesses`,
      result: { correctMatches: item.correct, guesses: item.guesses, accuracy: item.accuracy, pairs: item.pairs },
      ...(includeActivityItems ? { status: "completed" } : {}),
      ...(includeActivityItems ? {
        noteId: item.noteId,
        details: { missedTerms: item.missedTerms },
        detailAvailable: Array.isArray(item.missedTerms),
      } : {}),
      href: null,
      performance: clampPercentage(item.accuracy),
    })),
  ].sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt));
  const abandonedHistoryItems = includeActivityItems ? uniqueBy([
    ...progressRecords.flatMap((record) => (record.recallRushAttempts || [])
      .filter((item) => item.status === "abandoned" && item.sessionId && validDate(item.completedAt))
      .map((item) => {
        const notebookId = idOf(item.notebookId) || materialNotebookId(record.material);
        const material = materialById.get(String(record.material));
        if (!notebookId || !notebookById.has(notebookId)) return null;
        return {
          id: `recall-rush:${record.material}:${item.sessionId}`,
          type: "recallRush",
          notebookId,
          notebookName: notebookById.get(notebookId).name,
          title: material?.title || "Deleted flashcard set",
          occurredAt: item.completedAt,
          detail: "Abandoned",
          result: { status: "abandoned" },
          status: "abandoned",
          performance: null,
        };
      })),
    ...recallRecords.flatMap((record) => (record.attempts || [])
      .filter((item) => item.status === "abandoned" && item.sessionId && validDate(item.completedAt))
      .map((item) => {
        const noteId = String(record.note);
        const notebookId = idOf(item.notebookId) || noteNotebookId(record.note);
        const note = noteById.get(noteId);
        if (!notebookId || !notebookById.has(notebookId)) return null;
        return {
          id: `recall-rush:${record.note}:${item.sessionId}`,
          type: "recallRush",
          notebookId,
          notebookName: notebookById.get(notebookId).name,
          title: item.noteTitle || note?.title || "Deleted note",
          occurredAt: item.completedAt,
          detail: "Abandoned",
          result: { status: "abandoned" },
          status: "abandoned",
          performance: null,
        };
      })),
  ].filter(Boolean), (item) => item.id) : [];
  const historyItems = [...activityItems, ...abandonedHistoryItems]
    .sort((first, second) => new Date(second.occurredAt) - new Date(first.occurredAt));
  const byDay = new Map();
  activityItems.forEach((item) => {
    const date = dayKey(new Date(item.occurredAt), zone);
    if (!byDay.has(date)) byDay.set(date, {
      date,
      total: 0,
      counts: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 },
      performanceTotals: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 },
      performanceCounts: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 },
      performanceTotal: 0,
      performanceCount: 0,
    });
    const day = byDay.get(date);
    day.total += 1;
    day.counts[item.type] += 1;
    if (Number.isFinite(item.performance)) {
      day.performanceTotals[item.type] += item.performance;
      day.performanceCounts[item.type] += 1;
      day.performanceTotal += item.performance;
      day.performanceCount += 1;
    }
  });
  const activityByDay = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)).map((day) => ({
    date: day.date,
    total: day.total,
    counts: day.counts,
    averagePerformance: day.performanceCount ? Math.round(day.performanceTotal / day.performanceCount) : null,
    performanceAttempts: day.performanceCount,
    performance: Object.fromEntries(Object.keys(day.counts).map((tool) => [
      tool,
      day.performanceCounts[tool] ? Math.round(day.performanceTotals[tool] / day.performanceCounts[tool]) : null,
    ])),
  }));
  const activeDates = activityByDay.map((item) => item.date);
  let longestStreak = 0;
  let run = 0;
  let previousDate = null;
  activeDates.forEach((date) => {
    run = previousDate && shiftDay(previousDate, 1) === date ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previousDate = date;
  });
  const today = dayKey(now, zone);
  const { streak, streakExpiresAt } = calculateStreak(activityItems.map((item) => ({ occurredAt: item.occurredAt })), zone, now);
  const todayWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = shiftDay(today, -((todayWeekday + 6) % 7));
  const end = shiftDay(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDay(start, i);
    const activity = byDay.get(date);
    const counts = activity?.counts || { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 };
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" }).format(new Date(`${date}T12:00:00Z`));
    return { date, weekday, active: Boolean(activity), counts };
  });
  const mostActiveDay = activityByDay.slice().sort((a, b) => b.total - a.total || a.date.localeCompare(b.date))[0] || null;
  const performanceDays = activityByDay
    .filter((day) => day.averagePerformance !== null)
    .map((day) => ({ date: day.date, value: day.averagePerformance, attempts: day.performanceAttempts }));
  const bestPerformanceDay = performanceDays.sort((a, b) => b.value - a.value || a.date.localeCompare(b.date))[0] || null;
  const result = {
    streak,
    streakExpiresAt: streak ? streakExpiresAt : null,
    longestStreak,
    activeDays: activeDates.length,
    totalActivities: activityItems.length,
    mostActiveDay,
    bestPerformanceDay,
    notebooks: notebookProgress,
    tools,
    days,
    activityByDay,
    recentActivity: activityItems.slice(0, 100),
    timezone: zone,
    week: { start, end, label: "Monday through Sunday calendar week" },
  };
  if (includeActivityItems) {
    result.activityItems = activityItems;
    result.historyItems = historyItems;
  }
  return result;
}

async function summary(req, res) {
  const zone = validZone(req.query.timezone) ? req.query.timezone : "UTC";
  return res.json(await buildSummary(req.user._id, zone));
}

function parseHistoryCursor(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
        typeof parsed.date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(parsed.date) ||
        new Date(parsed.date).toISOString() !== parsed.date ||
        typeof parsed.id !== "string" || !parsed.id || parsed.id.length > 300 ||
        Buffer.from(decoded).toString("base64url") !== value) return null;
    return parsed;
  } catch {
    return null;
  }
}

function encodeHistoryCursor(item) {
  return Buffer.from(JSON.stringify({
    date: new Date(item.occurredAt).toISOString(),
    id: item.id,
  })).toString("base64url");
}

function progressError(res, message) {
  return res.status(400).json({ error: message });
}

function attemptIsFailed(item) {
  return item.status === "out-of-lives" || item.status === "time-up" || item.status === "failed";
}

function getAttemptCounts(item) {
  if (item.type === "flashcards") {
    return {
      correct: Number.isFinite(item.result.pointsEarned) ? item.result.pointsEarned : item.result.gotIt,
      total: Number.isFinite(item.result.pointsPossible) ? item.result.pointsPossible : item.result.cardsReviewed,
    };
  }
  if (item.type === "mockExams") return { correct: item.result.correctCount, total: item.result.questionCount };
  if (item.type === "recallRush") return { correct: item.result.correct, total: item.result.answered };
  if (item.type === "matchingType") return { correct: item.result.correctMatches, total: item.result.guesses };
  return null;
}

function getHistoryResult(item) {
  if (item.type === "flashcards") {
    return {
      cardsReviewed: item.result.cardsReviewed,
      gotIt: item.result.gotIt,
      reviewAgain: item.result.reviewAgain,
      pointsEarned: item.result.pointsEarned ?? item.result.gotIt,
      pointsPossible: item.result.pointsPossible ?? item.result.cardsReviewed,
      skipped: item.result.skipped ?? Math.max(0, item.result.cardsReviewed - item.result.gotIt - item.result.reviewAgain),
    };
  }
  if (item.type === "mockExams") {
    return {
      score: item.result.score,
      correctCount: item.result.correctCount,
      questionCount: item.result.questionCount,
    };
  }
  if (item.type === "recallRush") {
    return {
      correct: item.result.correct,
      answered: item.result.answered,
      accuracy: item.result.accuracy,
      outcome: item.result.status,
      timedOut: item.result.timedOut,
    };
  }
  return {
    correctMatches: item.result.correctMatches,
    guesses: item.result.guesses,
    accuracy: item.result.accuracy,
  };
}

function buildProgressToolMetrics(items, includeFailedRuns) {
  const metrics = {};
  for (const [toolId, tool] of Object.entries(progressTools)) {
    const attempts = items.filter((item) => item.type === toolId);
    const scoredAttempts = attempts.filter((item) => includeFailedRuns || !attemptIsFailed(item));
    const counts = scoredAttempts.reduce((total, item) => {
      if (toolId === "mockExams" && !Number.isFinite(item.performance)) return total;
      const attemptCounts = getAttemptCounts(item);
      if (!attemptCounts || !Number.isFinite(attemptCounts.correct) || !Number.isFinite(attemptCounts.total) ||
          attemptCounts.correct < 0 || attemptCounts.total < 0) return total;
      return { correct: total.correct + attemptCounts.correct, total: total.total + attemptCounts.total };
    }, { correct: 0, total: 0 });
    const rate = {
      value: counts.total ? Math.round(counts.correct / counts.total * 100) : null,
      numerator: counts.correct,
      denominator: counts.total,
    };
    const failed = attempts.filter(attemptIsFailed).length;
    const completed = attempts.length - failed;
    const status = attempts.length ? "started" : "not-started";

    if (toolId === "flashcards") {
      metrics[toolId] = {
        status,
        sessions: attempts.length,
        completed,
        failed,
        cardsReviewed: counts.total,
        gotIt: counts.correct,
        pointsEarned: counts.correct,
        pointsPossible: counts.total,
        reviewAgain: scoredAttempts.reduce((total, item) => total + (item.result.reviewAgain || 0), 0),
        score: rate,
        correct: counts.correct,
        total: counts.total,
        gotItRate: rate,
        accuracy: rate.value,
        sessionsWithCardResults: attempts.filter((item) => item.detailAvailable).length,
      };
    } else if (toolId === "mockExams") {
      const awaitingReview = attempts.filter((item) => item.performance === null).length;
      const scored = scoredAttempts.filter((item) => Number.isFinite(item.performance));
      const scoreAverage = scored.length
        ? Math.round(scored.reduce((total, item) => total + item.performance, 0) / scored.length)
        : null;
      metrics[toolId] = {
        status: attempts.length ? (scored.length ? "started" : "awaiting-review") : "not-started",
        total: attempts.length,
        completed,
        failed,
        scored: scored.length,
        awaitingReview,
        correct: counts.correct,
        questionCount: counts.total,
        average: { ...rate, value: counts.total ? rate.value : scoreAverage },
        accuracy: counts.total ? rate.value : scoreAverage,
      };
    } else if (toolId === "recallRush") {
      const passed = scoredAttempts.filter((item) => Number.isFinite(item.performance) && item.performance >= PROGRESS_PASS_THRESHOLD).length;
      metrics[toolId] = {
        status,
        attempts: attempts.length,
        completed,
        failed,
        correct: counts.correct,
        answered: counts.total,
        averageAccuracy: rate,
        accuracy: rate.value,
        passed,
        passThreshold: PROGRESS_PASS_THRESHOLD,
        passRate: { value: scoredAttempts.length ? Math.round(passed / scoredAttempts.length * 100) : null, numerator: passed, denominator: scoredAttempts.length },
        timedOut: attempts.filter((item) => item.details?.timedOut === true).length,
        attemptsWithTimeoutDetail: attempts.filter((item) => item.detailAvailable).length,
      };
    } else {
      metrics[toolId] = {
        status,
        attempts: attempts.length,
        completed,
        failed,
        correctMatches: counts.correct,
        guesses: counts.total,
        correct: counts.correct,
        total: counts.total,
        averageAccuracy: rate,
        accuracy: rate.value,
        attemptsWithMissedTerms: attempts.filter((item) => item.detailAvailable).length,
      };
    }

    metrics[toolId].countedAttempts = toolId === "mockExams" ? metrics[toolId].scored : scoredAttempts.length;
    metrics[toolId].tool = tool.label;
    metrics[toolId].href = tool.href;
  }
  const overall = Object.values(metrics).reduce((total, metric) => ({
    correct: total.correct + metric.correct,
    total: total.total + (metric.questionCount ?? metric.total ?? metric.answered ?? metric.guesses ?? 0),
  }), { correct: 0, total: 0 });
  return {
    tools: metrics,
    overallAccuracy: {
      correct: overall.correct,
      total: overall.total,
      value: overall.total ? Math.round(overall.correct / overall.total * 100) : null,
    },
  };
}

async function progress(req, res) {
  const query = req.query;
  const allowed = new Set(["notebookId", "year", "range", "tool", "historyLimit", "historyCursor", "timezone", "includeFailed"]);
  if (Object.keys(query).some((key) => !allowed.has(key))) return progressError(res, "Progress query contains an unsupported parameter.");
  const notebookId = query.notebookId === undefined ? "all" : query.notebookId;
  if (typeof notebookId !== "string" || (notebookId !== "all" && !mongoose.isValidObjectId(notebookId))) {
    return progressError(res, "Notebook ID must be 'all' or a valid notebook ID.");
  }
  const range = query.range === undefined ? "all" : query.range;
  if (typeof range !== "string" || !["7d", "30d", "90d", "all"].includes(range)) {
    return progressError(res, "Range must be 7d, 30d, 90d, or all.");
  }
  const tool = query.tool === undefined ? "all" : query.tool;
  if (typeof tool !== "string" || (tool !== "all" && !Object.prototype.hasOwnProperty.call(progressTools, tool))) {
    return progressError(res, "Tool is not supported.");
  }
  const includeFailedRuns = query.includeFailed === undefined ? true : query.includeFailed === "true";
  if (query.includeFailed !== undefined && !["true", "false"].includes(query.includeFailed)) {
    return progressError(res, "Include failed must be true or false.");
  }
  const historyLimitValue = query.historyLimit === undefined ? "20" : query.historyLimit;
  if (typeof historyLimitValue !== "string" || !/^\d+$/.test(historyLimitValue) ||
      Number(historyLimitValue) < 1 || Number(historyLimitValue) > 50) {
    return progressError(res, "History limit must be between 1 and 50.");
  }
  const historyLimit = Number(historyLimitValue);
  const cursor = query.historyCursor === undefined ? null : parseHistoryCursor(query.historyCursor);
  if (query.historyCursor !== undefined && !cursor) return progressError(res, "History cursor is invalid.");
  if (!validZone(query.timezone)) return progressError(res, "Timezone must be a valid IANA timezone.");
  const zone = query.timezone;
  let year;
  if (query.year === undefined) {
    year = Number(dayKey(new Date(), zone).slice(0, 4));
  } else if (typeof query.year === "string" && /^\d{4}$/.test(query.year) &&
      Number(query.year) >= 1970 && Number(query.year) <= 9999) {
    year = Number(query.year);
  } else {
    return progressError(res, "Year must be a four-digit year between 1970 and 9999.");
  }

  let selectedNotebook = null;
  if (notebookId !== "all") {
    selectedNotebook = await Notebook.findOne({ _id: notebookId, user: req.user._id }).select("_id name").lean();
    if (!selectedNotebook) return res.status(404).json({ error: "Notebook not found." });
  }

  const now = new Date();
  const summaryData = await buildSummary(req.user._id, zone, now, true);
  const subjectItems = summaryData.activityItems.filter((item) =>
    notebookId === "all" || item.notebookId === String(selectedNotebook._id));
  const subjectHistory = summaryData.historyItems.filter((item) =>
    notebookId === "all" || item.notebookId === String(selectedNotebook._id));
  const lastStudiedAt = subjectItems[0]?.occurredAt || null;
  const today = dayKey(now, zone);
  const rangeDays = { "7d": 7, "30d": 30, "90d": 90 }[range];
  const rangeStart = rangeDays ? shiftDay(today, -(rangeDays - 1)) : null;
  const rangeItems = subjectItems.filter((item) => {
    if (!rangeStart) return true;
    const date = dayKey(new Date(item.occurredAt), zone);
    return date >= rangeStart && date <= today;
  });
  const completedCount = rangeItems.length;
  const availableDates = [...new Set(subjectItems.map((item) => dayKey(new Date(item.occurredAt), zone)))].sort();
  let longestStreak = 0;
  let run = 0;
  let previousDate = null;
  for (const date of availableDates) {
    run = previousDate && shiftDay(previousDate, 1) === date ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previousDate = date;
  }
  const { streak } = calculateStreak(subjectItems.map((item) => ({ occurredAt: item.occurredAt })), zone, now);
  const insightActivities = subjectItems.length;
  const allToolsTried = Object.keys(progressTools).every((toolId) =>
    subjectItems.some((item) => item.type === toolId));
  const insights = allToolsTried
    ? { available: true, completedActivities: insightActivities, basedOn: `Based on ${insightActivities} completed activities` }
    : { available: false, completedActivities: insightActivities, basedOn: null };

  const heatmapCounts = new Map();
  subjectHistory.forEach((item) => {
    if (!includeFailedRuns && (item.status === "abandoned" || attemptIsFailed(item))) return;
    const date = dayKey(new Date(item.occurredAt), zone);
    if (!date.startsWith(`${year}-`)) return;
    if (!heatmapCounts.has(date)) {
      heatmapCounts.set(date, { count: 0, counts: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 } });
    }
    const day = heatmapCounts.get(date);
    day.count += 1;
    day.counts[item.type] += 1;
  });
  const yearStart = `${year}-01-01`;
  const daysInYear = (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;
  const heatmapDays = Array.from({ length: daysInYear }, (_, index) => {
    const date = shiftDay(yearStart, index);
    const day = heatmapCounts.get(date);
    return { date, count: day?.count || 0, counts: day?.counts || { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 } };
  });

  const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekdayTotals = Array(7).fill(0);
  const trendByDay = new Map();
  for (const item of rangeItems) {
    if (tool !== "all" && item.type !== tool) continue;
    const date = dayKey(new Date(item.occurredAt), zone);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    weekdayTotals[weekday] += 1;
    if (!trendByDay.has(date)) {
      trendByDay.set(date, {
        date,
        counts: { flashcards: 0, mockExams: 0, recallRush: 0, matchingType: 0 },
        scores: Object.fromEntries(Object.keys(progressTools).map((toolId) => [toolId, { correct: 0, total: 0 }])),
      });
    }
    const day = trendByDay.get(date);
    day.counts[item.type] += 1;
    if (!includeFailedRuns && attemptIsFailed(item)) continue;
    const counts = getAttemptCounts(item);
    if (counts && Number.isFinite(counts.correct) && Number.isFinite(counts.total) && counts.total > 0) {
      day.scores[item.type].correct += counts.correct;
      day.scores[item.type].total += counts.total;
    }
  }
  const weekdayCounts = weekdayNames.map((weekday, index) => ({ weekday, count: weekdayTotals[index] }));
  const trend = [...trendByDay.values()].sort((first, second) => first.date.localeCompare(second.date))
    .map((day) => ({
      date: day.date,
      counts: day.counts,
      scores: Object.fromEntries(Object.keys(day.scores).map((toolId) => [
        toolId,
        day.scores[toolId].total
          ? Math.round(day.scores[toolId].correct / day.scores[toolId].total * 100)
          : null,
      ])),
    }));

  const selectedHistory = subjectHistory.filter((item) =>
    tool === "all" || item.type === tool)
    .sort((first, second) => new Date(second.occurredAt) - new Date(first.occurredAt) || second.id.localeCompare(first.id));
  const afterCursor = cursor
    ? selectedHistory.filter((item) => {
      const date = new Date(item.occurredAt).toISOString();
      return date < cursor.date || (date === cursor.date && item.id < cursor.id);
    })
    : selectedHistory;
  const historyPage = afterCursor.slice(0, historyLimit + 1);
  const hasMore = historyPage.length > historyLimit;
  const pageItems = historyPage.slice(0, historyLimit).map((item) => ({
    id: item.id,
    tool: item.type,
    title: item.title,
    notebookId: item.notebookId,
    notebookName: item.notebookName,
    occurredAt: item.occurredAt,
    score: Number.isFinite(item.performance) ? item.performance : null,
    status: item.status === "abandoned" ? "abandoned" : attemptIsFailed(item) ? "failed" : "completed",
    outcome: item.status || "completed",
    awaitingReview: item.type === "mockExams" && item.performance === null,
    result: getHistoryResult(item),
    href: item.href,
    detailAvailable: item.detailAvailable === true,
    details: item.detailAvailable === true ? item.details : null,
  }));
  const nextCursor = hasMore && pageItems.length ? encodeHistoryCursor(pageItems[pageItems.length - 1]) : null;

  const { tools: toolMetrics, overallAccuracy } = buildProgressToolMetrics(rangeItems, includeFailedRuns);
  const { tools: allTimeToolMetrics } = buildProgressToolMetrics(subjectItems, includeFailedRuns);
  const allTimeToolHistoryCounts = Object.fromEntries(
    Object.keys(progressTools).map((toolId) => [
      toolId,
      subjectItems.filter((item) => item.type === toolId).length,
    ]),
  );
  const notebookProgress = summaryData.notebooks.map((notebook) => {
    const items = rangeItems.filter((item) => item.notebookId === notebook.notebookId);
    const { tools, overallAccuracy: overall } = buildProgressToolMetrics(items, includeFailedRuns);
    const allTimeItems = subjectItems.filter((item) => item.notebookId === notebook.notebookId);
    const { tools: allTimeTools } = buildProgressToolMetrics(allTimeItems, includeFailedRuns);
    const allTimeToolHistoryCounts = Object.fromEntries(
      Object.keys(progressTools).map((toolId) => [
        toolId,
        allTimeItems.filter((item) => item.type === toolId).length,
      ]),
    );
    const toolScores = Object.entries(tools).filter(([, metric]) => Number.isFinite(metric.accuracy))
      .map(([toolId, metric]) => ({
        toolId,
        tool: progressTools[toolId].label,
        score: metric.accuracy,
        sessionCount: metric.sessions ?? metric.attempts ?? metric.total,
      }));
    const allTimeToolScores = Object.entries(allTimeTools).filter(([, metric]) => Number.isFinite(metric.accuracy))
      .map(([toolId, metric]) => ({
        toolId,
        tool: progressTools[toolId].label,
        score: metric.accuracy,
        sessionCount: metric.sessions ?? metric.attempts ?? metric.total,
      }));
    const scoredSessionCount = toolScores.reduce((total, item) => total + item.sessionCount, 0);
    const best = toolScores.reduce((current, item) => !current || item.score > current.score ? item : current, null);
    const weakest = toolScores.reduce((current, item) => !current || item.score < current.score ? item : current, null);
    return {
      notebookId: notebook.notebookId,
      notebookName: notebook.notebookName,
      progressPercentage: overall.value,
      scoredSessionCount,
      completedCount: items.length,
      allTimeCompletedCount: allTimeItems.length,
      allTimeToolHistoryCounts,
      allTimeToolScores,
      toolScores,
      doingBest: best ? { tool: best.tool, score: best.score } : null,
      needsImprovement: weakest ? { tool: weakest.tool, score: weakest.score } : null,
      recommendations: [],
    };
  });
  const matching = rangeItems.filter((item) => item.type === "matchingType" && item.detailAvailable && Number.isFinite(item.performance));
  const perNoteMatching = new Map();
  matching.forEach((item) => {
    if (!item.noteId || !item.notebookId || (!includeFailedRuns && attemptIsFailed(item))) return;
    const previous = perNoteMatching.get(item.noteId) || { noteId: item.noteId, title: item.title, correct: 0, total: 0, count: 0 };
    previous.correct += item.result.correctMatches;
    previous.total += item.result.guesses;
    previous.count += 1;
    perNoteMatching.set(item.noteId, previous);
  });
  const perNote = [...perNoteMatching.values()].map((item) => ({
    noteId: item.noteId,
    title: item.title,
    matchingTypeAverage: item.total ? Math.round(item.correct / item.total * 100) : null,
    completed: item.count,
    detailAvailable: true,
  }));

  const todayWeekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const weekStart = shiftDay(today, -((todayWeekday + 6) % 7));
  const weekEnd = shiftDay(weekStart, 6);
  const sessionsThisWeek = subjectItems.filter((item) => {
    const date = dayKey(new Date(item.occurredAt), zone);
    return date >= weekStart && date <= today;
  }).length;
  const weekStartUtc = localDateTimeToUtc(weekStart, "00:00", zone);
  const weekEndUtc = localDateTimeToUtc(shiftDay(weekStart, 7), "00:00", zone);
  const focusEvents = await LearningActivity.find({
    user: req.user._id,
    type: "pomodoro-completed",
    occurredAt: { $gte: weekStartUtc, $lt: weekEndUtc },
  }).select("reference notebookId durationMinutes durationSeconds occurredAt").lean();
  const ownedNotebookIds = new Set(summaryData.notebooks.map((item) => item.notebookId));
  const legacyFocusNoteIds = focusEvents
    .filter((item) => !item.notebookId && !ownedNotebookIds.has(String(item.reference)))
    .map((item) => item.reference);
  const focusNotes = legacyFocusNoteIds.length
    ? await Note.find({ _id: { $in: legacyFocusNoteIds }, user: req.user._id }).select("_id notebook").lean()
    : [];
  const focusNotebookByNote = new Map(focusNotes.map((item) => [String(item._id), String(item.notebook)]));
  const focusSeconds = focusEvents.reduce((total, item) => {
    const reference = String(item.reference);
    const itemNotebookId = item.notebookId
      ? String(item.notebookId)
      : ownedNotebookIds.has(reference) ? reference : focusNotebookByNote.get(reference);
    if (!itemNotebookId || !ownedNotebookIds.has(itemNotebookId) ||
        (notebookId !== "all" && itemNotebookId !== String(selectedNotebook._id))) return total;
    const seconds = Number.isInteger(item.durationSeconds) && item.durationSeconds > 0
      ? item.durationSeconds
      : (Number(item.durationMinutes) || 0) * 60;
    return {
      today: total.today + (dayKey(new Date(item.occurredAt), zone) === today ? seconds : 0),
      week: total.week + seconds,
    };
  }, { today: 0, week: 0 });

  return res.json({
    subject: {
      notebookId: notebookId,
      name: selectedNotebook?.name || "All subjects",
      lastStudiedAt,
    },
    range,
    tool,
    includeFailed: includeFailedRuns,
    year,
    timezone: zone,
    completedCount,
    failedCount: rangeItems.filter(attemptIsFailed).length,
    abandonedCount: subjectHistory.filter((item) => {
      if (item.status !== "abandoned") return false;
      if (!rangeStart) return true;
      const date = dayKey(new Date(item.occurredAt), zone);
      return date >= rangeStart && date <= today;
    }).length,
    currentStreak: streak,
    longestStreak,
    sessionsThisWeek,
    studySecondsToday: focusSeconds.today,
    studySecondsThisWeek: focusSeconds.week,
    studyMinutesToday: Math.floor(focusSeconds.today / 60),
    studyMinutesThisWeek: Math.floor(focusSeconds.week / 60),
    week: { start: weekStart, end: weekEnd },
    passThreshold: PROGRESS_PASS_THRESHOLD,
    overallAccuracy,
    notebooks: notebookProgress,
    insights,
    heatmapDays,
    weekdayCounts,
    trend,
    allTimeCompletedCount: subjectItems.length,
    allTimeToolHistoryCounts,
    allTimeToolMetrics,
    toolMetrics,
    perNote,
    history: { items: pageItems, nextCursor },
  });
}

async function insights(req, res) {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  if (Object.keys(body).some((key) => !["timezone", "notebookId"].includes(key))) {
    return res.status(400).json({ error: "Insights request contains an unsupported field." });
  }
  if (body.timezone !== undefined && !validZone(body.timezone)) {
    return res.status(400).json({ error: "Timezone must be a valid IANA timezone." });
  }
  const zone = body.timezone || "UTC";
  const notebookId = body.notebookId === undefined ? "all" : body.notebookId;
  if (typeof notebookId !== "string" || (notebookId !== "all" && !mongoose.isValidObjectId(notebookId))) {
    return res.status(400).json({ error: "Notebook ID must be 'all' or a valid notebook ID." });
  }
  let selectedNotebook = null;
  if (notebookId !== "all") {
    selectedNotebook = await Notebook.findOne({ _id: notebookId, user: req.user._id }).select("_id name").lean();
    if (!selectedNotebook) return res.status(404).json({ error: "Notebook not found." });
  }
  const progressData = await buildSummary(req.user._id, zone, new Date(), true);
  const selectedItems = progressData.activityItems.filter((item) =>
    notebookId === "all" || item.notebookId === String(selectedNotebook._id));
  const countsByNotebook = new Map();
  selectedItems.forEach((item) => {
    const id = item.notebookId || "all";
    countsByNotebook.set(id, (countsByNotebook.get(id) || 0) + 1);
  });
  const data = progressData.notebooks.flatMap((notebook) => {
    const items = selectedItems.filter((item) => item.notebookId === notebook.notebookId);
    const completedByTool = Object.fromEntries(Object.keys(progressTools).map((toolId) => [
      toolId,
      items.filter((item) => item.type === toolId).length,
    ]));
    if ((notebookId !== "all" && notebook.notebookId !== String(selectedNotebook._id)) ||
        Object.values(completedByTool).some((count) => count === 0)) return [];
    const { tools } = buildProgressToolMetrics(items, true);
    const matchingNotes = new Map();
    items.forEach((item) => {
      if (item.type !== "matchingType" || !item.noteId || !Number.isFinite(item.performance)) return;
      const note = matchingNotes.get(item.noteId) || { noteId: item.noteId, attempts: 0, accuracyTotal: 0 };
      note.attempts += 1;
      note.accuracyTotal += item.performance;
      matchingNotes.set(item.noteId, note);
    });
    const toolScores = Object.entries(tools)
      .filter(([, metric]) => Number.isFinite(metric.accuracy))
      .map(([toolId, metric]) => ({
        toolId,
        tool: progressTools[toolId].label,
        score: metric.accuracy,
        sessionCount: metric.sessions ?? metric.attempts ?? metric.total,
      }));
    const doingBest = toolScores.reduce((current, item) => !current || item.score > current.score ? item : current, null);
    return [{
      notebookId: notebook.notebookId,
      notebookName: notebook.notebookName,
      completedActivities: items.length,
      doingBest: doingBest ? { tool: doingBest.tool, score: doingBest.score } : null,
      toolScores,
      matchingNotes: [...matchingNotes.values()].map(({ noteId, attempts, accuracyTotal }) => ({
        noteId,
        attempts,
        averageAccuracy: Math.round(accuracyTotal / attempts),
      })),
      completedByTool,
    }];
  });
  if (!data.length) return res.json({ insights: { notebooks: [] }, reason: "not-enough-data" });
  const prompt = `For each notebook, write one short insight paragraph and 1 to 3 concrete practice suggestions using only its saved results. Treat notebooks independently and never compare subjects. Focus the insight and suggestions on doingBest, the tool with the highest scored performance. Do not target needs or weaknesses, invent scores, topics, or completed work, or include numeric scores or percentages; the UI displays exact scores separately. If doingBest is null, avoid claiming that the learner excels at a tool and use only completedByTool for neutral practice suggestions. Matching Type is generated from one existing note selected by the learner; it is not a standalone activity or material to create. Never recommend creating a new Matching Type. If recommending Matching Type, refer to practicing from an existing note and use only a noteId listed in matchingNotes. Return JSON with exactly one field, notebooks: an array with one object per supplied notebook, each containing notebookId (copied exactly), insight (a concise paragraph, up to 500 characters), and recommendations (1 to 3 short strings, each up to 240 characters). Do not include any notebook with insufficient supplied data.\n\nSTUDY DATA: ${JSON.stringify(data)}`;
  try {
    const raw = await completeChat([
      { role: "system", content: "You are Finnie, an evidence-based learning coach. Use only the supplied notebook-specific study data. Keep advice concise, concrete, and non-judgmental. Never infer activity from time, notes, or page visits." },
      { role: "user", content: prompt },
    ], {
      temperature: 0.2,
      maxCompletionTokens: Math.min(
        MAX_INSIGHT_COMPLETION_TOKENS,
        Math.max(INSIGHT_COMPLETION_TOKENS_PER_NOTEBOOK, data.length * INSIGHT_COMPLETION_TOKENS_PER_NOTEBOOK),
      ),
      includeReasoning: false,
      reasoningEffort: "low",
      json: true,
    });
    let result;
    try { result = JSON.parse(raw); } catch {
      const error = new Error("Finnie returned an invalid notebook insight response.");
      error.statusCode = 502;
      throw error;
    }
    const expectedIds = new Set(data.map((item) => item.notebookId));
    const seenIds = new Set();
    const validNotebooks = Array.isArray(result.notebooks) &&
      result.notebooks.length === data.length &&
      result.notebooks.every((item) => {
        if (!item || !expectedIds.has(item.notebookId) || seenIds.has(item.notebookId) ||
            typeof item.insight !== "string" || item.insight.trim().length < 1 ||
            item.insight.trim().length > 500 ||
            /-?\d+(?:\.\d+)?\s*(?:%|percent)/i.test(item.insight) ||
            !Array.isArray(item.recommendations) || item.recommendations.length < 1 ||
            item.recommendations.length > 3 ||
            !item.recommendations.every((value) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= 240 && !/-?\d+(?:\.\d+)?\s*(?:%|percent)/i.test(value))) return false;
        seenIds.add(item.notebookId);
        return true;
      });
    if (!validNotebooks) {
      const error = new Error("Finnie returned an invalid notebook insight response.");
      error.statusCode = 502;
      throw error;
    }
    return res.json({ insights: {
      notebooks: result.notebooks.map((item) => {
        const source = data.find((entry) => entry.notebookId === item.notebookId);
        const preferredTool = source.doingBest?.tool
          ? Object.keys(progressTools).find((key) => progressTools[key].label === source.doingBest.tool)
          : Object.keys(progressTools).sort((first, second) => source.completedByTool[second] - source.completedByTool[first])[0];
        const tool = progressTools[preferredTool];
        const bestMatchingNote = source.matchingNotes
          .slice()
          .sort((first, second) => second.averageAccuracy - first.averageAccuracy || second.attempts - first.attempts)[0];
        const href = preferredTool === "matchingType"
          ? bestMatchingNote
            ? `${tool.href}/${encodeURIComponent(item.notebookId)}/${encodeURIComponent(bestMatchingNote.noteId)}`
            : `${tool.href}/${encodeURIComponent(item.notebookId)}`
          : tool.href;
        return {
          notebookId: item.notebookId,
          completedActivities: source.completedActivities,
          basedOn: `Based on ${source.completedActivities} completed activities`,
          doingBest: source.doingBest,
          insight: item.insight.trim(),
          recommendations: preferredTool === "matchingType"
            ? [{
              text: "Practice Matching Type using an existing note; each round is generated from the note you select.",
              action: { label: `Practice ${tool.label}`, href },
            }]
            : item.recommendations.map((value) => ({
              text: value.trim(),
              action: { label: `Practice ${tool.label}`, href },
            })),
        };
      }),
    } });
  } catch (error) {
    console.error("Notebook learning insights failed:", error.message);
    return res.status(error.statusCode || 502).json({ error: "AI notebook insights are unavailable right now. Please try again." });
  }
}

module.exports = { record, recordFocusSession, summary, progress, insights, dayKey, calculateStreak };
