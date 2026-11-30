const mongoose = require("mongoose");

const eventReminderSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: "UpcomingEvent", required: true, index: true },
  status: { type: String, enum: ["pending", "sending", "sent"], default: "pending" },
  attempts: { type: Number, default: 0 },
  retryAt: { type: Date, default: Date.now },
}, { timestamps: true });

eventReminderSchema.index({ status: 1, retryAt: 1 });
module.exports = mongoose.models.EventReminder || mongoose.model("EventReminder", eventReminderSchema);
