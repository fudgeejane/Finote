const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  createVerificationCode,
  hashCode,
  codeMatches,
} = require("../emails/OneTimeCode");
const {
  sendVerificationEmail,
  sendPasswordResetEmail,
} = require("../services/EmailService");
const { getProfileCompletionPercentage } = require("../services/ProfileCompletion");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Session = require("../models/Session");
const LoginHistory = require("../models/LoginHistory");
const { getClientMetadata } = require("../services/SessionMetadata");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_CHANGE_ATTEMPTS = 5;
const MAX_PASSWORD_RESET_ATTEMPTS = 3;
const PASSWORD_RESET_LOCK_DURATION_MS = 60 * 60 * 1000;

const DATABASE_UNAVAILABLE_ERROR_NAMES = new Set([
  "MongooseServerSelectionError",
  "MongoServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoNotConnectedError",
  "MongoTopologyClosedError",
  "MongoPoolClearedError",
]);

function isDatabaseUnavailable(error) {
  return mongoose.connection.readyState !== 1 ||
    DATABASE_UNAVAILABLE_ERROR_NAMES.has(error?.name);
}

function getPasswordResetLockResponse(user, res) {
  const lockedUntil = user.passwordResetLockedUntil;
  const retryAfterSeconds = lockedUntil
    ? Math.ceil((lockedUntil.getTime() - Date.now()) / 1000)
    : 0;
  if (retryAfterSeconds <= 0) return false;

  const retryMinutes = Math.ceil(retryAfterSeconds / 60);
  res.status(429).json({
    error: `Too many incorrect reset code attempts. Request a new code in ${retryMinutes} minute${retryMinutes === 1 ? "" : "s"}.`,
    retryAfterSeconds,
  });
  return true;
}

async function clearExpiredPasswordResetLock(user) {
  if (
    user.passwordResetLockedUntil &&
    user.passwordResetLockedUntil <= new Date()
  ) {
    user.passwordResetFailedAttempts = 0;
    user.passwordResetLockedUntil = undefined;
    await user.save();
  }
}

async function enforcePasswordResetLock(user, res) {
  if (user.passwordResetLockedUntil) {
    if (getPasswordResetLockResponse(user, res)) return true;
    await clearExpiredPasswordResetLock(user);
    return false;
  }

  if ((user.passwordResetFailedAttempts || 0) < MAX_PASSWORD_RESET_ATTEMPTS) {
    return false;
  }

  user.passwordResetLockedUntil = new Date(
    Date.now() + PASSWORD_RESET_LOCK_DURATION_MS,
  );
  user.passwordResetCodeHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  return getPasswordResetLockResponse(user, res);
}

async function rejectPasswordResetCode(user, res) {
  const updatedUser = await User.findByIdAndUpdate(
    user._id,
    { $inc: { passwordResetFailedAttempts: 1 } },
    { returnDocument: "after" },
  ).select("+passwordResetFailedAttempts");
  if (!updatedUser) {
    throw new Error("User disappeared while recording a reset code attempt.");
  }

  const attempts = updatedUser.passwordResetFailedAttempts;
  if (attempts >= MAX_PASSWORD_RESET_ATTEMPTS) {
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetFailedAttempts: MAX_PASSWORD_RESET_ATTEMPTS,
          passwordResetLockedUntil: new Date(
            Date.now() + PASSWORD_RESET_LOCK_DURATION_MS,
          ),
        },
        $unset: {
          passwordResetCodeHash: "",
          passwordResetExpiresAt: "",
        },
      },
    );

    res.status(429).json({
      error: "Too many incorrect reset code attempts. Request a new code in 60 minutes.",
      retryAfterSeconds: 60 * 60,
    });
    return;
  }

  res.status(400).json({
    error: "Invalid or expired reset code.",
    attemptsRemaining: MAX_PASSWORD_RESET_ATTEMPTS - attempts,
  });
}

function getRefreshCookieName() {
  return process.env.COOKIE_NAME || "finote_refresh";
}

function getRefreshCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true" ||
      (process.env.COOKIE_SECURE !== "false" && process.env.NODE_ENV === "production"),
    sameSite: process.env.COOKIE_SAME_SITE || "lax",
    path: "/api/auth",
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

function clearRefreshCookie(res) {
  res.clearCookie(getRefreshCookieName(), getRefreshCookieOptions());
}

function hashRefreshToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function revokeSessions(filter, revokeReason, revokedAt = new Date()) {
  const activeFilter = { ...filter, revokedAt: null };
  const sessionIds = await Session.distinct("sessionId", activeFilter);
  const result = await Session.updateMany(activeFilter, {
    $set: { revokedAt, revokeReason },
  });
  if (sessionIds.length) {
    await LoginHistory.updateMany(
      { sessionId: { $in: sessionIds }, logoutDate: null },
      { $set: { logoutDate: revokedAt, status: "Logged Out" } }
    );
  }
  return result;
}

function createAccessToken(user, sessionExpiresAt, sessionId) {
  const remainingSessionSeconds = Math.floor(
    (sessionExpiresAt.getTime() - Date.now()) / 1000
  );
  const lifetimeSeconds = Math.min(15 * 24 * 60 * 60, remainingSessionSeconds);
  if (lifetimeSeconds < 1) {
    throw new Error("Refresh session expires before an access token can be issued.");
  }

  return jwt.sign(
    {
      sub: user._id.toString(),
      typ: "access",
      tokenVersion: user.tokenVersion,
      sid: sessionId,
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: lifetimeSeconds }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role || "user",
    emailVerified: Boolean(user.emailVerifiedAt),
    profileComplete:
      getProfileCompletionPercentage(user) === 100 &&
      Boolean(user.profileSetupCompleted),
  };
}

async function register(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }

    if (password.length < 8 || password.length > 72) {
      return res
        .status(400)
        .json({ error: "Password must be between 8 and 72 characters." });
    }

    if (
      !/\p{L}/u.test(password) ||
      !/\p{N}/u.test(password) ||
      !/[^\p{L}\p{N}\s]/u.test(password)
    ) {
      return res.status(400).json({
        error:
          "Password must be at least 8 characters and include a mix of letters, numbers, and symbols.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      if (existingUser.emailVerifiedAt) {
        return res.status(409).json({ error: "An account with that email already exists." });
      }

      const code = createVerificationCode();
      existingUser.emailVerificationCodeHash = hashCode(code);
      existingUser.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await existingUser.save();

      try {
        await sendVerificationEmail(email, code);
      } catch (emailError) {
        console.error("Verification email delivery failed:", emailError.message);
        return res.status(503).json({
          error: "The account exists, but its verification email could not be sent. Retry registration or request another code.",
        });
      }

      return res.status(200).json({
        message: "A new verification code has been sent.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const code = createVerificationCode();

    await User.create({
      email,
      passwordHash,
      emailVerificationCodeHash: hashCode(code),
      emailVerificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    try {
      await sendVerificationEmail(email, code);
    } catch (emailError) {
      console.error("Verification email delivery failed:", emailError.message);
      return res.status(503).json({
        error: "Account created, but the verification email could not be sent. Retry registration or request another code.",
      });
    }

    return res.status(201).json({
      message: "Account created. Check your email for a verification code.",
    });
  } catch (error) {
    // A duplicate can still occur if two registration requests race.
    if (error.code === 11000) {
      return res.status(409).json({ error: "An account with that email already exists." });
    }

    console.error("Registration failed:", error.message);
    return res.status(500).json({ error: "Could not complete registration." });
  }
}

async function verifyEmail(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: "Enter the six-digit code." });
    }

    const user = await User.findOne({ email }).select(
      "+emailVerificationCodeHash +emailVerificationExpiresAt"
    );

    if (!user) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    if (user.emailVerifiedAt) {
      return res.status(200).json({ message: "Email is already verified." });
    }

    if (!user.emailVerificationCodeHash) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    if (
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt <= new Date()
    ) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    if (!codeMatches(code, user.emailVerificationCodeHash)) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    user.emailVerifiedAt = new Date();
    user.emailVerificationCodeHash = undefined;
    user.emailVerificationExpiresAt = undefined;

    await user.save();

    return res.status(200).json({ message: "Email verified successfully." });
  } catch (error) {
    console.error("Email verification failed:", error.message);
    return res.status(500).json({ error: "Could not verify email." });
  }
}

