const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true, maxlength: 6000 },
  sources: [{
    note: { type: mongoose.Schema.Types.ObjectId, ref: "Note" },
    notebook: { type: String, maxlength: 120 },
    title: { type: String, maxlength: 120 },
  }],
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  messages: { type: [messageSchema], default: [] },
}, { timestamps: true, collection: "conversations" });

conversationSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);
