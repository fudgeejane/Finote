const express = require("express");
const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const RequireAuth = require("../middlewares/RequireAuth");
const {
  createNote,
  deleteNote,
  downloadSourceDocument,
  importDocument,
  listNotes,
  migrateLegacyNotes,
  updateNote,
} = require("../controllers/NoteController");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 2 } });
const documentImportLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ error: "Too many document imports. Try again later." }),
});

router.use(RequireAuth);
router.get("/", listNotes);
router.post("/", createNote);
router.post("/migrate", migrateLegacyNotes);
router.post("/import", documentImportLimit, (req, res, next) => upload.single("file")(req, res, (error) => {
  if (error) return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Files must be 8 MB or smaller." : "Document upload is invalid." });
  return next();
}), importDocument);
router.get("/:noteId/source", downloadSourceDocument);
router.patch("/:noteId", updateNote);
router.delete("/:noteId", deleteNote);

module.exports = router;