async function resendVerification(req, res) {
  const genericMessage =
    "If the account exists and is not verified, a new code has been sent.";

  try {
    const email = req.body.email;

    const user = await User.findOne({ email }).select(
      "+emailVerificationCodeHash +emailVerificationExpiresAt"
    );

    // Return the same response for unknown or already-verified accounts.
    if (!user || user.emailVerifiedAt) {
      return res.status(200).json({ message: genericMessage });
    }

    const code = createVerificationCode();

    user.emailVerificationCodeHash = hashCode(code);
    user.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    try {
      await sendVerificationEmail(email, code);
    } catch (emailError) {
      // Keep account existence private; the detail goes only to the server log.
      console.error("Verification email delivery failed:", emailError.message);
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.error("Resend verification failed:", error.message);
    return res.status(500).json({ error: "Could not process the request." });
  }
}

async function login(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (
      req.body.rememberMe !== undefined &&
      typeof req.body.rememberMe !== "boolean"
    ) {
      return res.status(400).json({ error: "rememberMe must be true or false." });
    }
    const rememberMe = req.body.rememberMe === true;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+passwordHash");

    // Use the same response for unknown email and wrong password.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.emailVerifiedAt) {
      return res.status(403).json({ error: "Verify your email before signing in." });
    }

    if (!process.env.JWT_ACCESS_SECRET) {
      throw new Error("JWT_ACCESS_SECRET is missing from server/.env");
    }

    const sessionId = crypto.randomUUID();
    const familyId = crypto.randomUUID();
    const refreshToken = crypto.randomBytes(64).toString("base64url");
    const clientMetadata = await getClientMetadata(req);

    const sessionDays = rememberMe
      ? Number(process.env.REMEMBER_ME_DAYS || 30)
      : Number(process.env.REFRESH_TOKEN_DAYS || 15);

    const expiresAt = new Date(Date.now() + sessionDays * 24 * 60 * 60 * 1000);
    const historyExpiresAt = new Date(
      expiresAt.getTime() + 180 * 24 * 60 * 60 * 1000
    );
    const accessToken = createAccessToken(user, expiresAt, sessionId);

    const refreshTokenHash = hashRefreshToken(refreshToken);

    await Session.create({
      user: user._id,
      refreshTokenHash,
      sessionId,
      familyId,
      sessionExpiresAt: expiresAt,
      expiresAt: historyExpiresAt,
      rememberMe,
      ...clientMetadata,
    });

    try {
      await LoginHistory.create({
        userId: user._id,
        sessionId,
        fullName: [user.firstName, user.middleName, user.lastName]
          .filter(Boolean)
          .join(" "),
        email: user.email,
        ipAddress: clientMetadata.ipAddress,
        browser: clientMetadata.browser,
        browserVersion: clientMetadata.browserVersion,
        operatingSystem: clientMetadata.os,
        operatingSystemVersion: clientMetadata.osVersion,
        device: clientMetadata.deviceType,
        userAgent: clientMetadata.userAgent,
        location: clientMetadata.location,
        loginDate: new Date(),
        sessionExpiresAt: expiresAt,
      });
    } catch (error) {
      await Session.deleteOne({ sessionId });
      throw error;
    }

    res.cookie(getRefreshCookieName(), refreshToken, getRefreshCookieOptions(expiresAt));

    return res.status(200).json({
      accessToken,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ error: "Could not sign in." });
  }
}

