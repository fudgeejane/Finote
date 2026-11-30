const mongoose = require("mongoose");

const NoteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    notebook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notebook",
      required: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "Untitled note",
    },
    content: {
      type: String,
      maxlength: 750000,
      default: "",
    },
    sourceFile: {
      filename: { type: String, maxlength: 255 },
      mimeType: { type: String, maxlength: 120 },
      size: { type: Number, min: 1, max: 8 * 1024 * 1024 },
      documentMetadata: {
        title: { type: String, maxlength: 255 },
        author: { type: String, maxlength: 120 },
        lastModifiedBy: { type: String, maxlength: 120 },
        subject: { type: String, maxlength: 255 },
        description: { type: String, maxlength: 1000 },
        created: Date,
        modified: Date,
        pages: { type: Number, min: 1, max: 100000 },
        language: { type: String, maxlength: 35 },
        keywords: { type: String, maxlength: 1000 },
      },
      data: { type: Buffer, select: false },
    },
    legacyId: {
      type: String,
      maxlength: 128,
      default: undefined,
    },
    createId: { type: String, maxlength: 100, default: undefined },
  },
  { timestamps: true, collection: "notes" }
);

NoteSchema.index({ user: 1, notebook: 1, updatedAt: -1 });
NoteSchema.index({ user: 1, createId: 1 }, { unique: true, partialFilterExpression: { createId: { $type: "string" } } });
NoteSchema.index(
  { user: 1, legacyId: 1 },
  { unique: true, partialFilterExpression: { legacyId: { $type: "string" } } }
);

module.exports = mongoose.models.Note || mongoose.model("Note", NoteSchema);
