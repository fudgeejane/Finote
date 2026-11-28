const express = require("express");
const { rateLimit } = require("express-rate-limit");
const requireAuth = require("../middlewares/RequireAuth");
const controller = require("../controllers/FeedbackController");

const router = express.Router();
const submissionLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: "Too many feedback submissions. Try again later." }),
});

router.use(requireAuth);
router.post("/", submissionLimit, controller.submit);

module.exports = router;
