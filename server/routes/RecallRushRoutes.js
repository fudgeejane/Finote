const express = require("express");
const RequireAuth = require("../middlewares/RequireAuth");
const {
  listNotes,
  readHistory,
  readNote,
  createSession,
  discardSession,
  gradeAnswer,
  saveAttempt,
} = require("../controllers/RecallRushController");

const router = express.Router();

router.use(RequireAuth);
router.get("/notes", listNotes);
router.get("/history", readHistory);
router.get("/notes/:noteId", readNote);
router.post("/notes/:noteId/sessions", createSession);
router.delete("/notes/:noteId/sessions/:sessionId", discardSession);
router.post("/notes/:noteId/sessions/:sessionId/answer", gradeAnswer);
router.post("/notes/:noteId/attempts", saveAttempt);

module.exports = router;
