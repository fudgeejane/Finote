const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const Session = require("../models/Session");

async function attachTestSession(user) {
  const sessionId = crypto.randomUUID();
  const sessionExpiresAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
  const expiresAt = new Date(
    sessionExpiresAt.getTime() + 180 * 24 * 60 * 60 * 1000
  );
  await Session.create({
    user: user._id,
    refreshTokenHash: crypto.randomBytes(32).toString("hex"),
    sessionId,
    familyId: crypto.randomUUID(),
    sessionExpiresAt,
    expiresAt,
  });
  Object.defineProperty(user, "testSessionId", { value: sessionId });
  return user;
}

async function clearTestSessions() {
  await Session.deleteMany({});
}

function createTestAccessToken(user) {
  if (!user.testSessionId) {
    throw new Error("Test user must have a persisted login session.");
  }
  return jwt.sign(
    {
      sub: String(user._id),
      typ: "access",
      tokenVersion: user.tokenVersion,
      sid: user.testSessionId,
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "5m" }
  );
}

module.exports = {
  attachTestSession,
  clearTestSessions,
  createTestAccessToken,
};
