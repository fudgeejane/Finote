const mongoose = require("mongoose");

const reminderSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 1, max: 365 },
  unit: { type: String, enum: ["minutes", "hours", "days", "weeks"], required: true },
}, { _id: false });

const upcomingEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  location: { type: String, trim: true, maxlength: 160, default: "" },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  allDay: { type: Boolean, default: false },
  timezone: { type: String, required: true },
  reminders: { type: [reminderSchema], default: [] },
  reminderRevision: { type: Number, default: 0 },
}, { timestamps: true });

upcomingEventSchema.index({ user: 1, startsAt: 1 });
module.exports = mongoose.models.UpcomingEvent || mongoose.model("UpcomingEvent", upcomingEventSchema);
