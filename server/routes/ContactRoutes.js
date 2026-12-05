const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { submit } = require("../controllers/ContactController");

const router = express.Router();
const submissionLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Too many contact messages. Try again later." }),
});

router.post("/", submissionLimit, submit);

module.exports = router;
