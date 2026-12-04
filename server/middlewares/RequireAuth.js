const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Session = require("../models/Session");

async function requireAuth(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch {
    return res.status(401).json({ error: "Invalid or expired access token." });
  }

  if (
    payload.typ !== "access" ||
    !payload.sub ||
    typeof payload.sid !== "string"
  ) {
    return res.status(401).json({ error: "Invalid access token." });
  }

  try {
    const now = new Date();
    const [user, session] = await Promise.all([
      User.findById(payload.sub),
      Session.findOne({
        user: payload.sub,
        sessionId: payload.sid,
        revokedAt: null,
        $or: [
          { sessionExpiresAt: { $gt: now } },
          { sessionExpiresAt: null, expiresAt: { $gt: now } },
        ],
      }),
    ]);

    if (
      !user ||
      !user.emailVerifiedAt ||
      user.tokenVersion !== payload.tokenVersion ||
      !session
    ) {
      return res.status(401).json({ error: "Session is no longer valid." });
    }

    if (
      !session.lastUsedAt ||
      session.lastUsedAt.getTime() <= now.getTime() - 60_000
    ) {
      await Session.updateOne(
        { _id: session._id, revokedAt: null },
        { $max: { lastUsedAt: now } }
      );
    }

    req.user = user;
    req.sessionId = session.sessionId;
    next();
  } catch (error) {
    console.error("Authentication check failed:", error.message);
    return res.status(500).json({ error: "Could not authenticate request." });
  }
}

module.exports = requireAuth;