const mongoose = require("mongoose");

const matchingEntrySchema = new mongoose.Schema({
  term: { type: String, required: true },
  definition: { type: String, required: true },
}, { _id: false });

const notebookMatchingBatchSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  notebook: { type: mongoose.Schema.Types.ObjectId, ref: "Notebook", required: true },
  note: { type: mongoose.Schema.Types.ObjectId, ref: "Note", required: true },
  noteUpdatedAt: { type: Date, required: true },
  batchIndex: { type: Number, required: true },
  entries: { type: [matchingEntrySchema], required: true, default: [] },
}, { timestamps: true, collection: "notebook_matching_batches" });

notebookMatchingBatchSchema.index(
  { user: 1, notebook: 1, note: 1, noteUpdatedAt: 1, batchIndex: 1 },
  { unique: true }
);

module.exports = mongoose.models.NotebookMatchingBatch
  || mongoose.model("NotebookMatchingBatch", notebookMatchingBatchSchema);
