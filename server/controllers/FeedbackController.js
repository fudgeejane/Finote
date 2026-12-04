const Suggestion = require("../models/Suggestion");
const { sendFeedbackEmail } = require("../services/EmailService");

const feedbackTypeLabels = {
  suggestion: "Suggestion",
  "feature-request": "Feature request",
  "bug-report": "Bug report",
  "general-feedback": "General feedback",
};
const allowedTypes = new Set(Object.keys(feedbackTypeLabels));
const forbiddenControls = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function cleanText(value, { singleLine = false } = {}) {
  if (typeof value !== "string") return "";
  const text = value.replace(forbiddenControls, "");
  return (singleLine ? text.replace(/[\r\n\t]+/g, " ") : text).trim();
}

async function submit(req, res) {
  const type = typeof req.body?.type === "string" ? req.body.type : "";
  const subject = cleanText(req.body?.subject, { singleLine: true });
  const message = cleanText(req.body?.message);

  if (!allowedTypes.has(type)) {
    return res.status(400).json({ error: "Choose a valid feedback type." });
  }
  if (subject.length < 3 || subject.length > 120) {
    return res.status(400).json({ error: "Subject must be between 3 and 120 characters." });
  }
  if (message.length < 10 || message.length > 2000) {
    return res.status(400).json({ error: "Message must be between 10 and 2,000 characters." });
  }

  try {
    const duplicateSince = new Date(Date.now() - 10 * 60 * 1000);
    const duplicate = await Suggestion.exists({
      user: req.user._id,
      type,
      subject,
      message,
      createdAt: { $gte: duplicateSince },
    });
    if (duplicate) {
      return res.status(409).json({ error: "This feedback was already submitted recently." });
    }

    const name = [req.user.firstName, req.user.middleName, req.user.lastName]
      .filter(Boolean)
      .join(" ") || "Name not provided";
    await sendFeedbackEmail({
      name,
      email: req.user.email,
      feedbackType: feedbackTypeLabels[type],
      subject,
      message,
    });
    await Suggestion.create({ user: req.user._id, type, subject, message });
    return res.status(201).json({ message: "Feedback submitted. Thank you for helping improve Finote." });
  } catch (error) {
    console.error("Feedback submission failed:", error.message);
    return res.status(500).json({ error: "Could not submit feedback. Please try again." });
  }
}

module.exports = { submit };
