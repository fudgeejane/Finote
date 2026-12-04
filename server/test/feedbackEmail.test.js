const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");
const transporter = require("../config/email");
const EmailService = require("../services/EmailService");
const Suggestion = require("../models/Suggestion");
const sendFeedbackEmail = EmailService.sendFeedbackEmail;

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("feedback submission emails account details and stores the feedback", async () => {
  const sentFeedback = [];
  const savedFeedback = [];
  const originalSendFeedbackEmail = EmailService.sendFeedbackEmail;
  const originalExists = Suggestion.exists;
  const originalCreate = Suggestion.create;
  EmailService.sendFeedbackEmail = async (feedback) => sentFeedback.push(feedback);
  Suggestion.exists = async () => null;
  Suggestion.create = async (feedback) => savedFeedback.push(feedback);
  const controllerPath = require.resolve("../controllers/FeedbackController");
  delete require.cache[controllerPath];
  const { submit } = require("../controllers/FeedbackController");
  const userId = new mongoose.Types.ObjectId();
  const req = {
    body: {
      type: "feature-request",
      subject: "Add study reminders",
      message: "Please add reminders for upcoming study sessions.",
    },
    user: {
      _id: userId,
      firstName: "Francine",
      middleName: "Jane",
      lastName: "Doe",
      email: "francine@example.test",
    },
  };
  const res = makeResponse();

  try {
    await submit(req, res);
  } finally {
    EmailService.sendFeedbackEmail = originalSendFeedbackEmail;
    Suggestion.exists = originalExists;
    Suggestion.create = originalCreate;
    delete require.cache[controllerPath];
  }

  assert.equal(res.statusCode, 201);
  assert.deepEqual(sentFeedback, [{
    name: "Francine Jane Doe",
    email: "francine@example.test",
    feedbackType: "Feature request",
    subject: "Add study reminders",
    message: "Please add reminders for upcoming study sessions.",
  }]);
  assert.deepEqual(savedFeedback, [{
    user: userId,
    type: "feature-request",
    subject: "Add study reminders",
    message: "Please add reminders for upcoming study sessions.",
  }]);
});

test("feedback email includes formatted fields and a Finote description", async () => {
  const messages = [];
  const originalSendMail = transporter.sendMail;
  transporter.sendMail = async (mail) => messages.push(mail);

  try {
    await sendFeedbackEmail({
      name: "Francine & Jane",
      email: "francine@example.test",
      feedbackType: "Bug report",
      subject: "A screen is blank",
      message: "The dashboard displays Café — “nothing” after signing in.",
    });
  } finally {
    transporter.sendMail = originalSendMail;
  }

  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, "francinejane.sd@gmail.com");
  assert.equal(messages[0].replyTo, "francine@example.test");
  assert.equal(messages[0].subject, "[Finote feedback: Bug report] A screen is blank");
  assert.match(messages[0].text, /Name: Francine & Jane/);
  assert.match(messages[0].text, /Email: francine@example\.test/);
  assert.match(messages[0].text, /Feedback type: Bug report/);
  assert.match(messages[0].text, /Subject: A screen is blank/);
  assert.match(messages[0].text, /Message:\nThe dashboard displays Café — “nothing”/);
  assert.match(messages[0].text, /Help & Legal feedback form in Finote/);
  assert.equal(Object.hasOwn(messages[0], "html"), false);
});
