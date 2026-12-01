const mongoose = require("mongoose");
const LearningActivity = require("../models/LearningActivity");
const Note = require("../models/Note");
const Notebook = require("../models/Notebook");
const { validZone } = require("../utils/recordLearningActivity");
const { recordLearningActivity } = require("../utils/recordLearningActivity");
const { localDateTimeToUtc } = require("../utils/ZonedDateTime");

const dayKey = (date, zone) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const shiftDay = (key, offset) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10); };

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
  const allowed = ["noteId", "notebookId", "sessionId", "durationMinutes", "timezone"];
  const hasNote = mongoose.isValidObjectId(body.noteId);
  const hasNotebook = mongoose.isValidObjectId(body.notebookId);
  if (Object.keys(body).some((key) => !allowed.includes(key)) ||
      (hasNote === hasNotebook) ||
      (body.noteId !== undefined && !hasNote) ||
      (body.notebookId !== undefined && !hasNotebook) ||
      typeof body.sessionId !== "string" || !/^[\w-]{1,100}$/.test(body.sessionId) ||
      !Number.isInteger(body.durationMinutes) || body.durationMinutes < 1 || body.durationMinutes > 120 ||
      !validZone(body.timezone)) {
    return res.status(400).json({ error: "Completed focus session is invalid." });
  }
  const source = hasNote
    ? await Note.findOne({ _id: body.noteId, user: req.user._id }).select("_id title").lean()
    : await Notebook.findOne({ _id: body.notebookId, user: req.user._id }).select("_id name").lean();
  if (!source) return res.status(404).json({ error: hasNote ? "Note not found." : "Notebook not found." });
  const referenceId = source._id;
  const title = hasNote ? source.title : source.name;
  const eventId = `pomodoro:${hasNote ? "note" : "notebook"}:${referenceId}:${body.sessionId}`;
  const event = await recordLearningActivity({
    user: req.user._id,
    eventId,
    type: "pomodoro-completed",
    reference: referenceId,
    title,
    session: body.sessionId,
    durationMinutes: body.durationMinutes,
    timezone: body.timezone,
  });
  return res.status(201).json({ session: { completedAt: event.occurredAt, durationMinutes: event.durationMinutes, title: event.title, reference: String(referenceId) } });
}

async function summary(req, res) {
  const zone = validZone(req.query.timezone) ? req.query.timezone : "UTC";
  const user = new mongoose.Types.ObjectId(req.user._id);
  const events = await LearningActivity.find({ user, type: { $in: ["note-created", "flashcards-completed", "mock-exam-submitted", "pomodoro-completed"] } })
    .sort({ occurredAt: -1 }).limit(10000).select("type reference title score session cardsReviewed gotIt reviewAgain durationMinutes timezone occurredAt").lean();
  const now = new Date();
  const today = dayKey(now, zone);
  const { streak, streakExpiresAt } = calculateStreak(events, zone, now);
  const todayWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = shiftDay(today, -((todayWeekday + 6) % 7));
  const end = shiftDay(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDay(start, i);
    const todaysEvents = events.filter((item) => dayKey(item.occurredAt, zone) === date);
    const types = { "note-created": 0, "flashcards-completed": 0, "mock-exam-submitted": 0, "pomodoro-completed": 0 };
    todaysEvents.forEach((item) => { types[item.type] += 1; });
    const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" }).format(new Date(`${date}T12:00:00Z`));
    return { date, weekday, active: todaysEvents.length > 0, counts: types };
  });
  const exams = events.filter((item) => item.type === "mock-exam-submitted").sort((a,b) => a.occurredAt - b.occurredAt);
  const scored = exams.filter((item) => Number.isFinite(item.score));
  const average = scored.length ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length) : null;
  const sessions = events.filter((item) => item.type === "flashcards-completed");
  const materialIds = [...new Set([...exams, ...sessions].map((item) => String(item.reference)))].filter(mongoose.isValidObjectId);
  const StudyMaterial = require("../models/StudyMaterial");
  const materials = materialIds.length ? await StudyMaterial.find({ _id: { $in: materialIds }, user }).select("_id title type").lean() : [];
  const titles = new Map(materials.map((item) => [String(item._id), item.title]));
  const notes = events.filter((item) => item.type === "note-created").slice(0, 20);
  const noteIds = notes.map((item) => item.reference).filter((id) => mongoose.isValidObjectId(id));
  const ownedNotes = noteIds.length ? await require("../models/Note").find({ _id: { $in: noteIds }, user }).select("_id title notebook").lean() : [];
  const notesById = new Map(ownedNotes.map((item) => [String(item._id), item]));
  const recentAttempts = exams.slice(-20).reverse().map((item) => ({ materialId: String(item.reference), title: titles.get(String(item.reference)) || item.title || "Deleted study material", reviewable: titles.has(String(item.reference)), score: Number.isFinite(item.score) ? item.score : null, completedAt: item.occurredAt }));
  const recentSessions = sessions.slice(-20).reverse().map((item) => ({ materialId: String(item.reference), title: item.title || titles.get(String(item.reference)) || "Deleted study material", completedAt: item.occurredAt, cardsReviewed: item.cardsReviewed || 0, gotIt: item.gotIt || 0, reviewAgain: item.reviewAgain || 0 }));
  const recentActivity = [
    ...recentAttempts.map((item) => ({ type: "mock-exam-submitted", title: item.title, occurredAt: item.completedAt, detail: item.score == null ? "Ungraded exam submission" : `Scored ${item.score}%`, score: item.score, href: item.reviewable ? `/mock-exams/${encodeURIComponent(item.materialId)}` : null })),
    ...recentSessions.map((item) => ({ type: "flashcards-completed", title: item.title, occurredAt: item.completedAt, detail: `${item.cardsReviewed} cards · ${item.gotIt} got it · ${item.reviewAgain} review again`, href: titles.has(item.materialId) ? `/flashcards/${encodeURIComponent(item.materialId)}` : null })),
    ...events.filter((item) => item.type === "pomodoro-completed").slice(0, 20).map((item) => ({ type: "pomodoro-completed", title: item.title || "Focus session", occurredAt: item.occurredAt, detail: `${item.durationMinutes || 0} focused minutes`, href: null })),
    ...notes.map((item) => {
      const note = notesById.get(String(item.reference));
      return { type: "note-created", title: note?.title || item.title || "Deleted note", occurredAt: item.occurredAt, detail: "Note created", href: note ? `/notes?notebookId=${encodeURIComponent(String(note.notebook))}` : null };
    }),
  ].sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt)).slice(0, 20);
  return res.json({ streak, streakExpiresAt: streak ? streakExpiresAt : null, days, timezone: zone, week: { start, end, label: "Monday through Sunday calendar week" }, exams: { total: exams.length, scored: scored.length, average, trend: scored.slice(-20).map(({ score, occurredAt }) => ({ score, date: occurredAt })), recent: recentAttempts }, flashcards: { sessions: sessions.length, cardsReviewed: sessions.reduce((sum, item) => sum + (item.cardsReviewed || 0), 0), gotIt: sessions.reduce((sum, item) => sum + (item.gotIt || 0), 0), reviewAgain: sessions.reduce((sum, item) => sum + (item.reviewAgain || 0), 0), recent: recentSessions }, recentActivity });
}
module.exports = { record, recordFocusSession, summary, dayKey, calculateStreak };
