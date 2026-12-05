const assert = require("node:assert/strict");
const { test } = require("node:test");
const transporter = require("../config/email");
const EmailService = require("../services/EmailService");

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

async function submitContact(body, sendEmail = async () => {}) {
  const originalSendContactEmail = EmailService.sendContactEmail;
  EmailService.sendContactEmail = sendEmail;
  const controllerPath = require.resolve("../controllers/ContactController");
  delete require.cache[controllerPath];
  const { submit } = require("../controllers/ContactController");
  const res = makeResponse();

  try {
    await submit({ body }, res);
  } finally {
    EmailService.sendContactEmail = originalSendContactEmail;
    delete require.cache[controllerPath];
  }

  return res;
}

test("public contact submission sends validated message details", async () => {
  const sentMessages = [];
  const res = await submitContact({
    name: "Francine Doe",
    email: "Francine@example.test",
    subject: "A question",
    message: "I would like to know more about Finote.",
  }, async (message) => sentMessages.push(message));

  assert.equal(res.statusCode, 201);
  assert.deepEqual(sentMessages, [{
    name: "Francine Doe",
    email: "francine@example.test",
    subject: "A question",
    message: "I would like to know more about Finote.",
  }]);
});

test("public contact submission rejects invalid email without sending", async () => {
  let sendCount = 0;
  const res = await submitContact({
    name: "Francine",
    email: "not-an-email",
    subject: "A question",
    message: "I would like to know more about Finote.",
  }, async () => { sendCount++; });

  assert.equal(res.statusCode, 400);
  assert.equal(sendCount, 0);
});

test("contact delivery errors return a failure response", async () => {
  const res = await submitContact({
    name: "Francine",
    email: "francine@example.test",
    subject: "A question",
    message: "I would like to know more about Finote.",
  }, async () => {
    throw new Error("SMTP unavailable");
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error, "Could not send your message. Please try again.");
});

test("contact email uses CONTACT_EMAIL or falls back to EMAIL_USER", async () => {
  const messages = [];
  const originalSendMail = transporter.sendMail;
  const originalContactEmail = process.env.CONTACT_EMAIL;
  const originalEmailUser = process.env.EMAIL_USER;
  transporter.sendMail = async (mail) => messages.push(mail);

  try {
    process.env.EMAIL_USER = "sender@example.test";
    process.env.CONTACT_EMAIL = "contact@example.test";
    await EmailService.sendContactEmail({
      name: "Francine",
      email: "francine@example.test",
      subject: "A question",
      message: "I would like to know more about Finote.",
    });

    delete process.env.CONTACT_EMAIL;
    await EmailService.sendContactEmail({
      name: "Francine",
      email: "francine@example.test",
      subject: "A question",
      message: "I would like to know more about Finote.",
    });
  } finally {
    transporter.sendMail = originalSendMail;
    if (originalContactEmail === undefined) delete process.env.CONTACT_EMAIL;
    else process.env.CONTACT_EMAIL = originalContactEmail;
    if (originalEmailUser === undefined) delete process.env.EMAIL_USER;
    else process.env.EMAIL_USER = originalEmailUser;
  }

  assert.equal(messages.length, 2);
  assert.equal(messages[0].to, "contact@example.test");
  assert.equal(messages[1].to, "sender@example.test");
  assert.equal(messages[0].replyTo, "francine@example.test");
});

test("public contact endpoint works on Vercel without a database connection", async () => {
  const originalVercel = process.env.VERCEL;
  const originalSendContactEmail = EmailService.sendContactEmail;
  const sentMessages = [];
  let server;
  process.env.VERCEL = "1";
  EmailService.sendContactEmail = async (message) => sentMessages.push(message);

  try {
    const app = require("../index");
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contact`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Francine Doe",
        email: "francine@example.test",
        subject: "A question",
        message: "I would like to know more about Finote.",
      }),
    });

    assert.equal(response.status, 201);
    assert.equal(sentMessages.length, 1);
  } finally {
    EmailService.sendContactEmail = originalSendContactEmail;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
    if (server) await new Promise((resolve) => server.close(resolve));
  }
});