async function refresh(req, res) {
  const refreshToken = req.cookies?.[getRefreshCookieName()];

  if (typeof refreshToken !== "string" || !refreshToken) {
    return res.status(204).end();
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "Session service is temporarily unavailable. Please try again." });
  }

  try {
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const session = await Session.findOne({ refreshTokenHash });

    if (!session) {
      const reusedSession = await Session.findOne({
        rotatedRefreshTokenHashes: refreshTokenHash,
      });
      if (reusedSession && !reusedSession.revokedAt) {
        await revokeSessions({ familyId: reusedSession.familyId }, "reuse");
      }

      clearRefreshCookie(res);
      return res.status(401).json({ error: "Invalid or expired refresh token." });
    }

    if (session.revokedAt) {
      if (session.revokeReason === "rotated") {
        await revokeSessions({ familyId: session.familyId }, "reuse");
      }

      clearRefreshCookie(res);
      return res.status(401).json({ error: "Invalid or expired refresh token." });
    }

    const now = new Date();
    const sessionExpiresAt = session.sessionExpiresAt || session.expiresAt;
    if (sessionExpiresAt.getTime() <= now.getTime() + 1000) {
      await revokeSessions({ _id: session._id }, "expired", now);
      clearRefreshCookie(res);
      return res.status(401).json({ error: "Invalid or expired refresh token." });
    }

    const user = await User.findById(session.user);
    if (!user || !user.emailVerifiedAt) {
      await revokeSessions({ _id: session._id }, "logout", now);
      clearRefreshCookie(res);
      return res.status(401).json({ error: "Session is no longer valid." });
    }

    const accessToken = createAccessToken(user, sessionExpiresAt, session.sessionId);
    const newRefreshToken = crypto.randomBytes(64).toString("base64url");
    const rotatedSession = await Session.findOneAndUpdate(
      {
        _id: session._id,
        refreshTokenHash,
        revokedAt: null,
        $or: [
          { sessionExpiresAt: { $gt: now } },
          { sessionExpiresAt: null, expiresAt: { $gt: now } },
        ],
      },
      {
        $set: {
          refreshTokenHash: hashRefreshToken(newRefreshToken),
          lastUsedAt: now,
        },
        $push: {
          rotatedRefreshTokenHashes: {
            $each: [refreshTokenHash],
            $slice: -100,
          },
        },
      },
      { returnDocument: "after" }
    );

    if (!rotatedSession) {
      const reusedSession = await Session.findOne({
        rotatedRefreshTokenHashes: refreshTokenHash,
      });
      if (reusedSession && !reusedSession.revokedAt) {
        await revokeSessions({ familyId: reusedSession.familyId }, "reuse");
      }

      clearRefreshCookie(res);
      return res.status(401).json({ error: "Invalid or expired refresh token." });
    }

    res.cookie(
      getRefreshCookieName(),
      newRefreshToken,
      getRefreshCookieOptions(sessionExpiresAt)
    );

    return res.status(200).json({
      accessToken,
      user: publicUser(user),
    });
  } catch (error) {
    if (isDatabaseUnavailable(error)) {
      console.error("Token refresh unavailable because the database is disconnected:", error.message);
      return res.status(503).json({ error: "Session service is temporarily unavailable. Please try again." });
    }
    console.error("Token refresh failed:", error.message);
    return res.status(500).json({ error: "Could not refresh session." });
  }
}

async function logout(req, res) {
  const refreshToken = req.cookies?.[getRefreshCookieName()];

  try {
    if (typeof refreshToken === "string" && refreshToken) {
      const loggedOutAt = new Date();
      const session = await Session.findOneAndUpdate(
        {
          refreshTokenHash: hashRefreshToken(refreshToken),
          revokedAt: null,
        },
        { $set: { revokedAt: loggedOutAt, revokeReason: "logout" } },
        { returnDocument: "before" }
      );
      if (session) {
        await LoginHistory.updateOne(
          { sessionId: session.sessionId, status: "Active" },
          { $set: { logoutDate: loggedOutAt, status: "Logged Out" } }
        );
      }
    }

    clearRefreshCookie(res);
    return res.status(200).json({ message: "Signed out." });
  } catch (error) {
    console.error("Logout failed:", error.message);
    clearRefreshCookie(res);
    return res.status(500).json({ error: "Could not sign out." });
  }
}

