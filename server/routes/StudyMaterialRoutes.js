const express = require("express");
const RequireAuth = require("../middlewares/RequireAuth");
const {
  generate,
  formatNote,
  generateStudyGuide,
  generateNoteGlossary,
  getFocusConcepts,
  getById,
  list,
  remove,
  update,
  readProgress,
  saveProgress,
  saveAttempt,
  readRecallRushHistory,
  readRecallRushAttempts,
  gradeRecallRushAnswer,
  saveRecallRushAttempt,
  completeFlashcardSession,
  createMissedFlashcards,
  readMatchingTypeHistory,
  saveMatchingTypeAttempt,
  saveNotebookMatchingAttempt,
  getNotebookMatchingManifest,
  generateNotebookMatchingBatch,
} = require("../controllers/StudyMaterialController");

const router = express.Router();

router.use(RequireAuth);
router.get("/", list);
router.get("/recall-rush/history", readRecallRushHistory);
router.get("/matching-type/history", readMatchingTypeHistory);
router.get("/matching-type/notebooks/:notebookId/manifest", getNotebookMatchingManifest);
router.post("/matching-type/notebooks/:notebookId/attempts", saveNotebookMatchingAttempt);
router.post("/matching-type/notebooks/:notebookId/notes/:noteId/batches/:batchIndex", generateNotebookMatchingBatch);
router.get("/focus-concepts", getFocusConcepts);
router.get("/:materialId", getById);
router.post("/generate", generate);
router.post("/format-note", formatNote);
router.get("/study-guide/:noteId", generateStudyGuide);
router.get("/glossary/:noteId", generateNoteGlossary);
router.get("/:materialId/progress", readProgress);
router.put("/:materialId/progress", saveProgress);
router.post("/:materialId/attempts", saveAttempt);
router.get("/:materialId/recall-rush-attempts", readRecallRushAttempts);
router.post("/:materialId/recall-rush-answer", gradeRecallRushAnswer);
router.post("/:materialId/recall-rush-attempts", saveRecallRushAttempt);
router.post("/:materialId/sessions", completeFlashcardSession);
router.post("/:materialId/matching-type-attempts", saveMatchingTypeAttempt);
router.post("/:materialId/missed-flashcards", createMissedFlashcards);
router.patch("/:materialId", update);
router.delete("/:materialId", remove);

module.exports = router;
