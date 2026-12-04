const express = require("express");
const crypto = require("crypto");
const { rateLimit } = require("express-rate-limit");

const {
  register,
  verifyEmail,
  resendVerification,
  login,
  refresh,
  logout,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  changePassword,
  requestEmailChange,
  verifyEmailChange,
  getLoginSessions,
  logoutSession,
  logoutAllSessions,
} = require("../controllers/AuthController");
const RequireAuth = require("../middlewares/RequireAuth");

const router = express.Router();

function rateLimitHandler(message, windowMs) {
  return (req, res) => {
    const retryAfterSeconds = Math.ceil(windowMs / 1000);
    res.set("Retry-After", String(retryAfterSeconds));
    res.status(429).json({ error: message, retryAfterSeconds });
  };
}

function validateEmail(req, res, next) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const email = String(body.email || "").trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  req.body = body;
  req.body.email = email;
  next();
}

function validateEmailChange(req, res, next) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const currentEmail = String(body.currentEmail || "").trim().toLowerCase();
  const newEmail = String(body.newEmail || "").trim().toLowerCase();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(currentEmail) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)
  ) {
    return res.status(400).json({ error: "Enter valid email addresses." });
  }
  req.body = { ...body, currentEmail, newEmail };
  next();
}

const emailChangeRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(req.body.newEmail)
      .digest("hex"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many email change requests. Try again later.", 60 * 60 * 1000),
});

const emailChangeVerificationByIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many email verification attempts. Try again later.", 15 * 60 * 1000),
});

const codeRequestByEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(req.body.email)
      .digest("hex"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many code requests. Try again later.", 60 * 60 * 1000),
});

const codeRequestByIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many requests. Try again later.", 60 * 60 * 1000),
});

const forgotPasswordRequestByEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(req.body.email)
      .digest("hex"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many password reset requests. Try again later.", 60 * 60 * 1000),
});

const forgotPasswordRequestByIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many password reset requests. Try again later.", 60 * 60 * 1000),
});

const passwordResetAttemptByEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  skipSuccessfulRequests: true,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(req.body.email)
      .digest("hex"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many reset attempts. Try again in 1 hour.", 60 * 60 * 1000),
});

const emailChangeRequestByUserLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(String(req.user._id))
      .digest("hex"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many email change requests for this account. Try again later.", 60 * 60 * 1000),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many sign-in attempts. Try again later.", 15 * 60 * 1000),
});

const verificationByEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) =>
    crypto
      .createHmac("sha256", process.env.CODE_PEPPER)
      .update(req.body.email)
      .digest("hex"),
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many failed verification attempts. Request a new code later.", 15 * 60 * 1000),
});

const verificationByIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many failed verification attempts. Try again later.", 15 * 60 * 1000),
});

const resetAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: rateLimitHandler("Too many reset attempts. Try again later.", 15 * 60 * 1000),
});

router.post(
  "/register",
  validateEmail,
  codeRequestByEmailLimiter,
  codeRequestByIpLimiter,
  register
);
router.post(
  "/verify-email",
  validateEmail,
  verificationByEmailLimiter,
  verificationByIpLimiter,
  verifyEmail
);
router.post("/login", loginLimiter, login);
router.post("/refresh", refresh);
router.post("/logout", logout);

router.post(
  "/resend-verification",
  validateEmail,
  codeRequestByEmailLimiter,
  codeRequestByIpLimiter,
  resendVerification
);

router.post(
  "/verify-reset-code",
  validateEmail,
  passwordResetAttemptByEmailLimiter,
  resetAttemptLimiter,
  verifyResetCode
);
router.post(
  "/reset-password",
  validateEmail,
  passwordResetAttemptByEmailLimiter,
  resetAttemptLimiter,
  resetPassword
);
router.post("/change-password", RequireAuth, resetAttemptLimiter, changePassword);
router.post(
  "/change-email",
  RequireAuth,
  validateEmailChange,
  emailChangeRequestByUserLimiter,
  emailChangeRequestLimiter,
  codeRequestByIpLimiter,
  requestEmailChange
);
router.post(
  "/verify-email-change",
  RequireAuth,
  emailChangeVerificationByIpLimiter,
  verifyEmailChange
);
router.get("/sessions", RequireAuth, getLoginSessions);
router.delete("/sessions/:sessionId", RequireAuth, logoutSession);
router.post("/sessions/logout-all", RequireAuth, logoutAllSessions);
router.post(
  "/forgot-password",
  validateEmail,
  forgotPasswordRequestByEmailLimiter,
  forgotPasswordRequestByIpLimiter,
  forgotPassword
);

module.exports = router;
