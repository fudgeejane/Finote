const mongoose = require("mongoose");

const cardResultSchema = new mongoose.Schema({
  cardIndex: { type: Number, min: 0 },
  rating: { type: String, enum: ["got-it", "review-again"] },
}, { _id: false });

const learningActivitySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  eventId: { type: String, required: true, maxlength: 180 },
  type: { type: String, enum: ["note-created", "flashcards-completed", "mock-exam-submitted", "pomodoro-completed"], required: true },
  reference: { type: mongoose.Schema.Types.ObjectId, required: true },
  notebookId: { type: mongoose.Schema.Types.ObjectId, ref: "Notebook", default: null },
  title: { type: String, default: "", maxlength: 120 },
  score: { type: Number, min: 0, max: 100, default: null },
  correctCount: { type: Number, min: 0, default: undefined },
  questionCount: { type: Number, min: 0, default: undefined },
  session: { type: String, default: "" },
  cardsReviewed: { type: Number, min: 0, default: 0 },
  gotIt: { type: Number, min: 0, default: 0 },
  reviewAgain: { type: Number, min: 0, default: 0 },
  cardResults: { type: [cardResultSchema], default: undefined },
  timedOut: { type: Boolean, default: undefined },
  missedTerms: { type: [String], default: undefined },
  durationMinutes: { type: Number, min: 1, max: 720, default: null },
  durationSeconds: { type: Number, min: 1, max: 86400, default: undefined },
  timezone: { type: String, required: true },
  occurredAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, collection: "learning_activities" });
learningActivitySchema.index({ user: 1, eventId: 1 }, { unique: true });
learningActivitySchema.index({ user: 1, occurredAt: 1 });
learningActivitySchema.index({ user: 1, type: 1, occurredAt: 1 });
module.exports = mongoose.models.LearningActivity || mongoose.model("LearningActivity", learningActivitySchema);
