const mongoose = require("mongoose");

const suggestionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: {
    type: String,
    required: true,
    enum: ["suggestion", "feature-request", "bug-report", "general-feedback"],
  },
  subject: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  message: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
}, { timestamps: true, collection: "suggestions" });

suggestionSchema.index({ user: 1, createdAt: -1 });
suggestionSchema.index({ user: 1, type: 1, subject: 1, createdAt: -1 });

module.exports = mongoose.models.Suggestion || mongoose.model("Suggestion", suggestionSchema);