async function forgotPassword(req, res) {
  const genericMessage =
    "If a verified account exists for that email, a reset code has been sent.";

  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }

    const user = await User.findOne({
      email,
      emailVerifiedAt: { $ne: null },
    }).select(
      "+passwordResetCodeHash +passwordResetExpiresAt +passwordResetFailedAttempts +passwordResetLockedUntil"
    );

    // Keep the response the same whether the account exists or not.
    if (user) {
      if (await enforcePasswordResetLock(user, res)) return;

      const code = createVerificationCode();

      user.passwordResetCodeHash = hashCode(code);
      user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      try {
        await sendPasswordResetEmail(email, code);
      } catch (emailError) {
        console.error("Password reset email failed:", emailError.message);
      }
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password request failed:", error.message);
    return res.status(500).json({ error: "Could not process the request." });
  }
}

async function verifyResetCode(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }

    const user = await User.findOne({ email }).select(
      "+passwordResetCodeHash +passwordResetExpiresAt +passwordResetFailedAttempts +passwordResetLockedUntil"
    );
    if (user?.emailVerifiedAt) {
      if (await enforcePasswordResetLock(user, res)) return;
    }

    const valid =
      user &&
      user.emailVerifiedAt &&
      /^\d{6}$/.test(code) &&
      user.passwordResetCodeHash &&
      user.passwordResetExpiresAt > new Date() &&
      codeMatches(code, user.passwordResetCodeHash);

    if (!valid) {
      if (user?.emailVerifiedAt) {
        await rejectPasswordResetCode(user, res);
        return;
      }
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }

    return res.status(200).json({ message: "Reset code is valid." });
  } catch (error) {
    console.error("Reset code verification failed:", error.message);
    return res.status(500).json({ error: "Could not verify reset code." });
  }
}

async function resetPassword(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();
    const newPassword = String(req.body.newPassword || "");

    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).json({
        error: "Password must be between 8 and 72 characters.",
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }

    const user = await User.findOne({ email }).select(
      "+passwordResetCodeHash +passwordResetExpiresAt +passwordResetFailedAttempts +passwordResetLockedUntil"
    );
    if (user?.emailVerifiedAt) {
      if (await enforcePasswordResetLock(user, res)) return;
    }

    const valid =
      user &&
      user.emailVerifiedAt &&
      /^\d{6}$/.test(code) &&
      user.passwordResetCodeHash &&
      user.passwordResetExpiresAt > new Date() &&
      codeMatches(code, user.passwordResetCodeHash);

    if (!valid) {
      if (user?.emailVerifiedAt) {
        await rejectPasswordResetCode(user, res);
        return;
      }
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }

    // Revoke sessions first. If saving the password then fails, the user can
    // request another code and sign in again; old refresh sessions stay revoked.
    await revokeSessions({ user: user._id }, "password-reset");

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordResetCodeHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.passwordResetFailedAttempts = 0;
    user.passwordResetLockedUntil = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;

    await user.save();

    clearRefreshCookie(res);

    return res.status(200).json({
      message: "Password reset successfully. Sign in with your new password.",
    });
  } catch (error) {
    console.error("Password reset failed:", error.message);
    return res.status(500).json({ error: "Could not reset password." });
  }
}

