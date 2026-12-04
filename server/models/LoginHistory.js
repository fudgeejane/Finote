const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema(
  {
    country: { type: String, trim: true, maxlength: 120, default: "" },
    region: { type: String, trim: true, maxlength: 120, default: "" },
    city: { type: String, trim: true, maxlength: 120, default: "" },
    latitude: { type: Number, min: -90, max: 90, default: null },
    longitude: { type: Number, min: -180, max: 180, default: null },
  },
  { _id: false }
);

const loginHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    sessionId: { type: String, required: true, unique: true, maxlength: 36 },
    fullName: { type: String, trim: true, maxlength: 242, default: "" },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    ipAddress: { type: String, maxlength: 64, default: "" },
    browser: { type: String, maxlength: 80, default: "Unknown browser" },
    browserVersion: { type: String, maxlength: 40, default: "" },
    operatingSystem: { type: String, maxlength: 80, default: "Unknown platform" },
    operatingSystemVersion: { type: String, maxlength: 40, default: "" },
    device: { type: String, enum: ["Desktop", "Mobile", "Tablet"], default: "Desktop" },
    userAgent: { type: String, maxlength: 512, default: "" },
    location: { type: locationSchema, default: () => ({}) },
    loginDate: { type: Date, required: true, default: Date.now },
    sessionExpiresAt: { type: Date, required: true },
    logoutDate: { type: Date, default: null },
    status: { type: String, enum: ["Active", "Logged Out"], default: "Active" },
    retentionExpiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

loginHistorySchema.index({ userId: 1, loginDate: -1 });
loginHistorySchema.index({ loginDate: -1 });
loginHistorySchema.index({ retentionExpiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports =
  mongoose.models.LoginHistory ||
  mongoose.model("LoginHistory", loginHistorySchema);
