const { sendContactEmail } = require("../services/EmailService");

const forbiddenControls = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value, singleLine = false) {
  if (typeof value !== "string") return "";
  const text = value.replace(forbiddenControls, "");
  return (singleLine ? text.replace(/[\r\n\t]+/g, " ") : text).trim();
}

async function submit(req, res) {
  const name = cleanText(req.body?.name, true);
  const email = cleanText(req.body?.email, true).toLowerCase();
  const subject = cleanText(req.body?.subject, true);
  const message = cleanText(req.body?.message);

  if (name.length < 1 || name.length > 100) {
    return res.status(400).json({ error: "Name must be between 1 and 100 characters." });
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (subject.length < 3 || subject.length > 120) {
    return res.status(400).json({ error: "Subject must be between 3 and 120 characters." });
  }
  if (message.length < 10 || message.length > 2000) {
    return res.status(400).json({ error: "Message must be between 10 and 2,000 characters." });
  }

  try {
    await sendContactEmail({ name, email, subject, message });
    return res.status(201).json({ message: "Message sent. Thank you for contacting Finote." });
  } catch (error) {
    console.error("Contact message delivery failed:", error.message);
    return res.status(500).json({ error: "Could not send your message. Please try again." });
  }
}

module.exports = { submit };
