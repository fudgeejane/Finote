const mongoose = require("mongoose");

const notebookMatchingProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  notebook: { type: mongoose.Schema.Types.ObjectId, ref: "Notebook", required: true },
  attempts: { type: [mongoose.Schema.Types.Mixed], default: [] },
}, { timestamps: true, collection: "notebook_matching_progress" });

notebookMatchingProgressSchema.index({ user: 1, notebook: 1 }, { unique: true });
module.exports = mongoose.models.NotebookMatchingProgress
  || mongoose.model("NotebookMatchingProgress", notebookMatchingProgressSchema);
