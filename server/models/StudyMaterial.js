const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, maxlength: 100 },
    type: { type: String, required: true, maxlength: 60 },
    prompt: { type: String, required: true, maxlength: 5000 },
    options: { type: [String], default: undefined },
    answerItems: { type: [String], default: undefined },
    matchingTerms: { type: [String], default: undefined },
    matchingOptions: { type: [String], default: undefined },
    answer: { type: String, required: true, maxlength: 5000 },
    explanation: { type: String, default: "", maxlength: 5000 },
  },
  { _id: false, id: false }
);

const flashcardSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, maxlength: 2000 },
    answer: { type: String, required: true, maxlength: 5000 },
  },
  { _id: false }
);

const studyMaterialSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["mock-exams", "flashcards"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, default: "", maxlength: 1000 },
    instructions: { type: String, trim: true, default: "", maxlength: 1000 },
    durationMinutes: { type: Number, min: 1, max: 240, default: undefined },
    questionTypes: { type: [String], default: undefined },
    sourceNotebook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notebook",
      required: true,
    },
    sourceNotes: [
      {
        note: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Note",
          required: true,
        },
        title: { type: String, required: true, maxlength: 120 },
      },
    ],
    questions: { type: [questionSchema], default: undefined },
    cards: { type: [flashcardSchema], default: undefined },
  },
  { timestamps: true, collection: "study_materials" }
);

studyMaterialSchema.index({ user: 1, type: 1, updatedAt: -1 });

module.exports =
  mongoose.models.StudyMaterial ||
  mongoose.model("StudyMaterial", studyMaterialSchema);
