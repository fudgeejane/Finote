const mongoose = require("mongoose");

const recallRushProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  note: { type: mongoose.Schema.Types.ObjectId, ref: "Note", required: true },
  questionBank: { type: [mongoose.Schema.Types.Mixed], default: [] },
  questionBankHash: { type: String, default: "" },
  questionBankVersion: { type: String, default: "" },
  sessions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  attempts: { type: [mongoose.Schema.Types.Mixed], default: [] },
}, { timestamps: true, collection: "recall_rush_progress" });

recallRushProgressSchema.index({ user: 1, note: 1 }, { unique: true });

module.exports = mongoose.models.RecallRushProgress
  || mongoose.model("RecallRushProgress", recallRushProgressSchema);