async function requestEmailChange(req, res) {
  try {
    const currentEmail = String(req.body.currentEmail || "").trim().toLowerCase();
    const newEmail = String(req.body.newEmail || "").trim().toLowerCase();
    const currentPassword = String(req.body.currentPassword || "");

    if (!EMAIL_PATTERN.test(currentEmail) || !EMAIL_PATTERN.test(newEmail)) {
      return res.status(400).json({ error: "Enter valid email addresses." });
    }
    if (currentEmail !== req.user.email) {
      return res.status(400).json({ error: "Your current email address does not match your account." });
    }
    if (newEmail === currentEmail) {
      return res.status(400).json({ error: "Enter a different email address." });
    }

    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || user.email !== currentEmail) {
      return res.status(400).json({ error: "Your current email address does not match your account." });
    }
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(401).json({ error: "Your current password is incorrect." });
    }
    if (await User.exists({ email: newEmail })) {
      return res.status(409).json({ error: "An account with that email already exists." });
    }

    const code = createVerificationCode();
    const codeHash = hashCode(code);
    user.pendingEmail = newEmail;
    user.emailChangeCodeHash = codeHash;
    user.emailChangeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    user.emailChangeAttempts = 0;
    await user.save();

    try {
      await sendVerificationEmail(newEmail, code);
    } catch (emailError) {
      await User.updateOne(
        { _id: user._id, emailChangeCodeHash: codeHash },
        {
          $unset: {
            pendingEmail: "",
            emailChangeCodeHash: "",
            emailChangeExpiresAt: "",
          },
          $set: { emailChangeAttempts: 0 },
        }
      );
      console.error("Email change verification delivery failed:", emailError.message);
      return res.status(503).json({ error: "Could not send a verification code. Please try again." });
    }

    return res.status(200).json({ message: "A verification code was sent to your new email address." });
  } catch (error) {
    console.error("Email change request failed:", error.message);
    return res.status(500).json({ error: "Could not start the email change." });
  }
}

async function verifyEmailChange(req, res) {
  try {
    const code = String(req.body.code || "").trim();
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: "Invalid or expired email verification code." });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingEmail +emailChangeCodeHash +emailChangeExpiresAt +emailChangeAttempts"
    );
    const now = new Date();
    if (
      !user?.pendingEmail ||
      !user.emailChangeCodeHash ||
      !user.emailChangeExpiresAt ||
      user.emailChangeExpiresAt <= now
    ) {
      return res.status(400).json({ error: "Invalid or expired email verification code." });
    }
    if (user.emailChangeAttempts >= MAX_EMAIL_CHANGE_ATTEMPTS) {
      return res.status(429).json({ error: "Too many incorrect codes. Request a new verification code." });
    }
    if (!codeMatches(code, user.emailChangeCodeHash)) {
      await User.updateOne(
        {
          _id: user._id,
          emailChangeCodeHash: user.emailChangeCodeHash,
          emailChangeAttempts: { $lt: MAX_EMAIL_CHANGE_ATTEMPTS },
        },
        { $inc: { emailChangeAttempts: 1 } }
      );
      return res.status(400).json({ error: "Invalid or expired email verification code." });
    }

    await revokeSessions({ user: user._id }, "email-change", now);

    let updatedUser;
    try {
      updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          pendingEmail: user.pendingEmail,
          emailChangeCodeHash: user.emailChangeCodeHash,
          emailChangeExpiresAt: { $gt: now },
          emailChangeAttempts: { $lt: MAX_EMAIL_CHANGE_ATTEMPTS },
        },
        {
          $set: { email: user.pendingEmail, emailVerifiedAt: now, emailChangeAttempts: 0 },
          $unset: {
            pendingEmail: "",
            emailChangeCodeHash: "",
            emailChangeExpiresAt: "",
          },
          $inc: { tokenVersion: 1 },
        },
        { returnDocument: "after" }
      );
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ error: "That email address is no longer available. Request a new code." });
      }
      throw error;
    }

    if (!updatedUser) {
      return res.status(400).json({ error: "Invalid or expired email verification code." });
    }

    clearRefreshCookie(res);
    return res.status(200).json({
      message: "Email address updated. Sign in again with your new email address.",
    });
  } catch (error) {
    console.error("Email change verification failed:", error.message);
    return res.status(500).json({ error: "Could not verify the email change." });
  }
}

async function getLoginSessions(req, res) {
  try {
    const sessions = await Session.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const now = Date.now();
    return res.status(200).json({
      sessions: sessions.map((session) => {
        const location = session.location || {};
        const locationParts = [location.city, location.region, location.country].filter(Boolean);
        const sessionExpiresAt = new Date(
          session.sessionExpiresAt || session.expiresAt
        ).getTime();
        return {
          sessionId: session.sessionId,
          browser: session.browser || "Unknown browser",
          browserVersion: session.browserVersion || "",
          os: session.os || "Unknown platform",
          osVersion: session.osVersion || "",
          deviceType: session.deviceType || "Desktop",
          approximateLocation: locationParts.length
            ? locationParts.join(", ")
            : "Location unavailable",
          loginAt: session.createdAt,
          lastActiveAt: session.lastUsedAt || session.createdAt,
          status: !session.revokedAt && sessionExpiresAt > now ? "Active" : "Logged Out",
          isCurrentDevice: session.sessionId === req.sessionId,
        };
      }),
    });
  } catch (error) {
    console.error("Login activity could not be loaded:", error.message);
    return res.status(500).json({ error: "Could not load login activity." });
  }
}

async function logoutSession(req, res) {
  try {
    const { sessionId } = req.params;
    if (!/^[\da-f-]{36}$/i.test(sessionId)) {
      return res.status(400).json({ error: "Invalid login session." });
    }

    const now = new Date();
    const result = await Session.updateOne(
      {
        user: req.user._id,
        sessionId,
        revokedAt: null,
        $or: [
          { sessionExpiresAt: { $gt: now } },
          { sessionExpiresAt: null, expiresAt: { $gt: now } },
        ],
      },
      { $set: { revokedAt: now, revokeReason: "logout" } }
    );
    if (!result.matchedCount) {
      const ownedSession = await Session.exists({ user: req.user._id, sessionId });
      if (!ownedSession) return res.status(404).json({ error: "Login session not found." });
      return res.status(409).json({ error: "That login session is no longer active." });
    }

    await LoginHistory.updateOne(
      { sessionId, status: "Active" },
      { $set: { logoutDate: now, status: "Logged Out" } }
    );

    if (sessionId === req.sessionId) clearRefreshCookie(res);
    return res.status(200).json({ message: "Device logged out." });
  } catch (error) {
    console.error("Login session could not be revoked:", error.message);
    return res.status(500).json({ error: "Could not log out that device." });
  }
}

async function logoutAllSessions(req, res) {
  try {
    const now = new Date();
    await revokeSessions({ user: req.user._id }, "logout-all", now);
    await User.updateOne(
      { _id: req.user._id },
      {
        $set: { loginHistoryClearedAt: now },
        $inc: { tokenVersion: 1 },
      }
    );
    await LoginHistory.deleteMany({ userId: req.user._id });
    clearRefreshCookie(res);
    return res.status(200).json({ message: "All devices have been logged out." });
  } catch (error) {
    console.error("All login sessions could not be revoked:", error.message);
    return res.status(500).json({ error: "Could not log out all devices." });
  }
}

async function changePassword(req, res) {
  try {
    const currentPassword = String(req.body.currentPassword || "");
    const newPassword = String(req.body.newPassword || "");
    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    }
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ error: "Your current password is incorrect." });
    }
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      return res.status(400).json({ error: "Choose a password you have not used before." });
    }
    const now = new Date();
    await revokeSessions({ user: user._id }, "password-reset", now);
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    return res.status(200).json({ message: "Password changed. Sign in again with your new password." });
  } catch (error) {
    console.error("Password change failed:", error.message);
    return res.status(500).json({ error: "Could not change password." });
  }
}

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  refresh,
  logout,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  requestEmailChange,
  verifyEmailChange,
  getLoginSessions,
  logoutSession,
  logoutAllSessions,
  changePassword,
};
